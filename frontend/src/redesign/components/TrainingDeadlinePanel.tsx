import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Hourglass,
  Lock,
  Send,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { formatCountdownVi, formatDurationMinutesVi } from '../store/training-and-notifications';
import { TrainingTaskItem, TrainingTaskSequenceState } from '../store/types';
import { Badge, Button, cx } from './Primitives';
import styles from '../pages/TodayPage.module.css';
import ui from '../styles/ui.module.css';

const LOCKED_RANK_REASON =
  'Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng';

function resolveEffectiveState(task: TrainingTaskItem): TrainingTaskSequenceState {
  if (task.sequenceState) return task.sequenceState;
  if (task.status === 'APPROVED') return 'APPROVED';
  if (task.status === 'PENDING') return 'SUBMITTED_PENDING';
  if (task.status === 'REJECTED') return 'REJECTED';
  if (task.assignment) return 'ACTIVE';
  return 'UNASSIGNED';
}

function getSequenceBadgeMeta(state: TrainingTaskSequenceState): {
  label: string;
  tone: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  locked?: boolean;
} {
  switch (state) {
    case 'APPROVED':
      return { label: 'Đã đạt', tone: 'success' };
    case 'ACTIVE':
      return { label: 'Đang làm', tone: 'primary' };
    case 'SUBMITTED_PENDING':
      return { label: 'Chờ chấm', tone: 'warning' };
    case 'REJECTED':
      return { label: 'Cần sửa lại', tone: 'danger' };
    case 'UNASSIGNED':
      return { label: 'Chờ Leader giao đề', tone: 'neutral' };
    case 'LOCKED_PREVIOUS':
      return { label: 'Khóa — chờ duyệt bài trước', tone: 'neutral', locked: true };
    case 'LOCKED_LEVEL':
    default:
      return { label: 'Khóa bậc', tone: 'neutral', locked: true };
  }
}

export const TrainingDeadlinePanel: React.FC = () => {
  const { navigate } = useRouter();
  const { currentUser, trainingTasks } = useAppStore();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const currentLevel = currentUser.trainingLevel;

  const levelTasks = useMemo(() => {
    return trainingTasks
      .filter((t) => t.level === currentLevel)
      .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999));
  }, [trainingTasks, currentLevel]);

  const tasksWithState = useMemo(
    () =>
      levelTasks.map((task) => ({
        task,
        state: resolveEffectiveState(task),
      })),
    [levelTasks],
  );

  const approvedCount = tasksWithState.filter((item) => item.state === 'APPROVED').length;
  const allApproved = tasksWithState.length > 0 && approvedCount === tasksWithState.length;

  const activeEntry = useMemo(() => {
    const actionable = tasksWithState.find(
      (item) => item.state === 'ACTIVE' || item.state === 'REJECTED',
    );
    if (actionable) return actionable;
    return tasksWithState.find((item) => item.state === 'SUBMITTED_PENDING') || null;
  }, [tasksWithState]);

  const activeTask = activeEntry?.task || null;
  const activeState = activeEntry?.state || null;
  const latestSubmission = activeTask?.submissions[0] || null;
  const latestLateMinutes = latestSubmission?.lateMinutes ?? 0;

  const countdown = useMemo(() => {
    if (!activeTask?.assignment?.dueAtIso) return null;
    if (activeState !== 'ACTIVE' && activeState !== 'REJECTED') return null;
    return formatCountdownVi(activeTask.assignment.dueAtIso, nowMs);
  }, [activeTask?.assignment?.dueAtIso, activeState, nowMs]);

  return (
    <section className={styles.panelCard} aria-label={`Tiến độ và Deadline Training Bậc ${currentLevel}`}>
      <div className={ui.cardHeader}>
        <div className={ui.cardTitle}>
          <GraduationCap size={16} style={{ color: 'var(--pf-primary)' }} />
          <span>Tiến độ &amp; Deadline Training (Bậc {currentLevel})</span>
        </div>

        <button
          type="button"
          disabled
          className={styles.lockedRankBtn}
          title={LOCKED_RANK_REASON}
          aria-label={LOCKED_RANK_REASON}
        >
          <Lock size={12} aria-hidden="true" />
          <span>Bảng xếp hạng 🔒</span>
        </button>
      </div>

      <div className={styles.panelBody}>
        <div className={styles.trainingBody}>
          {/* Hero: Active Task Card or Graceful Empty/Completed State */}
          {allApproved ? (
            <div className={styles.activeTaskCard} style={{ background: 'var(--pf-success-soft)', borderColor: 'var(--pf-success-border)' }}>
              <div className={ui.row} style={{ gap: 8 }}>
                <CheckCircle2 size={18} style={{ color: 'var(--pf-success)', flexShrink: 0 }} />
                <div className={styles.activeTaskTitle}>
                  Bạn đã hoàn thành toàn bộ bài tập Bậc {currentLevel}!
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)', lineHeight: 1.5 }}>
                Tất cả bài tập trong Bậc {currentLevel} đều đã được duyệt đạt. Leader sẽ xét mở bậc tiếp theo hoặc duyệt lên Thành viên chính thức để mở khóa Bảng xếp hạng.
              </p>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/training/lv${currentLevel}`)}
                >
                  Xem lại lịch sử nộp bài
                </Button>
              </div>
            </div>
          ) : !activeTask ? (
            <div className={styles.activeTaskCard}>
              <div className={ui.row} style={{ gap: 8 }}>
                <Hourglass size={17} style={{ color: 'var(--pf-text-muted)', flexShrink: 0 }} />
                <div className={styles.activeTaskTitle}>
                  Chưa có bài tập nào đang mở hạn
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--pf-text-secondary)', lineHeight: 1.5 }}>
                {tasksWithState.length === 0
                  ? `Hiện chưa có bài tập nào được cấu hình cho Bậc ${currentLevel}.`
                  : 'Bài tập tiếp theo đang chờ Leader giao đề & đặt hạn nộp. Hệ thống sẽ thông báo ngay khi Leader giao bài cho bạn.'}
              </p>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/training/lv${currentLevel}`)}
                >
                  Mở lộ trình Bậc {currentLevel}
                </Button>
              </div>
            </div>
          ) : (
            <div className={styles.activeTaskCard}>
              <div className={ui.rowBetween} style={{ gap: 8 }}>
                <div className={ui.row} style={{ gap: 6 }}>
                  <Badge tone={getSequenceBadgeMeta(activeState!).tone}>
                    {getSequenceBadgeMeta(activeState!).label}
                  </Badge>
                  <Badge tone={activeTask.isRequired ? 'neutral' : 'primary'}>
                    {activeTask.isRequired ? 'Bắt buộc' : 'Tùy chọn'}
                  </Badge>
                </div>
                {countdown?.isOverdue || latestLateMinutes > 0 ? (
                  <Badge tone="danger">
                    <AlertTriangle size={11} />
                    {countdown?.isOverdue
                      ? `Quá hạn ${formatDurationMinutesVi(countdown.lateMinutes)}`
                      : `Nộp muộn ${formatDurationMinutesVi(latestLateMinutes)}`}
                  </Badge>
                ) : activeState === 'SUBMITTED_PENDING' ? (
                  <Badge tone="success">Đã nộp đúng hạn</Badge>
                ) : null}
              </div>

              <div className={styles.activeTaskTitle}>{activeTask.title}</div>

              {activeTask.assignment ? (
                <div className={styles.assignmentMeta}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CalendarClock size={13} style={{ color: 'var(--pf-text-muted)' }} />
                    Giao ngày <strong>{activeTask.assignment.assignedAt}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Miễn 1 ngày đầu (+{activeTask.assignment.durationDays} ngày làm bài)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Hạn: <strong className="pf-mono">{activeTask.assignment.dueAtLabel}</strong>
                  </span>
                </div>
              ) : null}

              {activeTask.assignment?.note ? (
                <div style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                  Ghi chú Leader: {activeTask.assignment.note}
                </div>
              ) : null}

              {countdown ? (
                <div
                  className={cx(
                    styles.countdownBox,
                    countdown.isOverdue
                      ? styles.countdownOverdue
                      : countdown.isUrgent
                      ? styles.countdownUrgent
                      : styles.countdownNormal,
                  )}
                >
                  <div>
                    <div className={styles.countdownLabel}>
                      {countdown.isOverdue
                        ? 'Đã quá hạn nộp bài'
                        : countdown.isUrgent
                        ? 'Sắp hết hạn (≤ 24 giờ)'
                        : 'Thời gian còn lại'}
                    </div>
                    <div className={styles.countdownValue}>{countdown.text}</div>
                  </div>
                  <Clock size={20} style={{ opacity: 0.75, flexShrink: 0 }} aria-hidden="true" />
                </div>
              ) : activeState === 'SUBMITTED_PENDING' ? (
                <div className={cx(styles.countdownBox, styles.countdownUrgent)}>
                  <div>
                    <div className={styles.countdownLabel}>Trạng thái chấm bài</div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>
                      Đã nộp lúc {latestSubmission?.submittedAt || 'gần đây'} — Đang chờ Leader duyệt
                    </div>
                  </div>
                  <Hourglass size={18} style={{ opacity: 0.8, flexShrink: 0 }} aria-hidden="true" />
                </div>
              ) : null}

              {activeState === 'REJECTED' && activeTask.reviewerNote ? (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--pf-danger)',
                    background: 'var(--pf-danger-soft)',
                    border: '1px solid var(--pf-danger-border)',
                    borderRadius: 8,
                    padding: '8px 10px',
                  }}
                >
                  <strong>Nhận xét cần sửa:</strong> {activeTask.reviewerNote}
                </div>
              ) : null}

              <div className={ui.rowBetween} style={{ marginTop: 2 }}>
                <span style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>
                  {countdown?.isOverdue
                    ? 'Vẫn nộp bài được bình thường · Hệ thống tự ghi nhận thời gian muộn'
                    : activeState === 'SUBMITTED_PENDING'
                    ? 'Bài tiếp theo sẽ mở sau khi Leader duyệt đạt bài này'
                    : 'Nộp sớm để Leader kịp review và mở bài tiếp theo'}
                </span>

                {activeState === 'ACTIVE' || activeState === 'REJECTED' ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/training/lv${currentLevel}?submitTask=${activeTask.id}`)}
                  >
                    <Send size={13} />
                    Nộp bài ngay
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/training/lv${currentLevel}`)}
                  >
                    Xem bài đã nộp
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Compact Sequential Task Strip for Current Level */}
          {tasksWithState.length > 0 ? (
            <div>
              <div className={styles.seqStripTitle}>
                Lộ trình tuần tự Bậc {currentLevel} ({approvedCount}/{tasksWithState.length} đạt)
              </div>
              <div className={styles.seqStrip}>
                {tasksWithState.map(({ task, state }, idx) => {
                  const badge = getSequenceBadgeMeta(state);
                  const isActive = activeTask?.id === task.id;
                  const isLocked = state === 'LOCKED_PREVIOUS' || state === 'LOCKED_LEVEL';
                  const taskLateMins = task.submissions[0]?.lateMinutes ?? 0;

                  return (
                    <div
                      key={task.id}
                      className={cx(
                        styles.seqRow,
                        isActive && styles.seqRowActive,
                        isLocked && styles.seqRowLocked,
                        !isLocked && styles.seqRowClickable,
                      )}
                      role={!isLocked ? 'button' : undefined}
                      tabIndex={!isLocked ? 0 : undefined}
                      onClick={
                        !isLocked
                          ? () =>
                              navigate(
                                state === 'ACTIVE' || state === 'REJECTED'
                                  ? `/training/lv${currentLevel}?submitTask=${task.id}`
                                  : `/training/lv${currentLevel}`,
                              )
                          : undefined
                      }
                      onKeyDown={
                        !isLocked
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                navigate(
                                  state === 'ACTIVE' || state === 'REJECTED'
                                    ? `/training/lv${currentLevel}?submitTask=${task.id}`
                                    : `/training/lv${currentLevel}`,
                                );
                              }
                            }
                          : undefined
                      }
                    >
                      <span className={styles.seqStepNum}>Bài {idx + 1}</span>
                      <span className={styles.seqTaskName} title={task.title}>
                        {task.title}
                      </span>
                      <div className={ui.row} style={{ gap: 5, flexShrink: 0 }}>
                        {taskLateMins > 0 && state !== 'LOCKED_PREVIOUS' ? (
                          <Badge tone="danger">
                            Muộn {formatDurationMinutesVi(taskLateMins)}
                          </Badge>
                        ) : null}
                        <Badge tone={badge.tone}>
                          {badge.locked ? <Lock size={10} /> : null}
                          {badge.label}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className={ui.cardFooter}>
        <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
          Hoàn thành: <strong className="pf-mono">{approvedCount}/{tasksWithState.length}</strong> bài Bậc {currentLevel}
        </span>
        <button
          type="button"
          onClick={() => navigate(`/training/lv${currentLevel}`)}
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--pf-primary)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          Vào trang Training <ArrowRight size={13} />
        </button>
      </div>
    </section>
  );
};
