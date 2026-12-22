from __future__ import annotations

from typing import Dict, List, Optional, Tuple
from .models import (
    AcademicClass,
    Conflict,
    Room,
    RoomType,
    Session,
    SessionType,
    Teacher,
    ValidationResult,
)


def time_to_minutes(t: str) -> int:
    """Convert HH:MM string to minutes since midnight."""
    parts = t.strip().split(":")
    return int(parts[0]) * 60 + int(parts[1])


def intervals_overlap(start_a: str, end_a: str, start_b: str, end_b: str) -> bool:
    """Return True if [start_a, end_a) overlaps [start_b, end_b)."""
    sa, ea = time_to_minutes(start_a), time_to_minutes(end_a)
    sb, eb = time_to_minutes(start_b), time_to_minutes(end_b)
    return sa < eb and sb < ea


def interval_covers(outer_start: str, outer_end: str, inner_start: str, inner_end: str) -> bool:
    """Return True if [outer_start, outer_end] fully covers [inner_start, inner_end]."""
    return time_to_minutes(outer_start) <= time_to_minutes(inner_start) and time_to_minutes(inner_end) <= time_to_minutes(outer_end)


def is_teacher_available(
    teacher: Teacher,
    day: str,
    date: str,
    start_time: str,
    end_time: str,
    extra_unavailable: Optional[List[Dict[str, str]]] = None,
) -> Tuple[bool, Optional[str]]:
    """Verify teacher's base schedule covers the full session and no leave window overlaps."""
    covered = any(
        w.day == day and interval_covers(w.startTime, w.endTime, start_time, end_time)
        for w in teacher.availability
    )
    if not covered:
        return False, f"{teacher.name} is outside regular working availability on {day} {start_time}-{end_time}."

    windows = list(teacher.unavailableWindows or [])
    if extra_unavailable:
        windows.extend(extra_unavailable)

    for uw in windows:
        uw_date = uw.get("date")
        uw_day = uw.get("day")
        matches_date = (uw_date and uw_date == date) or (not uw_date and uw_day == day)
        if matches_date and intervals_overlap(start_time, end_time, uw["startTime"], uw["endTime"]):
            reason = uw.get("reason", "marked unavailable")
            return False, f"{teacher.name} is unavailable on {date} ({uw['startTime']}-{uw['endTime']}): {reason}."

    return True, None


def is_room_available(
    room: Room,
    day: str,
    date: str,
    start_time: str,
    end_time: str,
    extra_unavailable: Optional[List[Dict[str, str]]] = None,
) -> Tuple[bool, Optional[str]]:
    """Verify room's base schedule covers the full session and no maintenance/failure overlaps."""
    covered = any(
        w.day == day and interval_covers(w.startTime, w.endTime, start_time, end_time)
        for w in room.availability
    )
    if not covered:
        return False, f"{room.roomName} is outside regular operating hours on {day} {start_time}-{end_time}."

    windows = list(room.unavailableWindows or [])
    if extra_unavailable:
        windows.extend(extra_unavailable)

    for uw in windows:
        uw_date = uw.get("date")
        uw_day = uw.get("day")
        matches_date = (uw_date and uw_date == date) or (not uw_date and uw_day == day)
        if matches_date and intervals_overlap(start_time, end_time, uw["startTime"], uw["endTime"]):
            reason = uw.get("reason", "unavailable")
            return False, f"{room.roomName} is unavailable on {date} ({uw['startTime']}-{uw['endTime']}): {reason}."

    return True, None


def teacher_can_teach(teacher: Teacher, subject: str) -> bool:
    """Case-insensitive subject qualification check (strips trailing ' Lab')."""
    base_subject = subject.strip().lower()
    if base_subject.endswith(" lab"):
        base_subject = base_subject[:-4].strip()
    qualified = {s.strip().lower() for s in teacher.subjects}
    return base_subject in qualified or subject.strip().lower() in qualified


def room_compatible_with_session(room: Room, session: Session, cls: AcademicClass) -> Tuple[bool, Optional[str]]:
    """Check room type (lab vs lecture), capacity, and required equipment."""
    if session.sessionType == SessionType.LAB and room.roomType != RoomType.LAB:
        return False, f"{room.roomName} is a lecture room, not a laboratory required for {session.subject}."
    if session.sessionType == SessionType.LECTURE and room.roomType == RoomType.LAB:
        # Strict separation keeps labs reserved for practical sessions
        return False, f"{room.roomName} is a laboratory; lecture session {session.subject} requires a classroom."
    if room.capacity < cls.studentCount:
        return False, f"{room.roomName} capacity ({room.capacity}) is below {cls.name} strength ({cls.studentCount})."
    if session.requiredEquipment:
        room_eq = {e.strip().lower() for e in room.equipment}
        missing = [eq for eq in session.requiredEquipment if eq.strip().lower() not in room_eq]
        if missing:
            return False, f"{room.roomName} lacks required equipment: {', '.join(missing)}."
    return True, None


def validate_timetable(
    sessions: List[Session],
    teachers: Dict[str, Teacher],
    classes: Dict[str, AcademicClass],
    rooms: Dict[str, Room],
    teacher_unavailable: Optional[Dict[str, List[Dict[str, str]]]] = None,
    room_unavailable: Optional[Dict[str, List[Dict[str, str]]]] = None,
) -> ValidationResult:
    """
    Independent deterministic conflict-validation engine.

    Checks all mandatory hard constraints:
    1. No teacher double-booking (interval overlap)
    2. No class double-booking (interval overlap)
    3. No classroom/lab double-booking (interval overlap)
    4. Laboratory & equipment compatibility + room capacity
    5. Teacher subject qualification match
    6. Teacher & room availability coverage (including active disruptions)
    """
    teacher_unavailable = teacher_unavailable or {}
    room_unavailable = room_unavailable or {}
    active_sessions = [s for s in sessions if s.status != "cancelled"]
    conflicts: List[Conflict] = []

    teacher_double_bookings = 0
    class_double_bookings = 0
    room_double_bookings = 0
    lab_compat_issues = 0
    qualification_issues = 0
    availability_issues = 0

    # Per-session constraint checks
    for s in active_sessions:
        slot_label = f"{s.day} {s.date} {s.startTime}-{s.endTime}"
        if time_to_minutes(s.startTime) >= time_to_minutes(s.endTime):
            conflicts.append(Conflict(
                code="INVALID_INTERVAL",
                message=f"Session {s.id} ({s.subject}) has invalid time interval {s.startTime}-{s.endTime}.",
                sessionIds=[s.id],
                timeSlot=slot_label,
            ))
            continue

        teacher = teachers.get(s.teacherId)
        cls = classes.get(s.classId)
        room = rooms.get(s.roomId)

        if not teacher:
            conflicts.append(Conflict(
                code="MISSING_TEACHER",
                message=f"Session {s.id} references unknown teacher {s.teacherId}.",
                sessionIds=[s.id],
                resourceId=s.teacherId,
                timeSlot=slot_label,
            ))
        else:
            if not teacher_can_teach(teacher, s.subject):
                qualification_issues += 1
                conflicts.append(Conflict(
                    code="TEACHER_QUALIFICATION_MISMATCH",
                    message=f"{teacher.name} is not qualified to teach {s.subject} for {cls.name if cls else s.classId}.",
                    sessionIds=[s.id],
                    resourceId=teacher.id,
                    timeSlot=slot_label,
                ))
            avail_ok, avail_msg = is_teacher_available(
                teacher, s.day, s.date, s.startTime, s.endTime, teacher_unavailable.get(teacher.id)
            )
            if not avail_ok:
                availability_issues += 1
                conflicts.append(Conflict(
                    code="TEACHER_UNAVAILABLE",
                    message=avail_msg or f"{teacher.name} is unavailable.",
                    sessionIds=[s.id],
                    resourceId=teacher.id,
                    timeSlot=slot_label,
                ))

        if not room:
            conflicts.append(Conflict(
                code="MISSING_ROOM",
                message=f"Session {s.id} references unknown room {s.roomId}.",
                sessionIds=[s.id],
                resourceId=s.roomId,
                timeSlot=slot_label,
            ))
        else:
            if cls:
                compat_ok, compat_msg = room_compatible_with_session(room, s, cls)
                if not compat_ok:
                    lab_compat_issues += 1
                    conflicts.append(Conflict(
                        code="ROOM_INCOMPATIBLE",
                        message=compat_msg or f"{room.roomName} is incompatible.",
                        sessionIds=[s.id],
                        resourceId=room.id,
                        timeSlot=slot_label,
                    ))
            r_ok, r_msg = is_room_available(
                room, s.day, s.date, s.startTime, s.endTime, room_unavailable.get(room.id)
            )
            if not r_ok:
                availability_issues += 1
                conflicts.append(Conflict(
                    code="ROOM_UNAVAILABLE",
                    message=r_msg or f"{room.roomName} is unavailable.",
                    sessionIds=[s.id],
                    resourceId=room.id,
                    timeSlot=slot_label,
                ))

    # Pairwise overlap checks on same date
    by_date: Dict[str, List[Session]] = {}
    for s in active_sessions:
        by_date.setdefault(s.date, []).append(s)

    for date_key, day_sessions in by_date.items():
        n = len(day_sessions)
        for i in range(n):
            a = day_sessions[i]
            for j in range(i + 1, n):
                b = day_sessions[j]
                if not intervals_overlap(a.startTime, a.endTime, b.startTime, b.endTime):
                    continue
                overlap_slot = f"{a.day} {date_key} ({a.startTime}-{a.endTime} vs {b.startTime}-{b.endTime})"

                if a.teacherId == b.teacherId:
                    teacher_double_bookings += 1
                    tname = teachers[a.teacherId].name if a.teacherId in teachers else a.teacherId
                    conflicts.append(Conflict(
                        code="TEACHER_DOUBLE_BOOKING",
                        message=f"{tname} is double-booked: {a.subject} ({a.classId}) overlaps {b.subject} ({b.classId}).",
                        sessionIds=[a.id, b.id],
                        resourceId=a.teacherId,
                        timeSlot=overlap_slot,
                    ))

                if a.classId == b.classId:
                    class_double_bookings += 1
                    cname = classes[a.classId].name if a.classId in classes else a.classId
                    conflicts.append(Conflict(
                        code="CLASS_DOUBLE_BOOKING",
                        message=f"{cname} has overlapping sessions: {a.subject} and {b.subject}.",
                        sessionIds=[a.id, b.id],
                        resourceId=a.classId,
                        timeSlot=overlap_slot,
                    ))

                if a.roomId == b.roomId:
                    room_double_bookings += 1
                    rname = rooms[a.roomId].roomName if a.roomId in rooms else a.roomId
                    conflicts.append(Conflict(
                        code="ROOM_DOUBLE_BOOKING",
                        message=f"{rname} is double-booked: {a.subject} ({a.classId}) overlaps {b.subject} ({b.classId}).",
                        sessionIds=[a.id, b.id],
                        resourceId=a.roomId,
                        timeSlot=overlap_slot,
                    ))

    checks_passed: List[str] = []
    if teacher_double_bookings == 0:
        checks_passed.append("Zero teacher double-bookings")
    if class_double_bookings == 0:
        checks_passed.append("Zero class double-bookings")
    if room_double_bookings == 0:
        checks_passed.append("Zero room/lab double-bookings")
    if lab_compat_issues == 0:
        checks_passed.append("Laboratory & capacity compatibility verified")
    if qualification_issues == 0:
        checks_passed.append("Teacher subject qualifications verified")
    if availability_issues == 0:
        checks_passed.append("Full-session resource availability verified")

    return ValidationResult(
        isValid=len(conflicts) == 0,
        checkedSessions=len(active_sessions),
        checksPassed=checks_passed,
        conflicts=conflicts,
    )
