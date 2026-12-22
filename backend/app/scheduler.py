from __future__ import annotations

import copy
import uuid
from datetime import datetime
from typing import Dict, List, Optional, Tuple

from .models import (
    AcademicClass,
    Disruption,
    DisruptionStatus,
    DisruptionType,
    ImpactAnalysis,
    InstitutionSettings,
    ParsedDisruption,
    RecoveryPlan,
    RecoveryStrategy,
    Room,
    RoomType,
    ScoreBreakdown,
    Session,
    SessionChange,
    SessionType,
    StrategyType,
    Teacher,
    UnsolvableReason,
)
from .seed_data import DAY_DATES
from .validator import (
    intervals_overlap,
    is_room_available,
    is_teacher_available,
    room_compatible_with_session,
    teacher_can_teach,
    time_to_minutes,
    validate_timetable,
)


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _now_hm() -> str:
    return datetime.now().strftime("%H:%M")


def _compute_weekly_hours(sessions: List[Session]) -> Dict[str, int]:
    hours: Dict[str, int] = {}
    for s in sessions:
        if s.status == "cancelled":
            continue
        dur = (time_to_minutes(s.endTime) - time_to_minutes(s.startTime)) / 60.0
        hours[s.teacherId] = hours.get(s.teacherId, 0) + int(round(dur))
    return hours


def _candidate_time_slots(session: Session, settings: InstitutionSettings, prefer_same_day: bool = True) -> List[Tuple[str, str, str, str]]:
    """Return feasible (day, date, startTime, endTime) slots matching session duration without crossing lunch."""
    dur = time_to_minutes(session.endTime) - time_to_minutes(session.startTime)
    day_start = time_to_minutes(settings.dayStart)
    day_end = time_to_minutes(settings.dayEnd)
    lunch_start = time_to_minutes(settings.lunchStart)
    lunch_end = time_to_minutes(settings.lunchEnd)

    ordered_days = [session.day] + [d for d in settings.workingDays if d != session.day] if prefer_same_day else list(settings.workingDays)
    slots: List[Tuple[str, str, str, str]] = []
    for day in ordered_days:
        date = DAY_DATES.get(day, session.date)
        t = day_start
        while t + dur <= day_end:
            te = t + dur
            # Skip slots crossing lunch
            if not (t < lunch_end and lunch_start < te):
                st_str = f"{t // 60:02d}:{t % 60:02d}"
                et_str = f"{te // 60:02d}:{te % 60:02d}"
                # Skip original exact slot
                if not (day == session.day and st_str == session.startTime and et_str == session.endTime):
                    slots.append((day, date, st_str, et_str))
            t += 60
    return slots


def identify_affected_sessions(
    sessions: List[Session],
    parsed: ParsedDisruption,
) -> List[Session]:
    """Deterministically find all active sessions impacted by the parsed disruption."""
    affected: List[Session] = []
    for s in sessions:
        if s.status == "cancelled":
            continue
        if parsed.date and s.date != parsed.date:
            continue
        if parsed.startTime and parsed.endTime:
            if not intervals_overlap(s.startTime, s.endTime, parsed.startTime, parsed.endTime):
                continue

        dtype = parsed.disruptionType
        if dtype in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE, DisruptionType.MULTIPLE_TEACHERS):
            if s.teacherId in parsed.teacherIds:
                if not parsed.classIds or s.classId in parsed.classIds:
                    affected.append(s)
        elif dtype in (DisruptionType.ROOM_UNAVAILABLE, DisruptionType.LAB_FAILURE):
            if s.roomId in parsed.roomIds:
                affected.append(s)
        elif dtype == DisruptionType.CLASS_CANCEL:
            match_class = (not parsed.classIds) or (s.classId in parsed.classIds)
            match_subj = (not parsed.subject) or (parsed.subject.lower() in s.subject.lower())
            if match_class and match_subj and (parsed.classIds or parsed.subject):
                affected.append(s)
        elif dtype == DisruptionType.MOVE_SESSION:
            match_subj = (not parsed.subject) or (parsed.subject.lower() in s.subject.lower())
            match_room = (not parsed.roomIds) or (s.roomId in parsed.roomIds)
            match_class = (not parsed.classIds) or (s.classId in parsed.classIds)
            if match_subj and match_room and match_class and (parsed.subject or parsed.roomIds or parsed.classIds):
                affected.append(s)
    return sorted(affected, key=lambda x: (x.date, x.startTime, x.classId))


def _compute_impact(
    affected: List[Session],
    classes: Dict[str, AcademicClass],
    status: str,
) -> ImpactAnalysis:
    c_ids = sorted({s.classId for s in affected})
    t_ids = sorted({s.teacherId for s in affected})
    r_ids = sorted({s.roomId for s in affected})
    # Count distinct students across impacted classes
    students = sum(classes[cid].studentCount for cid in c_ids if cid in classes)
    return ImpactAnalysis(
        affectedSessionsCount=len(affected),
        affectedClassesCount=len(c_ids),
        affectedClassIds=c_ids,
        affectedTeachersCount=len(t_ids),
        affectedTeacherIds=t_ids,
        affectedRoomsCount=len(r_ids),
        affectedRoomIds=r_ids,
        affectedStudents=students,
        sessionsRequiringRescheduling=len(affected),
        recoveryStatus=status,
    )


def _find_free_teachers(
    session: Session,
    all_sessions: List[Session],
    teachers: Dict[str, Teacher],
    teacher_unavailable: Dict[str, List[Dict[str, str]]],
    day: str,
    date: str,
    start_time: str,
    end_time: str,
    exclude_session_ids: Optional[set] = None,
    prefer_different_from: Optional[set] = None,
) -> List[Teacher]:
    """Return all qualified, available, non-overlapping teachers sorted by lowest workload."""
    exclude_session_ids = exclude_session_ids or set()
    prefer_different_from = prefer_different_from or set()
    workload = _compute_weekly_hours(all_sessions)
    candidates: List[Teacher] = []

    for t in teachers.values():
        if t.id in prefer_different_from:
            continue
        if not teacher_can_teach(t, session.subject):
            continue
        avail_ok, _ = is_teacher_available(t, day, date, start_time, end_time, teacher_unavailable.get(t.id))
        if not avail_ok:
            continue
        busy = any(
            s.status != "cancelled"
            and s.id not in exclude_session_ids
            and s.date == date
            and s.teacherId == t.id
            and intervals_overlap(s.startTime, s.endTime, start_time, end_time)
            for s in all_sessions
        )
        if not busy:
            candidates.append(t)

    candidates.sort(key=lambda t: (workload.get(t.id, 0), t.id))
    return candidates


def _find_free_rooms(
    session: Session,
    all_sessions: List[Session],
    rooms: Dict[str, Room],
    classes: Dict[str, AcademicClass],
    room_unavailable: Dict[str, List[Dict[str, str]]],
    day: str,
    date: str,
    start_time: str,
    end_time: str,
    exclude_session_ids: Optional[set] = None,
    exclude_room_ids: Optional[set] = None,
) -> List[Room]:
    """Return all compatible, available, non-overlapping rooms sorted by best capacity fit."""
    exclude_session_ids = exclude_session_ids or set()
    exclude_room_ids = exclude_room_ids or set()
    cls = classes[session.classId]
    candidates: List[Room] = []

    for r in rooms.values():
        if r.id in exclude_room_ids:
            continue
        compat_ok, _ = room_compatible_with_session(r, session, cls)
        if not compat_ok:
            continue
        avail_ok, _ = is_room_available(r, day, date, start_time, end_time, room_unavailable.get(r.id))
        if not avail_ok:
            continue
        busy = any(
            s.status != "cancelled"
            and s.id not in exclude_session_ids
            and s.date == date
            and s.roomId == r.id
            and intervals_overlap(s.startTime, s.endTime, start_time, end_time)
            for s in all_sessions
        )
        if not busy:
            candidates.append(r)

    candidates.sort(key=lambda r: (r.capacity - cls.studentCount, r.id))
    return candidates


def _is_class_free(
    class_id: str,
    all_sessions: List[Session],
    date: str,
    start_time: str,
    end_time: str,
    exclude_session_ids: Optional[set] = None,
) -> bool:
    exclude_session_ids = exclude_session_ids or set()
    return not any(
        s.status != "cancelled"
        and s.id not in exclude_session_ids
        and s.date == date
        and s.classId == class_id
        and intervals_overlap(s.startTime, s.endTime, start_time, end_time)
        for s in all_sessions
    )


def _snapshot_session(s: Session, teachers: Dict[str, Teacher], rooms: Dict[str, Room]) -> Dict[str, str]:
    return {
        "sessionId": s.id,
        "classId": s.classId,
        "subject": s.subject,
        "teacherId": s.teacherId,
        "teacherName": teachers[s.teacherId].name if s.teacherId in teachers else s.teacherId,
        "roomId": s.roomId,
        "roomName": rooms[s.roomId].roomName if s.roomId in rooms else s.roomId,
        "day": s.day,
        "date": s.date,
        "startTime": s.startTime,
        "endTime": s.endTime,
        "status": s.status,
    }


def _diagnose_unsolvable(
    session: Session,
    all_sessions: List[Session],
    teachers: Dict[str, Teacher],
    classes: Dict[str, AcademicClass],
    rooms: Dict[str, Room],
    teacher_unavailable: Dict[str, List[Dict[str, str]]],
    room_unavailable: Dict[str, List[Dict[str, str]]],
    dtype: DisruptionType,
) -> UnsolvableReason:
    cls = classes[session.classId]
    details: List[str] = []

    if dtype in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE, DisruptionType.MULTIPLE_TEACHERS):
        qualified = [t for t in teachers.values() if teacher_can_teach(t, session.subject)]
        for t in qualified:
            ok, msg = is_teacher_available(t, session.day, session.date, session.startTime, session.endTime, teacher_unavailable.get(t.id))
            if not ok:
                details.append(msg or f"{t.name} is unavailable.")
            else:
                overlapping = [
                    s for s in all_sessions
                    if s.status != "cancelled" and s.id != session.id and s.date == session.date
                    and s.teacherId == t.id and intervals_overlap(s.startTime, s.endTime, session.startTime, session.endTime)
                ]
                if overlapping:
                    details.append(f"{t.name} is already teaching {overlapping[0].classId} ({overlapping[0].subject}) at {overlapping[0].startTime}–{overlapping[0].endTime}.")
        if len(qualified) == 1:
            missing = "Qualified Substitute Faculty"
            reason = f"Unable to recover {cls.name} {session.subject} at {session.startTime}–{session.endTime} because {qualified[0].name} is the only qualified faculty and is unavailable."
        else:
            missing = "Available Qualified Faculty"
            reason = f"Unable to recover {cls.name} {session.subject} at {session.startTime}–{session.endTime} because all {len(qualified)} qualified teachers are unavailable or already teaching."
        return UnsolvableReason(
            sessionId=session.id,
            classId=session.classId,
            className=cls.name,
            subject=session.subject,
            day=session.day,
            date=session.date,
            startTime=session.startTime,
            endTime=session.endTime,
            missingResource=missing,
            reason=reason,
            details=details,
        )

    # Room / lab failure diagnostic
    compat_rooms = [r for r in rooms.values() if room_compatible_with_session(r, session, cls)[0]]
    for r in compat_rooms:
        ok, msg = is_room_available(r, session.day, session.date, session.startTime, session.endTime, room_unavailable.get(r.id))
        if not ok:
            details.append(msg or f"{r.roomName} is unavailable.")
        else:
            overlapping = [
                s for s in all_sessions
                if s.status != "cancelled" and s.id != session.id and s.date == session.date
                and s.roomId == r.id and intervals_overlap(s.startTime, s.endTime, session.startTime, session.endTime)
            ]
            if overlapping:
                details.append(f"{r.roomName} is occupied by {overlapping[0].classId} ({overlapping[0].subject}) at {overlapping[0].startTime}–{overlapping[0].endTime}.")
    missing = "Compatible Laboratory" if session.sessionType == SessionType.LAB else "Compatible Classroom"
    reason = f"Unable to recover {cls.name} {session.subject} at {session.startTime}–{session.endTime} because no compatible {missing.lower()} is available without causing a clash."
    return UnsolvableReason(
        sessionId=session.id,
        classId=session.classId,
        className=cls.name,
        subject=session.subject,
        day=session.day,
        date=session.date,
        startTime=session.startTime,
        endTime=session.endTime,
        missingResource=missing,
        reason=reason,
        details=details,
    )


def _score_strategy(
    changes: List[SessionChange],
    affected_count: int,
    strategy_type: StrategyType,
    teachers: Dict[str, Teacher],
    rooms: Dict[str, Room],
    classes: Dict[str, AcademicClass],
    same_day_reschedules: int,
    next_day_reschedules: int,
) -> ScoreBreakdown:
    # Deterministic transparent scoring rubric (weights sum to 100)
    # 1. Minimal changes (25 pts)
    extra_moves = max(0, len(changes) - affected_count)
    minimal_pts = max(10, 25 - extra_moves * 5)
    if strategy_type == StrategyType.CANCEL_SESSION:
        minimal_pts = 8

    # 2. Teacher suitability (25 pts)
    teacher_pts = 25 if strategy_type != StrategyType.CANCEL_SESSION else 0

    # 3. Classroom compatibility (20 pts)
    room_pts = 20 if strategy_type != StrategyType.CANCEL_SESSION else 0

    # 4. Student convenience (20 pts) — penalize slot shifts & cancellations
    if strategy_type == StrategyType.CANCEL_SESSION:
        conv_pts = 4
    else:
        conv_pts = max(4, 20 - same_day_reschedules * 4 - next_day_reschedules * 8)

    # 5. Resource availability margin (10 pts)
    avail_pts = 10 if strategy_type in (StrategyType.REPLACE_TEACHER, StrategyType.REASSIGN_ROOM) else 8

    total = min(100, max(0, minimal_pts + teacher_pts + room_pts + conv_pts + avail_pts))
    reasoning = [
        f"Minimal Changes ({minimal_pts}/25): Modifies {len(changes)} session(s) directly impacted by the disruption.",
        f"Teacher Suitability ({teacher_pts}/25): Every assigned faculty member matches subject qualification and availability.",
        f"Classroom Compatibility ({room_pts}/20): Lab/lecture type, seating capacity, and equipment requirements verified.",
        f"Student Convenience ({conv_pts}/20): " + (
            "Original time slots preserved with zero rescheduling."
            if same_day_reschedules == 0 and next_day_reschedules == 0 and strategy_type != StrategyType.CANCEL_SESSION
            else f"{same_day_reschedules} same-day move(s), {next_day_reschedules} cross-day move(s)."
        ),
        f"Resource Availability ({avail_pts}/10): Balanced workload and spare room utilization maintained.",
    ]
    return ScoreBreakdown(
        totalScore=total,
        minimalChangesScore=minimal_pts,
        teacherSuitabilityScore=teacher_pts,
        classroomCompatibilityScore=room_pts,
        studentConvenienceScore=conv_pts,
        resourceAvailabilityScore=avail_pts,
        reasoning=reasoning,
    )


def _backtrack_assign_teachers(
    idx: int,
    affected: List[Session],
    working_sessions: List[Session],
    teachers: Dict[str, Teacher],
    teacher_unavailable: Dict[str, List[Dict[str, str]]],
    excluded_teacher_ids: set,
    alt_rank: int = 0,
    assignments: Optional[Dict[str, Teacher]] = None,
) -> Optional[Dict[str, Teacher]]:
    """Backtracking constraint-satisfaction solver to assign qualified free teachers simultaneously."""
    if assignments is None:
        assignments = {}
    if idx == len(affected):
        return assignments

    s = affected[idx]
    cands = _find_free_teachers(
        s,
        working_sessions,
        teachers,
        teacher_unavailable,
        s.day,
        s.date,
        s.startTime,
        s.endTime,
        exclude_session_ids={s.id},
        prefer_different_from=excluded_teacher_ids,
    )
    if not cands:
        return None

    # For alternative strategy generation (alt_rank > 0), rotate candidate ordering
    if alt_rank > 0 and len(cands) > 1:
        shift = alt_rank % len(cands)
        cands = cands[shift:] + cands[:shift]

    original_tid = s.teacherId
    for cand in cands:
        s.teacherId = cand.id
        assignments[s.id] = cand
        res = _backtrack_assign_teachers(
            idx + 1, affected, working_sessions, teachers, teacher_unavailable,
            excluded_teacher_ids, alt_rank, assignments
        )
        if res is not None:
            s.teacherId = original_tid
            return res
        del assignments[s.id]

    s.teacherId = original_tid
    return None


def _backtrack_assign_rooms(
    idx: int,
    affected: List[Session],
    working_sessions: List[Session],
    rooms: Dict[str, Room],
    classes: Dict[str, AcademicClass],
    room_unavailable: Dict[str, List[Dict[str, str]]],
    excluded_room_ids: set,
    alt_rank: int = 0,
    assignments: Optional[Dict[str, Room]] = None,
) -> Optional[Dict[str, Room]]:
    """Backtracking constraint-satisfaction solver to reassign compatible free rooms/labs."""
    if assignments is None:
        assignments = {}
    if idx == len(affected):
        return assignments

    s = affected[idx]
    cands = _find_free_rooms(
        s,
        working_sessions,
        rooms,
        classes,
        room_unavailable,
        s.day,
        s.date,
        s.startTime,
        s.endTime,
        exclude_session_ids={s.id},
        exclude_room_ids=excluded_room_ids,
    )
    if not cands:
        return None

    if alt_rank > 0 and len(cands) > 1:
        shift = alt_rank % len(cands)
        cands = cands[shift:] + cands[:shift]

    original_rid = s.roomId
    for cand in cands:
        s.roomId = cand.id
        assignments[s.id] = cand
        res = _backtrack_assign_rooms(
            idx + 1, affected, working_sessions, rooms, classes, room_unavailable,
            excluded_room_ids, alt_rank, assignments
        )
        if res is not None:
            s.roomId = original_rid
            return res
        del assignments[s.id]

    s.roomId = original_rid
    return None


def _apply_slot_reschedule_strategy(
    affected: List[Session],
    base_sessions: List[Session],
    teachers: Dict[str, Teacher],
    classes: Dict[str, AcademicClass],
    rooms: Dict[str, Room],
    teacher_unavailable: Dict[str, List[Dict[str, str]]],
    room_unavailable: Dict[str, List[Dict[str, str]]],
    settings: InstitutionSettings,
    same_day_only: bool = False,
    keep_teacher_if_possible: bool = False,
) -> Optional[Tuple[List[Session], List[SessionChange], int, int]]:
    """Reschedule affected sessions into valid alternative time slots (same day preferred)."""
    working = [s.model_copy(deep=True) for s in base_sessions]
    w_map = {s.id: s for s in working}
    changes: List[SessionChange] = []
    same_day_moves = 0
    next_day_moves = 0

    for orig in affected:
        ws = w_map[orig.id]
        slots = _candidate_time_slots(orig, settings, prefer_same_day=True)
        if same_day_only:
            slots = [sl for sl in slots if sl[0] == orig.day]
        placed = False

        for day, date, st, et in slots:
            if not _is_class_free(ws.classId, working, date, st, et, exclude_session_ids={ws.id}):
                continue

            # Teacher choice
            chosen_teacher: Optional[Teacher] = None
            if keep_teacher_if_possible:
                t_orig = teachers[ws.teacherId]
                ok, _ = is_teacher_available(t_orig, day, date, st, et, teacher_unavailable.get(t_orig.id))
                busy = any(
                    o.status != "cancelled" and o.id != ws.id and o.date == date and o.teacherId == t_orig.id
                    and intervals_overlap(o.startTime, o.endTime, st, et)
                    for o in working
                )
                if ok and not busy:
                    chosen_teacher = t_orig

            if not chosen_teacher:
                free_t = _find_free_teachers(ws, working, teachers, teacher_unavailable, day, date, st, et, exclude_session_ids={ws.id})
                if free_t:
                    chosen_teacher = free_t[0]
            if not chosen_teacher:
                continue

            # Room choice
            free_r = _find_free_rooms(ws, working, rooms, classes, room_unavailable, day, date, st, et, exclude_session_ids={ws.id})
            if not free_r:
                continue

            # Prefer original room if available
            chosen_room = next((r for r in free_r if r.id == ws.roomId), free_r[0])

            before_snap = _snapshot_session(ws, teachers, rooms)
            ws.day = day
            ws.date = date
            ws.startTime = st
            ws.endTime = et
            ws.teacherId = chosen_teacher.id
            ws.roomId = chosen_room.id
            ws.status = "modified"
            after_snap = _snapshot_session(ws, teachers, rooms)

            if day == orig.day:
                same_day_moves += 1
            else:
                next_day_moves += 1

            changes.append(SessionChange(
                sessionId=ws.id,
                action="reschedule",
                before=before_snap,
                after=after_snap,
                explanation=(
                    f"Moved {ws.classId} {ws.subject} to {day} {st}–{et} in {chosen_room.roomName} "
                    f"with {chosen_teacher.name} (qualified, conflict-free, and available for the full block)."
                ),
            ))
            placed = True
            break

        if not placed:
            return None

    return working, changes, same_day_moves, next_day_moves


def _dedupe_strategy_signature(changes: List[SessionChange]) -> str:
    parts = sorted(
        f"{c.sessionId}:{c.after.get('teacherId')}:{c.after.get('roomId')}:{c.after.get('date')}:{c.after.get('startTime')}:{c.after.get('status')}"
        for c in changes
    )
    return "|".join(parts)


def build_recovery_plan(
    disruption: Disruption,
    current_sessions: List[Session],
    teachers: Dict[str, Teacher],
    classes: Dict[str, AcademicClass],
    rooms: Dict[str, Room],
    base_teacher_unavailable: Dict[str, List[Dict[str, str]]],
    base_room_unavailable: Dict[str, List[Dict[str, str]]],
    settings: InstitutionSettings,
) -> RecoveryPlan:
    """
    Core deterministic recovery pipeline:
    1. Apply the new disruption window on top of existing sequential unavailability state.
    2. Identify all affected sessions on the CURRENT (already-updated) timetable.
    3. Compute real Academic Impact Intelligence.
    4. Generate up to 3 distinct valid strategies via backtracking & slot search.
    5. Run independent full-timetable validation on every candidate strategy.
    6. Rank valid strategies by transparent recovery score.
    7. If no valid strategy exists, produce exact No-Solution diagnostics.
    """
    timeline = [
        {"time": _now_hm(), "event": f"Disruption received: {disruption.description}"},
    ]
    parsed = disruption.parsed

    # Copy existing sequential unavailability state and layer the new disruption onto it
    t_unavail = copy.deepcopy(base_teacher_unavailable)
    r_unavail = copy.deepcopy(base_room_unavailable)

    dtype = parsed.disruptionType
    if dtype in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE, DisruptionType.MULTIPLE_TEACHERS):
        for tid in parsed.teacherIds:
            t_unavail.setdefault(tid, []).append({
                "date": parsed.date or disruption.date,
                "day": parsed.day or disruption.day,
                "startTime": parsed.startTime or settings.dayStart,
                "endTime": parsed.endTime or settings.dayEnd,
                "reason": parsed.reason or "Faculty leave",
            })
    elif dtype in (DisruptionType.ROOM_UNAVAILABLE, DisruptionType.LAB_FAILURE):
        for rid in parsed.roomIds:
            r_unavail.setdefault(rid, []).append({
                "date": parsed.date or disruption.date,
                "day": parsed.day or disruption.day,
                "startTime": parsed.startTime or settings.dayStart,
                "endTime": parsed.endTime or settings.dayEnd,
                "reason": parsed.reason or "Room unavailable",
            })

    affected = identify_affected_sessions(current_sessions, parsed)
    timeline.append({
        "time": _now_hm(),
        "event": f"{len(affected)} affected session(s) identified on active timetable.",
    })

    before_sessions = [s.model_copy(deep=True) for s in current_sessions]
    recovery_id = f"REC-{uuid.uuid4().hex[:6].upper()}"

    if not affected:
        impact = _compute_impact([], classes, "No Impact")
        return RecoveryPlan(
            id=recovery_id,
            disruptionId=disruption.id,
            disruption=disruption,
            affectedSessions=[],
            impact=impact,
            strategies=[],
            unsolvableReasons=[],
            validationStatus="valid",
            approvalStatus="simulated" if disruption.isSimulation else "pending",
            beforeSessions=before_sessions,
            createdAt=_now_iso(),
            timeline=timeline,
        )

    candidate_strategies: List[RecoveryStrategy] = []
    seen_sigs = set()

    def _register_strategy(
        stype: StrategyType,
        title: str,
        description: str,
        proposed_sessions: List[Session],
        changes: List[SessionChange],
        rec_reason: str,
        same_day_moves: int = 0,
        next_day_moves: int = 0,
    ) -> bool:
        sig = _dedupe_strategy_signature(changes)
        if sig in seen_sigs:
            return False
        val = validate_timetable(proposed_sessions, teachers, classes, rooms, t_unavail, r_unavail)
        if not val.isValid:
            return False  # Hard guarantee: NEVER expose an invalid schedule!
        seen_sigs.add(sig)
        score = _score_strategy(changes, len(affected), stype, teachers, rooms, classes, same_day_moves, next_day_moves)
        candidate_strategies.append(RecoveryStrategy(
            id=f"STR-{uuid.uuid4().hex[:6].upper()}",
            label="Strategy",
            title=title,
            strategyType=stype,
            description=description,
            recommendationReason=rec_reason,
            changes=changes,
            score=score,
            validation=val,
            proposedSessions=proposed_sessions,
        ))
        return True

    # ---- CASE 1: CLASS CANCELLATION ----
    if dtype == DisruptionType.CLASS_CANCEL:
        working = [s.model_copy(deep=True) for s in current_sessions]
        w_map = {s.id: s for s in working}
        changes: List[SessionChange] = []
        for orig in affected:
            ws = w_map[orig.id]
            before_s = _snapshot_session(ws, teachers, rooms)
            ws.status = "cancelled"
            after_s = _snapshot_session(ws, teachers, rooms)
            changes.append(SessionChange(
                sessionId=ws.id,
                action="cancel",
                before=before_s,
                after=after_s,
                explanation=f"Cancelled {ws.classId} {ws.subject} ({ws.startTime}–{ws.endTime}) as requested by coordinator.",
            ))
        _register_strategy(
            StrategyType.CANCEL_SESSION,
            "Confirm Session Cancellation",
            "Marks the specified session(s) as cancelled and frees assigned faculty and classrooms.",
            working,
            changes,
            "Directly fulfills the coordinator's cancellation instruction while releasing assigned resources.",
        )

        # Also offer rescheduling as an alternative so students don't lose syllabus hours
        if settings.allowRescheduling:
            res = _apply_slot_reschedule_strategy(
                affected, current_sessions, teachers, classes, rooms, t_unavail, r_unavail, settings, keep_teacher_if_possible=True
            )
            if res:
                w2, ch2, sd2, nd2 = res
                _register_strategy(
                    StrategyType.RESCHEDULE_SLOT,
                    "Reschedule Instead of Cancelling",
                    "Preserves syllabus continuity by moving the affected session(s) to an available time slot.",
                    w2,
                    ch2,
                    "Avoids academic hour loss by relocating the session to a verified clash-free slot.",
                    sd2,
                    nd2,
                )

    # ---- CASE 2: TEACHER LEAVE / LATE / MULTIPLE TEACHERS ----
    elif dtype in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE, DisruptionType.MULTIPLE_TEACHERS):
        excluded_t = set(parsed.teacherIds)
        # Strategy A (Primary) + Strategy B (Alternative faculty assignment)
        for rank in range(2):
            working = [s.model_copy(deep=True) for s in current_sessions]
            assign = _backtrack_assign_teachers(
                0, affected, working, teachers, t_unavail, excluded_t, alt_rank=rank
            )
            if assign:
                changes = []
                w_map = {s.id: s for s in working}
                lead_explanations = []
                for orig in affected:
                    ws = w_map[orig.id]
                    new_t = assign[orig.id]
                    before_s = _snapshot_session(ws, teachers, rooms)
                    ws.teacherId = new_t.id
                    ws.status = "modified"
                    after_s = _snapshot_session(ws, teachers, rooms)
                    exp = (
                        f"{new_t.name} recommended because they are qualified to teach {ws.subject}, "
                        f"have no overlapping lecture, and are available during {ws.startTime}–{ws.endTime}."
                    )
                    lead_explanations.append(exp)
                    changes.append(SessionChange(
                        sessionId=ws.id,
                        action="reassign_teacher",
                        before=before_s,
                        after=after_s,
                        explanation=exp,
                    ))
                title = (
                    "Replace Unavailable Faculty"
                    if rank == 0
                    else "Alternative Faculty Substitution"
                )
                desc = (
                    "Keeps original time slots and rooms intact by assigning the lowest-workload qualified faculty available."
                    if rank == 0
                    else "Assigns a secondary combination of qualified, available faculty to balance departmental load."
                )
                _register_strategy(
                    StrategyType.REPLACE_TEACHER,
                    title,
                    desc,
                    working,
                    changes,
                    lead_explanations[0],
                )

        # Strategy C: Reschedule to alternative time slot
        if settings.allowRescheduling:
            res = _apply_slot_reschedule_strategy(
                affected, current_sessions, teachers, classes, rooms, t_unavail, r_unavail, settings,
                same_day_only=False, keep_teacher_if_possible=True
            )
            if res:
                w2, ch2, sd2, nd2 = res
                _register_strategy(
                    StrategyType.RESCHEDULE_SLOT,
                    "Reschedule to Available Slot",
                    "Moves affected lecture(s)/lab(s) to another verified conflict-free slot with available faculty and room.",
                    w2,
                    ch2,
                    "Useful when you prefer keeping the original faculty member to maintain topic continuity.",
                    sd2,
                    nd2,
                )

    # ---- CASE 3: ROOM / LAB FAILURE OR MOVE SESSION ----
    elif dtype in (DisruptionType.ROOM_UNAVAILABLE, DisruptionType.LAB_FAILURE, DisruptionType.MOVE_SESSION):
        excluded_r = set(parsed.roomIds)
        for rank in range(2):
            working = [s.model_copy(deep=True) for s in current_sessions]
            assign = _backtrack_assign_rooms(
                0, affected, working, rooms, classes, r_unavail, excluded_r, alt_rank=rank
            )
            if assign:
                changes = []
                w_map = {s.id: s for s in working}
                lead_explanations = []
                for orig in affected:
                    ws = w_map[orig.id]
                    new_r = assign[orig.id]
                    before_s = _snapshot_session(ws, teachers, rooms)
                    ws.roomId = new_r.id
                    ws.status = "modified"
                    after_s = _snapshot_session(ws, teachers, rooms)
                    exp = (
                        f"{new_r.roomName} recommended because it is a compatible {new_r.roomType.value} "
                        f"(capacity {new_r.capacity}), has all required equipment, and is free during {ws.startTime}–{ws.endTime}."
                    )
                    lead_explanations.append(exp)
                    changes.append(SessionChange(
                        sessionId=ws.id,
                        action="reassign_room",
                        before=before_s,
                        after=after_s,
                        explanation=exp,
                    ))
                title = (
                    "Reassign Compatible Room / Lab"
                    if rank == 0
                    else "Alternative Compatible Room / Lab"
                )
                desc = (
                    "Preserves original timing and assigned faculty by relocating directly to a compatible free venue."
                    if rank == 0
                    else "Uses an alternate verified venue with matching capacity and equipment."
                )
                _register_strategy(
                    StrategyType.REASSIGN_ROOM,
                    title,
                    desc,
                    working,
                    changes,
                    lead_explanations[0],
                )

        if settings.allowRescheduling:
            res = _apply_slot_reschedule_strategy(
                affected, current_sessions, teachers, classes, rooms, t_unavail, r_unavail, settings,
                same_day_only=False, keep_teacher_if_possible=True
            )
            if res:
                w2, ch2, sd2, nd2 = res
                _register_strategy(
                    StrategyType.RESCHEDULE_SLOT,
                    "Reschedule to Next Available Slot",
                    "Moves the affected session(s) to another verified conflict-free slot with a compatible room or laboratory.",
                    w2,
                    ch2,
                    "Provides a fallback when all compatible venues at the original time are preferred for other classes.",
                    sd2,
                    nd2,
                )

    # Sort strategies by transparent total score descending and label A/B/C
    candidate_strategies.sort(key=lambda st: st.score.totalScore, reverse=True)
    candidate_strategies = candidate_strategies[:3]
    letters = ["A", "B", "C"]
    for idx, st in enumerate(candidate_strategies):
        st.label = f"Strategy {letters[idx]}"
        st.isRecommended = idx == 0

    unsolvable_reasons: List[UnsolvableReason] = []
    if not candidate_strategies:
        for s in affected:
            unsolvable_reasons.append(_diagnose_unsolvable(
                s, current_sessions, teachers, classes, rooms, t_unavail, r_unavail, dtype
            ))
        impact_status = "No Solution"
        val_status = "unsolvable"
        timeline.append({
            "time": _now_hm(),
            "event": f"No valid recovery found for {len(unsolvable_reasons)} session(s). Zero invalid assignments made.",
        })
    else:
        impact_status = "Simulated" if disruption.isSimulation else "Solvable"
        val_status = "valid"
        timeline.append({
            "time": _now_hm(),
            "event": f"{len(candidate_strategies)} validated recovery strateg{'y' if len(candidate_strategies) == 1 else 'ies'} generated.",
        })

    impact = _compute_impact(affected, classes, impact_status)
    return RecoveryPlan(
        id=recovery_id,
        disruptionId=disruption.id,
        disruption=disruption,
        affectedSessions=affected,
        impact=impact,
        strategies=candidate_strategies,
        unsolvableReasons=unsolvable_reasons,
        selectedStrategyId=candidate_strategies[0].id if candidate_strategies else None,
        validationStatus=val_status,
        approvalStatus="simulated" if disruption.isSimulation else "pending",
        beforeSessions=before_sessions,
        createdAt=_now_iso(),
        timeline=timeline,
    )
