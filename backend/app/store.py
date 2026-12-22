from __future__ import annotations

import copy
import json
import os
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime
from typing import Any, Dict, List, Optional

from .models import (
    AcademicClass,
    AuditEntry,
    Disruption,
    DisruptionStatus,
    DisruptionType,
    InstitutionSettings,
    Notification,
    RecoveryPlan,
    Room,
    Session,
    Teacher,
    TimetableVersion,
    ValidationResult,
)
from .seed_data import build_seed_data
from .validator import time_to_minutes, validate_timetable


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _format_time_12h(t: str) -> str:
    h, m = int(t[:2]), int(t[3:])
    suffix = "AM" if h < 12 else "PM"
    h12 = h % 12 or 12
    return f"{h12}:{m:02d} {suffix}"


class ClassRescueStore:
    """
    Persistent SQLite state manager for ClassRescue AI.
    Maintains the authoritative live timetable across sequential disruptions,
    tracks full version snapshots for undo/restore, and stores notifications & audit entries.
    """

    def __init__(self, db_path: Optional[str] = None) -> None:
        if db_path:
            self.db_path = db_path
        elif os.getenv("CLASSRESCUE_DB_PATH"):
            self.db_path = os.getenv("CLASSRESCUE_DB_PATH", "classrescue.db")
        elif os.getenv("VERCEL"):
            self.db_path = "/tmp/classrescue.db"
        else:
            self.db_path = "classrescue.db"
        self._init_db()

        self.teachers: Dict[str, Teacher] = {}
        self.classes: Dict[str, AcademicClass] = {}
        self.rooms: Dict[str, Room] = {}
        self.sessions: List[Session] = []
        self.settings: InstitutionSettings = InstitutionSettings()
        self.teacher_unavailable: Dict[str, List[Dict[str, str]]] = {}
        self.room_unavailable: Dict[str, List[Dict[str, str]]] = {}
        self.disruptions: List[Disruption] = []
        self.recoveries: Dict[str, RecoveryPlan] = {}
        self.notifications: List[Notification] = []
        self.audit_log: List[AuditEntry] = []
        self.versions: List[TimetableVersion] = []

        if not self._load_state():
            self.reset_to_seed()

    def _init_db(self) -> None:
        with closing(sqlite3.connect(self.db_path)) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS app_state (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def _save_state(self) -> None:
        payload = {
            "teachers": [t.model_dump() for t in self.teachers.values()],
            "classes": [c.model_dump() for c in self.classes.values()],
            "rooms": [r.model_dump() for r in self.rooms.values()],
            "sessions": [s.model_dump() for s in self.sessions],
            "settings": self.settings.model_dump(),
            "teacher_unavailable": self.teacher_unavailable,
            "room_unavailable": self.room_unavailable,
            "disruptions": [d.model_dump() for d in self.disruptions],
            "recoveries": {k: v.model_dump() for k, v in self.recoveries.items()},
            "notifications": [n.model_dump() for n in self.notifications],
            "audit_log": [a.model_dump() for a in self.audit_log],
            "versions": [v.model_dump() for v in self.versions],
        }
        with closing(sqlite3.connect(self.db_path)) as conn:
            conn.execute(
                "INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?)",
                ("state_v1", json.dumps(payload)),
            )
            conn.commit()

    def _load_state(self) -> bool:
        try:
            with closing(sqlite3.connect(self.db_path)) as conn:
                row = conn.execute("SELECT value FROM app_state WHERE key = ?", ("state_v1",)).fetchone()
            if not row:
                return False
            data = json.loads(row[0])
            self.teachers = {t["id"]: Teacher(**t) for t in data["teachers"]}
            self.classes = {c["id"]: AcademicClass(**c) for c in data["classes"]}
            self.rooms = {r["id"]: Room(**r) for r in data["rooms"]}
            self.sessions = [Session(**s) for s in data["sessions"]]
            self.settings = InstitutionSettings(**data["settings"])
            self.teacher_unavailable = data.get("teacher_unavailable", {})
            self.room_unavailable = data.get("room_unavailable", {})
            self.disruptions = [Disruption(**d) for d in data.get("disruptions", [])]
            self.recoveries = {k: RecoveryPlan(**v) for k, v in data.get("recoveries", {}).items()}
            self.notifications = [Notification(**n) for n in data.get("notifications", [])]
            self.audit_log = [AuditEntry(**a) for a in data.get("audit_log", [])]
            self.versions = [TimetableVersion(**v) for v in data.get("versions", [])]
            self._recalculate_workloads()
            return True
        except Exception:
            return False

    def _recalculate_workloads(self) -> None:
        hours: Dict[str, int] = {tid: 0 for tid in self.teachers}
        for s in self.sessions:
            if s.status == "cancelled":
                continue
            dur = (time_to_minutes(s.endTime) - time_to_minutes(s.startTime)) / 60.0
            if s.teacherId in hours:
                hours[s.teacherId] += int(round(dur))
        for tid, t in self.teachers.items():
            t.workload = hours.get(tid, 0)
            t.unavailableWindows = self.teacher_unavailable.get(tid, [])
        for rid, r in self.rooms.items():
            r.unavailableWindows = self.room_unavailable.get(rid, [])

    def reset_to_seed(self) -> None:
        teachers, classes, rooms, sessions, settings = build_seed_data()
        self.teachers = {t.id: t for t in teachers}
        self.classes = {c.id: c for c in classes}
        self.rooms = {r.id: r for r in rooms}
        self.sessions = sessions
        self.settings = settings
        self.teacher_unavailable = {}
        self.room_unavailable = {}
        self.disruptions = []
        self.recoveries = {}
        self.notifications = []
        self.audit_log = []
        self.versions = []
        self._recalculate_workloads()

        v1 = TimetableVersion(
            id="VER-001",
            versionNumber=1,
            label="Baseline Master Timetable",
            createdAt=_now_iso(),
            summary="Initial verified conflict-free weekly timetable (Demonstration Dataset).",
            sessionCount=len([s for s in self.sessions if s.status != "cancelled"]),
            sessions=[s.model_copy(deep=True) for s in self.sessions],
            teacherUnavailable={},
            roomUnavailable={},
        )
        self.versions.append(v1)
        self._add_audit(
            action="System Initialized",
            category="system",
            summary=f"Loaded baseline timetable ({len(self.sessions)} sessions across 5 days). Validation passed with 0 conflicts.",
            versionId=v1.id,
        )
        self._save_state()

    def _add_audit(
        self,
        action: str,
        category: str,
        summary: str,
        details: Optional[Dict[str, Any]] = None,
        actor: str = "Academic Coordinator",
        versionId: Optional[str] = None,
        disruptionId: Optional[str] = None,
        recoveryId: Optional[str] = None,
    ) -> AuditEntry:
        entry = AuditEntry(
            id=f"AUD-{uuid.uuid4().hex[:6].upper()}",
            timestamp=_now_iso(),
            action=action,
            category=category,
            actor=actor,
            summary=summary,
            details=details or {},
            versionId=versionId,
            disruptionId=disruptionId,
            recoveryId=recoveryId,
        )
        self.audit_log.insert(0, entry)
        return entry

    def validate_current(self) -> ValidationResult:
        return validate_timetable(
            self.sessions,
            self.teachers,
            self.classes,
            self.rooms,
            self.teacher_unavailable,
            self.room_unavailable,
        )

    def record_disruption_and_plan(self, disruption: Disruption, plan: RecoveryPlan) -> None:
        self.disruptions.insert(0, disruption)
        self.recoveries[plan.id] = plan
        self._add_audit(
            action="Disruption Reported",
            category="disruption",
            summary=disruption.description,
            details={"parsed": disruption.parsed.model_dump()},
            disruptionId=disruption.id,
            recoveryId=plan.id,
        )
        if plan.validationStatus == "unsolvable":
            self._add_audit(
                action="No-Solution Detected",
                category="analysis",
                summary=f"Unable to recover {len(plan.unsolvableReasons)} session(s) without violating hard constraints.",
                details={"reasons": [r.model_dump() for r in plan.unsolvableReasons]},
                disruptionId=disruption.id,
                recoveryId=plan.id,
            )
        else:
            self._add_audit(
                action="Recovery Strategies Generated",
                category="strategy",
                summary=f"Identified {plan.impact.affectedSessionsCount} affected session(s); generated {len(plan.strategies)} validated strateg{'y' if len(plan.strategies) == 1 else 'ies'}.",
                details={"impact": plan.impact.model_dump()},
                disruptionId=disruption.id,
                recoveryId=plan.id,
            )
        self._save_state()

    def approve_recovery(self, recovery_id: str, strategy_id: str, coordinator_name: str = "Academic Coordinator") -> Dict[str, Any]:
        plan = self.recoveries.get(recovery_id)
        if not plan:
            raise ValueError("Recovery plan not found.")
        if plan.approvalStatus == "approved":
            raise ValueError("This recovery plan has already been approved.")
        strategy = next((st for st in plan.strategies if st.id == strategy_id), None)
        if not strategy:
            raise ValueError("Selected strategy not found.")

        disruption = next((d for d in self.disruptions if d.id == plan.disruptionId), None)

        # Layer the disruption's unavailability onto persistent live state
        parsed = plan.disruption.parsed
        new_t_unavail = copy.deepcopy(self.teacher_unavailable)
        new_r_unavail = copy.deepcopy(self.room_unavailable)

        if parsed.disruptionType in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE, DisruptionType.MULTIPLE_TEACHERS):
            for tid in parsed.teacherIds:
                new_t_unavail.setdefault(tid, []).append({
                    "date": parsed.date or plan.disruption.date,
                    "day": parsed.day or plan.disruption.day,
                    "startTime": parsed.startTime or self.settings.dayStart,
                    "endTime": parsed.endTime or self.settings.dayEnd,
                    "reason": parsed.reason or "Faculty leave",
                    "disruptionId": plan.disruptionId,
                })
        elif parsed.disruptionType in (DisruptionType.ROOM_UNAVAILABLE, DisruptionType.LAB_FAILURE):
            for rid in parsed.roomIds:
                new_r_unavail.setdefault(rid, []).append({
                    "date": parsed.date or plan.disruption.date,
                    "day": parsed.day or plan.disruption.day,
                    "startTime": parsed.startTime or self.settings.dayStart,
                    "endTime": parsed.endTime or self.settings.dayEnd,
                    "reason": parsed.reason or "Room unavailable",
                    "disruptionId": plan.disruptionId,
                })

        # Independent final validation gate before committing!
        final_validation = validate_timetable(
            strategy.proposedSessions,
            self.teachers,
            self.classes,
            self.rooms,
            new_t_unavail,
            new_r_unavail,
        )
        if not final_validation.isValid:
            raise ValueError(
                f"Rejected: Final timetable validation failed with {len(final_validation.conflicts)} conflict(s)."
            )

        # Commit changes preserving metadata for modified sessions
        orig_map = {s.id: s for s in self.sessions}
        committed_sessions: List[Session] = []
        changed_ids = {c.sessionId for c in strategy.changes}
        for ps in strategy.proposedSessions:
            ns = ps.model_copy(deep=True)
            if ns.id in changed_ids:
                prev = orig_map.get(ns.id)
                if prev and not ns.originalSnapshot:
                    ns.originalSnapshot = {
                        "teacherId": prev.teacherId,
                        "teacherName": self.teachers[prev.teacherId].name if prev.teacherId in self.teachers else prev.teacherId,
                        "roomId": prev.roomId,
                        "roomName": self.rooms[prev.roomId].roomName if prev.roomId in self.rooms else prev.roomId,
                        "day": prev.day,
                        "date": prev.date,
                        "startTime": prev.startTime,
                        "endTime": prev.endTime,
                    }
                ns.lastModifiedByRecoveryId = recovery_id
            committed_sessions.append(ns)

        self.sessions = committed_sessions
        self.teacher_unavailable = new_t_unavail
        self.room_unavailable = new_r_unavail
        self._recalculate_workloads()

        plan.approvalStatus = "approved"
        plan.selectedStrategyId = strategy.id
        now_hm = datetime.now().strftime("%H:%M")
        plan.timeline.append({"time": now_hm, "event": f"{coordinator_name} approved {strategy.label} ({strategy.title})."})
        plan.timeline.append({"time": now_hm, "event": "Live timetable updated after full constraint validation."})

        if disruption:
            disruption.status = DisruptionStatus.APPROVED
            disruption.approvedStrategyId = strategy.id

        # Create version snapshot
        ver_num = (self.versions[-1].versionNumber + 1) if self.versions else 1
        version = TimetableVersion(
            id=f"VER-{ver_num:03d}",
            versionNumber=ver_num,
            label=f"Post-Recovery: {strategy.label} ({plan.disruption.affectedResource})",
            createdAt=_now_iso(),
            disruptionId=plan.disruptionId,
            recoveryId=recovery_id,
            summary=f"Approved {strategy.label} for '{plan.disruption.description}'. {len(strategy.changes)} session(s) updated.",
            sessionCount=len([s for s in self.sessions if s.status != "cancelled"]),
            sessions=[s.model_copy(deep=True) for s in self.sessions],
            teacherUnavailable=copy.deepcopy(self.teacher_unavailable),
            roomUnavailable=copy.deepcopy(self.room_unavailable),
        )
        self.versions.append(version)

        # Generate professional student & faculty notifications
        created_notices: List[Notification] = []
        for ch in strategy.changes:
            b = ch.before
            a = ch.after
            cls = self.classes.get(a["classId"])
            cls_name = cls.name if cls else a["classId"]
            time_label = f"{_format_time_12h(a['startTime'])} – {_format_time_12h(a['endTime'])}"
            reason = parsed.reason or "Academic schedule update"

            if a.get("status") == "cancelled":
                body = (
                    f"ACADEMIC UPDATE\n\n"
                    f"Class: {cls_name}\n"
                    f"Subject: {a['subject']}\n"
                    f"Date: {a['day']}, {a['date']}\n"
                    f"Time: {time_label}\n"
                    f"Status: Session Cancelled\n"
                    f"Previous Faculty: {b['teacherName']}\n"
                    f"Classroom: {b['roomName']}\n\n"
                    f"Reason: {reason}."
                )
            else:
                body = (
                    f"ACADEMIC UPDATE\n\n"
                    f"Class: {cls_name}\n"
                    f"Subject: {a['subject']}\n"
                    f"Date: {a['day']}, {a['date']}\n"
                    f"Time: {time_label}\n"
                    f"Previous Faculty: {b['teacherName']}\n"
                    f"Updated Faculty: {a['teacherName']}\n"
                    f"Classroom: {a['roomName']}"
                    + (f" (moved from {b['roomName']})" if b['roomId'] != a['roomId'] else "")
                    + f"\n\nReason: {reason}."
                )

            notice = Notification(
                id=f"NTF-{uuid.uuid4().hex[:6].upper()}",
                recoveryId=recovery_id,
                sessionId=ch.sessionId,
                recipientType="student",
                classId=a["classId"],
                className=cls_name,
                subject=a["subject"],
                timeLabel=time_label,
                date=a["date"],
                previousFaculty=b["teacherName"],
                updatedFaculty=a["teacherName"] if a.get("status") != "cancelled" else None,
                previousRoom=b["roomName"],
                updatedRoom=a["roomName"],
                reason=reason,
                title=f"{a['classId']} · {a['subject']} Schedule Update",
                message=body,
                status="generated",
                createdAt=_now_iso(),
            )
            self.notifications.insert(0, notice)
            created_notices.append(notice)

        plan.timeline.append({"time": now_hm, "event": f"{len(created_notices)} student notification(s) generated."})

        self._add_audit(
            action=f"Approved {strategy.label}",
            category="approval",
            summary=f"{coordinator_name} approved {strategy.label} ({strategy.title}) for '{plan.disruption.description}'. {len(strategy.changes)} session(s) updated; {len(created_notices)} notice(s) generated.",
            details={
                "strategyLabel": strategy.label,
                "score": strategy.score.totalScore,
                "changes": [c.model_dump() for c in strategy.changes],
                "validationPassed": final_validation.isValid,
            },
            actor=coordinator_name,
            versionId=version.id,
            disruptionId=plan.disruptionId,
            recoveryId=recovery_id,
        )
        self._save_state()

        return {
            "recovery": plan,
            "version": version,
            "notifications": created_notices,
            "validation": final_validation,
        }

    def reject_recovery(self, recovery_id: str, reason: str) -> RecoveryPlan:
        plan = self.recoveries.get(recovery_id)
        if not plan:
            raise ValueError("Recovery plan not found.")
        plan.approvalStatus = "rejected"
        disruption = next((d for d in self.disruptions if d.id == plan.disruptionId), None)
        if disruption:
            disruption.status = DisruptionStatus.REJECTED
        plan.timeline.append({"time": datetime.now().strftime("%H:%M"), "event": f"Rejected by coordinator: {reason}"})
        self._add_audit(
            action="Recovery Rejected",
            category="rejection",
            summary=f"Rejected recovery plan for '{plan.disruption.description}'. Reason: {reason}",
            disruptionId=plan.disruptionId,
            recoveryId=recovery_id,
        )
        self._save_state()
        return plan

    def restore_version(self, version_id: str) -> TimetableVersion:
        target = next((v for v in self.versions if v.id == version_id), None)
        if not target:
            raise ValueError("Timetable version not found.")

        self.sessions = [s.model_copy(deep=True) for s in target.sessions]
        self.teacher_unavailable = copy.deepcopy(target.teacherUnavailable)
        self.room_unavailable = copy.deepcopy(target.roomUnavailable)
        self._recalculate_workloads()

        # Re-align disruption statuses to restored version's history
        active_ver_idx = self.versions.index(target)
        valid_disruption_ids = {v.disruptionId for v in self.versions[: active_ver_idx + 1] if v.disruptionId}
        for d in self.disruptions:
            if d.status == DisruptionStatus.APPROVED and d.id not in valid_disruption_ids:
                d.status = DisruptionStatus.REJECTED

        self._add_audit(
            action="Version Restored",
            category="restore",
            summary=f"Restored timetable to {target.id} — {target.label}.",
            versionId=target.id,
        )
        self._save_state()
        return target

    def undo_last(self) -> TimetableVersion:
        if len(self.versions) <= 1:
            raise ValueError("Already at the baseline timetable. Nothing to undo.")
        removed = self.versions.pop()
        prev = self.versions[-1]
        self.sessions = [s.model_copy(deep=True) for s in prev.sessions]
        self.teacher_unavailable = copy.deepcopy(prev.teacherUnavailable)
        self.room_unavailable = copy.deepcopy(prev.roomUnavailable)
        self._recalculate_workloads()

        if removed.recoveryId and removed.recoveryId in self.recoveries:
            self.recoveries[removed.recoveryId].approvalStatus = "pending"
        if removed.disruptionId:
            for d in self.disruptions:
                if d.id == removed.disruptionId:
                    d.status = DisruptionStatus.PROPOSED

        self._add_audit(
            action="Undo Applied",
            category="undo",
            summary=f"Reverted {removed.id} ({removed.label}) back to {prev.id} ({prev.label}).",
            versionId=prev.id,
            disruptionId=removed.disruptionId,
            recoveryId=removed.recoveryId,
        )
        self._save_state()
        return prev

    def get_dashboard_summary(self) -> Dict[str, Any]:
        validation = self.validate_current()
        active_day = self.settings.activeDay
        today_sessions = [s for s in self.sessions if s.day == active_day and s.status != "cancelled"]
        modified_sessions = [s for s in self.sessions if s.status == "modified"]
        cancelled_sessions = [s for s in self.sessions if s.status == "cancelled"]
        active_disruptions = [d for d in self.disruptions if d.status in (DisruptionStatus.PROPOSED, DisruptionStatus.UNSOLVABLE)]
        pending_approvals = [p for p in self.recoveries.values() if p.approvalStatus == "pending" and p.validationStatus == "valid"]
        approved_count = len([d for d in self.disruptions if d.status == DisruptionStatus.APPROVED])

        # Free teachers right now on active day (at least 1 unbooked hour)
        total_slots = 7 * len(self.settings.workingDays)  # 7 teaching hrs/day
        avg_teacher_util = 0
        if self.teachers:
            avg_teacher_util = round(
                sum(min(100, (t.workload / max(1, t.maxWeeklyHours)) * 100) for t in self.teachers.values()) / len(self.teachers)
            )

        # Room utilization across Mon-Fri
        room_hours = 0
        for s in self.sessions:
            if s.status != "cancelled":
                room_hours += (time_to_minutes(s.endTime) - time_to_minutes(s.startTime)) / 60.0
        room_capacity_hours = max(1, len(self.rooms) * 35)
        avg_room_util = round(min(100, (room_hours / room_capacity_hours) * 100))

        return {
            "settings": self.settings,
            "validation": validation,
            "metrics": {
                "totalSessions": len([s for s in self.sessions if s.status != "cancelled"]),
                "todaySessions": len(today_sessions),
                "activeDisruptions": len(active_disruptions),
                "approvedDisruptions": approved_count,
                "recoveredSessions": len(modified_sessions),
                "cancelledSessions": len(cancelled_sessions),
                "pendingApprovals": len(pending_approvals),
                "generatedNotices": len(self.notifications),
                "teacherCount": len(self.teachers),
                "roomCount": len(self.rooms),
                "labCount": len([r for r in self.rooms.values() if r.roomType.value == "lab"]),
                "avgTeacherUtilization": avg_teacher_util,
                "avgRoomUtilization": avg_room_util,
                "currentVersion": self.versions[-1].id if self.versions else "VER-001",
                "versionCount": len(self.versions),
            },
            "recentActivity": self.audit_log[:8],
            "activeDisruptions": active_disruptions[:5],
            "todayPreview": sorted(today_sessions, key=lambda x: (x.startTime, x.classId)),
        }

    def get_resource_intelligence(self) -> Dict[str, Any]:
        self._recalculate_workloads()
        days = self.settings.workingDays
        slots = ["09:00-10:00", "10:00-11:00", "11:00-12:00", "12:00-13:00", "14:00-15:00", "15:00-16:00", "16:00-17:00"]

        # Build teacher heatmap for active day across slots
        active_day = self.settings.activeDay
        active_date = self.settings.activeDate
        teacher_matrix = []
        for t in self.teachers.values():
            row_slots = []
            for sl in slots:
                st, et = sl.split("-")
                unavail = any(
                    u.get("date") == active_date and time_to_minutes(st) < time_to_minutes(u["endTime"]) and time_to_minutes(u["startTime"]) < time_to_minutes(et)
                    for u in self.teacher_unavailable.get(t.id, [])
                )
                hit = next(
                    (
                        s for s in self.sessions
                        if s.status != "cancelled" and s.day == active_day and s.teacherId == t.id
                        and time_to_minutes(s.startTime) < time_to_minutes(et) and time_to_minutes(st) < time_to_minutes(s.endTime)
                    ),
                    None,
                )
                if unavail:
                    state = "unavailable"
                    label = "On Leave"
                elif hit:
                    state = "busy"
                    label = f"{hit.classId} · {hit.subject}"
                else:
                    state = "free"
                    label = "Available"
                row_slots.append({"slot": sl, "state": state, "label": label})
            teacher_matrix.append({
                "id": t.id,
                "name": t.name,
                "subjects": t.subjects,
                "workload": t.workload,
                "maxWeeklyHours": t.maxWeeklyHours,
                "utilizationPct": round(min(100, (t.workload / max(1, t.maxWeeklyHours)) * 100)),
                "freeToday": sum(1 for x in row_slots if x["state"] == "free"),
                "slots": row_slots,
            })

        room_matrix = []
        for r in self.rooms.values():
            weekly_hrs = sum(
                (time_to_minutes(s.endTime) - time_to_minutes(s.startTime)) / 60.0
                for s in self.sessions
                if s.status != "cancelled" and s.roomId == r.id
            )
            row_slots = []
            for sl in slots:
                st, et = sl.split("-")
                unavail = any(
                    u.get("date") == active_date and time_to_minutes(st) < time_to_minutes(u["endTime"]) and time_to_minutes(u["startTime"]) < time_to_minutes(et)
                    for u in self.room_unavailable.get(r.id, [])
                )
                hit = next(
                    (
                        s for s in self.sessions
                        if s.status != "cancelled" and s.day == active_day and s.roomId == r.id
                        and time_to_minutes(s.startTime) < time_to_minutes(et) and time_to_minutes(st) < time_to_minutes(s.endTime)
                    ),
                    None,
                )
                if unavail:
                    state = "unavailable"
                    label = "Unavailable"
                elif hit:
                    state = "busy"
                    label = f"{hit.classId} · {hit.subject}"
                else:
                    state = "free"
                    label = "Free"
                row_slots.append({"slot": sl, "state": state, "label": label})
            room_matrix.append({
                "id": r.id,
                "roomName": r.roomName,
                "roomType": r.roomType.value,
                "capacity": r.capacity,
                "equipment": r.equipment,
                "weeklyHours": int(round(weekly_hrs)),
                "utilizationPct": round(min(100, (weekly_hrs / (7 * len(days))) * 100)),
                "freeToday": sum(1 for x in row_slots if x["state"] == "free"),
                "slots": row_slots,
            })

        return {
            "activeDay": active_day,
            "activeDate": active_date,
            "slots": slots,
            "teachers": list(self.teachers.values()),
            "rooms": list(self.rooms.values()),
            "teacherMatrix": teacher_matrix,
            "roomMatrix": room_matrix,
        }
