from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RoomType(str, Enum):
    LECTURE = "lecture"
    LAB = "lab"


class SessionType(str, Enum):
    LECTURE = "lecture"
    LAB = "lab"


class DisruptionType(str, Enum):
    TEACHER_LEAVE = "teacher_leave"
    TEACHER_LATE = "teacher_late"
    ROOM_UNAVAILABLE = "room_unavailable"
    LAB_FAILURE = "lab_failure"
    CLASS_CANCEL = "class_cancel"
    MOVE_SESSION = "move_session"
    MULTIPLE_TEACHERS = "multiple_teachers"
    UNKNOWN = "unknown"


class DisruptionStatus(str, Enum):
    PENDING_CLARIFICATION = "pending_clarification"
    ANALYZED = "analyzed"
    PROPOSED = "proposed"
    APPROVED = "approved"
    REJECTED = "rejected"
    UNSOLVABLE = "unsolvable"
    SIMULATED = "simulated"


class StrategyType(str, Enum):
    REPLACE_TEACHER = "replace_teacher"
    RESCHEDULE_SLOT = "reschedule_slot"
    REASSIGN_ROOM = "reassign_room"
    HYBRID = "hybrid"
    CANCEL_SESSION = "cancel_session"


class TimeWindow(BaseModel):
    day: str  # Mon, Tue, Wed, Thu, Fri
    startTime: str  # HH:MM
    endTime: str  # HH:MM


class Teacher(BaseModel):
    id: str
    name: str
    shortName: str
    department: str
    email: str
    subjects: List[str]
    qualifications: List[str]
    availability: List[TimeWindow]
    maxWeeklyHours: int = 20
    workload: int = 0
    unavailableWindows: List[Dict[str, str]] = Field(default_factory=list)


class AcademicClass(BaseModel):
    id: str
    name: str
    department: str
    semester: int
    studentCount: int
    advisor: str


class Room(BaseModel):
    id: str
    roomName: str
    roomType: RoomType
    building: str
    floor: str
    capacity: int
    availability: List[TimeWindow]
    equipment: List[str]
    unavailableWindows: List[Dict[str, str]] = Field(default_factory=list)


class Session(BaseModel):
    id: str
    classId: str
    subject: str
    teacherId: str
    roomId: str
    day: str  # Mon, Tue, Wed, Thu, Fri
    date: str  # YYYY-MM-DD
    startTime: str  # HH:MM
    endTime: str  # HH:MM
    sessionType: SessionType
    requiredEquipment: List[str] = Field(default_factory=list)
    status: str = "scheduled"  # scheduled, modified, cancelled
    lastModifiedByRecoveryId: Optional[str] = None
    originalSnapshot: Optional[Dict[str, Any]] = None


class Conflict(BaseModel):
    code: str
    severity: str = "error"  # error, warning
    message: str
    sessionIds: List[str] = Field(default_factory=list)
    resourceId: Optional[str] = None
    timeSlot: Optional[str] = None


class ValidationResult(BaseModel):
    isValid: bool
    checkedSessions: int
    checksPassed: List[str]
    conflicts: List[Conflict] = Field(default_factory=list)


class ParsedDisruption(BaseModel):
    rawInput: str
    disruptionType: DisruptionType
    teacherIds: List[str] = Field(default_factory=list)
    teacherNames: List[str] = Field(default_factory=list)
    roomIds: List[str] = Field(default_factory=list)
    roomNames: List[str] = Field(default_factory=list)
    classIds: List[str] = Field(default_factory=list)
    classNames: List[str] = Field(default_factory=list)
    subject: Optional[str] = None
    date: Optional[str] = None
    day: Optional[str] = None
    startTime: Optional[str] = None
    endTime: Optional[str] = None
    durationMinutes: Optional[int] = None
    reason: Optional[str] = None
    targetRoomType: Optional[RoomType] = None
    confidence: float = 0.0
    parserMode: str = "rule_based"  # rule_based | gemini
    language: str = "en"
    needsClarification: bool = False
    clarificationQuestions: List[str] = Field(default_factory=list)
    summary: str = ""


class ImpactAnalysis(BaseModel):
    affectedSessionsCount: int
    affectedClassesCount: int
    affectedClassIds: List[str]
    affectedTeachersCount: int
    affectedTeacherIds: List[str]
    affectedRoomsCount: int
    affectedRoomIds: List[str]
    affectedStudents: int
    sessionsRequiringRescheduling: int
    recoveryStatus: str  # Solvable | Partially Solvable | No Solution | No Impact | Simulated


class SessionChange(BaseModel):
    sessionId: str
    action: str  # reassign_teacher | reassign_room | reschedule | reassign_both | cancel
    before: Dict[str, Any]
    after: Dict[str, Any]
    explanation: str


class ScoreBreakdown(BaseModel):
    totalScore: int  # 0-100
    minimalChangesScore: int
    teacherSuitabilityScore: int
    classroomCompatibilityScore: int
    studentConvenienceScore: int
    resourceAvailabilityScore: int
    reasoning: List[str]


class RecoveryStrategy(BaseModel):
    id: str
    label: str  # Strategy A, Strategy B, Strategy C
    title: str
    strategyType: StrategyType
    description: str
    recommendationReason: str
    changes: List[SessionChange]
    score: ScoreBreakdown
    validation: ValidationResult
    proposedSessions: List[Session]
    isRecommended: bool = False


class UnsolvableReason(BaseModel):
    sessionId: str
    classId: str
    className: str
    subject: str
    day: str
    date: str
    startTime: str
    endTime: str
    missingResource: str
    reason: str
    details: List[str] = Field(default_factory=list)


class Disruption(BaseModel):
    id: str
    type: DisruptionType
    description: str
    parsed: ParsedDisruption
    affectedResource: str
    date: str
    day: str
    startTime: str
    endTime: str
    status: DisruptionStatus
    createdAt: str
    approvedStrategyId: Optional[str] = None
    isSimulation: bool = False


class RecoveryPlan(BaseModel):
    id: str
    disruptionId: str
    disruption: Disruption
    affectedSessions: List[Session]
    impact: ImpactAnalysis
    strategies: List[RecoveryStrategy]
    unsolvableReasons: List[UnsolvableReason] = Field(default_factory=list)
    selectedStrategyId: Optional[str] = None
    validationStatus: str  # valid | invalid | unsolvable
    approvalStatus: str  # pending | approved | rejected | simulated
    beforeSessions: List[Session]
    createdAt: str
    timeline: List[Dict[str, str]] = Field(default_factory=list)


class Notification(BaseModel):
    id: str
    recoveryId: str
    sessionId: str
    recipientType: str = "student"  # student | faculty
    classId: str
    className: str
    subject: str
    timeLabel: str
    date: str
    previousFaculty: Optional[str] = None
    updatedFaculty: Optional[str] = None
    previousRoom: Optional[str] = None
    updatedRoom: Optional[str] = None
    reason: str
    title: str
    message: str
    status: str = "generated"  # generated | exported (never claim email/SMS sent without real integration)
    createdAt: str


class AuditEntry(BaseModel):
    id: str
    timestamp: str
    action: str
    category: str  # disruption | analysis | strategy | approval | rejection | notification | undo | restore | settings | system
    actor: str = "Academic Coordinator"
    summary: str
    details: Dict[str, Any] = Field(default_factory=dict)
    versionId: Optional[str] = None
    disruptionId: Optional[str] = None
    recoveryId: Optional[str] = None


class TimetableVersion(BaseModel):
    id: str
    versionNumber: int
    label: str
    createdAt: str
    disruptionId: Optional[str] = None
    recoveryId: Optional[str] = None
    summary: str
    sessionCount: int
    sessions: List[Session]
    teacherUnavailable: Dict[str, List[Dict[str, str]]] = Field(default_factory=dict)
    roomUnavailable: Dict[str, List[Dict[str, str]]] = Field(default_factory=dict)


class InstitutionSettings(BaseModel):
    institutionName: str = "Sahyadri Institute of Technology"
    departmentName: str = "Department of Computer Engineering"
    academicYear: str = "2026–2027 (Odd Semester)"
    activeDate: str = "2026-12-22"
    activeDay: str = "Tue"
    workingDays: List[str] = Field(default_factory=lambda: ["Mon", "Tue", "Wed", "Thu", "Fri"])
    dayStart: str = "09:00"
    dayEnd: str = "17:00"
    lunchStart: str = "13:00"
    lunchEnd: str = "14:00"
    allowRescheduling: bool = True
    preferSameDay: bool = True
    preferMinimalChanges: bool = True
    datasetLabel: str = "Demonstration Dataset (AIgnite 2026)"


# API Request Models
class InterpretRequest(BaseModel):
    message: str
    activeDate: Optional[str] = None
    activeDay: Optional[str] = None
    simulate: bool = False
    clarificationAnswers: Optional[Dict[str, Any]] = None


class ApproveRecoveryRequest(BaseModel):
    recoveryId: str
    strategyId: str
    coordinatorName: str = "Academic Coordinator"


class RejectRecoveryRequest(BaseModel):
    recoveryId: str
    reason: str = "Rejected by coordinator"


class RestoreVersionRequest(BaseModel):
    versionId: str


class SimulationRequest(BaseModel):
    prompts: List[str]
    activeDate: Optional[str] = None
    activeDay: Optional[str] = None
