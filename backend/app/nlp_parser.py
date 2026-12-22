from __future__ import annotations

import json
import os
import re
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple

import httpx

from .models import (
    AcademicClass,
    DisruptionType,
    ParsedDisruption,
    Room,
    RoomType,
    Teacher,
)
from .seed_data import DAY_DATES


DAY_NAME_MAP = {
    "monday": "Mon", "mon": "Mon", "somwar": "Mon", "सोमवार": "Mon",
    "tuesday": "Tue", "tue": "Tue", "mangalwar": "Tue", "मंगळवार": "Tue", "मंगलवार": "Tue",
    "wednesday": "Wed", "wed": "Wed", "budhwar": "Wed", "बुधवार": "Wed",
    "thursday": "Thu", "thu": "Thu", "guruwar": "Thu", "गुरुवार": "Thu",
    "friday": "Fri", "fri": "Fri", "shukrawar": "Fri", "शुक्रवार": "Fri",
}

SUBJECT_ALIASES = {
    "dsa": "DSA",
    "data structures": "DSA",
    "data structure": "DSA",
    "dbms": "DBMS",
    "database": "DBMS",
    "os": "OS",
    "operating system": "OS",
    "operating systems": "OS",
    "cn": "CN",
    "computer networks": "CN",
    "networks": "CN",
    "se": "SE",
    "software engineering": "SE",
    "ai": "AI",
    "artificial intelligence": "AI",
    "math": "Mathematics",
    "maths": "Mathematics",
    "mathematics": "Mathematics",
    "discrete math": "Discrete Math",
    "discrete mathematics": "Discrete Math",
    "algorithms": "Algorithms",
    "algo": "Algorithms",
    "web tech": "Web Tech",
    "web technology": "Web Tech",
    "cybersecurity": "Cybersecurity",
    "security": "Cybersecurity",
}

# Hindi / Marathi keyword hints for multilingual support
MULTILINGUAL_LEAVE_WORDS = ["रजा", "छुट्टी", "नाही", "नहीं", "अनुपस्थित", "absent", "leave", "raja", "chutti", "nahi", "unavailable", "cannot take", "can't take", "not available", "on leave", "sick", "emergency", "off"]
MULTILINGUAL_LAB_WORDS = ["लॅब", "लैब", "बंद", "खराब", "maintenance", "down", "broken", "failed", "failure", "out of order", "band", "kharab", "computers are unavailable", "not working"]
MULTILINGUAL_CANCEL_WORDS = ["cancel", "radd", "रद्द", "call off", "suspend"]
MULTILINGUAL_LATE_WORDS = ["late", "delayed", "will arrive at", "coming late", "उशिरा", "देर"]
MULTILINGUAL_MOVE_WORDS = ["move", "shift", "transfer", "relocate", "reschedule", "स्थलांतर"]


def _detect_language(text: str) -> str:
    if re.search(r"[\u0900-\u097F]", text):
        return "hi/mr"
    return "en"


def _to_24h(hour: int, minute: int, meridiem: Optional[str]) -> str:
    if meridiem:
        m = meridiem.lower().replace(".", "")
        if m == "pm" and hour != 12:
            hour += 12
        elif m == "am" and hour == 12:
            hour = 0
    else:
        # Academic day heuristic: 1..7 without AM/PM usually means PM (13:00..19:00)
        if 1 <= hour <= 7:
            hour += 12
    hour = max(0, min(23, hour))
    minute = max(0, min(59, minute))
    return f"{hour:02d}:{minute:02d}"


def _extract_time_range(text: str, day_start: str = "09:00", day_end: str = "17:00", lunch_start: str = "13:00", lunch_end: str = "14:00") -> Tuple[Optional[str], Optional[str], Optional[int]]:
    low = text.lower()

    # Explicit range: "11 AM to 1 PM", "11:00-13:00", "from 2 to 4 pm"
    range_pat = re.search(
        r"(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:to|–|-|until|till)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?",
        low,
    )
    if range_pat:
        h1, m1, mer1, h2, m2, mer2 = range_pat.groups()
        # Inherit trailing meridiem if omitted on start when logical
        start_t = _to_24h(int(h1), int(m1 or 0), mer1 or (mer2 if int(h1) <= int(h2) else None))
        end_t = _to_24h(int(h2), int(m2 or 0), mer2)
        dur = (int(end_t[:2]) * 60 + int(end_t[3:])) - (int(start_t[:2]) * 60 + int(start_t[3:]))
        if dur > 0:
            return start_t, end_t, dur

    # "after lunch"
    if "after lunch" in low or "post lunch" in low or "दुपारनंतर" in low:
        dur = (int(day_end[:2]) * 60 + int(day_end[3:])) - (int(lunch_end[:2]) * 60 + int(lunch_end[3:]))
        return lunch_end, day_end, dur

    # "before lunch" / "morning"
    if "before lunch" in low or "in the morning" in low or "morning" in low:
        dur = (int(lunch_start[:2]) * 60 + int(lunch_start[3:])) - (int(day_start[:2]) * 60 + int(day_start[3:]))
        return day_start, lunch_start, dur

    # "afternoon"
    if "afternoon" in low:
        dur = (int(day_end[:2]) * 60 + int(day_end[3:])) - (int(lunch_end[:2]) * 60 + int(lunch_end[3:]))
        return lunch_end, day_end, dur

    # "after 11 AM" / "after 11" / "from 12 pm" / "11 नंतर" / "11 बजे के बाद"
    after_pat = re.search(r"(?:after|from|post|starting(?:\s+at)?)\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?", low)
    if not after_pat:
        after_pat = re.search(r"(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:नंतर|के बाद|onwards)", low)
    if after_pat:
        h, m, mer = after_pat.groups()
        start_t = _to_24h(int(h), int(m or 0), mer)
        dur = (int(day_end[:2]) * 60 + int(day_end[3:])) - (int(start_t[:2]) * 60 + int(start_t[3:]))
        if dur > 0:
            return start_t, day_end, dur

    # "before 11 AM" / "until 12" / "late till 11 AM" / "arrive at 11"
    before_pat = re.search(r"(?:before|until|till|arrive(?:\s+at)?|late\s+till|late\s+until)\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?", low)
    if before_pat:
        h, m, mer = before_pat.groups()
        end_t = _to_24h(int(h), int(m or 0), mer)
        dur = (int(end_t[:2]) * 60 + int(end_t[3:])) - (int(day_start[:2]) * 60 + int(day_start[3:]))
        if dur > 0:
            return day_start, end_t, dur

    # Single explicit hour: "at 12 PM" / "12:00"
    at_pat = re.search(r"(?:at\s+)(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?", low)
    if at_pat:
        h, m, mer = at_pat.groups()
        start_t = _to_24h(int(h), int(m or 0), mer)
        eh = min(23, int(start_t[:2]) + 1)
        return start_t, f"{eh:02d}:{start_t[3:]}", 60

    # Full day indicators
    if any(k in low for k in ["today", "tomorrow", "all day", "full day", "whole day", "आज", "उद्या", "कल", "unavailable", "maintenance", "leave"]):
        dur = (int(day_end[:2]) * 60 + int(day_end[3:])) - (int(day_start[:2]) * 60 + int(day_start[3:]))
        return day_start, day_end, dur

    return None, None, None


def _extract_day_date(text: str, active_day: str, active_date: str) -> Tuple[str, str]:
    low = text.lower()
    order = ["Mon", "Tue", "Wed", "Thu", "Fri"]
    if "tomorrow" in low or "उद्या" in low or "कल" in low:
        idx = order.index(active_day) if active_day in order else 1
        next_day = order[min(len(order) - 1, idx + 1)]
        return next_day, DAY_DATES[next_day]

    for key, day_code in DAY_NAME_MAP.items():
        if re.search(rf"\b{re.escape(key)}\b", low) or key in low:
            return day_code, DAY_DATES[day_code]

    # ISO date if supplied
    iso_m = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", low)
    if iso_m:
        dt = iso_m.group(1)
        for d, v in DAY_DATES.items():
            if v == dt:
                return d, dt
        return active_day, dt

    return active_day, active_date


def _match_teachers(text: str, teachers: List[Teacher]) -> List[Teacher]:
    low = text.lower()
    matched: List[Teacher] = []
    for t in teachers:
        short = t.shortName.lower()
        full = t.name.lower()
        if re.search(rf"\b{re.escape(short)}\b", low) or full in low:
            matched.append(t)
    return matched


def _match_rooms(text: str, rooms: List[Room]) -> List[Room]:
    low = text.lower()
    matched: List[Room] = []
    for r in rooms:
        rn = r.roomName.lower()
        rid = r.id.lower()
        # Support "Lab 2", "Lab2", "Room 301", "R301"
        compact = rn.replace(" ", "")
        if rn in low or re.search(rf"\b{re.escape(compact)}\b", low) or re.search(rf"\b{re.escape(rid)}\b", low):
            matched.append(r)
    return matched


def _match_classes(text: str, classes: List[AcademicClass]) -> List[AcademicClass]:
    low = text.lower()
    matched: List[AcademicClass] = []
    for c in classes:
        cid = c.id.lower()
        cid_space = cid.replace("-", " ")
        if re.search(rf"\b{re.escape(cid)}\b", low) or re.search(rf"\b{re.escape(cid_space)}\b", low):
            matched.append(c)
    return matched


def _match_subject(text: str) -> Optional[str]:
    low = text.lower()
    # Sort longest first so "discrete math" matches before "math"
    for alias in sorted(SUBJECT_ALIASES.keys(), key=len, reverse=True):
        if re.search(rf"\b{re.escape(alias)}\b", low):
            subj = SUBJECT_ALIASES[alias]
            if "practical" in low or "lab" in low:
                return f"{subj} Lab"
            return subj
    return None


def _parse_rule_based(
    message: str,
    teachers: List[Teacher],
    classes: List[AcademicClass],
    rooms: List[Room],
    active_day: str,
    active_date: str,
    clarification_answers: Optional[Dict[str, object]] = None,
) -> ParsedDisruption:
    low = message.lower()
    lang = _detect_language(message)

    day, date = _extract_day_date(message, active_day, active_date)
    start_time, end_time, duration = _extract_time_range(message)
    matched_teachers = _match_teachers(message, teachers)
    matched_rooms = _match_rooms(message, rooms)
    matched_classes = _match_classes(message, classes)
    subject = _match_subject(message)

    # Apply clarification overrides if provided
    if clarification_answers:
        if clarification_answers.get("teacherId"):
            tid = str(clarification_answers["teacherId"])
            matched_teachers = [t for t in teachers if t.id == tid]
        if clarification_answers.get("roomId"):
            rid = str(clarification_answers["roomId"])
            matched_rooms = [r for r in rooms if r.id == rid]
        if clarification_answers.get("classId"):
            cid = str(clarification_answers["classId"])
            matched_classes = [c for c in classes if c.id == cid]
        if clarification_answers.get("startTime"):
            start_time = str(clarification_answers["startTime"])
        if clarification_answers.get("endTime"):
            end_time = str(clarification_answers["endTime"])
        if start_time and end_time:
            duration = (int(end_time[:2]) * 60 + int(end_time[3:])) - (int(start_time[:2]) * 60 + int(start_time[3:]))
        if clarification_answers.get("day"):
            day = str(clarification_answers["day"])
            date = DAY_DATES.get(day, date)

    # Handle generic "three teachers" / "3 teachers" simulation phrasing
    if not matched_teachers:
        num_match = re.search(r"\b(two|three|four|2|3|4)\s+(?:teachers|faculty|professors)\b", low)
        if num_match:
            word_map = {"two": 2, "three": 3, "four": 4, "2": 2, "3": 3, "4": 4}
            count = word_map[num_match.group(1)]
            # Deterministically select the top-N faculty teaching on that day
            matched_teachers = teachers[:count]

    # Classify disruption type
    disruption_type = DisruptionType.UNKNOWN
    target_room_type: Optional[RoomType] = None
    reason = "Unexpected scheduling disruption"

    if any(w in low for w in MULTILINGUAL_CANCEL_WORDS) and (matched_classes or subject):
        disruption_type = DisruptionType.CLASS_CANCEL
        reason = "Class cancellation requested by coordinator"
    elif any(w in low for w in MULTILINGUAL_MOVE_WORDS) and (subject or matched_rooms):
        disruption_type = DisruptionType.MOVE_SESSION
        if "lab" in low or "practical" in low or "laboratory" in low:
            target_room_type = RoomType.LAB
        reason = "Session relocation requested by coordinator"
    elif matched_rooms and any(r.roomType == RoomType.LAB for r in matched_rooms):
        disruption_type = DisruptionType.LAB_FAILURE
        reason = "Laboratory equipment/computer unavailability"
    elif matched_rooms:
        disruption_type = DisruptionType.ROOM_UNAVAILABLE
        reason = "Classroom maintenance or unavailability"
    elif len(matched_teachers) > 1:
        disruption_type = DisruptionType.MULTIPLE_TEACHERS
        reason = "Multiple faculty members unavailable"
    elif matched_teachers and any(w in low for w in MULTILINGUAL_LATE_WORDS):
        disruption_type = DisruptionType.TEACHER_LATE
        reason = "Faculty late arrival"
    elif matched_teachers:
        disruption_type = DisruptionType.TEACHER_LEAVE
        reason = "Faculty unavailability / leave"
    elif any(w in low for w in MULTILINGUAL_LAB_WORDS):
        disruption_type = DisruptionType.LAB_FAILURE
        reason = "Laboratory unavailability"

    # Ambiguity checks
    clarifications: List[str] = []
    if disruption_type == DisruptionType.UNKNOWN:
        clarifications.append("Which faculty member, classroom/lab, or class is affected by this disruption?")
    if disruption_type in (DisruptionType.TEACHER_LEAVE, DisruptionType.TEACHER_LATE) and not matched_teachers:
        clarifications.append("Which professor is unavailable? Please specify a faculty name.")
    if disruption_type in (DisruptionType.ROOM_UNAVAILABLE, DisruptionType.LAB_FAILURE) and not matched_rooms:
        clarifications.append("Which specific classroom or laboratory is unavailable (e.g., Room 301, Lab 1, Lab 2, Lab 3)?")
    if disruption_type != DisruptionType.UNKNOWN and (not start_time or not end_time):
        clarifications.append("What time window is affected (e.g., full day 09:00–17:00, after 11 AM, or 14:00–16:00)?")

    needs_clarification = len(clarifications) > 0
    confidence = 0.94 if not needs_clarification else (0.55 if disruption_type != DisruptionType.UNKNOWN else 0.2)

    # Human-readable summary
    parts: List[str] = []
    if matched_teachers:
        parts.append(", ".join(t.name for t in matched_teachers))
    if matched_rooms:
        parts.append(", ".join(r.roomName for r in matched_rooms))
    if matched_classes:
        parts.append(", ".join(c.id for c in matched_classes))
    if subject:
        parts.append(subject)

    entity_str = " · ".join(parts) if parts else "Unspecified resource"
    time_str = f"{start_time}–{end_time}" if start_time and end_time else "time unspecified"
    summary = f"{disruption_type.value.replace('_', ' ').title()}: {entity_str} on {day} ({date}), {time_str}"

    return ParsedDisruption(
        rawInput=message,
        disruptionType=disruption_type,
        teacherIds=[t.id for t in matched_teachers],
        teacherNames=[t.name for t in matched_teachers],
        roomIds=[r.id for r in matched_rooms],
        roomNames=[r.roomName for r in matched_rooms],
        classIds=[c.id for c in matched_classes],
        classNames=[c.name for c in matched_classes],
        subject=subject,
        date=date,
        day=day,
        startTime=start_time,
        endTime=end_time,
        durationMinutes=duration,
        reason=reason,
        targetRoomType=target_room_type,
        confidence=confidence,
        parserMode="rule_based",
        language=lang,
        needsClarification=needs_clarification,
        clarificationQuestions=clarifications,
        summary=summary,
    )


async def _try_gemini_parse(
    message: str,
    teachers: List[Teacher],
    classes: List[AcademicClass],
    rooms: List[Room],
    active_day: str,
    active_date: str,
) -> Optional[ParsedDisruption]:
    """Optional Gemini API NLU layer. Returns None if key is absent or request fails."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    schema_prompt = f"""
You are the natural-language disruption parser for ClassRescue AI.
Extract structured JSON ONLY (no markdown fences) for the coordinator message.
Active day: {active_day}, Active date: {active_date}.
Day-to-date map: {json.dumps(DAY_DATES)}.
Valid Teachers: {json.dumps([{"id": t.id, "name": t.name, "subjects": t.subjects} for t in teachers])}.
Valid Classes: {json.dumps([{"id": c.id, "name": c.name} for c in classes])}.
Valid Rooms: {json.dumps([{"id": r.id, "name": r.roomName, "type": r.roomType.value} for r in rooms])}.

Return strictly valid JSON with keys:
disruptionType (one of: teacher_leave, teacher_late, room_unavailable, lab_failure, class_cancel, move_session, multiple_teachers, unknown),
teacherIds (array of ids from Valid Teachers),
roomIds (array of ids from Valid Rooms),
classIds (array of ids from Valid Classes),
subject (string or null),
day (Mon|Tue|Wed|Thu|Fri),
date (YYYY-MM-DD),
startTime (HH:MM 24h or null),
endTime (HH:MM 24h or null),
reason (short string),
needsClarification (boolean),
clarificationQuestions (array of strings).

Never invent IDs not in the valid lists above. Understand English, Hindi, and Marathi input.
Coordinator message: {json.dumps(message)}
"""
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                url,
                json={"contents": [{"parts": [{"text": schema_prompt}]}]},
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.IGNORECASE).strip()
            parsed = json.loads(raw_text)

            t_map = {t.id: t for t in teachers}
            r_map = {r.id: r for r in rooms}
            c_map = {c.id: c for c in classes}

            t_ids = [i for i in parsed.get("teacherIds", []) if i in t_map]
            r_ids = [i for i in parsed.get("roomIds", []) if i in r_map]
            c_ids = [i for i in parsed.get("classIds", []) if i in c_map]

            st = parsed.get("startTime")
            et = parsed.get("endTime")
            dur = None
            if st and et:
                dur = (int(et[:2]) * 60 + int(et[3:])) - (int(st[:2]) * 60 + int(st[3:]))

            dtype_str = parsed.get("disruptionType", "unknown")
            try:
                dtype = DisruptionType(dtype_str)
            except ValueError:
                dtype = DisruptionType.UNKNOWN

            day = parsed.get("day") or active_day
            date = DAY_DATES.get(day, parsed.get("date") or active_date)
            questions = parsed.get("clarificationQuestions") or []
            needs_clar = bool(parsed.get("needsClarification") or len(questions) > 0)

            summary = f"{dtype.value.replace('_', ' ').title()} on {day} ({date})"
            if t_ids:
                summary += " · " + ", ".join(t_map[i].name for i in t_ids)
            if r_ids:
                summary += " · " + ", ".join(r_map[i].roomName for i in r_ids)
            if st and et:
                summary += f" · {st}–{et}"

            return ParsedDisruption(
                rawInput=message,
                disruptionType=dtype,
                teacherIds=t_ids,
                teacherNames=[t_map[i].name for i in t_ids],
                roomIds=r_ids,
                roomNames=[r_map[i].roomName for i in r_ids],
                classIds=c_ids,
                classNames=[c_map[i].name for i in c_ids],
                subject=parsed.get("subject"),
                date=date,
                day=day,
                startTime=st,
                endTime=et,
                durationMinutes=dur,
                reason=parsed.get("reason") or "Disruption reported",
                confidence=0.96 if not needs_clar else 0.6,
                parserMode="gemini",
                language=_detect_language(message),
                needsClarification=needs_clar,
                clarificationQuestions=questions,
                summary=summary,
            )
    except Exception:
        return None


async def parse_disruption_message(
    message: str,
    teachers: List[Teacher],
    classes: List[AcademicClass],
    rooms: List[Room],
    active_day: str,
    active_date: str,
    clarification_answers: Optional[Dict[str, object]] = None,
) -> ParsedDisruption:
    """Use Gemini when configured and no manual clarification override is pending, otherwise deterministic parser."""
    if not clarification_answers:
        gem = await _try_gemini_parse(message, teachers, classes, rooms, active_day, active_date)
        if gem is not None:
            return gem
    return _parse_rule_based(message, teachers, classes, rooms, active_day, active_date, clarification_answers)
