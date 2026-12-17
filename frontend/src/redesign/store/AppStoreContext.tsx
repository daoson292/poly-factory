import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, getStoredToken, IS_DEV_MODE, setStoredToken } from '../services/api';
import { wsClient } from '../services/ws';
import {
  AccountStatus,
  AchievementRecord,
  AttendanceLogItem,
  AuditLogItem,
  BroadcastAudience,
  BroadcastKind,
  BugItem,
  BugSeverity,
  BugStatus,
  CertificateRecord,
  ContributionRange,
  ContributionStatsResponse,
  DeliveryChannel,
  LeaveTicket,
  NotificationItem,
  NotificationPrefs,
  PositionKey,
  ProjectItem,
  RoomState,
  RoomStatusType,
  ShiftItem,
  TestCaseItem,
  TestRunItem,
  ToastMessage,
  TraineeAssignmentOverview,
  TrainingRubricItem,
  TrainingSubmissionReview,
  TrainingTaskItem,
  UserAccount,
  UserRole,
  WorkshopBroadcast,
} from './types';
import { computeUnifiedUnreadCount } from './training-and-notifications';
import { INITIAL_ROLE_PERMS, INITIAL_ROOM, INITIAL_USERS } from './initialData';

export type SurfaceStyle = 'lark' | 'notion';
export type AccentStyle = 'blue' | 'orange';

interface AppStoreContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  currentUser: UserAccount;
  surface: SurfaceStyle;
  accent: AccentStyle;
  setSurface: (s: SurfaceStyle) => void;
  setAccent: (a: AccentStyle) => void;
  loginAsRole: (role: UserRole, email?: string) => Promise<boolean>;
  loginPendingOnboarding: (email: string) => Promise<boolean>;
  completeOnboarding: (fullName: string, positions: PositionKey[]) => Promise<void>;
  logout: () => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  switchDemoRole: (role: UserRole) => Promise<void>;
  hasPermission: (node: string) => boolean;

  users: UserAccount[];
  room: RoomState;
  shifts: ShiftItem[];
  holidays: { date: string; name: string }[];
  tickets: LeaveTicket[];
  projects: ProjectItem[];
  testCases: TestCaseItem[];
  testRuns: TestRunItem[];
  bugs: BugItem[];
  trainingTasks: TrainingTaskItem[];
  trainingReviews: TrainingSubmissionReview[];
  trainingAssignments: TraineeAssignmentOverview[];
  contributionStats: ContributionStatsResponse | null;
  contributionRange: ContributionRange;
  setContributionRange: (range: ContributionRange) => Promise<void>;
  attendanceLogs: AttendanceLogItem[];
  notifications: NotificationItem[];
  broadcasts: WorkshopBroadcast[];
  unifiedUnreadCount: number;
  certificates: CertificateRecord[];
  auditLogs: AuditLogItem[];
  rolePerms: Record<UserRole, string[]>;
  urgentBannerDismissed: boolean;
  toasts: ToastMessage[];

  notify: (text: string, undo?: { label: string; onUndo: () => void }) => void;
  dismissToast: (id: string) => void;
  dismissUrgentBanner: () => void;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateRoomStatus: (
    status: RoomStatusType,
    note: string,
    temporaryRoom?: string,
    revertAt?: string,
    autoBroadcast?: boolean,
    sendEmail?: boolean,
  ) => Promise<void>;
  createBroadcast: (input: {
    kind: BroadcastKind;
    title: string;
    content: string;
    audienceType: BroadcastAudience;
    targetTeam?: string;
    targetUserIds?: string[];
    eventTimeOrDue?: string;
    location?: string;
    channels: DeliveryChannel[];
    requireAckModal?: boolean;
  }) => Promise<void>;
  toggleBroadcastAck: (broadcastId: string) => Promise<void>;
  markBroadcastRead: (broadcastId: string) => Promise<void>;
  markAllBroadcastsRead: () => Promise<void>;
  updateNotificationPrefs: (prefs: NotificationPrefs) => Promise<void>;
  toggleShiftRegistration: (shiftId: string) => Promise<void>;
  copyLastWeekShifts: () => Promise<void>;
  submitLeaveTicket: (shiftLabel: string, type: 'LEAVE' | 'LATE', reason: string) => Promise<void>;
  reviewLeaveTicket: (ticketId: string, decision: 'APPROVED' | 'REJECTED', note?: string) => Promise<void>;
  fetchStationQr: (shiftId: string) => Promise<{ shiftId: string; code: string; expiresInSec: number } | null>;
  checkInCurrentShift: (shiftId: string, code: string, distanceMeters: number) => Promise<boolean>;
  manualCheckInMember: (shiftId: string, email: string, reason: string) => Promise<void>;
  closeShift: (shiftId: string) => Promise<void>;
  createProject: (input: { code: string; name: string; description: string; repoUrl: string }) => Promise<void>;
  applyToProject: (projectId: string, position: PositionKey, note: string) => Promise<void>;
  reviewProjectApplication: (projectId: string, appId: string, decision: 'APPROVED' | 'REJECTED') => Promise<void>;
  toggleProjectMemberFlag: (projectId: string, memberId: string, field: 'canTest' | 'isDeliverableVerified') => Promise<void>;
  syncProjectGithub: (projectId: string) => Promise<void>;
  completeProjectRelease: (projectId: string) => Promise<void>;
  issueCertificate: (projectId: string, memberEmail: string) => Promise<CertificateRecord | null>;
  verifyCertificateByCode: (code: string) => Promise<CertificateRecord | null>;
  updateTestRunResult: (
    runId: string,
    resultId: string,
    status: 'PASSED' | 'FAILED' | 'BLOCKED' | 'SKIPPED',
    actualResult: string,
  ) => Promise<void>;
  closeTestRun: (runId: string) => Promise<void>;
  createBug: (input: {
    projectId: string;
    title: string;
    severity: BugSeverity;
    stepsToReproduce: string;
    expectedResult: string;
    actualResult: string;
    evidenceUrls: { name: string; url: string }[];
  }) => Promise<void>;
  updateBugStatus: (bugId: string, status: BugStatus, fixReference?: string) => Promise<void>;
  triageBug: (bugId: string, severity: BugSeverity, fixerEmail?: string) => Promise<void>;
  submitTrainingTask: (
    taskId: string,
    payload: {
      mode: 'GITHUB' | 'FILE_LINK';
      githubUrl?: string;
      demoUrl?: string;
      artifactUrl?: string;
      fileName?: string;
      note: string;
      selfCheckedIds: string[];
    },
  ) => Promise<void>;
  createTrainingTask: (input: {
    level: 1 | 2 | 3;
    orderIndex?: number;
    taskType: 'CODE' | 'QA_FILE';
    title: string;
    description: string;
    docsUrl: string;
    isRequired: boolean;
    defaultDurationDays: number;
    rubric: TrainingRubricItem[];
  }) => Promise<boolean>;
  updateTrainingTask: (
    taskId: string,
    input: Partial<{
      level: 1 | 2 | 3;
      orderIndex: number;
      taskType: 'CODE' | 'QA_FILE';
      title: string;
      description: string;
      docsUrl: string;
      isRequired: boolean;
      defaultDurationDays: number;
      rubric: TrainingRubricItem[];
    }>,
  ) => Promise<boolean>;
  deleteTrainingTask: (taskId: string) => Promise<boolean>;
  assignTrainingTask: (input: {
    traineeId: string;
    taskId: string;
    durationDays?: number;
    assignedAtIso?: string;
    customDueAtIso?: string;
    note?: string;
  }) => Promise<boolean>;
  reviewTrainingSubmission: (
    subId: string,
    decision: 'APPROVED' | 'REJECTED',
    note?: string,
    passedRubricIds?: string[],
    options?: {
      autoAssignNextTask?: boolean;
      nextTaskDurationDays?: number;
      extendDays?: number;
    },
  ) => Promise<void>;
  advanceTraineeStage: (traineeId: string) => Promise<void>;
  approveTraineePromotion: (traineeId: string) => Promise<void>;
  updateOwnProfile: (input: {
    fullName: string;
    githubUsername: string;
    positions: PositionKey[];
    isAvailable: boolean;
  }) => Promise<void>;
  markZaloLinked: () => Promise<void>;
  createZaloLinkCode: () => Promise<string | null>;
  addWhitelistUsers: (entries: { fullName: string; email: string; role: UserRole }[]) => Promise<void>;
  updateUserStatus: (userId: string, status: AccountStatus) => Promise<void>;
  grantAchievement: (
    userId: string,
    input: { title: string; category: AchievementRecord['category']; projectCode?: string; detail: string },
  ) => Promise<void>;
  toggleRolePermission: (role: UserRole, nodeId: string) => Promise<void>;
  downloadAttendanceCsv: () => Promise<void>;
}

const ROLE_ORDER: UserRole[] = ['TRAINEE', 'MEMBER', 'TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'];

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [surface, setSurfaceState] = useState<SurfaceStyle>('lark');
  const [accent, setAccentState] = useState<AccentStyle>('blue');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<UserAccount>(INITIAL_USERS[0]);
  const [effectivePerms, setEffectivePerms] = useState<string[]>(INITIAL_ROLE_PERMS.TEAM_LEAD);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [room, setRoom] = useState<RoomState>(INITIAL_ROOM);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [holidays] = useState<{ date: string; name: string }[]>([
    { date: '2026-11-20', name: 'Ngày Nhà giáo Việt Nam 20/11' },
  ]);
  const [tickets, setTickets] = useState<LeaveTicket[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [testCases, setTestCases] = useState<TestCaseItem[]>([]);
  const [testRuns, setTestRuns] = useState<TestRunItem[]>([]);
  const [bugs, setBugs] = useState<BugItem[]>([]);
  const [trainingTasks, setTrainingTasks] = useState<TrainingTaskItem[]>([]);
  const [trainingReviews, setTrainingReviews] = useState<TrainingSubmissionReview[]>([]);
  const [trainingAssignments, setTrainingAssignments] = useState<TraineeAssignmentOverview[]>([]);
  const [contributionStats, setContributionStats] = useState<ContributionStatsResponse | null>(null);
  const [contributionRange, setContributionRangeState] = useState<ContributionRange>('week');
  const contributionRangeRef = useRef<ContributionRange>('week');
  const currentUserIdRef = useRef<string>(INITIAL_USERS[0].id);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLogItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<WorkshopBroadcast[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [rolePerms, setRolePerms] = useState<Record<UserRole, string[]>>(INITIAL_ROLE_PERMS);
  const [urgentBannerDismissed, setUrgentBannerDismissed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.documentElement.dataset.surface = surface;
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.theme = 'light';
  }, [surface, accent]);

  const notify = useCallback((text: string, undo?: { label: string; onUndo: () => void }) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, undoLabel: undo?.label, onUndo: undo?.onUndo }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallback = 'Thao tác chưa hoàn tất.') => {
      if (err instanceof ApiError) {
        notify(err.message);
      } else if (err instanceof Error) {
        notify(err.message || fallback);
      } else {
        notify(fallback);
      }
    },
    [notify],
  );

  const hasPermission = useCallback(
    (node: string) => {
      if (effectivePerms.includes(node)) return true;
      const roleIdx = ROLE_ORDER.indexOf(currentUser.role);
      for (let i = 0; i <= roleIdx; i++) {
        const r = ROLE_ORDER[i];
        if (rolePerms[r]?.includes(node)) return true;
      }
      return false;
    },
    [currentUser.role, effectivePerms, rolePerms],
  );

  useEffect(() => {
    currentUserIdRef.current = currentUser.id;
  }, [currentUser.id]);

  const hydrateWorkspace = useCallback(async (userObj: UserAccount, perms: string[]) => {
    setCurrentUser(userObj);
    currentUserIdRef.current = userObj.id;
    setEffectivePerms(perms);
    setIsAuthenticated(true);
    wsClient.connect();

    if (userObj.status === 'PENDING_ACTIVATION') return;

    const can = (n: string) => perms.includes(n);
    const isHighRole =
      userObj.role === 'TEAM_LEAD' || userObj.role === 'LAB_MANAGER' || userObj.role === 'DEVELOPER';
    const activeRange = contributionRangeRef.current;
    const tasks: Array<Promise<void>> = [
      api.get<RoomState>('/rooms/current').then(setRoom).catch(() => {}),
      api.get<WorkshopBroadcast[]>('/announcements').then(setBroadcasts).catch(() => {}),
      api.get<NotificationItem[]>('/notifications').then(setNotifications).catch(() => {}),
      api.get<ShiftItem[]>('/shifts').then(setShifts).catch(() => {}),
      api.get<AttendanceLogItem[]>('/attendance/my-logs').then(setAttendanceLogs).catch(() => {}),
      api.get<LeaveTicket[]>('/tickets').then(setTickets).catch(() => {}),
      api.get<TrainingTaskItem[]>('/training/stages').then(setTrainingTasks).catch(() => {}),
      api
        .get<ContributionStatsResponse>(`/stats/contributions?range=${activeRange}`)
        .then(setContributionStats)
        .catch(() => setContributionStats(null)),
      api
        .get<{ certificates?: CertificateRecord[] }>(`/users/${userObj.id}/achievements`)
        .then((res) => setCertificates(res.certificates || []))
        .catch(() => {}),
    ];

    if (isHighRole) {
      tasks.push(api.get<UserAccount[]>('/users').then(setUsers).catch(() => {}));
    } else {
      setUsers([]);
    }

    if (can('training.task.review')) {
      tasks.push(api.get<TrainingSubmissionReview[]>('/training/reviews').then(setTrainingReviews).catch(() => {}));
      tasks.push(
        api.get<TraineeAssignmentOverview[]>('/training/assignments').then(setTrainingAssignments).catch(() => {}),
      );
    } else {
      setTrainingReviews([]);
      setTrainingAssignments([]);
    }

    if (can('project.view.private')) {
      tasks.push(api.get<ProjectItem[]>('/projects').then(setProjects).catch(() => {}));
    } else {
      setProjects([]);
    }

    if (can('testing.run.execute') || can('testing.bug.report') || can('testing.bug.verify')) {
      tasks.push(
        api
          .get<{ testCases: TestCaseItem[]; testRuns: TestRunItem[]; bugs: BugItem[] }>('/testing/overview')
          .then((ov) => {
            setTestCases(ov.testCases);
            setTestRuns(ov.testRuns);
            setBugs(ov.bugs);
          })
          .catch(() => {}),
      );
    } else {
      setTestCases([]);
      setTestRuns([]);
      setBugs([]);
    }

    if (can('system.config.manage') || can('member.status.manage')) {
      tasks.push(api.get<Record<UserRole, string[]>>('/admin/polyperms').then(setRolePerms).catch(() => {}));
      tasks.push(api.get<AuditLogItem[]>('/admin/audit-logs').then(setAuditLogs).catch(() => {}));
    }

    await Promise.all(tasks);
  }, []);

  // Bootstrap authentication session
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const url = new URL(window.location.href);
        const oauthToken = url.searchParams.get('token');
        const oauthErr = url.searchParams.get('error');
        if (oauthToken) {
          setStoredToken(oauthToken);
          window.sessionStorage.removeItem('pf_logged_out');
          url.searchParams.delete('token');
          window.history.replaceState({}, '', url.pathname + url.search);
        } else if (oauthErr) {
          notify(oauthErr);
          url.searchParams.delete('error');
          window.history.replaceState({}, '', url.pathname + url.search);
        }

        const existingToken = getStoredToken();
        if (existingToken) {
          const me = await api.get<{ user: UserAccount; permissions: string[] }>('/auth/me');
          if (!cancelled) await hydrateWorkspace(me.user, me.permissions);
          return;
        }

        // Try refresh cookie or dev auto-login
        try {
          const ref = await api.post<{ accessToken: string; user: UserAccount; permissions: string[] }>('/auth/refresh');
          setStoredToken(ref.accessToken);
          if (!cancelled) await hydrateWorkspace(ref.user, ref.permissions);
          return;
        } catch {
          // ignore
        }

        if (IS_DEV_MODE && window.sessionStorage.getItem('pf_logged_out') !== '1') {
          const dev = await api.post<{ accessToken: string; user: UserAccount; permissions: string[] }>('/auth/dev-login', {
            role: 'TEAM_LEAD',
          });
          setStoredToken(dev.accessToken);
          if (!cancelled) await hydrateWorkspace(dev.user, dev.permissions);
        }
      } catch {
        setStoredToken(null);
        setIsAuthenticated(false);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    boot();
    return () => {
      cancelled = true;
    };
  }, [hydrateWorkspace, notify]);

  // Listen to WebSocket realtime events
  useEffect(() => {
    const unsub = wsClient.onEvent((event, data) => {
      if (event === 'room:updated') {
        const nextRoom = data as RoomState;
        setRoom(nextRoom);
        setUrgentBannerDismissed(false);
      } else if (event === 'broadcast:new') {
        const nextBc = data as WorkshopBroadcast;
        setBroadcasts((prev) => (prev.some((b) => b.id === nextBc.id) ? prev : [nextBc, ...prev]));
      } else if (event === 'broadcast:ack') {
        const { broadcastId, userId, acked } = data as { broadcastId: string; userId: string; acked: boolean };
        setBroadcasts((prev) =>
          prev.map((b) => {
            if (b.id !== broadcastId) return b;
            const set = new Set(b.acknowledgedByIds);
            if (acked) set.add(userId);
            else set.delete(userId);
            return { ...b, acknowledgedByIds: Array.from(set) };
          }),
        );
        if (acked && userId === currentUserIdRef.current) {
          setNotifications((prev) =>
            prev.map((n) => (n.broadcastId === broadcastId ? { ...n, isRead: true } : n)),
          );
        }
      } else if (event === 'notification:new') {
        const nextNotif = data as NotificationItem;
        setNotifications((prev) => (prev.some((n) => n.id === nextNotif.id) ? prev : [nextNotif, ...prev]));
      } else if (event === 'ticket:updated') {
        const nextTk = data as LeaveTicket;
        setTickets((prev) =>
          prev.some((t) => t.id === nextTk.id)
            ? prev.map((t) => (t.id === nextTk.id ? nextTk : t))
            : [nextTk, ...prev],
        );
      }
    });
    return () => unsub();
  }, []);

  const setSurface = useCallback((s: SurfaceStyle) => setSurfaceState(s), []);
  const setAccent = useCallback((a: AccentStyle) => setAccentState(a), []);

  const loginAsRole = useCallback(
    async (role: UserRole, email?: string): Promise<boolean> => {
      try {
        window.sessionStorage.removeItem('pf_logged_out');
        const res = await api.post<{ accessToken: string; user: UserAccount; permissions: string[] }>('/auth/dev-login', {
          role,
          ...(email ? { email } : {}),
        });
        setStoredToken(res.accessToken);
        await hydrateWorkspace(res.user, res.permissions);
        return true;
      } catch (err) {
        handleApiError(err, 'Đăng nhập không thành công.');
        return false;
      }
    },
    [handleApiError, hydrateWorkspace],
  );

  const switchDemoRole = useCallback(
    async (role: UserRole) => {
      const ok = await loginAsRole(role);
      if (ok) {
        const label =
          role === 'TRAINEE'
            ? 'Thực tập sinh'
            : role === 'MEMBER'
            ? 'Thành viên'
            : role === 'TEAM_LEAD'
            ? 'Trưởng ca'
            : role === 'LAB_MANAGER'
            ? 'Chủ nhiệm xưởng'
            : 'Kỹ sư vận hành';
        notify(`Đã chuyển tài khoản thật sang vai trò ${label}.`);
      }
    },
    [loginAsRole, notify],
  );

  const loginPendingOnboarding = useCallback(
    async (email: string) => {
      return loginAsRole('TRAINEE', email);
    },
    [loginAsRole],
  );

  const completeOnboarding = useCallback(
    async (fullName: string, positions: PositionKey[]) => {
      try {
        await api.post<UserAccount>('/auth/onboarding', { fullName, positions });
        const me = await api.get<{ user: UserAccount; permissions: string[] }>('/auth/me');
        await hydrateWorkspace(me.user, me.permissions);
        notify('Chào mừng bạn đã kích hoạt thành công tài khoản PolyFactory!');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, hydrateWorkspace, notify],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    window.sessionStorage.setItem('pf_logged_out', '1');
    setStoredToken(null);
    wsClient.disconnect();
    setIsAuthenticated(false);
    notify('Đã đăng xuất khỏi phiên làm việc.');
  }, [notify]);

  const logoutAllDevices = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } catch {
      // ignore
    }
    window.sessionStorage.setItem('pf_logged_out', '1');
    setStoredToken(null);
    wsClient.disconnect();
    setIsAuthenticated(false);
    notify('Đã thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị.');
  }, [notify]);

  const updateRoomStatus = useCallback(
    async (
      status: RoomStatusType,
      note: string,
      temporaryRoom?: string,
      revertAt?: string,
      autoBroadcast = true,
      sendEmail = false,
    ) => {
      try {
        const updated = await api.patch<RoomState>('/rooms/current', {
          status,
          note,
          temporaryRoom,
          revertAt,
          autoBroadcast,
          sendEmail,
        });
        setRoom(updated);
        setUrgentBannerDismissed(false);
        const isAbnormal = status !== 'OPEN' || Boolean(updated.temporaryRoom);
        notify(
          isAbnormal && autoBroadcast
            ? 'Đã cập nhật phòng & phát thông báo realtime tới mọi thành viên.'
            : `Đã cập nhật trạng thái phòng xưởng ${updated.roomCode}.`,
        );
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const createBroadcast = useCallback(
    async (input: {
      kind: BroadcastKind;
      title: string;
      content: string;
      audienceType: BroadcastAudience;
      targetTeam?: string;
      targetUserIds?: string[];
      eventTimeOrDue?: string;
      location?: string;
      channels: DeliveryChannel[];
      requireAckModal?: boolean;
    }) => {
      try {
        const created = await api.post<WorkshopBroadcast>('/announcements', {
          kind: input.kind,
          title: input.title,
          content: input.content,
          audienceType: input.audienceType,
          targetTeam: input.targetTeam,
          targetUserIds: input.targetUserIds,
          eventTimeOrDue: input.eventTimeOrDue,
          location: input.location,
          sendEmail: input.channels.includes('EMAIL_FPT'),
          requireAckModal: input.requireAckModal,
        });
        setBroadcasts((prev) => (prev.some((b) => b.id === created.id) ? prev : [created, ...prev]));
        notify(
          created.sendEmail
            ? 'Đã đăng thông báo realtime & gửi email tới danh sách đã chọn.'
            : 'Đã đăng thông báo realtime lên Web!',
        );
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const markBroadcastRead = useCallback(
    async (broadcastId: string) => {
      setBroadcasts((prev) =>
        prev.map((bc) => {
          if (bc.id !== broadcastId || bc.acknowledgedByIds.includes(currentUser.id)) return bc;
          return { ...bc, acknowledgedByIds: [...bc.acknowledgedByIds, currentUser.id] };
        }),
      );
      setNotifications((prev) =>
        prev.map((n) => (n.broadcastId === broadcastId ? { ...n, isRead: true } : n)),
      );
      try {
        await api.post(`/announcements/${broadcastId}/read`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [currentUser.id, handleApiError],
  );

  const markAllBroadcastsRead = useCallback(async () => {
    const skippedMandatoryIds = new Set(
      broadcasts.filter((bc) => bc.requireAckModal === true).map((bc) => bc.id),
    );
    setBroadcasts((prev) =>
      prev.map((bc) =>
        bc.requireAckModal === true || bc.acknowledgedByIds.includes(currentUser.id)
          ? bc
          : { ...bc, acknowledgedByIds: [...bc.acknowledgedByIds, currentUser.id] },
      ),
    );
    setNotifications((prev) =>
      prev.map((n) =>
        n.broadcastId && !skippedMandatoryIds.has(n.broadcastId) ? { ...n, isRead: true } : n,
      ),
    );
    try {
      await api.post('/announcements/read-all');
      notify('Đã đánh dấu đọc các thông báo thường.');
    } catch (err) {
      handleApiError(err);
    }
  }, [broadcasts, currentUser.id, handleApiError, notify]);

  const toggleBroadcastAck = useCallback(
    async (broadcastId: string) => {
      try {
        const res = await api.post<{ broadcastId: string; acked: boolean }>(`/announcements/${broadcastId}/ack`);
        setBroadcasts((prev) =>
          prev.map((bc) => {
            if (bc.id !== broadcastId) return bc;
            const set = new Set(bc.acknowledgedByIds);
            if (res.acked) set.add(currentUser.id);
            else set.delete(currentUser.id);
            return { ...bc, acknowledgedByIds: Array.from(set) };
          }),
        );
        if (res.acked) {
          setNotifications((prev) =>
            prev.map((n) => (n.broadcastId === broadcastId ? { ...n, isRead: true } : n)),
          );
        }
      } catch (err) {
        handleApiError(err);
      }
    },
    [currentUser.id, handleApiError],
  );

  const updateNotificationPrefs = useCallback(
    async (prefs: NotificationPrefs) => {
      try {
        const updated = await api.patch<UserAccount>('/users/me/notification-prefs', {
          emailAlertEnabled: prefs.emailAlertEnabled,
        });
        setCurrentUser(updated);
        notify('Đã lưu cấu hình kênh nhận thông báo.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const toggleShiftRegistration = useCallback(
    async (shiftId: string) => {
      try {
        const res = await api.post<{ shiftId: string; isRegistered: boolean }>(`/shifts/${shiftId}/toggle-register`);
        const freshShifts = await api.get<ShiftItem[]>('/shifts');
        setShifts(freshShifts);
        notify(res.isRegistered ? 'Đã đăng ký ca trực thành công.' : 'Đã hủy đăng ký ca trực.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const copyLastWeekShifts = useCallback(async () => {
    try {
      const res = await api.post<{ added: number }>('/shifts/copy-last-week');
      const freshShifts = await api.get<ShiftItem[]>('/shifts');
      setShifts(freshShifts);
      notify(res.added > 0 ? `Đã sao chép thêm ${res.added} ca từ tuần trước.` : 'Các ca tuần trước đều đã có trong lịch tuần này.');
    } catch (err) {
      handleApiError(err);
    }
  }, [handleApiError, notify]);

  const closeShift = useCallback(
    async (shiftId: string) => {
      try {
        await api.post(`/shifts/${shiftId}/close`);
        notify('Đã đóng ca trực và ghi nhận chuyên cần.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const fetchStationQr = useCallback(async (shiftId: string) => {
    try {
      return await api.get<{ shiftId: string; code: string; expiresInSec: number }>(
        `/attendance/station/${shiftId}/qr`,
      );
    } catch {
      return null;
    }
  }, []);

  const checkInCurrentShift = useCallback(
    async (shiftId: string, code: string, distanceMeters: number): Promise<boolean> => {
      try {
        const log = await api.post<AttendanceLogItem>('/attendance/check-in', {
          shiftId,
          code,
          distanceMeters,
        });
        setAttendanceLogs((prev) => [log, ...prev]);
        const freshShifts = await api.get<ShiftItem[]>('/shifts');
        setShifts(freshShifts);
        notify('Điểm danh thành công! Đã ghi nhận vào lịch sử chuyên cần.');
        return true;
      } catch (err) {
        handleApiError(err);
        return false;
      }
    },
    [handleApiError, notify],
  );

  const manualCheckInMember = useCallback(
    async (shiftId: string, email: string, reason: string) => {
      try {
        await api.post('/attendance/manual-override', { shiftId, email, reason });
        const freshShifts = await api.get<ShiftItem[]>('/shifts');
        setShifts(freshShifts);
        notify(`Đã điểm danh tay cho ${email}.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const submitLeaveTicket = useCallback(
    async (shiftLabel: string, type: 'LEAVE' | 'LATE', reason: string) => {
      try {
        const tk = await api.post<LeaveTicket>('/tickets', { shiftLabel, type, reason });
        setTickets((prev) => (prev.some((t) => t.id === tk.id) ? prev : [tk, ...prev]));
        notify('Đã gửi đơn xin phép. Trưởng ca sẽ duyệt trên hệ thống.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const reviewLeaveTicket = useCallback(
    async (ticketId: string, decision: 'APPROVED' | 'REJECTED', note?: string) => {
      try {
        const updated = await api.patch<LeaveTicket>(`/tickets/${ticketId}/review`, {
          decision,
          reviewNote: note,
        });
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
        notify(decision === 'APPROVED' ? 'Đã duyệt đơn xin phép.' : 'Đã từ chối đơn xin phép.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const submitTrainingTask = useCallback(
    async (
      taskId: string,
      payload: {
        mode: 'GITHUB' | 'FILE_LINK';
        githubUrl?: string;
        demoUrl?: string;
        artifactUrl?: string;
        note: string;
        selfCheckedIds: string[];
      },
    ) => {
      try {
        const res = await api.post<{ attemptNumber: number }>(`/training/tasks/${taskId}/submit`, {
          mode: payload.mode === 'GITHUB' ? 'GITHUB' : 'EXTERNAL_LINK',
          githubUrl: payload.githubUrl,
          demoUrl: payload.demoUrl,
          artifactUrl: payload.artifactUrl,
          note: payload.note,
          selfCheckedIds: payload.selfCheckedIds,
        });
        const stages = await api.get<TrainingTaskItem[]>('/training/stages');
        setTrainingTasks(stages);
        notify(`Đã nộp bài lần ${res.attemptNumber} thành công!`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const setContributionRange = useCallback(
    async (range: ContributionRange) => {
      contributionRangeRef.current = range;
      setContributionRangeState(range);
      try {
        const res = await api.get<ContributionStatsResponse>(`/stats/contributions?range=${range}`);
        setContributionStats(res);
      } catch (err) {
        handleApiError(err, 'Không thể tải thống kê đóng góp.');
      }
    },
    [handleApiError],
  );

  const refreshTrainingLeaderData = useCallback(async () => {
    const [stages, reviews, assignments] = await Promise.all([
      api.get<TrainingTaskItem[]>('/training/stages').catch(() => null),
      hasPermission('training.task.review')
        ? api.get<TrainingSubmissionReview[]>('/training/reviews').catch(() => null)
        : Promise.resolve(null),
      hasPermission('training.task.review')
        ? api.get<TraineeAssignmentOverview[]>('/training/assignments').catch(() => null)
        : Promise.resolve(null),
    ]);
    if (stages) setTrainingTasks(stages);
    if (reviews) setTrainingReviews(reviews);
    if (assignments) setTrainingAssignments(assignments);
  }, [hasPermission]);

  const createTrainingTask = useCallback(
    async (input: {
      level: 1 | 2 | 3;
      orderIndex?: number;
      taskType: 'CODE' | 'QA_FILE';
      title: string;
      description: string;
      docsUrl: string;
      isRequired: boolean;
      defaultDurationDays: number;
      rubric: TrainingRubricItem[];
    }): Promise<boolean> => {
      try {
        await api.post('/training/tasks', input);
        await refreshTrainingLeaderData();
        notify(`Đã thêm bài tập "${input.title}" vào Training Bậc ${input.level}.`);
        return true;
      } catch (err) {
        handleApiError(err, 'Không thể tạo bài tập Training.');
        return false;
      }
    },
    [handleApiError, notify, refreshTrainingLeaderData],
  );

  const updateTrainingTask = useCallback(
    async (
      taskId: string,
      input: Partial<{
        level: 1 | 2 | 3;
        orderIndex: number;
        taskType: 'CODE' | 'QA_FILE';
        title: string;
        description: string;
        docsUrl: string;
        isRequired: boolean;
        defaultDurationDays: number;
        rubric: TrainingRubricItem[];
      }>,
    ): Promise<boolean> => {
      try {
        await api.patch(`/training/tasks/${taskId}`, input);
        await refreshTrainingLeaderData();
        notify('Đã cập nhật bài tập Training.');
        return true;
      } catch (err) {
        handleApiError(err, 'Không thể cập nhật bài tập Training.');
        return false;
      }
    },
    [handleApiError, notify, refreshTrainingLeaderData],
  );

  const deleteTrainingTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      try {
        await api.delete(`/training/tasks/${taskId}`);
        await refreshTrainingLeaderData();
        notify('Đã xóa bài tập Training.');
        return true;
      } catch (err) {
        handleApiError(err, 'Không thể xóa bài tập Training.');
        return false;
      }
    },
    [handleApiError, notify, refreshTrainingLeaderData],
  );

  const assignTrainingTask = useCallback(
    async (input: {
      traineeId: string;
      taskId: string;
      durationDays?: number;
      assignedAtIso?: string;
      customDueAtIso?: string;
      note?: string;
    }): Promise<boolean> => {
      try {
        await api.put('/training/assignments', input);
        await refreshTrainingLeaderData();
        notify('Đã giao bài & cập nhật hạn nộp cho thực tập sinh.');
        return true;
      } catch (err) {
        handleApiError(err, 'Không thể giao bài / cập nhật hạn nộp.');
        return false;
      }
    },
    [handleApiError, notify, refreshTrainingLeaderData],
  );

  const reviewTrainingSubmission = useCallback(
    async (
      subId: string,
      decision: 'APPROVED' | 'REJECTED',
      note?: string,
      passedRubricIds: string[] = [],
      options?: {
        autoAssignNextTask?: boolean;
        nextTaskDurationDays?: number;
        extendDays?: number;
      },
    ) => {
      try {
        await api.patch(`/training/reviews/${subId}`, {
          decision,
          reviewerNote: note,
          passedRubricIds,
          ...(options || {}),
        });
        await refreshTrainingLeaderData();
        notify(
          decision === 'APPROVED'
            ? options?.autoAssignNextTask
              ? 'Đã duyệt đạt bài tập và tự động giao bài tiếp theo.'
              : 'Đã duyệt đạt bài tập nhập môn.'
            : options?.extendDays && options.extendDays > 0
            ? `Đã yêu cầu sửa lại và gia hạn thêm ${options.extendDays} ngày.`
            : 'Đã gửi góp ý yêu cầu thực tập sinh bổ sung.',
        );
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, refreshTrainingLeaderData],
  );

  const advanceTraineeStage = useCallback(
    async (traineeId: string) => {
      try {
        const res = await api.post<{ trainingLevel: number }>(`/training/trainees/${traineeId}/advance-stage`);
        const freshUsers = await api.get<UserAccount[]>('/users');
        setUsers(freshUsers);
        if (hasPermission('training.task.review')) {
          api.get<TraineeAssignmentOverview[]>('/training/assignments').then(setTrainingAssignments).catch(() => {});
        }
        if (traineeId === currentUser.id) {
          const me = await api.get<{ user: UserAccount; permissions: string[] }>('/auth/me');
          await hydrateWorkspace(me.user, me.permissions);
        }
        notify(`Đã duyệt mở khóa Training Bậc ${res.trainingLevel}.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [currentUser.id, handleApiError, hasPermission, hydrateWorkspace, notify],
  );

  const approveTraineePromotion = useCallback(
    async (traineeId: string) => {
      try {
        await api.post(`/training/trainees/${traineeId}/promote-member`);
        const freshUsers = await api.get<UserAccount[]>('/users');
        setUsers(freshUsers);
        if (hasPermission('training.task.review')) {
          api.get<TraineeAssignmentOverview[]>('/training/assignments').then(setTrainingAssignments).catch(() => {});
        }
        notify('Đã duyệt thăng hạng lên Thành viên chính thức!');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, hasPermission, notify],
  );

  const createProject = useCallback(
    async (input: { code: string; name: string; description: string; repoUrl: string }) => {
      try {
        await api.post('/projects', input);
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify(`Đã tạo dự án "${input.name}" thành công.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const applyToProject = useCallback(
    async (projectId: string, position: PositionKey, note: string) => {
      try {
        await api.post(`/projects/${projectId}/apply`, { position, note });
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify('Đã gửi đơn ứng tuyển tham gia dự án.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const reviewProjectApplication = useCallback(
    async (projectId: string, appId: string, decision: 'APPROVED' | 'REJECTED') => {
      try {
        await api.patch(`/projects/${projectId}/applications/${appId}`, { decision });
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify(decision === 'APPROVED' ? 'Đã duyệt thành viên vào dự án.' : 'Đã từ chối đơn ứng tuyển.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const toggleProjectMemberFlag = useCallback(
    async (projectId: string, memberId: string, field: 'canTest' | 'isDeliverableVerified') => {
      const targetProj = projects.find((p) => p.id === projectId);
      const member = targetProj?.members.find((m) => m.id === memberId);
      if (!member) return;
      try {
        await api.patch(`/projects/${projectId}/members/${memberId}`, { [field]: !member[field] });
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify('Đã cập nhật quyền thành viên dự án.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, projects],
  );

  const syncProjectGithub = useCallback(
    async (projectId: string) => {
      try {
        const res = await api.post<{ syncedCount: number }>(`/projects/${projectId}/github-sync`);
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify(`Đã đồng bộ ${res.syncedCount} hoạt động mới nhất từ GitHub REST API.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const completeProjectRelease = useCallback(
    async (projectId: string) => {
      try {
        await api.post(`/projects/${projectId}/release`);
        const list = await api.get<ProjectItem[]>('/projects');
        setProjects(list);
        notify('Chúc mừng! Dự án đã vượt qua Cổng nghiệm thu & xuất xưởng.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const issueCertificate = useCallback(
    async (projectId: string, memberEmail: string): Promise<CertificateRecord | null> => {
      try {
        const cert = await api.post<CertificateRecord>(`/projects/${projectId}/certificates`, { memberEmail });
        setCertificates((prev) => (prev.some((c) => c.code === cert.code) ? prev : [cert, ...prev]));
        notify(`Đã cấp chứng chỉ ${cert.code} cho ${cert.recipientName}.`);
        return cert;
      } catch (err) {
        handleApiError(err);
        return null;
      }
    },
    [handleApiError, notify],
  );

  const verifyCertificateByCode = useCallback(async (code: string): Promise<CertificateRecord | null> => {
    try {
      return await api.get<CertificateRecord>(`/certificates/verify/${encodeURIComponent(code.trim())}`);
    } catch {
      return null;
    }
  }, []);

  const refreshTesting = useCallback(async () => {
    const ov = await api.get<{ testCases: TestCaseItem[]; testRuns: TestRunItem[]; bugs: BugItem[] }>(
      '/testing/overview',
    );
    setTestCases(ov.testCases);
    setTestRuns(ov.testRuns);
    setBugs(ov.bugs);
  }, []);

  const updateTestRunResult = useCallback(
    async (
      runId: string,
      resultId: string,
      status: 'PASSED' | 'FAILED' | 'BLOCKED' | 'SKIPPED',
      actualResult: string,
    ) => {
      try {
        await api.patch(`/testing/runs/${runId}/results/${resultId}`, { status, actualResult });
        await refreshTesting();
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, refreshTesting],
  );

  const closeTestRun = useCallback(
    async (runId: string) => {
      try {
        await api.post(`/testing/runs/${runId}/close`);
        await refreshTesting();
        notify('Đã khóa sổ đợt kiểm thử.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, refreshTesting],
  );

  const createBug = useCallback(
    async (input: {
      projectId: string;
      title: string;
      severity: BugSeverity;
      stepsToReproduce: string;
      expectedResult: string;
      actualResult: string;
      evidenceUrls: { name: string; url: string }[];
    }) => {
      try {
        const created = await api.post<BugItem>('/testing/bugs', input);
        await refreshTesting();
        notify(`Đã tạo báo lỗi ${created.code}.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, refreshTesting],
  );

  const updateBugStatus = useCallback(
    async (bugId: string, status: BugStatus, fixReference?: string) => {
      try {
        await api.patch(`/testing/bugs/${bugId}/status`, { status, fixReference });
        await refreshTesting();
        notify('Đã cập nhật trạng thái lỗi.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, refreshTesting],
  );

  const triageBug = useCallback(
    async (bugId: string, severity: BugSeverity, fixerEmail?: string) => {
      try {
        await api.patch(`/testing/bugs/${bugId}/triage`, { severity, fixerEmail });
        await refreshTesting();
        notify('Đã cập nhật phân loại lỗi.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify, refreshTesting],
  );

  const updateOwnProfile = useCallback(
    async (input: {
      fullName: string;
      githubUsername: string;
      positions: PositionKey[];
      isAvailable: boolean;
    }) => {
      try {
        const updated = await api.patch<UserAccount>('/users/me/profile', input);
        setCurrentUser(updated);
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        notify('Đã lưu cập nhật hồ sơ cá nhân.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const createZaloLinkCode = useCallback(async () => {
    try {
      const res = await api.post<{ code: string }>('/auth/zalo-link-code');
      notify('Đã tạo mã liên kết Zalo Mini App (hiệu lực 5 phút).');
      return res.code;
    } catch (err) {
      handleApiError(err);
      return null;
    }
  }, [handleApiError, notify]);

  const markZaloLinked = useCallback(async () => {
    notify('Zalo Mini App sẽ tự động đồng bộ sau khi bạn nhập mã xác nhận trên ứng dụng Zalo (Giai đoạn 2).');
  }, [notify]);

  const addWhitelistUsers = useCallback(
    async (entries: { fullName: string; email: string; role: UserRole }[]) => {
      try {
        const res = await api.post<{ addedCount: number; skipped: Array<{ email: string; reason: string }> }>(
          '/admin/whitelist',
          { entries },
        );
        const freshUsers = await api.get<UserAccount[]>('/users');
        setUsers(freshUsers);
        notify(`Đã thêm ${res.addedCount} email vào Whitelist.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const updateUserStatus = useCallback(
    async (userId: string, status: AccountStatus) => {
      try {
        await api.patch(`/admin/users/${userId}/status`, { status });
        const freshUsers = await api.get<UserAccount[]>('/users');
        setUsers(freshUsers);
        notify('Đã cập nhật trạng thái tài khoản.');
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const grantAchievement = useCallback(
    async (
      userId: string,
      input: { title: string; category: AchievementRecord['category']; projectCode?: string; detail: string },
    ) => {
      try {
        await api.post(`/admin/users/${userId}/achievements`, input);
        const freshUsers = await api.get<UserAccount[]>('/users');
        setUsers(freshUsers);
        if (userId === currentUser.id) {
          const me = await api.get<{ user: UserAccount; permissions: string[] }>('/auth/me');
          setCurrentUser(me.user);
        }
        notify(`Đã cấp thẻ thành tựu "${input.title}".`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [currentUser.id, handleApiError, notify],
  );

  const toggleRolePermission = useCallback(
    async (role: UserRole, nodeId: string) => {
      try {
        const matrix = await api.patch<Record<UserRole, string[]>>('/admin/polyperms/toggle', { role, nodeId });
        setRolePerms(matrix);
        const me = await api.get<{ user: UserAccount; permissions: string[] }>('/auth/me');
        setEffectivePerms(me.permissions);
        notify(`Đã cập nhật quyền ${nodeId} cho ${role}.`);
      } catch (err) {
        handleApiError(err);
      }
    },
    [handleApiError, notify],
  );

  const downloadAttendanceCsv = useCallback(async () => {
    try {
      const csv = await api.get<string>('/admin/reports/attendance.csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'polyfactory-chuyen-can.csv';
      a.click();
      URL.revokeObjectURL(url);
      notify('Đã xuất báo cáo chuyên cần UTF-8 BOM từ server.');
    } catch (err) {
      handleApiError(err);
    }
  }, [handleApiError, notify]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await api.patch(`/notifications/${id}/read`).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => (n.broadcastId ? n : { ...n, isRead: true })));
    await api.post('/notifications/read-all').catch(() => {});
    notify('Đã đánh dấu thông báo cá nhân là đã đọc.');
  }, [notify]);

  const unifiedUnreadCount = useMemo(() => {
    const canProj = hasPermission('project.view.private');
    const canTest =
      hasPermission('testing.run.execute') ||
      hasPermission('testing.bug.report') ||
      hasPermission('testing.bug.verify');
    const visibleNotifs = notifications.filter((n) => {
      if (n.route?.startsWith('/projects') && !canProj) return false;
      if (n.route?.startsWith('/testing') && !canTest) return false;
      return true;
    });
    return computeUnifiedUnreadCount(visibleNotifs, broadcasts, currentUser);
  }, [broadcasts, currentUser, hasPermission, notifications]);

  const dismissUrgentBanner = useCallback(() => {
    setUrgentBannerDismissed(true);
  }, []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      isAuthenticated,
      isLoading,
      currentUser,
      surface,
      accent,
      setSurface,
      setAccent,
      loginAsRole,
      loginPendingOnboarding,
      completeOnboarding,
      logout,
      logoutAllDevices,
      switchDemoRole,
      hasPermission,
      users,
      room,
      shifts,
      holidays,
      tickets,
      projects,
      testCases,
      testRuns,
      bugs,
      trainingTasks,
      trainingReviews,
      trainingAssignments,
      contributionStats,
      contributionRange,
      setContributionRange,
      attendanceLogs,
      notifications,
      broadcasts,
      unifiedUnreadCount,
      certificates,
      auditLogs,
      rolePerms,
      urgentBannerDismissed,
      toasts,
      notify,
      dismissToast,
      dismissUrgentBanner,
      markNotificationRead,
      markAllNotificationsRead,
      updateRoomStatus,
      createBroadcast,
      toggleBroadcastAck,
      markBroadcastRead,
      markAllBroadcastsRead,
      updateNotificationPrefs,
      toggleShiftRegistration,
      copyLastWeekShifts,
      submitLeaveTicket,
      reviewLeaveTicket,
      fetchStationQr,
      checkInCurrentShift,
      manualCheckInMember,
      closeShift,
      createProject,
      applyToProject,
      reviewProjectApplication,
      toggleProjectMemberFlag,
      syncProjectGithub,
      completeProjectRelease,
      issueCertificate,
      verifyCertificateByCode,
      updateTestRunResult,
      closeTestRun,
      createBug,
      updateBugStatus,
      triageBug,
      submitTrainingTask,
      createTrainingTask,
      updateTrainingTask,
      deleteTrainingTask,
      assignTrainingTask,
      reviewTrainingSubmission,
      advanceTraineeStage,
      approveTraineePromotion,
      updateOwnProfile,
      markZaloLinked,
      createZaloLinkCode,
      addWhitelistUsers,
      updateUserStatus,
      grantAchievement,
      toggleRolePermission,
      downloadAttendanceCsv,
    }),
    [
      isAuthenticated,
      isLoading,
      currentUser,
      surface,
      accent,
      setSurface,
      setAccent,
      loginAsRole,
      loginPendingOnboarding,
      completeOnboarding,
      logout,
      logoutAllDevices,
      switchDemoRole,
      hasPermission,
      users,
      room,
      shifts,
      holidays,
      tickets,
      projects,
      testCases,
      testRuns,
      bugs,
      trainingTasks,
      trainingReviews,
      trainingAssignments,
      contributionStats,
      contributionRange,
      setContributionRange,
      attendanceLogs,
      notifications,
      broadcasts,
      unifiedUnreadCount,
      certificates,
      auditLogs,
      rolePerms,
      urgentBannerDismissed,
      toasts,
      notify,
      dismissToast,
      dismissUrgentBanner,
      markNotificationRead,
      markAllNotificationsRead,
      updateRoomStatus,
      createBroadcast,
      toggleBroadcastAck,
      markBroadcastRead,
      markAllBroadcastsRead,
      updateNotificationPrefs,
      toggleShiftRegistration,
      copyLastWeekShifts,
      submitLeaveTicket,
      reviewLeaveTicket,
      fetchStationQr,
      checkInCurrentShift,
      manualCheckInMember,
      closeShift,
      createProject,
      applyToProject,
      reviewProjectApplication,
      toggleProjectMemberFlag,
      syncProjectGithub,
      completeProjectRelease,
      issueCertificate,
      verifyCertificateByCode,
      updateTestRunResult,
      closeTestRun,
      createBug,
      updateBugStatus,
      triageBug,
      submitTrainingTask,
      createTrainingTask,
      updateTrainingTask,
      deleteTrainingTask,
      assignTrainingTask,
      reviewTrainingSubmission,
      advanceTraineeStage,
      approveTraineePromotion,
      updateOwnProfile,
      markZaloLinked,
      createZaloLinkCode,
      addWhitelistUsers,
      updateUserStatus,
      grantAchievement,
      toggleRolePermission,
      downloadAttendanceCsv,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
