export type RoomType = 'lecture' | 'lab';
export type SessionType = 'lecture' | 'lab';

export type PageId =
  | 'command-center'
  | 'live-timetable'
  | 'ai-recovery'
  | 'what-if'
  | 'resources'
  | 'notifications'
  | 'history'
  | 'settings';

export interface TimeWindow {
  day: string;
  startTime: string;
  endTime: string;
}

export interface Teacher {
  id: string;
  name: string;
  shortName: string;
  department: string;
  email: string;
  subjects: string[];
  qualifications: string[];
  availability: TimeWindow[];
  maxWeeklyHours: number;
  workload: number;
  unavailableWindows: Array<Record<string, string>>;
}

export interface AcademicClass {
  id: string;
  name: string;
  department: string;
  semester: number;
  studentCount: number;
  advisor: string;
}

export interface Room {
  id: string;
  roomName: string;
  roomType: RoomType;
  building: string;
  floor: string;
  capacity: number;
  availability: TimeWindow[];
  equipment: string[];
  unavailableWindows: Array<Record<string, string>>;
}

export interface Session {
  id: string;
  classId: string;
  subject: string;
  teacherId: string;
  roomId: string;
  day: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  requiredEquipment: string[];
  status: 'scheduled' | 'modified' | 'cancelled' | string;
  lastModifiedByRecoveryId?: string | null;
  originalSnapshot?: Record<string, string> | null;
}

export interface Conflict {
  code: string;
  severity: string;
  message: string;
  sessionIds: string[];
  resourceId?: string | null;
  timeSlot?: string | null;
}

export interface ValidationResult {
  isValid: boolean;
  checkedSessions: number;
  checksPassed: string[];
  conflicts: Conflict[];
}

export interface ParsedDisruption {
  rawInput: string;
  disruptionType: string;
  teacherIds: string[];
  teacherNames: string[];
  roomIds: string[];
  roomNames: string[];
  classIds: string[];
  classNames: string[];
  subject?: string | null;
  date?: string | null;
  day?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes?: number | null;
  reason?: string | null;
  targetRoomType?: string | null;
  confidence: number;
  parserMode: string;
  language: string;
  needsClarification: boolean;
  clarificationQuestions: string[];
  summary: string;
}

export interface ImpactAnalysis {
  affectedSessionsCount: number;
  affectedClassesCount: number;
  affectedClassIds: string[];
  affectedTeachersCount: number;
  affectedTeacherIds: string[];
  affectedRoomsCount: number;
  affectedRoomIds: string[];
  affectedStudents: number;
  sessionsRequiringRescheduling: number;
  recoveryStatus: string;
}

export interface SessionChange {
  sessionId: string;
  action: string;
  before: Record<string, string>;
  after: Record<string, string>;
  explanation: string;
}

export interface ScoreBreakdown {
  totalScore: number;
  minimalChangesScore: number;
  teacherSuitabilityScore: number;
  classroomCompatibilityScore: number;
  studentConvenienceScore: number;
  resourceAvailabilityScore: number;
  reasoning: string[];
}

export interface RecoveryStrategy {
  id: string;
  label: string;
  title: string;
  strategyType: string;
  description: string;
  recommendationReason: string;
  changes: SessionChange[];
  score: ScoreBreakdown;
  validation: ValidationResult;
  proposedSessions: Session[];
  isRecommended: boolean;
}

export interface UnsolvableReason {
  sessionId: string;
  classId: string;
  className: string;
  subject: string;
  day: string;
  date: string;
  startTime: string;
  endTime: string;
  missingResource: string;
  reason: string;
  details: string[];
}

export interface Disruption {
  id: string;
  type: string;
  description: string;
  parsed: ParsedDisruption;
  affectedResource: string;
  date: string;
  day: string;
  startTime: string;
  endTime: string;
  status: string;
  createdAt: string;
  approvedStrategyId?: string | null;
  isSimulation: boolean;
}

export interface RecoveryPlan {
  id: string;
  disruptionId: string;
  disruption: Disruption;
  affectedSessions: Session[];
  impact: ImpactAnalysis;
  strategies: RecoveryStrategy[];
  unsolvableReasons: UnsolvableReason[];
  selectedStrategyId?: string | null;
  validationStatus: 'valid' | 'invalid' | 'unsolvable';
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'simulated';
  beforeSessions: Session[];
  createdAt: string;
  timeline: Array<{ time: string; event: string }>;
}

export interface NotificationItem {
  id: string;
  recoveryId: string;
  sessionId: string;
  recipientType: string;
  classId: string;
  className: string;
  subject: string;
  timeLabel: string;
  date: string;
  previousFaculty?: string | null;
  updatedFaculty?: string | null;
  previousRoom?: string | null;
  updatedRoom?: string | null;
  reason: string;
  title: string;
  message: string;
  status: 'generated' | 'exported' | string;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  category: string;
  actor: string;
  summary: string;
  details: Record<string, unknown>;
  versionId?: string | null;
  disruptionId?: string | null;
  recoveryId?: string | null;
}

export interface VersionSummary {
  id: string;
  versionNumber: number;
  label: string;
  createdAt: string;
  summary: string;
  sessionCount: number;
  disruptionId?: string | null;
  recoveryId?: string | null;
  isCurrent?: boolean;
}

export interface InstitutionSettings {
  institutionName: string;
  departmentName: string;
  academicYear: string;
  activeDate: string;
  activeDay: string;
  workingDays: string[];
  dayStart: string;
  dayEnd: string;
  lunchStart: string;
  lunchEnd: string;
  allowRescheduling: boolean;
  preferSameDay: boolean;
  preferMinimalChanges: boolean;
  datasetLabel: string;
}

export interface DashboardData {
  settings: InstitutionSettings;
  validation: ValidationResult;
  metrics: {
    totalSessions: number;
    todaySessions: number;
    activeDisruptions: number;
    approvedDisruptions: number;
    recoveredSessions: number;
    cancelledSessions: number;
    pendingApprovals: number;
    generatedNotices: number;
    teacherCount: number;
    roomCount: number;
    labCount: number;
    avgTeacherUtilization: number;
    avgRoomUtilization: number;
    currentVersion: string;
    versionCount: number;
  };
  recentActivity: AuditEntry[];
  activeDisruptions: Disruption[];
  todayPreview: Session[];
}

export interface TimetableData {
  sessions: Session[];
  teachers: Teacher[];
  classes: AcademicClass[];
  rooms: Room[];
  settings: InstitutionSettings;
  validation: ValidationResult;
  currentVersion: string;
  versions: VersionSummary[];
}

export interface MatrixSlot {
  slot: string;
  state: 'free' | 'busy' | 'unavailable';
  label: string;
}

export interface TeacherMatrixRow {
  id: string;
  name: string;
  subjects: string[];
  workload: number;
  maxWeeklyHours: number;
  utilizationPct: number;
  freeToday: number;
  slots: MatrixSlot[];
}

export interface RoomMatrixRow {
  id: string;
  roomName: string;
  roomType: RoomType;
  capacity: number;
  equipment: string[];
  weeklyHours: number;
  utilizationPct: number;
  freeToday: number;
  slots: MatrixSlot[];
}

export interface ResourceIntelligenceData {
  activeDay: string;
  activeDate: string;
  slots: string[];
  teachers: Teacher[];
  rooms: Room[];
  teacherMatrix: TeacherMatrixRow[];
  roomMatrix: RoomMatrixRow[];
}

export interface SimulationResponse {
  isSimulation: boolean;
  liveTimetableModified: boolean;
  summary: {
    scenariosEvaluated: number;
    totalAffectedSessions: number;
    totalAffectedClasses: number;
    totalAffectedStudents: number;
    unsolvableSessions: number;
    overallStatus: string;
  };
  beforeSessions: Session[];
  afterSessions: Session[];
  steps: Array<{
    prompt: string;
    needsClarification: boolean;
    parsed: ParsedDisruption;
    plan: RecoveryPlan | null;
  }>;
}
