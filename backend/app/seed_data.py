from __future__ import annotations

from typing import List, Tuple
from .models import (
    AcademicClass,
    InstitutionSettings,
    Room,
    RoomType,
    Session,
    SessionType,
    Teacher,
    TimeWindow,
)


DAY_DATES = {
    "Mon": "2026-12-21",
    "Tue": "2026-12-22",
    "Wed": "2026-12-23",
    "Thu": "2026-12-24",
    "Fri": "2026-12-25",
}


def _weekdays_availability(start: str = "09:00", end: str = "17:00") -> List[TimeWindow]:
    return [TimeWindow(day=d, startTime=start, endTime=end) for d in ["Mon", "Tue", "Wed", "Thu", "Fri"]]


def build_seed_data() -> Tuple[List[Teacher], List[AcademicClass], List[Room], List[Session], InstitutionSettings]:
    """
    Demonstration Dataset for AIgnite 2026 (Sahyadri Institute of Technology).
    Carefully constructed to be 100% conflict-free and to support:
      - Demo 1: "Patil sir is on leave after 11 AM."
      - Demo 2: "Lab 2 computers are unavailable today." (sequential after Demo 1!)
      - Demo 3: "Sharma sir is on leave today." (genuine No-Solution detection for Mathematics)
      - Demo 4: "What happens if three teachers become unavailable tomorrow?" (What-If Simulation)
    """
    settings = InstitutionSettings(
        institutionName="Sahyadri Institute of Technology",
        departmentName="Department of Computer Engineering",
        academicYear="2026–2027 (Odd Semester)",
        activeDate="2026-12-22",
        activeDay="Tue",
        workingDays=["Mon", "Tue", "Wed", "Thu", "Fri"],
        dayStart="09:00",
        dayEnd="17:00",
        lunchStart="13:00",
        lunchEnd="14:00",
        allowRescheduling=True,
        preferSameDay=True,
        preferMinimalChanges=True,
        datasetLabel="Demonstration Dataset (AIgnite 2026)",
    )

    teachers: List[Teacher] = [
        Teacher(
            id="T1",
            name="Prof. Patil",
            shortName="Patil",
            department="Computer Engineering",
            email="patil@sahyadri.edu.example",
            subjects=["DSA", "OS", "DBMS"],
            qualifications=["Ph.D. Computer Science", "M.Tech CSE"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T2",
            name="Prof. Joshi",
            shortName="Joshi",
            department="Computer Engineering",
            email="joshi@sahyadri.edu.example",
            subjects=["DSA", "Algorithms", "DBMS"],
            qualifications=["M.Tech Computer Engineering"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T3",
            name="Prof. Kulkarni",
            shortName="Kulkarni",
            department="Computer Engineering",
            email="kulkarni@sahyadri.edu.example",
            subjects=["DBMS", "OS", "CN"],
            qualifications=["Ph.D. Distributed Systems", "M.Tech IT"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T4",
            name="Prof. Deshmukh",
            shortName="Deshmukh",
            department="Computer Engineering",
            email="deshmukh@sahyadri.edu.example",
            subjects=["CN", "SE", "AI"],
            qualifications=["M.Tech Software Engineering"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T5",
            name="Prof. Sharma",
            shortName="Sharma",
            department="Applied Mathematics",
            email="sharma@sahyadri.edu.example",
            subjects=["Mathematics", "Discrete Math"],
            qualifications=["Ph.D. Mathematics"],
            availability=_weekdays_availability(),
            maxWeeklyHours=18,
        ),
        Teacher(
            id="T6",
            name="Prof. Iyer",
            shortName="Iyer",
            department="Computer Engineering",
            email="iyer@sahyadri.edu.example",
            subjects=["SE", "OS", "AI"],
            qualifications=["M.Tech AI & Data Science"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T7",
            name="Prof. Rao",
            shortName="Rao",
            department="Computer Engineering",
            email="rao@sahyadri.edu.example",
            subjects=["DBMS", "Web Tech", "DSA"],
            qualifications=["M.Tech Database Systems"],
            availability=_weekdays_availability(),
            maxWeeklyHours=20,
        ),
        Teacher(
            id="T8",
            name="Prof. Nair",
            shortName="Nair",
            department="Computer Engineering",
            email="nair@sahyadri.edu.example",
            subjects=["CN", "Cybersecurity", "AI"],
            qualifications=["Ph.D. Network Security"],
            availability=_weekdays_availability(),
            maxWeeklyHours=18,
        ),
        Teacher(
            id="T9",
            name="Prof. Verma",
            shortName="Verma",
            department="Computer Engineering",
            email="verma@sahyadri.edu.example",
            subjects=["Web Tech", "Algorithms", "SE"],
            qualifications=["M.Tech Computer Science"],
            availability=_weekdays_availability(),
            maxWeeklyHours=18,
        ),
    ]

    classes: List[AcademicClass] = [
        AcademicClass(
            id="SY-A",
            name="SY-A (Comp Engg)",
            department="Computer Engineering",
            semester=4,
            studentCount=60,
            advisor="Prof. Kulkarni",
        ),
        AcademicClass(
            id="SY-B",
            name="SY-B (Comp Engg)",
            department="Computer Engineering",
            semester=4,
            studentCount=58,
            advisor="Prof. Patil",
        ),
        AcademicClass(
            id="TY-A",
            name="TY-A (Comp Engg)",
            department="Computer Engineering",
            semester=6,
            studentCount=55,
            advisor="Prof. Nair",
        ),
        AcademicClass(
            id="TY-B",
            name="TY-B (Comp Engg)",
            department="Computer Engineering",
            semester=6,
            studentCount=52,
            advisor="Prof. Iyer",
        ),
    ]

    rooms: List[Room] = [
        Room(
            id="R301",
            roomName="Room 301",
            roomType=RoomType.LECTURE,
            building="Academic Block A",
            floor="3rd Floor",
            capacity=65,
            availability=_weekdays_availability(),
            equipment=["Projector", "Smart Board", "AC"],
        ),
        Room(
            id="R302",
            roomName="Room 302",
            roomType=RoomType.LECTURE,
            building="Academic Block A",
            floor="3rd Floor",
            capacity=65,
            availability=_weekdays_availability(),
            equipment=["Projector", "Whiteboard", "AC"],
        ),
        Room(
            id="R303",
            roomName="Room 303",
            roomType=RoomType.LECTURE,
            building="Academic Block B",
            floor="3rd Floor",
            capacity=60,
            availability=_weekdays_availability(),
            equipment=["Projector", "Whiteboard"],
        ),
        Room(
            id="R304",
            roomName="Room 304",
            roomType=RoomType.LECTURE,
            building="Academic Block B",
            floor="3rd Floor",
            capacity=70,
            availability=_weekdays_availability(),
            equipment=["Projector", "Smart Board", "Audio System", "AC"],
        ),
        Room(
            id="LAB1",
            roomName="Lab 1",
            roomType=RoomType.LAB,
            building="Computing Center",
            floor="2nd Floor",
            capacity=62,
            availability=_weekdays_availability(),
            equipment=["Workstations", "Linux/Windows", "MySQL", "C++ Compiler", "Python", "Projector"],
        ),
        Room(
            id="LAB2",
            roomName="Lab 2",
            roomType=RoomType.LAB,
            building="Computing Center",
            floor="2nd Floor",
            capacity=62,
            availability=_weekdays_availability(),
            equipment=["Workstations", "Linux/Windows", "MySQL", "C++ Compiler", "Projector"],
        ),
        Room(
            id="LAB3",
            roomName="Lab 3",
            roomType=RoomType.LAB,
            building="Computing Center",
            floor="1st Floor",
            capacity=62,
            availability=_weekdays_availability(),
            equipment=["Workstations", "Linux/Windows", "MySQL", "AI/ML GPU Nodes", "Network Sim", "Projector"],
        ),
    ]

    raw_sessions = [
        # ---------------- MONDAY (2026-12-21) ----------------
        ("M01", "SY-A", "DSA", "T1", "R301", "Mon", "09:00", "10:00", "lecture", []),
        ("M02", "SY-B", "DBMS", "T3", "R302", "Mon", "09:00", "10:00", "lecture", []),
        ("M03", "TY-A", "SE", "T6", "R303", "Mon", "09:00", "10:00", "lecture", []),
        ("M04", "TY-B", "CN", "T4", "R304", "Mon", "09:00", "10:00", "lecture", []),

        ("M05", "SY-A", "Mathematics", "T5", "R301", "Mon", "10:00", "11:00", "lecture", []),
        ("M06", "SY-B", "OS", "T1", "R302", "Mon", "10:00", "11:00", "lecture", []),
        ("M07", "TY-A", "Algorithms", "T2", "R303", "Mon", "10:00", "11:00", "lecture", []),
        ("M08", "TY-B", "Web Tech", "T7", "R304", "Mon", "10:00", "11:00", "lecture", []),

        ("M09", "SY-A", "CN", "T8", "R301", "Mon", "11:00", "12:00", "lecture", []),
        ("M10", "SY-B", "SE", "T9", "R302", "Mon", "11:00", "12:00", "lecture", []),
        ("M11", "TY-A", "DBMS Lab", "T3", "LAB1", "Mon", "11:00", "13:00", "lab", ["MySQL"]),
        ("M12", "TY-B", "AI Lab", "T4", "LAB3", "Mon", "11:00", "13:00", "lab", ["AI/ML GPU Nodes"]),

        ("M13", "SY-A", "Web Tech", "T7", "R301", "Mon", "12:00", "13:00", "lecture", []),
        ("M14", "SY-B", "DSA", "T2", "R302", "Mon", "12:00", "13:00", "lecture", []),

        ("M15", "SY-A", "OS Lab", "T1", "LAB1", "Mon", "14:00", "16:00", "lab", ["Linux/Windows"]),
        ("M16", "SY-B", "DBMS Lab", "T7", "LAB2", "Mon", "14:00", "16:00", "lab", ["MySQL"]),
        ("M17", "TY-A", "Cybersecurity", "T8", "R303", "Mon", "14:00", "15:00", "lecture", []),
        ("M18", "TY-B", "Algorithms", "T9", "R304", "Mon", "14:00", "15:00", "lecture", []),
        ("M19", "TY-A", "Discrete Math", "T5", "R303", "Mon", "15:00", "16:00", "lecture", []),
        ("M20", "TY-B", "OS", "T6", "R304", "Mon", "15:00", "16:00", "lecture", []),

        # ---------------- TUESDAY (2026-12-22 — ACTIVE DEMO DAY) ----------------
        ("T01", "SY-A", "DBMS", "T1", "R301", "Tue", "09:00", "10:00", "lecture", []),
        ("T02", "SY-B", "CN", "T4", "R302", "Tue", "09:00", "10:00", "lecture", []),
        ("T03", "TY-A", "AI", "T8", "R303", "Tue", "09:00", "10:00", "lecture", []),
        ("T04", "TY-B", "SE", "T6", "R304", "Tue", "09:00", "10:00", "lecture", []),

        ("T05", "SY-A", "OS", "T3", "R301", "Tue", "10:00", "11:00", "lecture", []),
        ("T06", "SY-B", "Web Tech", "T7", "R302", "Tue", "10:00", "11:00", "lecture", []),
        ("T07", "TY-A", "Discrete Math", "T5", "R303", "Tue", "10:00", "11:00", "lecture", []),
        ("T08", "TY-B", "Algorithms", "T9", "R304", "Tue", "10:00", "11:00", "lecture", []),

        # Demo 1: "Patil sir is on leave after 11 AM." -> Affects T09, T13, T18
        # Notice T2 (Prof. Joshi) & T7 (Prof. Rao) are FREE at 11:00-12:00 and 14:00-16:00!
        # Notice T3 (Prof. Kulkarni) & T6 (Prof. Iyer) are FREE at 12:00-13:00!
        ("T09", "SY-B", "DSA", "T1", "R302", "Tue", "11:00", "12:00", "lecture", []),
        ("T10", "SY-A", "SE", "T6", "R301", "Tue", "11:00", "12:00", "lecture", []),
        ("T11", "TY-A", "CN", "T4", "R303", "Tue", "11:00", "12:00", "lecture", []),
        ("T12", "TY-B", "Cybersecurity", "T8", "R304", "Tue", "11:00", "12:00", "lecture", []),

        # Demo 3: "Sharma sir is on leave today." -> SY-B Mathematics (T14) & TY-A Discrete Math (T07) have NO other qualified faculty!
        ("T13", "SY-A", "OS", "T1", "R301", "Tue", "12:00", "13:00", "lecture", []),
        ("T14", "SY-B", "Mathematics", "T5", "R302", "Tue", "12:00", "13:00", "lecture", []),
        ("T15", "TY-A", "Algorithms", "T2", "R303", "Tue", "12:00", "13:00", "lecture", []),
        ("T16", "TY-B", "DBMS", "T7", "R304", "Tue", "12:00", "13:00", "lecture", []),

        # Demo 2 (Sequential after Demo 1!): "Lab 2 computers are unavailable today." -> Affects T17
        # T18 occupies LAB1 (reassigned from Patil to Joshi in Demo 1!). So T17 cleanly moves to LAB3!
        ("T17", "SY-A", "DBMS Lab", "T3", "LAB2", "Tue", "14:00", "16:00", "lab", ["MySQL"]),
        ("T18", "SY-B", "DSA Lab", "T1", "LAB1", "Tue", "14:00", "16:00", "lab", ["C++ Compiler"]),
        ("T19", "TY-A", "AI", "T8", "R303", "Tue", "14:00", "15:00", "lecture", []),
        ("T20", "TY-B", "Web Tech", "T9", "R304", "Tue", "14:00", "15:00", "lecture", []),
        ("T21", "TY-A", "SE", "T6", "R303", "Tue", "15:00", "16:00", "lecture", []),
        ("T22", "TY-B", "CN", "T4", "R304", "Tue", "15:00", "16:00", "lecture", []),

        ("T23", "SY-A", "Algorithms", "T9", "R301", "Tue", "16:00", "17:00", "lecture", []),
        ("T24", "SY-B", "AI", "T4", "R302", "Tue", "16:00", "17:00", "lecture", []),

        # ---------------- WEDNESDAY (2026-12-23 — "TOMORROW" FOR WHAT-IF DEMO) ----------------
        ("W01", "SY-A", "DSA", "T2", "R301", "Wed", "09:00", "10:00", "lecture", []),
        ("W02", "SY-B", "Mathematics", "T5", "R302", "Wed", "09:00", "10:00", "lecture", []),
        ("W03", "TY-A", "DBMS", "T1", "R303", "Wed", "09:00", "10:00", "lecture", []),
        ("W04", "TY-B", "CN", "T8", "R304", "Wed", "09:00", "10:00", "lecture", []),

        ("W05", "SY-A", "SE", "T4", "R301", "Wed", "10:00", "11:00", "lecture", []),
        ("W06", "SY-B", "OS", "T3", "R302", "Wed", "10:00", "11:00", "lecture", []),
        ("W07", "TY-A", "AI", "T6", "R303", "Wed", "10:00", "11:00", "lecture", []),
        ("W08", "TY-B", "Web Tech", "T9", "R304", "Wed", "10:00", "11:00", "lecture", []),

        ("W09", "SY-A", "DSA Lab", "T2", "LAB1", "Wed", "11:00", "13:00", "lab", ["C++ Compiler"]),
        ("W10", "SY-B", "Web Tech Lab", "T7", "LAB2", "Wed", "11:00", "13:00", "lab", ["Linux/Windows"]),
        ("W11", "TY-A", "Algorithms", "T9", "R303", "Wed", "11:00", "12:00", "lecture", []),
        ("W12", "TY-B", "OS", "T1", "R304", "Wed", "11:00", "12:00", "lecture", []),
        ("W13", "TY-A", "CN", "T4", "R303", "Wed", "12:00", "13:00", "lecture", []),
        ("W14", "TY-B", "SE", "T6", "R304", "Wed", "12:00", "13:00", "lecture", []),

        ("W15", "SY-A", "DBMS", "T7", "R301", "Wed", "14:00", "15:00", "lecture", []),
        ("W16", "SY-B", "DSA", "T1", "R302", "Wed", "14:00", "15:00", "lecture", []),
        ("W17", "TY-A", "CN Lab", "T8", "LAB3", "Wed", "14:00", "16:00", "lab", ["Network Sim"]),
        ("W18", "TY-B", "DBMS Lab", "T3", "LAB2", "Wed", "14:00", "16:00", "lab", ["MySQL"]),
        ("W19", "SY-A", "Mathematics", "T5", "R301", "Wed", "15:00", "16:00", "lecture", []),
        ("W20", "SY-B", "SE", "T4", "R302", "Wed", "15:00", "16:00", "lecture", []),

        # ---------------- THURSDAY (2026-12-24) ----------------
        ("H01", "SY-A", "OS", "T1", "R301", "Thu", "09:00", "10:00", "lecture", []),
        ("H02", "SY-B", "DSA", "T2", "R302", "Thu", "09:00", "10:00", "lecture", []),
        ("H03", "TY-A", "DBMS", "T7", "R303", "Thu", "09:00", "10:00", "lecture", []),
        ("H04", "TY-B", "AI", "T6", "R304", "Thu", "09:00", "10:00", "lecture", []),

        ("H05", "SY-A", "DBMS", "T3", "R301", "Thu", "10:00", "11:00", "lecture", []),
        ("H06", "SY-B", "CN", "T8", "R302", "Thu", "10:00", "11:00", "lecture", []),
        ("H07", "TY-A", "SE", "T4", "R303", "Thu", "10:00", "11:00", "lecture", []),
        ("H08", "TY-B", "Algorithms", "T9", "R304", "Thu", "10:00", "11:00", "lecture", []),

        ("H09", "SY-A", "Web Tech", "T9", "R301", "Thu", "11:00", "12:00", "lecture", []),
        ("H10", "SY-B", "Mathematics", "T5", "R302", "Thu", "11:00", "12:00", "lecture", []),
        ("H11", "TY-A", "AI Lab", "T6", "LAB3", "Thu", "11:00", "13:00", "lab", ["AI/ML GPU Nodes"]),
        ("H12", "TY-B", "DSA Lab", "T2", "LAB1", "Thu", "11:00", "13:00", "lab", ["C++ Compiler"]),

        ("H13", "SY-A", "CN", "T4", "R301", "Thu", "12:00", "13:00", "lecture", []),
        ("H14", "SY-B", "DBMS", "T3", "R302", "Thu", "12:00", "13:00", "lecture", []),

        ("H15", "SY-A", "DBMS Lab", "T1", "LAB2", "Thu", "14:00", "16:00", "lab", ["MySQL"]),
        ("H16", "SY-B", "OS Lab", "T3", "LAB1", "Thu", "14:00", "16:00", "lab", ["Linux/Windows"]),
        ("H17", "TY-A", "Web Tech", "T7", "R303", "Thu", "14:00", "15:00", "lecture", []),
        ("H18", "TY-B", "Cybersecurity", "T8", "R304", "Thu", "14:00", "15:00", "lecture", []),

        # ---------------- FRIDAY (2026-12-25) ----------------
        ("F01", "SY-A", "DSA", "T1", "R301", "Fri", "09:00", "10:00", "lecture", []),
        ("F02", "SY-B", "Algorithms", "T2", "R302", "Fri", "09:00", "10:00", "lecture", []),
        ("F03", "TY-A", "OS", "T3", "R303", "Fri", "09:00", "10:00", "lecture", []),
        ("F04", "TY-B", "AI", "T8", "R304", "Fri", "09:00", "10:00", "lecture", []),

        ("F05", "SY-A", "SE", "T6", "R301", "Fri", "10:00", "11:00", "lecture", []),
        ("F06", "SY-B", "DBMS", "T7", "R302", "Fri", "10:00", "11:00", "lecture", []),
        ("F07", "TY-A", "CN", "T4", "R303", "Fri", "10:00", "11:00", "lecture", []),
        ("F08", "TY-B", "Web Tech", "T9", "R304", "Fri", "10:00", "11:00", "lecture", []),

        ("F09", "SY-A", "Mathematics", "T5", "R301", "Fri", "11:00", "12:00", "lecture", []),
        ("F10", "SY-B", "CN", "T4", "R302", "Fri", "11:00", "12:00", "lecture", []),
        ("F11", "TY-A", "Discrete Math", "T5", "R303", "Fri", "12:00", "13:00", "lecture", []),
        ("F12", "TY-B", "DBMS", "T1", "R304", "Fri", "12:00", "13:00", "lecture", []),

        ("F13", "SY-A", "DSA Lab", "T2", "LAB1", "Fri", "14:00", "16:00", "lab", ["C++ Compiler"]),
        ("F14", "TY-B", "CN Lab", "T8", "LAB3", "Fri", "14:00", "16:00", "lab", ["Network Sim"]),
        ("F15", "SY-B", "SE", "T9", "R302", "Fri", "14:00", "15:00", "lecture", []),
        ("F16", "TY-A", "AI", "T6", "R303", "Fri", "14:00", "15:00", "lecture", []),
    ]

    sessions: List[Session] = []
    for sid, cid, subj, tid, rid, day, st, et, stype, req_eq in raw_sessions:
        sessions.append(
            Session(
                id=sid,
                classId=cid,
                subject=subj,
                teacherId=tid,
                roomId=rid,
                day=day,
                date=DAY_DATES[day],
                startTime=st,
                endTime=et,
                sessionType=SessionType(stype),
                requiredEquipment=req_eq,
                status="scheduled",
            )
        )

    return teachers, classes, rooms, sessions, settings
