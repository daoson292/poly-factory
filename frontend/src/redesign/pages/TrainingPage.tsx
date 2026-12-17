import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GitPullRequest,
  GraduationCap,
  ListChecks,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Timer,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { formatPercentVi } from '../store/level';
import {
  formatCountdownVi,
  formatDurationMinutesVi,
  previewDeadlineVnLabel,
} from '../store/training-and-notifications';
import {
  TraineeAssignmentOverview,
  TraineeAssignmentTaskRow,
  TrainingRubricItem,
  TrainingSubmissionReview,
  TrainingTaskItem,
  TrainingTaskSequenceState,
} from '../store/types';
import { Badge, Button, Dialog, EmptyState, Tabs, cx } from '../components/Primitives';
import ui from '../styles/ui.module.css';

interface StageMeta {
  level: 1 | 2 | 3;
  slug: string;
  name: string;
  title: string;
  subtitle: string;
  docsTitle: string;
  docsUrl: string;
  unlockRequirement: string;
}

const TRAINING_STAGES: StageMeta[] = [
  {
    level: 1,
    slug: 'lv1',
    name: 'Bậc 1',
    title: 'Nhập môn văn hóa & Git cơ bản',
    subtitle: 'Thiết lập môi trường xưởng, nắm nội quy P407 và thực hành quy trình Pull Request.',
    docsTitle: 'Tài liệu hướng dẫn Training Bậc 1 (Google Docs)',
    docsUrl: 'https://docs.google.com/document/d/tai-lieu-training-bac-1',
    unlockRequirement: 'Mặc định mở cho mọi thực tập sinh khi mới gia nhập xưởng.',
  },
  {
    level: 2,
    slug: 'lv2',
    name: 'Bậc 2',
    title: 'Thực chiến kỹ thuật & Kiểm thử QA',
    subtitle: 'Xây dựng màn hình đủ trạng thái UI, viết kịch bản kiểm thử và báo lỗi chuẩn 4 mắt.',
    docsTitle: 'Tài liệu hướng dẫn Training Bậc 2 (Google Docs)',
    docsUrl: 'https://docs.google.com/document/d/tai-lieu-training-bac-2',
    unlockRequirement: 'Hoàn thành 100% bài bắt buộc của Bậc 1 và được Trưởng nhóm / Chủ nhiệm xưởng duyệt lên Bậc 2.',
  },
  {
    level: 3,
    slug: 'lv3',
    name: 'Bậc 3',
    title: 'Đồ án nhập môn & Tốt nghiệp',
    subtitle: 'Hoàn thành sản phẩm mẫu hoàn chỉnh, kiểm thử Split-View và bảo vệ lên Thành viên chính thức.',
    docsTitle: 'Tiêu chí bảo vệ đồ án Bậc 3 (Google Docs)',
    docsUrl: 'https://docs.google.com/document/d/tai-lieu-training-bac-3',
    unlockRequirement: 'Hoàn thành 100% bài tập Bậc 2, chuyên cần ≥ 70% và được duyệt mở khóa Bậc 3.',
  },
];

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function getTodayVnDateStr(nowMs: number = Date.now()): string {
  const vn = new Date(nowMs + VN_OFFSET_MS);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoToVnDateStr(iso?: string): string {
  if (!iso) return getTodayVnDateStr();
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return getTodayVnDateStr();
  return getTodayVnDateStr(ms);
}

function isoToVnDateTimeLocal(iso?: string): string {
  const ms = iso ? Date.parse(iso) : NaN;
  const baseMs = Number.isNaN(ms) ? Date.now() + 7 * 24 * 60 * 60 * 1000 : ms;
  const vn = new Date(baseMs + VN_OFFSET_MS);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function formatYmdToDmy(ymd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return ymd;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function getEffectiveSequenceState(
  task: TrainingTaskItem,
  traineeLevel: number,
  userRole: string,
): TrainingTaskSequenceState {
  if (task.sequenceState) return task.sequenceState;
  if (task.level > traineeLevel) return 'LOCKED_LEVEL';
  if (task.status === 'APPROVED') return 'APPROVED';
  if (task.status === 'PENDING') return 'SUBMITTED_PENDING';
  if (task.status === 'REJECTED') return 'REJECTED';
  if (task.assignment || task.submissions.length > 0) return 'ACTIVE';
  if (userRole === 'TRAINEE') return 'UNASSIGNED';
  return 'ACTIVE';
}

function renderSequenceBadge(state: TrainingTaskSequenceState, level?: number) {
  switch (state) {
    case 'APPROVED':
      return (
        <Badge tone="success">
          <CheckCircle2 size={12} /> Đã đạt
        </Badge>
      );
    case 'ACTIVE':
      return (
        <Badge tone="primary" dot>
          Đang làm
        </Badge>
      );
    case 'SUBMITTED_PENDING':
      return (
        <Badge tone="warning">
          <Clock size={12} /> Chờ chấm
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge tone="danger">
          <AlertTriangle size={12} /> Cần sửa lại
        </Badge>
      );
    case 'UNASSIGNED':
      return (
        <Badge tone="neutral">
          <CalendarClock size={12} /> Chờ Leader giao đề
        </Badge>
      );
    case 'LOCKED_PREVIOUS':
      return (
        <Badge tone="neutral">
          <Lock size={12} /> Khóa · Hoàn thành bài trước để mở
        </Badge>
      );
    case 'LOCKED_LEVEL':
      return (
        <Badge tone="neutral">
          <Lock size={12} /> {level ? `Khóa · Chưa mở Bậc ${level}` : 'Khóa · Chưa mở bậc'}
        </Badge>
      );
    default:
      return null;
  }
}

function renderTimelinessBadge(lateMinutes?: number, hasDueSnapshot?: boolean) {
  if (lateMinutes && lateMinutes > 0) {
    return (
      <Badge tone="danger">
        <AlertTriangle size={11} /> Nộp muộn {formatDurationMinutesVi(lateMinutes)}
      </Badge>
    );
  }
  if (hasDueSnapshot) {
    return (
      <Badge tone="success">
        <CheckCircle2 size={11} /> Đúng hạn
      </Badge>
    );
  }
  return null;
}

type LeaderSubTab = 'reviews' | 'assignments' | 'tasks';

interface TaskFormState {
  level: 1 | 2 | 3;
  orderIndex: number;
  taskType: 'CODE' | 'QA_FILE';
  title: string;
  description: string;
  docsUrl: string;
  defaultDurationDays: number;
  isRequired: boolean;
  rubric: TrainingRubricItem[];
}

export const TrainingPage: React.FC<{ routeStage?: 1 | 2 | 3 }> = ({ routeStage }) => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const {
    currentUser,
    users,
    trainingTasks,
    trainingReviews,
    trainingAssignments,
    hasPermission,
    submitTrainingTask,
    createTrainingTask,
    updateTrainingTask,
    deleteTrainingTask,
    assignTrainingTask,
    reviewTrainingSubmission,
    advanceTraineeStage,
    approveTraineePromotion,
  } = useAppStore();

  const canReview = hasPermission('training.task.review');
  const canApproveLevel = hasPermission('training.level.approve');
  const [viewMode, setViewMode] = useState<'STUDENT' | 'REVIEW'>('STUDENT');
  const [leaderTab, setLeaderTab] = useState<LeaderSubTab>('reviews');
  const [reviewFilter, setReviewFilter] = useState<'PENDING' | 'REVIEWED' | 'ALL'>('PENDING');
  const [assignLevelFilter, setAssignLevelFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [manageLevelFilter, setManageLevelFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');

  // Live 1s countdown clock
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Student submit modal state
  const [submitTask, setSubmitTask] = useState<TrainingTaskItem | null>(null);
  const [submitMode, setSubmitMode] = useState<'GITHUB' | 'FILE_LINK'>('GITHUB');
  const [githubUrl, setGithubUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [artifactUrl, setArtifactUrl] = useState('');
  const [submitNote, setSubmitNote] = useState('');
  const [selfCheckedIds, setSelfCheckedIds] = useState<string[]>([]);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  // Leader review modal state
  const [reviewingSub, setReviewingSub] = useState<TrainingSubmissionReview | null>(null);
  const [reviewPassedIds, setReviewPassedIds] = useState<string[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewErr, setReviewErr] = useState<string | null>(null);
  const [autoAssignNextTask, setAutoAssignNextTask] = useState<boolean>(true);
  const [nextTaskDurationDays, setNextTaskDurationDays] = useState<number>(7);
  const [extendDays, setExtendDays] = useState<number>(0);

  // Leader assignment / deadline modal state
  const [assignTarget, setAssignTarget] = useState<{
    trainee: TraineeAssignmentOverview;
    taskRow: TraineeAssignmentTaskRow;
  } | null>(null);
  const [assignDeadlineMode, setAssignDeadlineMode] = useState<'DURATION' | 'CUSTOM'>('DURATION');
  const [assignDateStr, setAssignDateStr] = useState<string>(() => getTodayVnDateStr());
  const [assignDurationDays, setAssignDurationDays] = useState<number>(7);
  const [assignCustomDueLocal, setAssignCustomDueLocal] = useState<string>('');
  const [assignNote, setAssignNote] = useState<string>('');
  const [assignErr, setAssignErr] = useState<string | null>(null);
  const [assignSaving, setAssignSaving] = useState<boolean>(false);

  // Leader task CRUD modal state
  const [taskEditorOpen, setTaskEditorOpen] = useState<boolean>(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormState>({
    level: 1,
    orderIndex: 1,
    taskType: 'CODE',
    title: '',
    description: '',
    docsUrl: '',
    defaultDurationDays: 7,
    isRequired: true,
    rubric: [{ id: 'r-1', label: '' }],
  });
  const [taskFormErr, setTaskFormErr] = useState<string | null>(null);
  const [taskSaving, setTaskSaving] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<TrainingTaskItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState<boolean>(false);

  const activeStageNum: 1 | 2 | 3 = routeStage || currentUser.trainingLevel || 1;
  const activeStageMeta = TRAINING_STAGES.find((s) => s.level === activeStageNum) || TRAINING_STAGES[0];

  const sortedAllTasks = useMemo(
    () =>
      [...trainingTasks].sort(
        (a, b) => a.level - b.level || (a.orderIndex ?? 0) - (b.orderIndex ?? 0),
      ),
    [trainingTasks],
  );

  const stageTasks = useMemo(
    () => sortedAllTasks.filter((t) => t.level === activeStageNum),
    [sortedAllTasks, activeStageNum],
  );

  const isStageLocked = activeStageNum > currentUser.trainingLevel;
  const isStageCompleted = activeStageNum < currentUser.trainingLevel;
  const stageDoneCount = stageTasks.filter((t) => t.status === 'APPROVED').length;

  const traineesList = users.filter((u) => u.role === 'TRAINEE' && u.status === 'ACTIVE');
  const pendingSubmissions = useMemo(
    () => trainingReviews.filter((r) => r.status === 'PENDING'),
    [trainingReviews],
  );
  const reviewedSubmissions = useMemo(
    () => trainingReviews.filter((r) => r.status !== 'PENDING'),
    [trainingReviews],
  );
  const visibleSubmissions = useMemo(() => {
    if (reviewFilter === 'PENDING') return pendingSubmissions;
    if (reviewFilter === 'REVIEWED') return reviewedSubmissions;
    return trainingReviews;
  }, [reviewFilter, pendingSubmissions, reviewedSubmissions, trainingReviews]);

  const openTaskModal = (task: TrainingTaskItem) => {
    const latest = task.submissions[0];
    setSubmitTask(task);
    setSubmitMode(latest?.mode || (task.taskType === 'CODE' ? 'GITHUB' : 'FILE_LINK'));
    setGithubUrl(latest?.githubUrl || '');
    setDemoUrl(latest?.demoUrl || '');
    setArtifactUrl(latest?.artifactUrl || '');
    setSubmitNote('');
    setSelfCheckedIds(latest?.selfCheckedIds || []);
    setSubmitErr(null);
  };

  // Query param handling: ?mode=review and ?submitTask=<taskId>
  useEffect(() => {
    if (!canReview && viewMode === 'REVIEW') {
      setViewMode('STUDENT');
    }
  }, [canReview, viewMode]);

  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'review' && canReview) {
      setViewMode('REVIEW');
    }
  }, [searchParams, canReview]);

  useEffect(() => {
    const submitTaskId = searchParams.get('submitTask');
    if (!submitTaskId) return;
    if (trainingTasks.length === 0) return;

    const target = trainingTasks.find((t) => t.id === submitTaskId);
    if (target) {
      const seq = getEffectiveSequenceState(target, currentUser.trainingLevel, currentUser.role);
      if (seq === 'ACTIVE' || seq === 'REJECTED') {
        setViewMode('STUDENT');
        openTaskModal(target);
      }
    }
    setQueryParam('submitTask', null);
  }, [searchParams, trainingTasks, currentUser.trainingLevel, currentUser.role, setQueryParam]);

  const getNextTaskInLevel = (sub: TrainingSubmissionReview): TrainingTaskItem | undefined => {
    const levelTasks = sortedAllTasks.filter((t) => t.level === sub.level);
    const idx = levelTasks.findIndex((t) =>
      sub.taskId ? t.id === sub.taskId : t.title === sub.taskTitle,
    );
    return idx >= 0 ? levelTasks[idx + 1] : undefined;
  };

  const reviewingNextTask = useMemo(
    () => (reviewingSub ? getNextTaskInLevel(reviewingSub) : undefined),
    [reviewingSub, sortedAllTasks],
  );

  const openReviewModal = (sub: TrainingSubmissionReview) => {
    const nextTask = getNextTaskInLevel(sub);
    setReviewingSub(sub);
    setReviewPassedIds(sub.passedRubricIds?.length ? sub.passedRubricIds : sub.rubric.map((r) => r.id));
    setReviewNote(sub.reviewerNote || '');
    setReviewErr(null);
    setAutoAssignNextTask(Boolean(nextTask));
    setNextTaskDurationDays(nextTask?.defaultDurationDays ?? 7);
    setExtendDays(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTask) return;
    const effectiveSeq = getEffectiveSequenceState(
      submitTask,
      currentUser.trainingLevel,
      currentUser.role,
    );
    if (effectiveSeq !== 'ACTIVE' && effectiveSeq !== 'REJECTED') {
      setSubmitErr('Bài tập này hiện chưa mở nộp bài.');
      return;
    }

    if (submitMode === 'GITHUB') {
      if (!githubUrl.trim().startsWith('http')) {
        setSubmitErr('Vui lòng nhập link GitHub PR hoặc Repository hợp lệ (bắt đầu bằng https://).');
        return;
      }
      if (demoUrl.trim() && !demoUrl.trim().startsWith('http')) {
        setSubmitErr('Link Demo live cần bắt đầu bằng https://.');
        return;
      }
    } else {
      if (!artifactUrl.trim().startsWith('http')) {
        setSubmitErr('Vui lòng dán đường dẫn tài liệu hoặc ảnh minh chứng ngoài hợp lệ (bắt đầu bằng https://).');
        return;
      }
    }
    submitTrainingTask(submitTask.id, {
      mode: submitMode,
      githubUrl: submitMode === 'GITHUB' ? githubUrl.trim() : undefined,
      demoUrl: submitMode === 'GITHUB' && demoUrl.trim() ? demoUrl.trim() : undefined,
      artifactUrl: artifactUrl.trim() ? artifactUrl.trim() : undefined,
      note: submitNote.trim() || 'Đã hoàn thành theo yêu cầu bài tập.',
      selfCheckedIds,
    });
    setSubmitTask(null);
  };

  const handleReviewDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!reviewingSub) return;
    if (decision === 'REJECTED' && reviewNote.trim().length < 5) {
      setReviewErr('Vui lòng nhập nhận xét cụ thể (tối thiểu 5 ký tự) để học viên biết cần sửa gì.');
      return;
    }

    if (decision === 'APPROVED') {
      const nextDays = Math.max(1, Math.min(180, Math.floor(Number(nextTaskDurationDays) || 7)));
      await reviewTrainingSubmission(
        reviewingSub.id,
        decision,
        reviewNote.trim() || undefined,
        reviewPassedIds,
        reviewingNextTask
          ? {
              autoAssignNextTask,
              nextTaskDurationDays: autoAssignNextTask ? nextDays : undefined,
            }
          : undefined,
      );
    } else {
      const safeExtend = Math.max(0, Math.min(90, Math.floor(Number(extendDays) || 0)));
      await reviewTrainingSubmission(
        reviewingSub.id,
        decision,
        reviewNote.trim(),
        reviewPassedIds,
        { extendDays: safeExtend },
      );
    }
    setReviewingSub(null);
  };

  // Assignment modal helpers
  const openAssignModal = (trainee: TraineeAssignmentOverview, taskRow: TraineeAssignmentTaskRow) => {
    setAssignTarget({ trainee, taskRow });
    setAssignDeadlineMode('DURATION');
    setAssignDateStr(taskRow.assignment ? isoToVnDateStr(taskRow.assignment.assignedAtIso) : getTodayVnDateStr());
    setAssignDurationDays(taskRow.assignment?.durationDays ?? taskRow.defaultDurationDays ?? 7);
    setAssignCustomDueLocal(isoToVnDateTimeLocal(taskRow.assignment?.dueAtIso));
    setAssignNote(taskRow.assignment?.note || '');
    setAssignErr(null);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;

    if (assignDeadlineMode === 'DURATION') {
      const safeDays = Math.floor(Number(assignDurationDays));
      if (!Number.isFinite(safeDays) || safeDays < 1 || safeDays > 180) {
        setAssignErr('Số ngày làm bài phải nằm trong khoảng từ 1 đến 180 ngày.');
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(assignDateStr)) {
        setAssignErr('Ngày giao bài không hợp lệ.');
        return;
      }
      setAssignSaving(true);
      const ok = await assignTrainingTask({
        traineeId: assignTarget.trainee.traineeId,
        taskId: assignTarget.taskRow.taskId,
        durationDays: safeDays,
        assignedAtIso: `${assignDateStr}T09:00:00+07:00`,
        note: assignNote.trim() || undefined,
      });
      setAssignSaving(false);
      if (ok) setAssignTarget(null);
    } else {
      if (!assignCustomDueLocal.trim()) {
        setAssignErr('Vui lòng chọn ngày giờ hạn nộp cụ thể.');
        return;
      }
      const customIso = `${assignCustomDueLocal.trim()}:59+07:00`;
      if (Number.isNaN(Date.parse(customIso))) {
        setAssignErr('Mốc hạn nộp tùy chỉnh không hợp lệ.');
        return;
      }
      setAssignSaving(true);
      const ok = await assignTrainingTask({
        traineeId: assignTarget.trainee.traineeId,
        taskId: assignTarget.taskRow.taskId,
        durationDays: Math.max(1, Math.min(180, Math.floor(Number(assignDurationDays) || 7))),
        customDueAtIso: customIso,
        note: assignNote.trim() || undefined,
      });
      setAssignSaving(false);
      if (ok) setAssignTarget(null);
    }
  };

  // Task CRUD helpers
  const getNextOrderIndexForLevel = (level: 1 | 2 | 3) => {
    const levelTasks = sortedAllTasks.filter((t) => t.level === level);
    const maxOrder = levelTasks.reduce((acc, t) => Math.max(acc, t.orderIndex ?? 0), 0);
    return maxOrder + 1;
  };

  const openCreateTaskModal = (defaultLevel: 1 | 2 | 3 = 1) => {
    setEditingTaskId(null);
    setTaskForm({
      level: defaultLevel,
      orderIndex: getNextOrderIndexForLevel(defaultLevel),
      taskType: 'CODE',
      title: '',
      description: '',
      docsUrl: '',
      defaultDurationDays: 7,
      isRequired: true,
      rubric: [{ id: `r-${Date.now()}-1`, label: '' }],
    });
    setTaskFormErr(null);
    setTaskEditorOpen(true);
  };

  const openEditTaskModal = (task: TrainingTaskItem) => {
    setEditingTaskId(task.id);
    setTaskForm({
      level: task.level,
      orderIndex: task.orderIndex ?? 1,
      taskType: task.taskType,
      title: task.title,
      description: task.description,
      docsUrl: task.docsUrl || '',
      defaultDurationDays: task.defaultDurationDays ?? 7,
      isRequired: task.isRequired,
      rubric:
        task.rubric.length > 0
          ? task.rubric.map((r) => ({ id: r.id, label: r.label }))
          : [{ id: `r-${Date.now()}-1`, label: '' }],
    });
    setTaskFormErr(null);
    setTaskEditorOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (taskForm.title.trim().length < 2) {
      setTaskFormErr('Tiêu đề bài tập cần tối thiểu 2 ký tự.');
      return;
    }
    if (taskForm.description.trim().length < 2) {
      setTaskFormErr('Mô tả yêu cầu bài tập cần tối thiểu 2 ký tự.');
      return;
    }
    if (taskForm.docsUrl.trim() && !/^https?:\/\/.+/.test(taskForm.docsUrl.trim())) {
      setTaskFormErr('Link tài liệu hướng dẫn cần bắt đầu bằng https:// hoặc http://.');
      return;
    }
    const safeOrder = Math.floor(Number(taskForm.orderIndex));
    if (!Number.isFinite(safeOrder) || safeOrder < 1) {
      setTaskFormErr('Thứ tự bài tập (orderIndex) phải là số nguyên dương ≥ 1.');
      return;
    }
    const safeDuration = Math.floor(Number(taskForm.defaultDurationDays));
    if (!Number.isFinite(safeDuration) || safeDuration < 1 || safeDuration > 180) {
      setTaskFormErr('Thời hạn mặc định phải nằm trong khoảng 1 – 180 ngày.');
      return;
    }

    const cleanedRubric: TrainingRubricItem[] = taskForm.rubric
      .map((r, idx) => ({
        id: r.id.trim() || `rubric-${idx + 1}`,
        label: r.label.trim(),
      }))
      .filter((r) => r.label.length > 0);

    const payload = {
      level: taskForm.level,
      orderIndex: safeOrder,
      taskType: taskForm.taskType,
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      docsUrl: taskForm.docsUrl.trim(),
      defaultDurationDays: safeDuration,
      isRequired: taskForm.isRequired,
      rubric: cleanedRubric,
    };

    setTaskSaving(true);
    const ok = editingTaskId
      ? await updateTrainingTask(editingTaskId, payload)
      : await createTrainingTask(payload);
    setTaskSaving(false);

    if (ok) {
      setTaskEditorOpen(false);
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    await deleteTrainingTask(deleteTarget.id);
    setDeleteBusy(false);
    setDeleteTarget(null);
  };

  const todayVnDateStr = getTodayVnDateStr(nowMs);
  const submitTaskSeqState = submitTask
    ? getEffectiveSequenceState(submitTask, currentUser.trainingLevel, currentUser.role)
    : null;
  const canSubmitInModal = submitTaskSeqState === 'ACTIVE' || submitTaskSeqState === 'REJECTED';
  const submitTaskCountdown =
    submitTask?.assignment && canSubmitInModal
      ? formatCountdownVi(submitTask.assignment.dueAtIso, nowMs)
      : null;

  return (
    <div className={ui.page}>
      {/* Page Header */}
      <div className={ui.pageHead}>
        <div>
          <div className={ui.row} style={{ gap: 8, marginBottom: 4 }}>
            <Badge tone="primary">Bậc Training hiện tại: Bậc {currentUser.trainingLevel}/3</Badge>
            <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
              Hoàn thành tuần tự từng bài tập theo hạn giao và được duyệt lên bậc để mở khóa trang tiếp theo
            </span>
          </div>
          <h1 className={ui.pageTitle}>Training nhập môn xưởng</h1>
          <p className={ui.pageSub}>
            Mỗi bậc đào tạo là một lộ trình bài tập tuần tự, có mốc hạn cá nhân (miễn 1 ngày đầu) và xét điều kiện lên
            Thành viên chính thức.
          </p>
        </div>

        {canReview ? (
          <div className={ui.segmented} role="group" aria-label="Chế độ xem Training">
            <button
              type="button"
              className={cx(ui.segmentedBtn, viewMode === 'STUDENT' && ui.segmentedBtnActive)}
              onClick={() => {
                setViewMode('STUDENT');
                if (searchParams.get('mode')) setQueryParam('mode', null);
              }}
            >
              <GraduationCap size={14} /> Trang từng Bậc
            </button>
            <button
              type="button"
              className={cx(ui.segmentedBtn, viewMode === 'REVIEW' && ui.segmentedBtnActive)}
              onClick={() => setViewMode('REVIEW')}
            >
              Quản lý & Chấm bài ({pendingSubmissions.length})
            </button>
          </div>
        ) : null}
      </div>

      {/* MODE A: Student View — Dedicated Page per Training Stage (Lv1 -> Lv2 -> Lv3) */}
      {viewMode === 'STUDENT' ? (
        <div className={ui.stack}>
          {/* 3-Stage Stepper Navigation */}
          <div className={ui.grid3} role="navigation" aria-label="Chọn bậc Training">
            {TRAINING_STAGES.map((st) => {
              const selected = st.level === activeStageNum;
              const locked = st.level > currentUser.trainingLevel;
              const completed = st.level < currentUser.trainingLevel;
              return (
                <button
                  key={st.level}
                  type="button"
                  onClick={() => navigate(`/training/${st.slug}`)}
                  className={ui.card}
                  style={{
                    padding: '14px 16px',
                    textAlign: 'left',
                    borderColor: selected
                      ? 'var(--pf-primary)'
                      : completed
                      ? 'var(--pf-success-border)'
                      : 'var(--pf-border)',
                    background: selected
                      ? 'var(--pf-primary-soft)'
                      : locked
                      ? 'var(--pf-surface-subtle)'
                      : 'var(--pf-surface)',
                    opacity: locked && !selected ? 0.8 : 1,
                  }}
                >
                  <div className={ui.rowBetween} style={{ marginBottom: 6 }}>
                    <span
                      className="pf-mono"
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: selected ? 'var(--pf-primary)' : 'var(--pf-text-muted)',
                      }}
                    >
                      {st.name} (/training/{st.slug})
                    </span>
                    {completed ? (
                      <Badge tone="success">
                        <CheckCircle2 size={12} /> Đã qua
                      </Badge>
                    ) : locked ? (
                      <Badge tone="neutral">
                        <Lock size={12} /> Chưa mở khóa
                      </Badge>
                    ) : (
                      <Badge tone="primary" dot>
                        Đang học
                      </Badge>
                    )}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pf-text)' }}>{st.title}</div>
                </button>
              );
            })}
          </div>

          {/* Dedicated Stage Page Content */}
          {isStageLocked ? (
            <section className={ui.card}>
              <div className={ui.emptyState} style={{ padding: '48px 24px' }}>
                <div className={ui.emptyIcon}>
                  <Lock size={22} />
                </div>
                <div style={{ fontSize: 16, fontWeight: 600 }}>
                  {activeStageMeta.name} ({activeStageMeta.title}) hiện đang khóa
                </div>
                <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)', maxWidth: 460 }}>
                  {activeStageMeta.unlockRequirement}
                </p>
                <div className={ui.row} style={{ marginTop: 8 }}>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/training/lv${currentUser.trainingLevel}`)}
                  >
                    Quay về Bậc {currentUser.trainingLevel} đang học <ArrowRight size={14} />
                  </Button>
                  {canApproveLevel ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => advanceTraineeStage(currentUser.id)}
                    >
                      <Unlock size={14} /> Demo: Duyệt mở khóa Bậc {Math.min(3, currentUser.trainingLevel + 1)} ngay
                    </Button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : (
            <div className={ui.stack}>
              {/* Stage Info & Docs Card */}
              <section className={ui.card} style={{ padding: 20 }}>
                <div className={ui.rowBetween}>
                  <div style={{ maxWidth: 680 }}>
                    <div className={ui.row} style={{ gap: 8, marginBottom: 6 }}>
                      <Badge tone={isStageCompleted ? 'success' : 'primary'}>
                        {isStageCompleted ? `Đã hoàn thành ${activeStageMeta.name}` : `Đang mở ${activeStageMeta.name}`}
                      </Badge>
                      <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                        Chuyên cần hiện tại:{' '}
                        <strong className="pf-mono">{formatPercentVi(currentUser.attendanceRate)}</strong> (yêu cầu ≥ 70%)
                      </span>
                    </div>
                    <h2 style={{ fontSize: 17, fontWeight: 600 }}>
                      {activeStageMeta.name}: {activeStageMeta.title}
                    </h2>
                    <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                      {activeStageMeta.subtitle}
                    </p>
                  </div>

                  <div className={ui.row}>
                    <a
                      href={activeStageMeta.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={cx(ui.btn, ui.btnSecondary, ui.btnSm)}
                    >
                      <BookOpen size={14} /> Tài liệu hướng dẫn <ExternalLink size={12} />
                    </a>
                    {canApproveLevel && activeStageNum === currentUser.trainingLevel && currentUser.trainingLevel < 3 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          const nextLv = (currentUser.trainingLevel + 1) as 2 | 3;
                          advanceTraineeStage(currentUser.id);
                          navigate(`/training/lv${nextLv}`);
                        }}
                      >
                        <Unlock size={14} /> Duyệt mở khóa Bậc {currentUser.trainingLevel + 1}
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div className={ui.rowBetween} style={{ fontSize: 12, marginBottom: 6 }}>
                    <span>Tiến độ bài tập {activeStageMeta.name}</span>
                    <span className="pf-mono">
                      {stageDoneCount}/{stageTasks.length} bài đạt
                    </span>
                  </div>
                  <div className={ui.progressTrack}>
                    <div
                      className={ui.progressFill}
                      style={{
                        width: `${stageTasks.length === 0 ? 0 : Math.round((stageDoneCount / stageTasks.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </section>

              {/* Stage Tasks List */}
              <section className={ui.card} style={{ overflow: 'hidden' }}>
                <div className={ui.cardHeader}>
                  <div className={ui.cardTitle}>Danh sách bài tập tuần tự của {activeStageMeta.name}</div>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Chấm duyệt chéo 4 mắt bởi Trưởng nhóm · Quá hạn vẫn có thể nộp bài
                  </span>
                </div>

                {stageTasks.length === 0 ? (
                  <EmptyState
                    icon={<ListChecks size={20} />}
                    title={`Chưa có bài tập nào ở ${activeStageMeta.name}`}
                    description="Trưởng nhóm chưa cấu hình bài tập cho bậc đào tạo này."
                  />
                ) : (
                  <div className={ui.dividerList}>
                    {stageTasks.map((task, idx) => {
                      const seqState = getEffectiveSequenceState(
                        task,
                        currentUser.trainingLevel,
                        currentUser.role,
                      );
                      const isLockedOrUnassigned =
                        seqState === 'LOCKED_LEVEL' ||
                        seqState === 'LOCKED_PREVIOUS' ||
                        seqState === 'UNASSIGNED';
                      const canSubmit = seqState === 'ACTIVE' || seqState === 'REJECTED';
                      const latestSub = task.submissions[0];
                      const countdown =
                        task.assignment && canSubmit
                          ? formatCountdownVi(task.assignment.dueAtIso, nowMs)
                          : null;

                      return (
                        <div
                          key={task.id}
                          className={ui.cardBodyCompact}
                          style={{
                            opacity:
                              seqState === 'LOCKED_PREVIOUS' || seqState === 'LOCKED_LEVEL' ? 0.72 : 1,
                            background:
                              countdown?.isOverdue
                                ? 'color-mix(in srgb, var(--pf-danger-soft) 35%, var(--pf-surface))'
                                : undefined,
                          }}
                        >
                          <div className={ui.rowBetween} style={{ alignItems: 'flex-start' }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className={ui.row} style={{ gap: 8 }}>
                                <span
                                  className="pf-mono"
                                  style={{ fontSize: 12, color: 'var(--pf-text-muted)', fontWeight: 600 }}
                                >
                                  #{task.orderIndex ?? idx + 1}
                                </span>
                                <strong style={{ fontSize: 14 }}>{task.title}</strong>
                                {task.isRequired ? (
                                  <Badge tone="danger">Bắt buộc</Badge>
                                ) : (
                                  <Badge tone="neutral">Tùy chọn</Badge>
                                )}
                                <Badge tone="neutral">
                                  {task.taskType === 'CODE' ? (
                                    <>
                                      <GitPullRequest size={11} /> Code · GitHub PR
                                    </>
                                  ) : (
                                    <>
                                      <FileText size={11} /> QA / Tài liệu · File
                                    </>
                                  )}
                                </Badge>
                                {renderSequenceBadge(seqState, task.level)}
                                {latestSub
                                  ? renderTimelinessBadge(
                                      latestSub.lateMinutes,
                                      Boolean(latestSub.dueAtSnapshotIso),
                                    )
                                  : null}
                                {task.submissions.length > 0 ? (
                                  <Badge tone="neutral">Lần {task.submissions.length}</Badge>
                                ) : null}
                              </div>

                              <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)', marginTop: 6 }}>
                                {task.description}
                              </p>

                              {/* Assignment metadata & Live countdown */}
                              {task.assignment ? (
                                <div
                                  style={{
                                    marginTop: 8,
                                    padding: '8px 12px',
                                    borderRadius: 8,
                                    background: countdown?.isOverdue
                                      ? 'var(--pf-danger-soft)'
                                      : 'var(--pf-surface-subtle)',
                                    border: `1px solid ${
                                      countdown?.isOverdue
                                        ? 'var(--pf-danger-border)'
                                        : 'var(--pf-border)'
                                    }`,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 4,
                                  }}
                                >
                                  <div className={ui.rowBetween} style={{ gap: 8 }}>
                                    <span style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                                      <CalendarClock
                                        size={12}
                                        style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }}
                                      />
                                      Giao ngày <strong>{task.assignment.assignedAt}</strong> · Miễn 1 ngày đầu · Hạn{' '}
                                      <strong className="pf-mono">{task.assignment.dueAtLabel}</strong>
                                    </span>
                                    {countdown ? (
                                      <Badge
                                        tone={
                                          countdown.isOverdue
                                            ? 'danger'
                                            : countdown.isUrgent
                                            ? 'warning'
                                            : 'primary'
                                        }
                                      >
                                        <Timer size={12} />{' '}
                                        <span className="pf-mono">{countdown.text}</span>
                                      </Badge>
                                    ) : null}
                                  </div>
                                  {task.assignment.note ? (
                                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                                      Ghi chú Leader ({task.assignment.assignedByName}): {task.assignment.note}
                                    </div>
                                  ) : null}
                                  {countdown?.isOverdue ? (
                                    <div style={{ fontSize: 12, color: 'var(--pf-danger)', fontWeight: 500 }}>
                                      Đã quá hạn — bạn vẫn có thể nộp bài ngay bây giờ, hệ thống sẽ ghi nhận thời gian
                                      nộp muộn cho Leader.
                                    </div>
                                  ) : null}
                                </div>
                              ) : seqState === 'UNASSIGNED' ? (
                                <div
                                  style={{
                                    marginTop: 8,
                                    padding: '7px 10px',
                                    borderRadius: 8,
                                    background: 'var(--pf-surface-subtle)',
                                    border: '1px dashed var(--pf-border-strong)',
                                    fontSize: 12,
                                    color: 'var(--pf-text-muted)',
                                  }}
                                >
                                  Bài tập đã tới lượt — đang chờ Trưởng nhóm giao đề &amp; đặt mốc hạn nộp cá nhân.
                                </div>
                              ) : seqState === 'LOCKED_PREVIOUS' ? (
                                <div
                                  style={{
                                    marginTop: 8,
                                    fontSize: 12,
                                    color: 'var(--pf-text-muted)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Lock size={12} /> Hoàn thành và được duyệt các bài bắt buộc đứng trước trong{' '}
                                  {activeStageMeta.name} để mở khóa bài này.
                                </div>
                              ) : null}

                              <div className={ui.row} style={{ marginTop: 8, gap: 14, fontSize: 12 }}>
                                {task.docsUrl ? (
                                  <a
                                    href={task.docsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      color: 'var(--pf-primary)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                    }}
                                  >
                                    Đề bài chi tiết <ExternalLink size={12} />
                                  </a>
                                ) : null}
                                {task.submissionLink ? (
                                  <a
                                    href={task.submissionLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      color: 'var(--pf-text-secondary)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                    }}
                                  >
                                    Bài đã nộp <ExternalLink size={12} />
                                  </a>
                                ) : null}
                              </div>

                              {task.reviewerNote ? (
                                <div
                                  style={{
                                    marginTop: 8,
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    background:
                                      task.status === 'APPROVED'
                                        ? 'var(--pf-success-soft)'
                                        : 'var(--pf-danger-soft)',
                                    color:
                                      task.status === 'APPROVED'
                                        ? 'var(--pf-success)'
                                        : 'var(--pf-danger)',
                                    fontSize: 12,
                                  }}
                                >
                                  Góp ý của người chấm: {task.reviewerNote}
                                </div>
                              ) : null}
                            </div>

                            <div className={ui.row} style={{ flexShrink: 0 }}>
                              {isLockedOrUnassigned ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled
                                  title={
                                    seqState === 'UNASSIGNED'
                                      ? 'Chờ Leader giao đề & đặt hạn nộp'
                                      : 'Hoàn thành bài bắt buộc trước để mở khóa'
                                  }
                                >
                                  <Lock size={13} />{' '}
                                  {seqState === 'UNASSIGNED' ? 'Chờ giao đề' : 'Đang khóa'}
                                </Button>
                              ) : (
                                <Button
                                  variant={canSubmit ? 'primary' : 'secondary'}
                                  size="sm"
                                  onClick={() => openTaskModal(task)}
                                >
                                  {seqState === 'REJECTED'
                                    ? 'Xem góp ý & Nộp lại'
                                    : seqState === 'ACTIVE'
                                    ? countdown?.isOverdue
                                      ? 'Nộp bài (Quá hạn)'
                                      : 'Mở đề & Nộp bài'
                                    : 'Xem chi tiết'}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      ) : (
        /* MODE B: Leader View — 3 Clean Sub-tabs */
        <div className={ui.stack}>
          <Tabs
            ariaLabel="Quản lý Training"
            activeId={leaderTab}
            onChange={(id) => setLeaderTab(id as LeaderSubTab)}
            tabs={[
              {
                id: 'reviews',
                label: 'Chấm bài & Duyệt lên bậc',
                count: pendingSubmissions.length,
              },
              {
                id: 'assignments',
                label: 'Giao bài & Đặt hạn cá nhân',
                count: trainingAssignments.length,
              },
              {
                id: 'tasks',
                label: 'Quản lý bài tập (Bậc 1 – 3)',
                count: trainingTasks.length,
              },
            ]}
          />

          {/* SUB-TAB 1: Chấm bài & Duyệt lên bậc */}
          {leaderTab === 'reviews' ? (
            <div className={ui.stack}>
              <section className={ui.card}>
                <div className={ui.cardHeader}>
                  <div className={ui.cardTitle}>Bài nộp thực tập sinh (Luật 4 mắt)</div>
                  <div className={ui.segmented} role="group" aria-label="Lọc trạng thái bài nộp">
                    <button
                      type="button"
                      className={cx(ui.segmentedBtn, reviewFilter === 'PENDING' && ui.segmentedBtnActive)}
                      onClick={() => setReviewFilter('PENDING')}
                    >
                      Chờ chấm ({pendingSubmissions.length})
                    </button>
                    <button
                      type="button"
                      className={cx(ui.segmentedBtn, reviewFilter === 'REVIEWED' && ui.segmentedBtnActive)}
                      onClick={() => setReviewFilter('REVIEWED')}
                    >
                      Đã chấm ({reviewedSubmissions.length})
                    </button>
                    <button
                      type="button"
                      className={cx(ui.segmentedBtn, reviewFilter === 'ALL' && ui.segmentedBtnActive)}
                      onClick={() => setReviewFilter('ALL')}
                    >
                      Tất cả ({trainingReviews.length})
                    </button>
                  </div>
                </div>

                {visibleSubmissions.length === 0 ? (
                  <EmptyState
                    icon={<CheckCircle2 size={20} />}
                    title={
                      reviewFilter === 'PENDING'
                        ? 'Không còn bài nộp nào chờ chấm'
                        : 'Chưa có bài nộp nào trong mục này'
                    }
                    description="Tất cả bài thực hành của thực tập sinh đều được theo dõi hạn nộp và lịch sử chấm duyệt tại đây."
                  />
                ) : (
                  <div className={ui.dividerList}>
                    {visibleSubmissions.map((sub) => (
                      <div key={sub.id} className={ui.cardBodyCompact}>
                        <div className={ui.rowBetween}>
                          <div>
                            <div className={ui.row} style={{ gap: 8 }}>
                              <strong>{sub.traineeName}</strong>
                              <Badge tone="primary">Bậc {sub.level}</Badge>
                              <Badge tone="neutral">
                                {sub.mode === 'GITHUB' ? 'GitHub PR' : 'File / Tài liệu'} · Lần {sub.attemptNumber}
                              </Badge>
                              {sub.status === 'APPROVED' ? (
                                <Badge tone="success">Đã đạt</Badge>
                              ) : sub.status === 'REJECTED' ? (
                                <Badge tone="danger">Yêu cầu sửa</Badge>
                              ) : (
                                <Badge tone="warning">Chờ chấm</Badge>
                              )}
                              {renderTimelinessBadge(
                                sub.lateMinutes,
                                Boolean(sub.dueAtSnapshotIso || sub.dueAtLabel),
                              )}
                            </div>
                            <div style={{ fontSize: 13, marginTop: 4, fontWeight: 500 }}>{sub.taskTitle}</div>
                            <div
                              className={ui.row}
                              style={{ gap: 12, marginTop: 4, fontSize: 12, color: 'var(--pf-text-muted)' }}
                            >
                              <span>Nộp lúc: {sub.submittedAt}</span>
                              {sub.dueAtLabel ? <span>· Hạn nộp: {sub.dueAtLabel}</span> : null}
                              {sub.fileName ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <Paperclip size={12} /> {sub.fileName}
                                </span>
                              ) : null}
                              {sub.submissionLink ? (
                                <a
                                  href={sub.submissionLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    color: 'var(--pf-primary)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  Mở link bài nộp <ExternalLink size={12} />
                                </a>
                              ) : null}
                            </div>
                            {sub.reviewerNote ? (
                              <div
                                style={{
                                  marginTop: 6,
                                  fontSize: 12,
                                  color:
                                    sub.status === 'APPROVED' ? 'var(--pf-success)' : 'var(--pf-danger)',
                                }}
                              >
                                Nhận xét: {sub.reviewerNote}
                              </div>
                            ) : null}
                          </div>
                          <div className={ui.row}>
                            <Button
                              variant={sub.status === 'PENDING' ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={() => openReviewModal(sub)}
                            >
                              {sub.status === 'PENDING'
                                ? `Mở chấm bài (${sub.rubric.length} tiêu chí)`
                                : 'Xem kết quả chấm'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className={ui.card}>
                <div className={ui.cardHeader}>
                  <div className={ui.cardTitle}>Duyệt mở khóa Bậc Training &amp; Tốt nghiệp</div>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Bậc Training mở khóa từng cấp (Bậc 1 → Bậc 2 → Bậc 3) theo kết quả chấm bài và duyệt của Chủ nhiệm
                    xưởng
                  </span>
                </div>
                {traineesList.length === 0 ? (
                  <EmptyState
                    icon={<Award size={20} />}
                    title="Chưa có thực tập sinh nào đang học"
                    description="Khi có thực tập sinh mới vào Whitelist, tiến độ theo từng bậc sẽ hiển thị tại đây."
                  />
                ) : (
                  <div className={ui.dividerList}>
                    {traineesList.map((tr) => (
                      <div key={tr.id} className={ui.cardBodyCompact}>
                        <div className={ui.rowBetween}>
                          <div>
                            <div className={ui.row} style={{ gap: 8 }}>
                              <strong>{tr.fullName}</strong>
                              <Badge tone="primary">Đang ở Training Bậc {tr.trainingLevel}/3</Badge>
                              {tr.attendanceRate >= 70 ? <Badge tone="success">Chuyên cần đạt</Badge> : null}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 4 }}>
                              {tr.email} · Chuyên cần:{' '}
                              <strong className="pf-mono">{formatPercentVi(tr.attendanceRate)}</strong> · Thành tựu:{' '}
                              <strong>{tr.achievements.length} thẻ</strong>
                            </div>
                          </div>

                          <div className={ui.row}>
                            {tr.trainingLevel < 3 ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={!canApproveLevel}
                                onClick={() => advanceTraineeStage(tr.id)}
                              >
                                <Unlock size={13} /> Mở khóa Bậc {tr.trainingLevel + 1}
                              </Button>
                            ) : null}
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={!canApproveLevel || tr.trainingLevel < 3}
                              onClick={() => approveTraineePromotion(tr.id)}
                            >
                              {tr.trainingLevel < 3 ? 'Cần hoàn thành Bậc 3' : 'Duyệt lên Thành viên'}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* SUB-TAB 2: Giao bài & Đặt hạn cá nhân */}
          {leaderTab === 'assignments' ? (
            <div className={ui.stack}>
              <div className={ui.rowBetween}>
                <div style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
                  Quy tắc tính hạn mặc định: <strong>Ngày giao (miễn 1 ngày đầu) + N ngày → 23:59 (UTC+7)</strong>. Có
                  thể đặt hạn riêng cho từng thực tập sinh.
                </div>
                <div className={ui.segmented} role="group" aria-label="Lọc bài tập theo Bậc">
                  {(['ALL', 1, 2, 3] as const).map((lv) => (
                    <button
                      key={String(lv)}
                      type="button"
                      className={cx(ui.segmentedBtn, assignLevelFilter === lv && ui.segmentedBtnActive)}
                      onClick={() => setAssignLevelFilter(lv)}
                    >
                      {lv === 'ALL' ? 'Tất cả Bậc' : `Bậc ${lv}`}
                    </button>
                  ))}
                </div>
              </div>

              {trainingAssignments.length === 0 ? (
                <section className={ui.card}>
                  <EmptyState
                    icon={<CalendarClock size={20} />}
                    title="Chưa có thực tập sinh nào đang hoạt động"
                    description="Danh sách giao bài & đặt hạn cá nhân sẽ hiển thị khi có thực tập sinh (TRAINEE) ở trạng thái hoạt động."
                  />
                </section>
              ) : (
                trainingAssignments.map((tr) => {
                  const filteredTasks = tr.tasks.filter((t) =>
                    assignLevelFilter === 'ALL' ? true : t.level === assignLevelFilter,
                  );
                  const currentLvTasks = tr.tasks.filter((t) => t.level === tr.trainingLevel);
                  const currentLvApproved = currentLvTasks.filter(
                    (t) => t.sequenceState === 'APPROVED',
                  ).length;

                  return (
                    <section key={tr.traineeId} className={ui.card} style={{ overflow: 'hidden' }}>
                      <div className={ui.cardHeader}>
                        <div>
                          <div className={ui.row} style={{ gap: 8 }}>
                            <strong style={{ fontSize: 15 }}>{tr.fullName}</strong>
                            <Badge tone="primary">Đang ở Bậc {tr.trainingLevel}/3</Badge>
                            <Badge tone="neutral">{tr.teamName}</Badge>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 3 }}>
                            {tr.email} · Tiến độ Bậc {tr.trainingLevel}:{' '}
                            <strong className="pf-mono">
                              {currentLvApproved}/{currentLvTasks.length} bài đạt
                            </strong>
                          </div>
                        </div>
                      </div>

                      {filteredTasks.length === 0 ? (
                        <div className={ui.cardBodyCompact} style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                          Không có bài tập nào thuộc bộ lọc hiện tại.
                        </div>
                      ) : (
                        <div className={ui.dividerList}>
                          {filteredTasks.map((row) => {
                            const showCountdown =
                              row.assignment &&
                              (row.sequenceState === 'ACTIVE' || row.sequenceState === 'REJECTED');
                            const countdown = showCountdown
                              ? formatCountdownVi(row.assignment!.dueAtIso, nowMs)
                              : null;

                            return (
                              <div key={row.taskId} className={ui.cardBodyCompact}>
                                <div className={ui.rowBetween} style={{ alignItems: 'flex-start' }}>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div className={ui.row} style={{ gap: 8 }}>
                                      <Badge tone={row.level === tr.trainingLevel ? 'primary' : 'neutral'}>
                                        B{row.level} · #{row.orderIndex}
                                      </Badge>
                                      <strong style={{ fontSize: 13 }}>{row.title}</strong>
                                      {row.isRequired ? <Badge tone="danger">Bắt buộc</Badge> : null}
                                      {renderSequenceBadge(row.sequenceState, row.level)}
                                      {row.lateMinutes > 0 ? (
                                        <Badge tone="danger">
                                          <AlertTriangle size={11} /> Nộp muộn{' '}
                                          {formatDurationMinutesVi(row.lateMinutes)}
                                        </Badge>
                                      ) : row.latestSubmissionStatus && row.assignment ? (
                                        <Badge tone="success">
                                          <CheckCircle2 size={11} /> Đúng hạn
                                        </Badge>
                                      ) : null}
                                    </div>

                                    <div
                                      className={ui.row}
                                      style={{
                                        gap: 10,
                                        marginTop: 6,
                                        fontSize: 12,
                                        color: 'var(--pf-text-muted)',
                                      }}
                                    >
                                      {row.assignment ? (
                                        <>
                                          <span>
                                            Giao: <strong>{row.assignment.assignedAt}</strong> · Hạn:{' '}
                                            <strong className="pf-mono" style={{ color: 'var(--pf-text)' }}>
                                              {row.assignment.dueAtLabel}
                                            </strong>{' '}
                                            ({row.assignment.durationDays} ngày)
                                          </span>
                                          {countdown ? (
                                            <Badge
                                              tone={
                                                countdown.isOverdue
                                                  ? 'danger'
                                                  : countdown.isUrgent
                                                  ? 'warning'
                                                  : 'primary'
                                              }
                                            >
                                              <Timer size={11} />{' '}
                                              <span className="pf-mono">{countdown.text}</span>
                                            </Badge>
                                          ) : null}
                                        </>
                                      ) : (
                                        <span>
                                          Chưa giao đề · Thời hạn mặc định: {row.defaultDurationDays} ngày
                                        </span>
                                      )}
                                    </div>
                                    {row.assignment?.note ? (
                                      <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                                        Ghi chú: {row.assignment.note}
                                      </div>
                                    ) : null}
                                  </div>

                                  <div className={ui.row} style={{ flexShrink: 0 }}>
                                    <Button
                                      variant={row.assignment ? 'secondary' : 'primary'}
                                      size="sm"
                                      onClick={() => openAssignModal(tr, row)}
                                    >
                                      <CalendarClock size={13} />{' '}
                                      {row.assignment ? 'Sửa hạn' : 'Giao bài / Đặt hạn'}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>
          ) : null}

          {/* SUB-TAB 3: Quản lý bài tập (Bậc 1 – 3) */}
          {leaderTab === 'tasks' ? (
            <div className={ui.stack}>
              <div className={ui.rowBetween}>
                <div className={ui.segmented} role="group" aria-label="Lọc danh sách bài tập theo Bậc">
                  {(['ALL', 1, 2, 3] as const).map((lv) => (
                    <button
                      key={String(lv)}
                      type="button"
                      className={cx(ui.segmentedBtn, manageLevelFilter === lv && ui.segmentedBtnActive)}
                      onClick={() => setManageLevelFilter(lv)}
                    >
                      {lv === 'ALL' ? `Tất cả (${sortedAllTasks.length})` : `Bậc ${lv}`}
                    </button>
                  ))}
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openCreateTaskModal(manageLevelFilter === 'ALL' ? 1 : manageLevelFilter)}
                >
                  <Plus size={14} /> Thêm bài tập
                </Button>
              </div>

              {TRAINING_STAGES.filter((st) =>
                manageLevelFilter === 'ALL' ? true : st.level === manageLevelFilter,
              ).map((st) => {
                const levelTasks = sortedAllTasks.filter((t) => t.level === st.level);
                return (
                  <section key={st.level} className={ui.card} style={{ overflow: 'hidden' }}>
                    <div className={ui.cardHeader}>
                      <div>
                        <div className={ui.cardTitle}>
                          {st.name}: {st.title}
                          <Badge tone="neutral">{levelTasks.length} bài</Badge>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openCreateTaskModal(st.level)}
                      >
                        <Plus size={13} /> Thêm bài {st.name}
                      </Button>
                    </div>

                    {levelTasks.length === 0 ? (
                      <EmptyState
                        icon={<ListChecks size={20} />}
                        title={`Chưa có bài tập cho ${st.name}`}
                        description="Bấm 'Thêm bài tập' để tạo bài thực hành mới và thiết lập tiêu chí chấm điểm."
                      />
                    ) : (
                      <div className={ui.dividerList}>
                        {levelTasks.map((task, idx) => (
                          <div key={task.id} className={ui.cardBodyCompact}>
                            <div className={ui.rowBetween} style={{ alignItems: 'flex-start' }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div className={ui.row} style={{ gap: 8 }}>
                                  <span
                                    className="pf-mono"
                                    style={{ fontSize: 12, fontWeight: 700, color: 'var(--pf-text-muted)' }}
                                  >
                                    #{task.orderIndex ?? idx + 1}
                                  </span>
                                  <strong style={{ fontSize: 14 }}>{task.title}</strong>
                                  {task.isRequired ? (
                                    <Badge tone="danger">Bắt buộc</Badge>
                                  ) : (
                                    <Badge tone="neutral">Tùy chọn</Badge>
                                  )}
                                  <Badge tone="neutral">
                                    {task.taskType === 'CODE' ? (
                                      <>
                                        <GitPullRequest size={11} /> CODE
                                      </>
                                    ) : (
                                      <>
                                        <FileText size={11} /> QA_FILE
                                      </>
                                    )}
                                  </Badge>
                                  <Badge tone="primary">
                                    Hạn mặc định: {task.defaultDurationDays ?? 7} ngày
                                  </Badge>
                                  <Badge tone="neutral">{task.rubric.length} tiêu chí</Badge>
                                </div>
                                <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                                  {task.description}
                                </p>
                                {task.docsUrl ? (
                                  <a
                                    href={task.docsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                      fontSize: 12,
                                      color: 'var(--pf-primary)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      marginTop: 6,
                                    }}
                                  >
                                    Tài liệu hướng dẫn <ExternalLink size={12} />
                                  </a>
                                ) : null}
                              </div>

                              <div className={ui.row} style={{ flexShrink: 0 }}>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openEditTaskModal(task)}
                                >
                                  <Pencil size={13} /> Sửa
                                </Button>
                                <Button
                                  variant="dangerSoft"
                                  size="sm"
                                  onClick={() => setDeleteTarget(task)}
                                >
                                  <Trash2 size={13} /> Xóa
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : null}
        </div>
      )}

      {/* Rich 2-Column Task Detail, Rubric & Flexible Submission Modal */}
      <Dialog
        open={Boolean(submitTask)}
        onClose={() => setSubmitTask(null)}
        size="lg"
        title={submitTask ? `Bậc ${submitTask.level} — ${submitTask.title}` : 'Chi tiết bài tập'}
        footer={
          submitTask && canSubmitInModal ? (
            <>
              <Button variant="secondary" onClick={() => setSubmitTask(null)}>
                Đóng
              </Button>
              <Button variant="primary" onClick={handleSubmit}>
                {submitTaskCountdown?.isOverdue
                  ? `Gửi bài nộp quá hạn (Lần ${submitTask.submissions.length + 1})`
                  : `Gửi bài nộp (Lần ${submitTask.submissions.length + 1})`}
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setSubmitTask(null)}>
              Đóng
            </Button>
          )
        }
      >
        {submitTask ? (
          <div className={ui.grid2} style={{ alignItems: 'start', gap: 20 }}>
            {/* Left Column: Brief, Assignment Countdown, Rubric Self-Check & Submission History */}
            <div className={ui.stack}>
              {submitTask.assignment ? (
                <div
                  className={cx(
                    ui.notice,
                    submitTaskCountdown?.isOverdue ? ui.noticeDanger : ui.noticeInfo,
                  )}
                  style={{ flexDirection: 'column', gap: 6 }}
                >
                  <div className={ui.rowBetween} style={{ width: '100%' }}>
                    <strong style={{ fontSize: 12 }}>Mốc hạn cá nhân</strong>
                    {submitTaskCountdown ? (
                      <Badge
                        tone={
                          submitTaskCountdown.isOverdue
                            ? 'danger'
                            : submitTaskCountdown.isUrgent
                            ? 'warning'
                            : 'primary'
                        }
                      >
                        <Timer size={11} />{' '}
                        <span className="pf-mono">{submitTaskCountdown.text}</span>
                      </Badge>
                    ) : null}
                  </div>
                  <div style={{ fontSize: 12 }}>
                    Giao ngày <strong>{submitTask.assignment.assignedAt}</strong> · Miễn 1 ngày đầu · Hạn{' '}
                    <strong className="pf-mono">{submitTask.assignment.dueAtLabel}</strong>
                  </div>
                  {submitTask.assignment.note ? (
                    <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                      Ghi chú Leader: {submitTask.assignment.note}
                    </div>
                  ) : null}
                  {submitTaskCountdown?.isOverdue ? (
                    <div style={{ fontSize: 12, color: 'var(--pf-danger)', fontWeight: 500 }}>
                      Bài đã quá hạn nhưng vẫn cho phép nộp. Hệ thống sẽ ghi nhận chính xác thời gian nộp muộn.
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  background: 'var(--pf-surface-subtle)',
                  border: '1px solid var(--pf-border)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-text-muted)', marginBottom: 4 }}>
                  YÊU CẦU ĐỀ BÀI
                </div>
                <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>{submitTask.description}</p>
                {submitTask.docsUrl ? (
                  <a
                    href={submitTask.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 12,
                      color: 'var(--pf-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 8,
                      fontWeight: 500,
                    }}
                  >
                    Mở tài liệu hướng dẫn chi tiết <ExternalLink size={12} />
                  </a>
                ) : null}
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Checklist tiêu chí bắt buộc ({submitTask.rubric.length})
                </div>
                <div className={ui.stackSm}>
                  {submitTask.rubric.map((r) => {
                    const latestPassed = submitTask.submissions[0]?.passedRubricIds;
                    const checked = selfCheckedIds.includes(r.id);
                    return (
                      <label
                        key={r.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--pf-border)',
                          fontSize: 12,
                          cursor: canSubmitInModal ? 'pointer' : 'default',
                        }}
                      >
                        <input
                          type="checkbox"
                          disabled={!canSubmitInModal}
                          checked={checked}
                          onChange={() =>
                            setSelfCheckedIds((prev) =>
                              prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                            )
                          }
                          style={{ marginTop: 2 }}
                        />
                        <span style={{ flex: 1 }}>{r.label}</span>
                        {latestPassed ? (
                          <Badge tone={latestPassed.includes(r.id) ? 'success' : 'danger'}>
                            {latestPassed.includes(r.id) ? 'Đạt' : 'Chưa đạt'}
                          </Badge>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Attempt History */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Lịch sử các lần nộp ({submitTask.submissions.length})
                </div>
                {submitTask.submissions.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>Chưa có lần nộp nào.</div>
                ) : (
                  <div className={ui.stackSm}>
                    {submitTask.submissions.map((att) => (
                      <div
                        key={att.id}
                        style={{
                          padding: 12,
                          borderRadius: 8,
                          border: '1px solid var(--pf-border)',
                          fontSize: 12,
                        }}
                      >
                        <div className={ui.rowBetween} style={{ marginBottom: 4 }}>
                          <span className="pf-mono" style={{ fontWeight: 600 }}>
                            Lần {att.attemptNumber} · {att.mode === 'GITHUB' ? 'GitHub PR' : 'File/Link'}
                          </span>
                          <div className={ui.row} style={{ gap: 6 }}>
                            {renderTimelinessBadge(att.lateMinutes, Boolean(att.dueAtSnapshotIso))}
                            <Badge
                              tone={
                                att.status === 'APPROVED'
                                  ? 'success'
                                  : att.status === 'REJECTED'
                                  ? 'danger'
                                  : 'warning'
                              }
                            >
                              {att.status === 'APPROVED'
                                ? 'Đã đạt'
                                : att.status === 'REJECTED'
                                ? 'Cần sửa'
                                : 'Chờ chấm'}
                            </Badge>
                          </div>
                        </div>
                        <div style={{ color: 'var(--pf-text-muted)', marginBottom: 4 }}>
                          Nộp lúc: {att.submittedAt}
                        </div>
                        <p style={{ color: 'var(--pf-text-secondary)' }}>{att.note}</p>
                        {att.fileName ? (
                          <div style={{ marginTop: 4, color: 'var(--pf-text-muted)' }}>
                            <Paperclip size={11} /> Tệp: {att.fileName}
                          </div>
                        ) : null}
                        {att.reviewerNote ? (
                          <div
                            style={{
                              marginTop: 6,
                              padding: '6px 8px',
                              borderRadius: 6,
                              background:
                                att.status === 'APPROVED' ? 'var(--pf-success-soft)' : 'var(--pf-danger-soft)',
                              color: att.status === 'APPROVED' ? 'var(--pf-success)' : 'var(--pf-danger)',
                            }}
                          >
                            <strong>{att.reviewerName || 'Người chấm'}:</strong> {att.reviewerNote}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Flexible Submission Form or Read-only Status */}
            <div>
              {!canSubmitInModal ? (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    border: '1px solid var(--pf-border)',
                    background: 'var(--pf-surface-subtle)',
                  }}
                  className={ui.stackSm}
                >
                  <div className={ui.row} style={{ gap: 8 }}>
                    {submitTaskSeqState ? renderSequenceBadge(submitTaskSeqState, submitTask.level) : null}
                    {submitTask.submissions[0]
                      ? renderTimelinessBadge(
                          submitTask.submissions[0].lateMinutes,
                          Boolean(submitTask.submissions[0].dueAtSnapshotIso),
                        )
                      : null}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>Thông tin bài nộp hiện tại</div>
                  {submitTask.submissions[0]?.githubUrl ? (
                    <a
                      href={submitTask.submissions[0].githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: 12,
                        color: 'var(--pf-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      GitHub PR / Repo <ExternalLink size={12} />
                    </a>
                  ) : null}
                  {submitTask.submissions[0]?.demoUrl ? (
                    <a
                      href={submitTask.submissions[0].demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: 12,
                        color: 'var(--pf-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      Link Demo live <ExternalLink size={12} />
                    </a>
                  ) : null}
                  {submitTask.submissions[0]?.artifactUrl ? (
                    <a
                      href={submitTask.submissions[0].artifactUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: 12,
                        color: 'var(--pf-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      Tài liệu đính kèm <ExternalLink size={12} />
                    </a>
                  ) : null}
                  {submitTask.submissions[0]?.fileName ? (
                    <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                      <Paperclip size={12} /> {submitTask.submissions[0].fileName}
                    </div>
                  ) : null}
                  {submitTask.submissions[0]?.note ? (
                    <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)', marginTop: 4 }}>
                      Ghi chú: {submitTask.submissions[0].note}
                    </p>
                  ) : null}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className={ui.stack}>
                  <div>
                    <span className={ui.label}>Hình thức nộp bài</span>
                    <div className={ui.segmented} style={{ marginTop: 6, width: '100%' }}>
                      <button
                        type="button"
                        className={cx(ui.segmentedBtn, submitMode === 'GITHUB' && ui.segmentedBtnActive)}
                        style={{ flex: 1 }}
                        onClick={() => setSubmitMode('GITHUB')}
                      >
                        <GitPullRequest size={14} /> Code (GitHub PR)
                      </button>
                      <button
                        type="button"
                        className={cx(ui.segmentedBtn, submitMode === 'FILE_LINK' && ui.segmentedBtnActive)}
                        style={{ flex: 1 }}
                        onClick={() => setSubmitMode('FILE_LINK')}
                      >
                        <Upload size={14} /> File / Tài liệu
                      </button>
                    </div>
                  </div>

                  {submitMode === 'GITHUB' ? (
                    <>
                      <div className={ui.field}>
                        <label htmlFor="trn-gh" className={ui.label}>
                          Link GitHub PR hoặc Repository
                        </label>
                        <input
                          id="trn-gh"
                          type="url"
                          className={cx(ui.input, Boolean(submitErr) && ui.inputInvalid)}
                          placeholder="https://github.com/fpt-polyfactory/..."
                          value={githubUrl}
                          onChange={(e) => setGithubUrl(e.target.value)}
                        />
                        {currentUser.githubUsername ? (
                          <span className={ui.helper}>
                            Đang gắn GitHub: <strong>@{currentUser.githubUsername}</strong>
                          </span>
                        ) : null}
                      </div>

                      <div className={ui.field}>
                        <label htmlFor="trn-demo" className={ui.label}>
                          Link Demo live / Vercel (tùy chọn)
                        </label>
                        <input
                          id="trn-demo"
                          type="url"
                          className={ui.input}
                          placeholder="https://..."
                          value={demoUrl}
                          onChange={(e) => setDemoUrl(e.target.value)}
                        />
                      </div>
                      <div className={ui.field}>
                        <label htmlFor="trn-art-gh" className={ui.label}>
                          Link ảnh chụp / Video kết quả trên Drive (tùy chọn)
                        </label>
                        <input
                          id="trn-art-gh"
                          type="url"
                          className={ui.input}
                          placeholder="https://drive.google.com/... hoặc https://loom.com/..."
                          value={artifactUrl}
                          onChange={(e) => setArtifactUrl(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <div className={ui.field}>
                      <label htmlFor="trn-art" className={ui.label}>
                        Link tài liệu / Minh chứng (Google Drive / Docs / Sheet / Figma / Video)
                      </label>
                      <input
                        id="trn-art"
                        type="url"
                        className={cx(ui.input, Boolean(submitErr) && ui.inputInvalid)}
                        placeholder="https://docs.google.com/... hoặc https://figma.com/..."
                        value={artifactUrl}
                        onChange={(e) => setArtifactUrl(e.target.value)}
                      />
                    </div>
                  )}

                  <div className={ui.field}>
                    <label htmlFor="trn-note" className={ui.label}>
                      Ghi chú phần đã làm cho người chấm
                    </label>
                    <textarea
                      id="trn-note"
                      rows={3}
                      className={ui.textarea}
                      placeholder="Mô tả ngắn những điểm đã hoàn thành hoặc điểm cần góp ý..."
                      value={submitNote}
                      onChange={(e) => setSubmitNote(e.target.value)}
                    />
                  </div>

                  {submitErr ? <span className={ui.fieldError}>{submitErr}</span> : null}
                </form>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* Reviewer Rubric Grading Modal (with Auto-Assign Next Task & Reject Extend Days) */}
      <Dialog
        open={Boolean(reviewingSub)}
        onClose={() => setReviewingSub(null)}
        size="lg"
        title={reviewingSub ? `Chấm bài (${reviewingSub.traineeName}) — Bậc ${reviewingSub.level}` : 'Chấm bài'}
        footer={
          reviewingSub ? (
            reviewingSub.status === 'PENDING' ? (
              <>
                <Button variant="secondary" onClick={() => setReviewingSub(null)}>
                  Đóng
                </Button>
                <Button variant="dangerSoft" onClick={() => handleReviewDecision('REJECTED')}>
                  Yêu cầu sửa lại{extendDays > 0 ? ` (+${extendDays} ngày)` : ''}
                </Button>
                <Button variant="primary" onClick={() => handleReviewDecision('APPROVED')}>
                  Duyệt đạt
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setReviewingSub(null)}>
                Đóng
              </Button>
            )
          ) : null
        }
      >
        {reviewingSub ? (
          <div className={ui.stack}>
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: 'var(--pf-surface-subtle)',
                border: '1px solid var(--pf-border)',
              }}
              className={ui.stackSm}
            >
              <div className={ui.rowBetween}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{reviewingSub.taskTitle}</div>
                <div className={ui.row} style={{ gap: 6 }}>
                  {renderTimelinessBadge(
                    reviewingSub.lateMinutes,
                    Boolean(reviewingSub.dueAtSnapshotIso || reviewingSub.dueAtLabel),
                  )}
                  {reviewingSub.status === 'APPROVED' ? (
                    <Badge tone="success">Đã duyệt đạt</Badge>
                  ) : reviewingSub.status === 'REJECTED' ? (
                    <Badge tone="danger">Yêu cầu sửa lại</Badge>
                  ) : (
                    <Badge tone="warning">Chờ chấm</Badge>
                  )}
                </div>
              </div>
              <div className={ui.row} style={{ gap: 12, fontSize: 12, color: 'var(--pf-text-muted)' }}>
                <span>Nộp lần {reviewingSub.attemptNumber}</span>
                <span>· Nộp lúc: {reviewingSub.submittedAt}</span>
                {reviewingSub.dueAtLabel ? <span>· Hạn nộp: {reviewingSub.dueAtLabel}</span> : null}
                <span>· Chuyên cần: {formatPercentVi(reviewingSub.attendancePercent)}</span>
              </div>
              {reviewingSub.note ? (
                <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
                  Ghi chú học viên: {reviewingSub.note}
                </p>
              ) : null}
              <div className={ui.row} style={{ gap: 14 }}>
                {reviewingSub.submissionLink ? (
                  <a
                    href={reviewingSub.submissionLink}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 12,
                      color: 'var(--pf-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    Mở link bài nộp <ExternalLink size={12} />
                  </a>
                ) : null}
                {reviewingSub.demoUrl ? (
                  <a
                    href={reviewingSub.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontSize: 12,
                      color: 'var(--pf-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    Mở link Demo <ExternalLink size={12} />
                  </a>
                ) : null}
                {reviewingSub.fileName ? (
                  <span
                    style={{
                      fontSize: 12,
                      color: 'var(--pf-text-secondary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Paperclip size={12} /> {reviewingSub.fileName}
                  </span>
                ) : null}
              </div>
            </div>

            <div>
              <div className={ui.rowBetween} style={{ marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Tích các tiêu chí Đạt</span>
                {reviewingSub.status === 'PENDING' ? (
                  <button
                    type="button"
                    onClick={() => setReviewPassedIds(reviewingSub.rubric.map((r) => r.id))}
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--pf-primary)' }}
                  >
                    Đánh dấu đạt tất cả
                  </button>
                ) : null}
              </div>
              <div className={ui.stackSm}>
                {reviewingSub.rubric.map((r) => (
                  <label
                    key={r.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--pf-border)',
                      fontSize: 12,
                      cursor: reviewingSub.status === 'PENDING' ? 'pointer' : 'default',
                    }}
                  >
                    <input
                      type="checkbox"
                      disabled={reviewingSub.status !== 'PENDING'}
                      checked={reviewPassedIds.includes(r.id)}
                      onChange={() =>
                        setReviewPassedIds((prev) =>
                          prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                        )
                      }
                    />
                    <span>{r.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className={ui.field}>
              <label htmlFor="rev-note" className={ui.label}>
                Nhận xét chi tiết gửi cho học viên
              </label>
              <textarea
                id="rev-note"
                rows={3}
                disabled={reviewingSub.status !== 'PENDING'}
                className={ui.textarea}
                placeholder="Nhập góp ý cụ thể nếu yêu cầu sửa lại, hoặc lời khen/lưu ý khi duyệt đạt..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
              {reviewErr ? <span className={ui.fieldError}>{reviewErr}</span> : null}
            </div>

            {reviewingSub.status === 'PENDING' ? (
              <div className={ui.grid2} style={{ alignItems: 'stretch' }}>
                {/* Approve option: auto-assign next task */}
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--pf-border)',
                    background: 'var(--pf-surface-subtle)',
                  }}
                  className={ui.stackSm}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-success)' }}>
                    Khi bấm &quot;Duyệt đạt&quot;
                  </div>
                  {reviewingNextTask ? (
                    <>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={autoAssignNextTask}
                          onChange={(e) => setAutoAssignNextTask(e.target.checked)}
                          style={{ marginTop: 3 }}
                        />
                        <span>Tự động giao bài tiếp theo ngay</span>
                      </label>
                      <div style={{ fontSize: 12, color: 'var(--pf-text-secondary)' }}>
                        Bài tiếp theo: <strong>{reviewingNextTask.title}</strong>
                      </div>
                      {autoAssignNextTask ? (
                        <div className={ui.field}>
                          <label htmlFor="rev-next-days" className={ui.label} style={{ fontSize: 12 }}>
                            Số ngày làm bài tiếp theo
                          </label>
                          <input
                            id="rev-next-days"
                            type="number"
                            min={1}
                            max={180}
                            className={ui.input}
                            value={nextTaskDurationDays}
                            onChange={(e) => setNextTaskDurationDays(Number(e.target.value))}
                          />
                          <span className={ui.helper}>
                            Giao {formatYmdToDmy(todayVnDateStr)} + 1 ngày free +{' '}
                            {Math.max(1, Math.floor(Number(nextTaskDurationDays) || 1))} ngày → Hạn{' '}
                            <strong className="pf-mono">
                              {previewDeadlineVnLabel(todayVnDateStr, nextTaskDurationDays)}
                            </strong>
                          </span>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                      Đây là bài tập cuối cùng của Bậc {reviewingSub.level}. Sau khi duyệt đạt, bạn có thể mở khóa bậc
                      tiếp theo bên dưới.
                    </div>
                  )}
                </div>

                {/* Reject option: extend deadline days */}
                <div
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--pf-border)',
                    background: 'var(--pf-surface-subtle)',
                  }}
                  className={ui.stackSm}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-danger)' }}>
                    Khi bấm &quot;Yêu cầu sửa lại&quot;
                  </div>
                  <div className={ui.field}>
                    <label htmlFor="rev-extend-days" className={ui.label} style={{ fontSize: 12 }}>
                      Gia hạn thêm (+N ngày)
                    </label>
                    <input
                      id="rev-extend-days"
                      type="number"
                      min={0}
                      max={90}
                      className={ui.input}
                      value={extendDays}
                      onChange={(e) => setExtendDays(Number(e.target.value))}
                    />
                    <span className={ui.helper}>
                      Mặc định <strong>0</strong> = giữ nguyên hạn cũ. Nhập &gt; 0 để cộng thêm thời gian sửa bài và gửi
                      thông báo cho học viên.
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      {/* Leader Individual Assignment / Deadline Modal */}
      <Dialog
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        size="md"
        title={
          assignTarget
            ? `Giao bài / Sửa hạn — ${assignTarget.trainee.fullName}`
            : 'Giao bài & Đặt hạn cá nhân'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignTarget(null)}>
              Hủy
            </Button>
            <Button variant="primary" loading={assignSaving} onClick={handleSaveAssignment}>
              Lưu hạn nộp &amp; Thông báo
            </Button>
          </>
        }
      >
        {assignTarget ? (
          <form onSubmit={handleSaveAssignment} className={ui.stack}>
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'var(--pf-surface-subtle)',
                border: '1px solid var(--pf-border)',
              }}
            >
              <div className={ui.row} style={{ gap: 8, marginBottom: 4 }}>
                <Badge tone="primary">
                  Bậc {assignTarget.taskRow.level} · #{assignTarget.taskRow.orderIndex}
                </Badge>
                <strong style={{ fontSize: 13 }}>{assignTarget.taskRow.title}</strong>
              </div>
              <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                Thực tập sinh: <strong>{assignTarget.trainee.fullName}</strong> ({assignTarget.trainee.email})
                {assignTarget.taskRow.assignment ? (
                  <>
                    {' '}
                    · Hạn hiện tại:{' '}
                    <strong className="pf-mono">{assignTarget.taskRow.assignment.dueAtLabel}</strong>
                  </>
                ) : null}
              </div>
            </div>

            <div>
              <span className={ui.label}>Cách thiết lập hạn nộp</span>
              <div className={ui.segmented} style={{ marginTop: 6, width: '100%' }}>
                <button
                  type="button"
                  className={cx(ui.segmentedBtn, assignDeadlineMode === 'DURATION' && ui.segmentedBtnActive)}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setAssignDeadlineMode('DURATION');
                    setAssignErr(null);
                  }}
                >
                  Theo số ngày (+1 ngày free)
                </button>
                <button
                  type="button"
                  className={cx(ui.segmentedBtn, assignDeadlineMode === 'CUSTOM' && ui.segmentedBtnActive)}
                  style={{ flex: 1 }}
                  onClick={() => {
                    setAssignDeadlineMode('CUSTOM');
                    setAssignErr(null);
                  }}
                >
                  Chọn ngày giờ cụ thể
                </button>
              </div>
            </div>

            {assignDeadlineMode === 'DURATION' ? (
              <>
                <div className={ui.grid2}>
                  <div className={ui.field}>
                    <label htmlFor="assign-date" className={ui.label}>
                      Ngày giao đề (UTC+7)
                    </label>
                    <input
                      id="assign-date"
                      type="date"
                      className={ui.input}
                      value={assignDateStr}
                      onChange={(e) => setAssignDateStr(e.target.value)}
                    />
                  </div>
                  <div className={ui.field}>
                    <label htmlFor="assign-days" className={ui.label}>
                      Số ngày làm bài (N)
                    </label>
                    <input
                      id="assign-days"
                      type="number"
                      min={1}
                      max={180}
                      className={ui.input}
                      value={assignDurationDays}
                      onChange={(e) => setAssignDurationDays(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className={cx(ui.notice, ui.noticeInfo)} style={{ fontSize: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>Xem trước mốc hạn nộp (Giờ Việt Nam)</div>
                    <div>
                      Giao <strong>{formatYmdToDmy(assignDateStr)}</strong> + 1 ngày free +{' '}
                      <strong>{Math.max(1, Math.floor(Number(assignDurationDays) || 1))} ngày</strong> → Hạn{' '}
                      <strong className="pf-mono" style={{ color: 'var(--pf-primary)' }}>
                        {previewDeadlineVnLabel(assignDateStr, assignDurationDays)}
                      </strong>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className={ui.field}>
                <label htmlFor="assign-custom-due" className={ui.label}>
                  Mốc hạn nộp cụ thể (Giờ Việt Nam UTC+7)
                </label>
                <input
                  id="assign-custom-due"
                  type="datetime-local"
                  className={ui.input}
                  value={assignCustomDueLocal}
                  onChange={(e) => setAssignCustomDueLocal(e.target.value)}
                />
                <span className={ui.helper}>
                  Ghi đè trực tiếp thời điểm hết hạn (hệ thống tự gắn múi giờ +07:00).
                </span>
              </div>
            )}

            <div className={ui.field}>
              <label htmlFor="assign-note" className={ui.label}>
                Ghi chú riêng cho thực tập sinh (tùy chọn)
              </label>
              <textarea
                id="assign-note"
                rows={2}
                className={ui.textarea}
                placeholder="Ví dụ: Tập trung làm kỹ phần responsive mobile và unit test..."
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
              />
            </div>

            {assignErr ? <span className={ui.fieldError}>{assignErr}</span> : null}
          </form>
        ) : null}
      </Dialog>

      {/* Leader Full Task Editor Modal (Create / Edit) */}
      <Dialog
        open={taskEditorOpen}
        onClose={() => setTaskEditorOpen(false)}
        size="lg"
        title={editingTaskId ? 'Chỉnh sửa bài tập Training' : 'Thêm bài tập Training mới'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTaskEditorOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" loading={taskSaving} onClick={handleSaveTask}>
              {editingTaskId ? 'Lưu thay đổi' : 'Tạo bài tập'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveTask} className={ui.stack}>
          <div className={ui.grid3}>
            <div className={ui.field}>
              <label htmlFor="task-level" className={ui.label}>
                Bậc Training
              </label>
              <select
                id="task-level"
                className={ui.select}
                value={taskForm.level}
                onChange={(e) => {
                  const nextLevel = Number(e.target.value) as 1 | 2 | 3;
                  setTaskForm((prev) => ({
                    ...prev,
                    level: nextLevel,
                    orderIndex: editingTaskId ? prev.orderIndex : getNextOrderIndexForLevel(nextLevel),
                  }));
                }}
              >
                <option value={1}>Bậc 1 — Nhập môn &amp; Git</option>
                <option value={2}>Bậc 2 — Kỹ thuật &amp; QA</option>
                <option value={3}>Bậc 3 — Đồ án tốt nghiệp</option>
              </select>
            </div>

            <div className={ui.field}>
              <label htmlFor="task-order" className={ui.label}>
                Thứ tự tuần tự (orderIndex)
              </label>
              <input
                id="task-order"
                type="number"
                min={1}
                className={ui.input}
                value={taskForm.orderIndex}
                onChange={(e) =>
                  setTaskForm((prev) => ({ ...prev, orderIndex: Number(e.target.value) }))
                }
              />
            </div>

            <div className={ui.field}>
              <label htmlFor="task-duration" className={ui.label}>
                Hạn mặc định (ngày)
              </label>
              <input
                id="task-duration"
                type="number"
                min={1}
                max={180}
                className={ui.input}
                value={taskForm.defaultDurationDays}
                onChange={(e) =>
                  setTaskForm((prev) => ({ ...prev, defaultDurationDays: Number(e.target.value) }))
                }
              />
            </div>
          </div>

          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="task-type" className={ui.label}>
                Loại bài tập
              </label>
              <select
                id="task-type"
                className={ui.select}
                value={taskForm.taskType}
                onChange={(e) =>
                  setTaskForm((prev) => ({
                    ...prev,
                    taskType: e.target.value as 'CODE' | 'QA_FILE',
                  }))
                }
              >
                <option value="CODE">CODE — Nộp GitHub PR / Repo</option>
                <option value="QA_FILE">QA_FILE — Nộp File / Tài liệu / Link</option>
              </select>
            </div>

            <div className={ui.field} style={{ justifyContent: 'flex-end' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 38,
                  padding: '0 12px',
                  borderRadius: 'var(--pf-radius-control)',
                  border: '1px solid var(--pf-border-strong)',
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={taskForm.isRequired}
                  onChange={(e) =>
                    setTaskForm((prev) => ({ ...prev, isRequired: e.target.checked }))
                  }
                />
                <span>Bài bắt buộc (chặn mở khóa bài sau nếu chưa đạt)</span>
              </label>
            </div>
          </div>

          <div className={ui.field}>
            <label htmlFor="task-title" className={ui.label}>
              Tiêu đề bài tập
            </label>
            <input
              id="task-title"
              type="text"
              className={ui.input}
              placeholder="Ví dụ: Xây dựng trang danh sách sản phẩm responsive + Pull Request"
              value={taskForm.title}
              onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div className={ui.field}>
            <label htmlFor="task-desc" className={ui.label}>
              Mô tả yêu cầu chi tiết
            </label>
            <textarea
              id="task-desc"
              rows={3}
              className={ui.textarea}
              placeholder="Nêu rõ mục tiêu, đầu ra cần nộp và lưu ý kỹ thuật..."
              value={taskForm.description}
              onChange={(e) => setTaskForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className={ui.field}>
            <label htmlFor="task-docs" className={ui.label}>
              Link tài liệu đề bài (Google Docs / Notion — tùy chọn)
            </label>
            <input
              id="task-docs"
              type="url"
              className={ui.input}
              placeholder="https://docs.google.com/document/d/..."
              value={taskForm.docsUrl}
              onChange={(e) => setTaskForm((prev) => ({ ...prev, docsUrl: e.target.value }))}
            />
          </div>

          {/* Dynamic Rubric Checklist Editor */}
          <div className={ui.field}>
            <div className={ui.rowBetween}>
              <label className={ui.label}>Checklist tiêu chí chấm bài (Rubric)</label>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setTaskForm((prev) => ({
                    ...prev,
                    rubric: [
                      ...prev.rubric,
                      { id: `r-${Date.now()}-${prev.rubric.length + 1}`, label: '' },
                    ],
                  }))
                }
              >
                <Plus size={13} /> Thêm tiêu chí
              </Button>
            </div>

            <div className={ui.stackSm}>
              {taskForm.rubric.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                  Chưa có tiêu chí nào. Bấm &quot;Thêm tiêu chí&quot; để tạo rubric chấm điểm.
                </div>
              ) : (
                taskForm.rubric.map((item, idx) => (
                  <div key={item.id} className={ui.row} style={{ flexWrap: 'nowrap', gap: 8 }}>
                    <span
                      className="pf-mono"
                      style={{ fontSize: 12, color: 'var(--pf-text-muted)', width: 24, textAlign: 'center' }}
                    >
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      className={ui.input}
                      placeholder={`Nhập tiêu chí chấm điểm #${idx + 1}...`}
                      value={item.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTaskForm((prev) => ({
                          ...prev,
                          rubric: prev.rubric.map((r, i) => (i === idx ? { ...r, label: val } : r)),
                        }));
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Xóa tiêu chí ${idx + 1}`}
                      onClick={() =>
                        setTaskForm((prev) => ({
                          ...prev,
                          rubric: prev.rubric.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          {taskFormErr ? <span className={ui.fieldError}>{taskFormErr}</span> : null}
        </form>
      </Dialog>

      {/* Delete Task Confirmation Modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        size="md"
        title="Xác nhận xóa bài tập Training"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button variant="danger" loading={deleteBusy} onClick={handleConfirmDeleteTask}>
              Xác nhận xóa
            </Button>
          </>
        }
      >
        {deleteTarget ? (
          <div className={ui.stackSm}>
            <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
              Bạn có chắc muốn xóa bài tập{' '}
              <strong style={{ color: 'var(--pf-text)' }}>{deleteTarget.title}</strong> (Bậc {deleteTarget.level})?
            </p>
            <div className={cx(ui.notice, ui.noticeWarning)} style={{ fontSize: 12 }}>
              Lưu ý: Để bảo toàn lịch sử chấm bài, hệ thống sẽ từ chối xóa nếu đã có thực tập sinh nộp bài cho bài tập
              này.
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
};
