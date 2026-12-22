from __future__ import annotations

import copy
import os
import uuid
from datetime import datetime
from typing import Any, Dict, List

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .models import (
    ApproveRecoveryRequest,
    Disruption,
    DisruptionStatus,
    InstitutionSettings,
    InterpretRequest,
    RejectRecoveryRequest,
    RestoreVersionRequest,
    SimulationRequest,
)
from .nlp_parser import parse_disruption_message
from .scheduler import build_recovery_plan
from .store import ClassRescueStore

load_dotenv()

app = FastAPI(
    title="ClassRescue AI API",
    description="Intelligent Academic Timetable Recovery & Optimization Platform — Deterministic Constraint Scheduling Engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = ClassRescueStore()


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _affected_resource_label(parsed) -> str:
    parts: List[str] = []
    if parsed.teacherNames:
        parts.append(", ".join(parsed.teacherNames))
    if parsed.roomNames:
        parts.append(", ".join(parsed.roomNames))
    if parsed.classIds:
        parts.append(", ".join(parsed.classIds))
    if parsed.subject:
        parts.append(parsed.subject)
    return " · ".join(parts) if parts else "Unspecified"


@app.get("/api/health")
def health() -> Dict[str, Any]:
    val = store.validate_current()
    return {
        "status": "ok",
        "service": "ClassRescue AI",
        "aiMode": "gemini" if os.getenv("GEMINI_API_KEY", "").strip() else "rule_based_offline",
        "timetableValid": val.isValid,
        "conflictCount": len(val.conflicts),
        "currentVersion": store.versions[-1].id if store.versions else "VER-001",
    }


@app.get("/api/dashboard")
def get_dashboard() -> Dict[str, Any]:
    return store.get_dashboard_summary()


@app.get("/api/timetable")
def get_timetable() -> Dict[str, Any]:
    store._recalculate_workloads()
    return {
        "sessions": store.sessions,
        "teachers": list(store.teachers.values()),
        "classes": list(store.classes.values()),
        "rooms": list(store.rooms.values()),
        "settings": store.settings,
        "validation": store.validate_current(),
        "currentVersion": store.versions[-1].id if store.versions else "VER-001",
        "versions": [
            {
                "id": v.id,
                "versionNumber": v.versionNumber,
                "label": v.label,
                "createdAt": v.createdAt,
                "summary": v.summary,
                "sessionCount": v.sessionCount,
            }
            for v in store.versions
        ],
    }


@app.post("/api/validate")
def run_validation() -> Dict[str, Any]:
    return store.validate_current().model_dump()


@app.post("/api/disruptions/analyze")
async def analyze_disruption(req: InterpretRequest) -> Dict[str, Any]:
    msg = req.message.strip()
    if not msg:
        raise HTTPException(status_code=400, detail="Disruption message cannot be empty.")

    active_day = req.activeDay or store.settings.activeDay
    active_date = req.activeDate or store.settings.activeDate

    parsed = await parse_disruption_message(
        msg,
        list(store.teachers.values()),
        list(store.classes.values()),
        list(store.rooms.values()),
        active_day,
        active_date,
        req.clarificationAnswers,
    )

    if parsed.needsClarification:
        return {
            "needsClarification": True,
            "parsed": parsed.model_dump(),
            "recoveryPlan": None,
        }

    disruption = Disruption(
        id=f"DIS-{uuid.uuid4().hex[:6].upper()}",
        type=parsed.disruptionType,
        description=msg,
        parsed=parsed,
        affectedResource=_affected_resource_label(parsed),
        date=parsed.date or active_date,
        day=parsed.day or active_day,
        startTime=parsed.startTime or store.settings.dayStart,
        endTime=parsed.endTime or store.settings.dayEnd,
        status=DisruptionStatus.SIMULATED if req.simulate else DisruptionStatus.PROPOSED,
        createdAt=_now_iso(),
        isSimulation=req.simulate,
    )

    plan = build_recovery_plan(
        disruption=disruption,
        current_sessions=store.sessions,
        teachers=store.teachers,
        classes=store.classes,
        rooms=store.rooms,
        base_teacher_unavailable=store.teacher_unavailable,
        base_room_unavailable=store.room_unavailable,
        settings=store.settings,
    )

    if plan.validationStatus == "unsolvable" and not req.simulate:
        disruption.status = DisruptionStatus.UNSOLVABLE

    if not req.simulate:
        store.record_disruption_and_plan(disruption, plan)

    return {
        "needsClarification": False,
        "parsed": parsed.model_dump(),
        "recoveryPlan": plan.model_dump(),
    }


@app.post("/api/recoveries/approve")
def approve_recovery(req: ApproveRecoveryRequest) -> Dict[str, Any]:
    try:
        result = store.approve_recovery(req.recoveryId, req.strategyId, req.coordinatorName)
        return {
            "recovery": result["recovery"].model_dump(),
            "version": {
                "id": result["version"].id,
                "versionNumber": result["version"].versionNumber,
                "label": result["version"].label,
                "createdAt": result["version"].createdAt,
                "summary": result["version"].summary,
            },
            "notifications": [n.model_dump() for n in result["notifications"]],
            "validation": result["validation"].model_dump(),
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/recoveries/reject")
def reject_recovery(req: RejectRecoveryRequest) -> Dict[str, Any]:
    try:
        plan = store.reject_recovery(req.recoveryId, req.reason)
        return {"recovery": plan.model_dump()}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/recoveries")
def list_recoveries() -> List[Dict[str, Any]]:
    plans = sorted(store.recoveries.values(), key=lambda p: p.createdAt, reverse=True)
    return [p.model_dump() for p in plans]


@app.post("/api/simulate")
async def run_simulation(req: SimulationRequest) -> Dict[str, Any]:
    prompts = [p.strip() for p in req.prompts if p.strip()]
    if not prompts:
        raise HTTPException(status_code=400, detail="Provide at least one simulated disruption scenario.")

    active_day = req.activeDay or store.settings.activeDay
    active_date = req.activeDate or store.settings.activeDate

    # Completely isolated sandbox copy — NEVER mutates live timetable!
    sim_sessions = [s.model_copy(deep=True) for s in store.sessions]
    sim_t_unavail = copy.deepcopy(store.teacher_unavailable)
    sim_r_unavail = copy.deepcopy(store.room_unavailable)

    steps: List[Dict[str, Any]] = []
    total_affected_ids = set()
    total_affected_classes = set()
    unsolvable_count = 0

    for prompt in prompts:
        parsed = await parse_disruption_message(
            prompt,
            list(store.teachers.values()),
            list(store.classes.values()),
            list(store.rooms.values()),
            active_day,
            active_date,
        )
        if parsed.needsClarification:
            steps.append({
                "prompt": prompt,
                "needsClarification": True,
                "parsed": parsed.model_dump(),
                "plan": None,
            })
            continue

        disruption = Disruption(
            id=f"SIM-{uuid.uuid4().hex[:6].upper()}",
            type=parsed.disruptionType,
            description=prompt,
            parsed=parsed,
            affectedResource=_affected_resource_label(parsed),
            date=parsed.date or active_date,
            day=parsed.day or active_day,
            startTime=parsed.startTime or store.settings.dayStart,
            endTime=parsed.endTime or store.settings.dayEnd,
            status=DisruptionStatus.SIMULATED,
            createdAt=_now_iso(),
            isSimulation=True,
        )

        plan = build_recovery_plan(
            disruption=disruption,
            current_sessions=sim_sessions,
            teachers=store.teachers,
            classes=store.classes,
            rooms=store.rooms,
            base_teacher_unavailable=sim_t_unavail,
            base_room_unavailable=sim_r_unavail,
            settings=store.settings,
        )

        # Layer simulation step sequentially inside sandbox only
        for s in plan.affectedSessions:
            total_affected_ids.add(s.id)
            total_affected_classes.add(s.classId)

        if parsed.disruptionType.value in ("teacher_leave", "teacher_late", "multiple_teachers"):
            for tid in parsed.teacherIds:
                sim_t_unavail.setdefault(tid, []).append({
                    "date": parsed.date or active_date,
                    "day": parsed.day or active_day,
                    "startTime": parsed.startTime or store.settings.dayStart,
                    "endTime": parsed.endTime or store.settings.dayEnd,
                    "reason": "Simulated absence",
                })
        elif parsed.disruptionType.value in ("room_unavailable", "lab_failure"):
            for rid in parsed.roomIds:
                sim_r_unavail.setdefault(rid, []).append({
                    "date": parsed.date or active_date,
                    "day": parsed.day or active_day,
                    "startTime": parsed.startTime or store.settings.dayStart,
                    "endTime": parsed.endTime or store.settings.dayEnd,
                    "reason": "Simulated outage",
                })

        if plan.strategies:
            sim_sessions = [s.model_copy(deep=True) for s in plan.strategies[0].proposedSessions]
        else:
            unsolvable_count += len(plan.unsolvableReasons)

        steps.append({
            "prompt": prompt,
            "needsClarification": False,
            "parsed": parsed.model_dump(),
            "plan": plan.model_dump(),
        })

    affected_students = sum(store.classes[cid].studentCount for cid in total_affected_classes if cid in store.classes)
    return {
        "isSimulation": True,
        "liveTimetableModified": False,
        "summary": {
            "scenariosEvaluated": len(prompts),
            "totalAffectedSessions": len(total_affected_ids),
            "totalAffectedClasses": len(total_affected_classes),
            "totalAffectedStudents": affected_students,
            "unsolvableSessions": unsolvable_count,
            "overallStatus": "Fully Recoverable" if unsolvable_count == 0 else "Resource Shortage Detected",
        },
        "beforeSessions": [s.model_copy(deep=True).model_dump() for s in store.sessions],
        "afterSessions": [s.model_copy(deep=True).model_dump() for s in sim_sessions],
        "steps": steps,
    }


@app.get("/api/resources")
def get_resources() -> Dict[str, Any]:
    return store.get_resource_intelligence()


@app.get("/api/notifications")
def get_notifications() -> List[Dict[str, Any]]:
    return [n.model_dump() for n in store.notifications]


@app.post("/api/notifications/{notification_id}/exported")
def mark_notification_exported(notification_id: str) -> Dict[str, Any]:
    notice = next((n for n in store.notifications if n.id == notification_id), None)
    if not notice:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notice.status = "exported"
    store._save_state()
    return notice.model_dump()


@app.get("/api/history")
def get_history() -> Dict[str, Any]:
    return {
        "auditLog": [a.model_dump() for a in store.audit_log],
        "disruptions": [d.model_dump() for d in store.disruptions],
        "versions": [
            {
                "id": v.id,
                "versionNumber": v.versionNumber,
                "label": v.label,
                "createdAt": v.createdAt,
                "summary": v.summary,
                "sessionCount": v.sessionCount,
                "disruptionId": v.disruptionId,
                "recoveryId": v.recoveryId,
                "isCurrent": i == len(store.versions) - 1,
            }
            for i, v in enumerate(store.versions)
        ],
    }


@app.post("/api/history/undo")
def undo_last() -> Dict[str, Any]:
    try:
        prev = store.undo_last()
        return {
            "restoredVersion": {
                "id": prev.id,
                "versionNumber": prev.versionNumber,
                "label": prev.label,
                "createdAt": prev.createdAt,
                "summary": prev.summary,
            },
            "validation": store.validate_current().model_dump(),
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/history/restore")
def restore_version(req: RestoreVersionRequest) -> Dict[str, Any]:
    try:
        ver = store.restore_version(req.versionId)
        return {
            "restoredVersion": {
                "id": ver.id,
                "versionNumber": ver.versionNumber,
                "label": ver.label,
                "createdAt": ver.createdAt,
                "summary": ver.summary,
            },
            "validation": store.validate_current().model_dump(),
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/settings")
def get_settings() -> Dict[str, Any]:
    return {
        "settings": store.settings.model_dump(),
        "aiMode": "gemini" if os.getenv("GEMINI_API_KEY", "").strip() else "rule_based_offline",
        "geminiModel": os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
    }


@app.put("/api/settings")
def update_settings(new_settings: InstitutionSettings) -> Dict[str, Any]:
    store.settings = new_settings
    store._add_audit(
        action="Settings Updated",
        category="settings",
        summary=f"Updated academic configuration for {new_settings.institutionName}.",
    )
    store._save_state()
    return {"settings": store.settings.model_dump()}


@app.post("/api/reset")
def reset_demo_data() -> Dict[str, Any]:
    store.reset_to_seed()
    return {
        "status": "reset",
        "currentVersion": store.versions[-1].id,
        "validation": store.validate_current().model_dump(),
    }
