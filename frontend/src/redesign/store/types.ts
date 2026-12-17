export type UserRole = 'TRAINEE' | 'MEMBER' | 'TEAM_LEAD' | 'LAB_MANAGER' | 'DEVELOPER';
export type AccountStatus = 'PENDING_ACTIVATION' | 'ACTIVE' | 'ALUMNI' | 'LOCKED';
export type PositionKey = 'FRONTEND' | 'BACKEND' | 'FULLSTACK' | 'MOBILE' | 'QA_QC' | 'UI_UX' | 'DEVOPS';

export type RoomStatusType = 'OPEN' | 'CLOSED' | 'MAINTENANCE' | 'EMERGENCY';
export type DeliveryChannel = 'WEB_ZALO_APP' | 'EMAIL_FPT';
export type BroadcastKind = 'EVENT' | 'TASK' | 'REMINDER' | 'ROOM_CHANGE';
export type BroadcastAudience = 'ALL' | 'TEAM' | 'USERS';

export interface NotificationPrefs {
  emailAlertEnabled: boolean;
  webPushEnabled?: boolean;
  botTagEnabled?: boolean;
  botHandle?: string;
}

export interface AchievementRecord {
  id: string;
  title: string;
  category: 'PROJECT' | 'TESTING' | 'TRAINING' | 'LEADERSHIP';
  projectCode?: string;
  issuedDate: string;
  detail: string;
}

export interface ContributionStats {
  completedProjectsCount: number;
  mergedPrCount: number;
  bugsFixedCount: number;
  bugsVerifiedCount: number;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  positions: PositionKey[];
  teamName: string;
  githubUsername?: string;
  trainingLevel: 1 | 2 | 3; // Bậc đào tạo (mở khóa trang bài tập Lv1 -> Lv2 -> Lv3)
  streakWeeks: number;
  attendanceRate: number;
  isAvailable: boolean;
  zaloLinked: boolean;
  zaloLinkedAt?: string;
  createdAtIso?: string;
  notificationPrefs?: NotificationPrefs;
  stats?: ContributionStats;
  achievements: AchievementRecord[];
}

export type ContributionRange = 'week' | 'month' | 'all';

export interface MemberContributionRow {
  userId: string;
  fullName: string;
  teamName: string;
  role: UserRole;
  commitCount: number;
  mergedPrCount: number;
  openPrCount: number;
  bugsFixedCount: number;
  bugsVerifiedCount: number;
  achievementsCount: number;
  totalContributions: number;
}

export interface TopLeaderboardEntry {
  rank: number;
  userId: string;
  fullName: string;
  teamName: string;
  value: number;
}

export interface ContributionStatsResponse {
  locked: boolean;
  lockReason?: string;
  canViewAll: boolean;
  range: ContributionRange;
  me?: MemberContributionRow;
  leaderboards?: {
    topCommits: TopLeaderboardEntry[];
    topPrs: TopLeaderboardEntry[];
    topAchievements: TopLeaderboardEntry[];
  };
  allMembers?: MemberContributionRow[];
}

export interface RoomState {
  roomCode: string;
  status: RoomStatusType;
  note: string;
  temporaryRoom?: string;
  revertAt?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ShiftItem {
  id: string;
  dayKey: 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'CN';
  dateStr: string;
  shiftNumber: 1 | 2 | 3 | 4 | 5 | 6;
  startTime: string;
  endTime: string;
  leadName: string;
  maxSlot: number;
  registeredCount: number;
  isRegistered: boolean;
  isAssigned: boolean;
  hoursUntilStart: number;
  roster: {
    id: string;
    fullName: string;
    email: string;
    status: 'CHECKED_IN' | 'PENDING' | 'EXCUSED';
    checkInTime?: string;
    distanceMeters?: number;
  }[];
}

export interface LeaveTicket {
  id: string;
  studentName: string;
  studentEmail: string;
  shiftLabel: string;
  type: 'LEAVE' | 'LATE';
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  reviewNote?: string;
}

export interface ProjectItem {
  id: string;
  code: string;
  name: string;
  description: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'REVIEWING' | 'RELEASED' | 'ARCHIVED';
  visibility: 'PUBLIC' | 'PRIVATE';
  leadName: string;
  repoUrl: string;
  progress: number;
  members: {
    id: string;
    fullName: string;
    email: string;
    position: PositionKey;
    isLead: boolean;
    canTest: boolean;
    isDeliverableVerified: boolean;
    teamName?: string;
    role?: UserRole;
    githubUsername?: string;
    positions?: PositionKey[];
    achievements?: AchievementRecord[];
  }[];
  applications: {
    id: string;
    fullName: string;
    email: string;
    position: PositionKey;
    note: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
  }[];
  githubActivities: {
    id: string;
    type: 'COMMIT' | 'PR_MERGED' | 'PR_OPEN';
    branch: string;
    authorName: string;
    githubUsername: string;
    message: string;
    ref: string;
    filesChanged?: number;
    timestamp: string;
  }[];
}

export interface TestCaseItem {
  id: string;
  suiteId: string;
  code: string;
  title: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  precondition: string;
  steps: { stepNumber: number; action: string; expected: string }[];
}

export interface TestRunItem {
  id: string;
  projectId: string;
  title: string;
  status: 'OPEN' | 'CLOSED';
  createdAt: string;
  results: {
    id: string;
    testCaseId: string;
    status: 'UNTESTED' | 'PASSED' | 'FAILED' | 'BLOCKED' | 'SKIPPED';
    actualResult: string;
  }[];
}

export type BugSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type BugStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'REOPENED';

export interface BugItem {
  id: string;
  projectId: string;
  code: string;
  title: string;
  stepsToReproduce: string;
  expectedResult: string;
  actualResult: string;
  severity: BugSeverity;
  status: BugStatus;
  reporterEmail: string;
  reporterName: string;
  fixerEmail?: string;
  fixerName?: string;
  fixReference?: string;
  evidenceUrls: { name: string; url: string }[];
  updatedAt: string;
}

export interface TrainingRubricItem {
  id: string;
  label: string;
}

export type TrainingTaskSequenceState =
  | 'LOCKED_LEVEL'
  | 'LOCKED_PREVIOUS'
  | 'UNASSIGNED'
  | 'ACTIVE'
  | 'SUBMITTED_PENDING'
  | 'REJECTED'
  | 'APPROVED';

export interface TraineeTaskAssignmentInfo {
  id: string;
  assignedAt: string;
  assignedAtIso: string;
  assignedByName: string;
  durationDays: number;
  dueAtIso: string;
  dueAtLabel: string;
  note?: string;
}

export interface TraineeAssignmentTaskRow {
  taskId: string;
  level: 1 | 2 | 3;
  orderIndex: number;
  title: string;
  isRequired: boolean;
  defaultDurationDays: number;
  sequenceState: TrainingTaskSequenceState;
  assignment?: TraineeTaskAssignmentInfo;
  latestSubmissionStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  lateMinutes: number;
}

export interface TraineeAssignmentOverview {
  traineeId: string;
  fullName: string;
  email: string;
  teamName: string;
  trainingLevel: 1 | 2 | 3;
  tasks: TraineeAssignmentTaskRow[];
}

export interface TrainingSubmissionAttempt {
  id: string;
  attemptNumber: number;
  submittedAt: string;
  mode: 'GITHUB' | 'FILE_LINK';
  githubUrl?: string;
  demoUrl?: string;
  artifactUrl?: string;
  fileName?: string;
  note: string;
  selfCheckedIds: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerName?: string;
  reviewerNote?: string;
  passedRubricIds?: string[];
  reviewedAt?: string;
  dueAtSnapshotIso?: string;
  lateMinutes?: number;
}

export interface TrainingTaskItem {
  id: string;
  level: 1 | 2 | 3;
  orderIndex?: number;
  defaultDurationDays?: number;
  taskType: 'CODE' | 'QA_FILE';
  title: string;
  description: string;
  docsUrl: string;
  isRequired: boolean;
  status: 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  sequenceState?: TrainingTaskSequenceState;
  assignment?: TraineeTaskAssignmentInfo;
  submissionLink?: string;
  reviewerNote?: string;
  rubric: TrainingRubricItem[];
  submissions: TrainingSubmissionAttempt[];
}

export interface TrainingSubmissionReview {
  id: string;
  taskId?: string;
  traineeId: string;
  traineeName: string;
  traineeEmail: string;
  taskTitle: string;
  level: 1 | 2 | 3;
  mode: 'GITHUB' | 'FILE_LINK';
  submissionLink: string;
  demoUrl?: string;
  fileName?: string;
  note?: string;
  rubric: TrainingRubricItem[];
  passedRubricIds?: string[];
  reviewerNote?: string;
  attemptNumber: number;
  submittedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  attendancePercent: number;
  completedRequiredPercent: number;
  lateMinutes?: number;
  dueAtLabel?: string;
  dueAtSnapshotIso?: string;
}

export interface AttendanceLogItem {
  id: string;
  timestamp: string;
  shiftLabel: string;
  locationStatus: string;
  onTime: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'SYSTEM' | 'EVENT' | 'URGENT';
  createdAt: string;
  isRead: boolean;
  route?: string;
  broadcastId?: string;
}

export interface CertificateRecord {
  code: string;
  recipientName: string;
  recipientEmail: string;
  projectName: string;
  projectCode: string;
  position: string;
  issuedDate: string;
  approvedBy: string;
  summary: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface WorkshopBroadcast {
  id: string;
  kind: BroadcastKind;
  title: string;
  content: string;
  audienceType: BroadcastAudience;
  targetTeam?: string;
  targetUserIds?: string[];
  targetUserNames?: string[];
  eventTimeOrDue?: string;
  location?: string;
  channels: DeliveryChannel[];
  sendEmail?: boolean;
  requireAckModal?: boolean;
  createdAt: string;
  createdAtIso?: string;
  createdBy: string;
  acknowledgedByIds: string[];
  eligibleCount?: number;
  unackedUserNames?: string[];
}

export interface ToastMessage {
  id: string;
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}
