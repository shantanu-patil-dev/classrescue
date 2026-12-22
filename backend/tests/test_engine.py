from __future__ import annotations

import asyncio
import os
import sys
import tempfile

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.models import Disruption, DisruptionStatus, Session, SessionType
from app.nlp_parser import parse_disruption_message
from app.scheduler import build_recovery_plan
from app.seed_data import build_seed_data
from app.store import ClassRescueStore
from app.validator import validate_timetable


def _fresh_store():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    st = ClassRescueStore(db_path=path)
    return st, path


def test_seed_timetable_is_conflict_free():
    teachers, classes, rooms, sessions, _ = build_seed_data()
    t_map = {t.id: t for t in teachers}
    c_map = {c.id: c for c in classes}
    r_map = {r.id: r for r in rooms}
    result = validate_timetable(sessions, t_map, c_map, r_map)
    assert result.isValid, f"Seed timetable has conflicts: {result.conflicts}"
    assert result.checkedSessions == len(sessions)


def test_detects_teacher_double_booking():
    teachers, classes, rooms, sessions, _ = build_seed_data()
    t_map = {t.id: t for t in teachers}
    c_map = {c.id: c for c in classes}
    r_map = {r.id: r for r in rooms}
    # Force T1 to teach two sessions at Tue 09:00-10:00
    bad = [s.model_copy(deep=True) for s in sessions]
    bad.append(Session(
        id="BAD1", classId="SY-B", subject="DBMS", teacherId="T1", roomId="R304",
        day="Tue", date="2026-12-22", startTime="09:00", endTime="10:00", sessionType=SessionType.LECTURE
    ))
    res = validate_timetable(bad, t_map, c_map, r_map)
    assert not res.isValid
    assert any(c.code == "TEACHER_DOUBLE_BOOKING" for c in res.conflicts)


def test_detects_room_and_class_double_booking():
    teachers, classes, rooms, sessions, _ = build_seed_data()
    t_map = {t.id: t for t in teachers}
    c_map = {c.id: c for c in classes}
    r_map = {r.id: r for r in rooms}
    bad = [s.model_copy(deep=True) for s in sessions]
    bad.append(Session(
        id="BAD2", classId="SY-A", subject="SE", teacherId="T6", roomId="R301",
        day="Tue", date="2026-12-22", startTime="09:00", endTime="10:00", sessionType=SessionType.LECTURE
    ))
    res = validate_timetable(bad, t_map, c_map, r_map)
    codes = {c.code for c in res.conflicts}
    assert "CLASS_DOUBLE_BOOKING" in codes
    assert "ROOM_DOUBLE_BOOKING" in codes


def test_detects_lab_compatibility_and_qualification_mismatch():
    teachers, classes, rooms, sessions, _ = build_seed_data()
    t_map = {t.id: t for t in teachers}
    c_map = {c.id: c for c in classes}
    r_map = {r.id: r for r in rooms}
    bad = [s.model_copy(deep=True) for s in sessions]
    # Put a Lab session in Lecture Room 304, taught by Sharma (not qualified for DBMS)
    bad.append(Session(
        id="BAD3", classId="SY-A", subject="DBMS Lab", teacherId="T5", roomId="R304",
        day="Fri", date="2026-12-25", startTime="16:00", endTime="17:00", sessionType=SessionType.LAB, requiredEquipment=["MySQL"]
    ))
    res = validate_timetable(bad, t_map, c_map, r_map)
    codes = {c.code for c in res.conflicts}
    assert "ROOM_INCOMPATIBLE" in codes
    assert "TEACHER_QUALIFICATION_MISMATCH" in codes


def test_demo1_then_demo2_sequential_disruptions():
    store, path = _fresh_store()
    try:
        # DEMO 1: "Patil sir is on leave after 11 AM."
        parsed1 = asyncio.run(parse_disruption_message(
            "Patil sir is on leave after 11 AM.",
            list(store.teachers.values()),
            list(store.classes.values()),
            list(store.rooms.values()),
            "Tue",
            "2026-12-22",
        ))
        assert not parsed1.needsClarification
        assert "T1" in parsed1.teacherIds
        assert parsed1.startTime == "11:00"
        assert parsed1.endTime == "17:00"

        d1 = Disruption(
            id="DIS-DEMO1", type=parsed1.disruptionType, description=parsed1.rawInput,
            parsed=parsed1, affectedResource="Prof. Patil", date="2026-12-22", day="Tue",
            startTime="11:00", endTime="17:00", status=DisruptionStatus.PROPOSED, createdAt="2026-12-22 09:45:00"
        )
        plan1 = build_recovery_plan(
            d1, store.sessions, store.teachers, store.classes, store.rooms,
            store.teacher_unavailable, store.room_unavailable, store.settings
        )
        assert plan1.impact.affectedSessionsCount == 3
        assert len(plan1.strategies) >= 2
        assert all(st.validation.isValid for st in plan1.strategies)
        assert plan1.strategies[0].isRecommended

        store.record_disruption_and_plan(d1, plan1)
        res1 = store.approve_recovery(plan1.id, plan1.strategies[0].id)
        assert res1["validation"].isValid
        assert len(res1["notifications"]) == 3

        # Capture who replaced Patil on SY-B DSA Lab (T18)
        t18_after_d1 = next(s for s in store.sessions if s.id == "T18")
        assert t18_after_d1.teacherId != "T1"
        saved_teacher_t18 = t18_after_d1.teacherId

        # DEMO 2 (SEQUENTIAL): "Lab 2 computers are unavailable today."
        parsed2 = asyncio.run(parse_disruption_message(
            "Lab 2 computers are unavailable today.",
            list(store.teachers.values()),
            list(store.classes.values()),
            list(store.rooms.values()),
            "Tue",
            "2026-12-22",
        ))
        assert not parsed2.needsClarification
        assert "LAB2" in parsed2.roomIds

        d2 = Disruption(
            id="DIS-DEMO2", type=parsed2.disruptionType, description=parsed2.rawInput,
            parsed=parsed2, affectedResource="Lab 2", date="2026-12-22", day="Tue",
            startTime="09:00", endTime="17:00", status=DisruptionStatus.PROPOSED, createdAt="2026-12-22 10:00:00"
        )
        plan2 = build_recovery_plan(
            d2, store.sessions, store.teachers, store.classes, store.rooms,
            store.teacher_unavailable, store.room_unavailable, store.settings
        )
        assert plan2.impact.affectedSessionsCount == 1
        assert len(plan2.strategies) >= 1
        assert all(st.validation.isValid for st in plan2.strategies)

        store.record_disruption_and_plan(d2, plan2)
        res2 = store.approve_recovery(plan2.id, plan2.strategies[0].id)
        assert res2["validation"].isValid

        # Verify Demo 1 change was PRESERVED after Demo 2!
        t18_after_d2 = next(s for s in store.sessions if s.id == "T18")
        assert t18_after_d2.teacherId == saved_teacher_t18
        # Verify Lab 2 session moved to a compatible lab (LAB3, since LAB1 is busy with T18)
        t17_after_d2 = next(s for s in store.sessions if s.id == "T17")
        assert t17_after_d2.roomId == "LAB3"

        # Undo Demo 2 and verify rollback works cleanly
        prev = store.undo_last()
        assert prev.versionNumber == 2
        t17_reverted = next(s for s in store.sessions if s.id == "T17")
        assert t17_reverted.roomId == "LAB2"
        # Demo 1 still preserved after undoing Demo 2!
        t18_still = next(s for s in store.sessions if s.id == "T18")
        assert t18_still.teacherId == saved_teacher_t18

        # Restore baseline VER-001
        store.restore_version("VER-001")
        assert store.validate_current().isValid
        t18_base = next(s for s in store.sessions if s.id == "T18")
        assert t18_base.teacherId == "T1"
    finally:
        if os.path.exists(path):
            os.remove(path)


def test_demo3_no_solution_detection():
    store, path = _fresh_store()
    try:
        # Prof. Sharma is the SOLE Mathematics / Discrete Math faculty
        parsed = asyncio.run(parse_disruption_message(
            "Sharma sir is on leave today.",
            list(store.teachers.values()),
            list(store.classes.values()),
            list(store.rooms.values()),
            "Tue",
            "2026-12-22",
        ))
        assert "T5" in parsed.teacherIds
        d = Disruption(
            id="DIS-DEMO3", type=parsed.disruptionType, description=parsed.rawInput,
            parsed=parsed, affectedResource="Prof. Sharma", date="2026-12-22", day="Tue",
            startTime="09:00", endTime="17:00", status=DisruptionStatus.PROPOSED, createdAt="2026-12-22 10:15:00"
        )
        # Disallow cross-day rescheduling so no valid recovery exists
        store.settings.allowRescheduling = False
        plan = build_recovery_plan(
            d, store.sessions, store.teachers, store.classes, store.rooms,
            store.teacher_unavailable, store.room_unavailable, store.settings
        )
        assert plan.validationStatus == "unsolvable"
        assert plan.impact.recoveryStatus == "No Solution"
        assert len(plan.strategies) == 0
        assert len(plan.unsolvableReasons) == 2
        assert any("Mathematics" in r.subject for r in plan.unsolvableReasons)
    finally:
        if os.path.exists(path):
            os.remove(path)


def test_nlp_ambiguity_and_multilingual():
    teachers, classes, rooms, _, _ = build_seed_data()
    ambig = asyncio.run(parse_disruption_message("Someone is absent today", teachers, classes, rooms, "Tue", "2026-12-22"))
    assert ambig.needsClarification
    assert len(ambig.clarificationQuestions) >= 1

    marathi = asyncio.run(parse_disruption_message("Patil sir आज रजा 11 नंतर", teachers, classes, rooms, "Tue", "2026-12-22"))
    assert "T1" in marathi.teacherIds
    assert marathi.language == "hi/mr"
    assert marathi.startTime == "11:00"
