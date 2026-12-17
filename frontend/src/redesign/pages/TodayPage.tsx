import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  ClipboardCheck,
  Clock,
  Flame,
  GraduationCap,
  MapPin,
  QrCode,
  Settings2,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { formatPercentVi } from '../store/level';
import {
  getPendingMandatoryBroadcast,
  getTopUnreadPreviewBroadcast,
} from '../store/training-and-notifications';
import { BroadcastKind, LeaveTicket, RoomStatusType } from '../store/types';
import { Badge, Button, Dialog, cx } from '../components/Primitives';
import { TrainingDeadlinePanel } from '../components/TrainingDeadlinePanel';
import { ContributionPanel } from '../components/ContributionPanel';
import styles from './TodayPage.module.css';
import ui from '../styles/ui.module.css';

function broadcastKindMeta(kind: BroadcastKind): {
  label: string;
  tone: 'primary' | 'warning' | 'danger' | 'neutral';
} {
  switch (kind) {
    case 'ROOM_CHANGE':
      return { label: 'Đổi phòng / Khẩn', tone: 'danger' };
    case 'TASK':
      return { label: 'Nhiệm vụ', tone: 'warning' };
    case 'EVENT':
      return { label: 'Sự kiện', tone: 'primary' };
    case 'REMINDER':
    default:
      return { label: 'Thông báo', tone: 'neutral' };
  }
}

export const TodayPage: React.FC = () => {
  const { navigate, searchParams, setQueryParam } = useRouter();
  const {
    currentUser,
    room,
    shifts,
    tickets,
    trainingReviews,
    broadcasts,
    hasPermission,
    updateRoomStatus,
    reviewLeaveTicket,
    toggleBroadcastAck,
  } = useAppStore();

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomActionMode, setRoomActionMode] = useState<
    'OPEN_NORMAL' | 'OPEN_TEMP_ROOM' | 'MAINTENANCE' | 'CLOSED' | 'EMERGENCY'
  >('OPEN_NORMAL');
  const [nextNote, setNextNote] = useState(room.note);
  const [tempRoom, setTempRoom] = useState(room.temporaryRoom || 'P409');
  const [revertAt, setRevertAt] = useState(room.revertAt || '17:00 hôm nay');
  const [autoBroadcastRoom, setAutoBroadcastRoom] = useState(true);
  const [ackingBroadcastId, setAckingBroadcastId] = useState<string | null>(null);

  // Calm quick-review modal for leave tickets
  const [reviewTicket, setReviewTicket] = useState<LeaveTicket | null>(null);

  const canManageRoom = hasPermission('room.status.update');
  const canReviewTicket = hasPermission('ticket.review');
  const canReviewTraining = hasPermission('training.task.review');
  const canViewProjects = hasPermission('project.view.private');
  const canViewTesting =
    hasPermission('testing.run.execute') ||
    hasPermission('testing.bug.report') ||
    hasPermission('testing.bug.verify');

  // Full list of today's shifts belonging to current user (ordered by shiftNumber)
  const myTodayShifts = useMemo(
    () =>
      shifts
        .filter((s) => s.dayKey === 'T7' && (s.isRegistered || s.isAssigned))
        .sort((a, b) => a.shiftNumber - b.shiftNumber),
    [shifts],
  );

  const nextShift = myTodayShifts[0] || null;

  const pendingTickets = useMemo(
    () => (canReviewTicket ? tickets.filter((t) => t.status === 'PENDING') : []),
    [canReviewTicket, tickets],
  );

  const pendingTrainingReviews = useMemo(
    () => (canReviewTraining ? trainingReviews.filter((r) => r.status === 'PENDING') : []),
    [canReviewTraining, trainingReviews],
  );

  // Tier-2 Unread Broadcast Preview Card (only when no Tier-3 mandatory modal is pending)
  const pendingMandatory = useMemo(
    () => getPendingMandatoryBroadcast(broadcasts, currentUser),
    [broadcasts, currentUser],
  );

  const topUnreadPreview = useMemo(
    () => getTopUnreadPreviewBroadcast(broadcasts, currentUser),
    [broadcasts, currentUser],
  );

  const showTier2Preview = Boolean(topUnreadPreview && !pendingMandatory);
  const showLeaderStrip =
    (canReviewTicket || canReviewTraining) &&
    (pendingTickets.length > 0 || pendingTrainingReviews.length > 0);

  const openRoomDialog = () => {
    setRoomActionMode(
      room.status === 'OPEN'
        ? room.temporaryRoom
          ? 'OPEN_TEMP_ROOM'
          : 'OPEN_NORMAL'
        : room.status,
    );
    setNextNote(room.note);
    setTempRoom(room.temporaryRoom || 'P409');
    setRevertAt(room.revertAt || '17:00 hôm nay');
    setAutoBroadcastRoom(true);
    setRoomModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('editRoom') === '1' && canManageRoom) {
      openRoomDialog();
      setQueryParam('editRoom', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const mappedStatus: RoomStatusType =
      roomActionMode === 'OPEN_NORMAL' || roomActionMode === 'OPEN_TEMP_ROOM' ? 'OPEN' : roomActionMode;
    const useTemp = roomActionMode === 'OPEN_TEMP_ROOM' || roomActionMode === 'MAINTENANCE';
    updateRoomStatus(
      mappedStatus,
      nextNote,
      useTemp ? tempRoom : undefined,
      useTemp ? revertAt : undefined,
      autoBroadcastRoom,
    );
    setRoomModalOpen(false);
  };

  const handleAckPreview = async (broadcastId: string) => {
    setAckingBroadcastId(broadcastId);
    try {
      await toggleBroadcastAck(broadcastId);
    } finally {
      setAckingBroadcastId(null);
    }
  };

  const roomDotColor =
    room.status === 'OPEN'
      ? room.temporaryRoom
        ? 'var(--pf-warning)'
        : 'var(--pf-success)'
      : room.status === 'EMERGENCY' || room.status === 'CLOSED'
      ? 'var(--pf-danger)'
      : 'var(--pf-warning)';

  const roomLabel =
    room.status === 'OPEN'
      ? room.temporaryRoom
        ? `Phòng ${room.roomCode} → Đổi sang ${room.temporaryRoom}`
        : `Phòng ${room.roomCode} đang mở`
      : room.status === 'MAINTENANCE'
      ? `Phòng ${room.roomCode} bảo trì → tạm chuyển ${room.temporaryRoom || 'phòng khác'}`
      : room.status === 'EMERGENCY'
      ? `Phòng ${room.roomCode} sự cố khẩn`
      : `Phòng ${room.roomCode} đang đóng cửa`;

  const completedProjectsCount = currentUser.stats?.completedProjectsCount ?? 0;
  const mergedPrCount = currentUser.stats?.mergedPrCount ?? 0;
  const qaBugCount =
    (currentUser.stats?.bugsFixedCount ?? 0) + (currentUser.stats?.bugsVerifiedCount ?? 0);

  return (
    <div className={ui.page}>
      {/* ====================================================================
          TIER 1 — Unified Context Header (Greeting + Room Pill + 1 Primary CTA)
          ==================================================================== */}
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>
            Chào buổi sáng, {currentUser.fullName.split(' ').slice(-1)[0]}
          </h1>
          <div className={styles.metaLine}>
            <span>Thứ Bảy, 07/11/2026</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className={styles.roomPillBtn}
              disabled={!canManageRoom}
              onClick={openRoomDialog}
              title={canManageRoom ? 'Bấm để cập nhật trạng thái phòng xưởng' : room.note}
            >
              <span className={ui.dot} style={{ background: roomDotColor }} aria-hidden="true" />
              <span>{roomLabel}</span>
              {canManageRoom ? (
                <span className={styles.roomEditHint} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  · <Settings2 size={12} /> Đổi
                </span>
              ) : null}
            </button>
          </div>
        </div>

        {/* Single primary CTA on the entire page */}
        <Button variant="primary" onClick={() => navigate('/attendance')}>
          <QrCode size={15} />
          {canReviewTicket
            ? 'Mở trạm điểm danh QR'
            : nextShift
            ? `Điểm danh Ca ${nextShift.shiftNumber}`
            : 'Vào trang Điểm danh'}
        </Button>
      </div>

      {/* ====================================================================
          TIER 1.5 — Unread Broadcast Preview Card & Leader Quick-Approval Strip
          ==================================================================== */}
      {showTier2Preview || showLeaderStrip ? (
        <div className={styles.tier15Stack}>
          {showTier2Preview && topUnreadPreview ? (
            <section
              className={styles.broadcastPreviewCard}
              aria-label="Thông báo mới chưa xác nhận"
            >
              <div className={styles.broadcastPreviewMain}>
                <div className={styles.broadcastPreviewTop}>
                  <Badge tone={broadcastKindMeta(topUnreadPreview.current.kind).tone}>
                    <BellRing size={11} />
                    {broadcastKindMeta(topUnreadPreview.current.kind).label}
                  </Badge>
                  <Badge tone="primary">
                    1/{topUnreadPreview.totalUnread} thông báo mới
                  </Badge>
                </div>

                <div className={styles.broadcastPreviewTitle}>
                  {topUnreadPreview.current.title}
                </div>

                <p className={styles.broadcastPreviewText}>
                  {topUnreadPreview.current.content}
                </p>

                <div className={styles.broadcastPreviewMeta}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={12} />
                    {topUnreadPreview.current.eventTimeOrDue || topUnreadPreview.current.createdAt}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={12} />
                    {topUnreadPreview.current.location || 'Xưởng P407'}
                  </span>
                </div>
              </div>

              <div className={styles.broadcastPreviewActions}>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={ackingBroadcastId === topUnreadPreview.current.id}
                  onClick={() => handleAckPreview(topUnreadPreview.current.id)}
                >
                  <Check size={13} />
                  Đã nắm
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/announcements')}
                >
                  Xem đầy đủ
                </Button>
              </div>
            </section>
          ) : null}

          {showLeaderStrip ? (
            <div className={styles.leaderStrip} role="region" aria-label="Nhắc duyệt nhanh cho Quản lý">
              <span className={styles.leaderStripLabel}>
                <ClipboardCheck size={14} aria-hidden="true" />
                <span>Cần duyệt nhanh:</span>
              </span>

              <div className={styles.leaderStripActions}>
                {pendingTickets.length > 0 ? (
                  <button
                    type="button"
                    className={styles.leaderStripPill}
                    onClick={() => setReviewTicket(pendingTickets[0])}
                  >
                    <span>
                      <strong className="pf-mono">{pendingTickets.length}</strong> đơn nghỉ/muộn chờ duyệt
                    </span>
                    <ArrowRight size={12} style={{ color: 'var(--pf-warning)' }} />
                  </button>
                ) : null}

                {pendingTrainingReviews.length > 0 ? (
                  <button
                    type="button"
                    className={styles.leaderStripPill}
                    onClick={() => navigate('/training?mode=review')}
                  >
                    <GraduationCap size={13} style={{ color: 'var(--pf-primary)' }} />
                    <span>
                      <strong className="pf-mono">{pendingTrainingReviews.length}</strong> bài Training chờ chấm
                    </span>
                    <ArrowRight size={12} style={{ color: 'var(--pf-warning)' }} />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* ====================================================================
          TIER 2 — Main 2-Column Grid (Today's Shifts | Role-Aware Right Panel)
          ==================================================================== */}
      <div className={styles.mainGrid}>
        {/* Left: Full Today's Schedule Timeline */}
        <section className={styles.panelCard}>
          <div className={ui.cardHeader}>
            <div className={ui.cardTitle}>
              <Clock size={16} style={{ color: 'var(--pf-primary)' }} />
              <span>Lịch trực hôm nay của bạn</span>
            </div>
            <Badge tone="neutral">{myTodayShifts.length} ca</Badge>
          </div>

          <div className={styles.panelBody}>
            {myTodayShifts.length === 0 ? (
              <div className={ui.emptyState} style={{ margin: 'auto' }}>
                <div className={ui.emptyIcon}>
                  <Calendar size={20} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Hôm nay bạn không có ca trực nào</div>
                <p style={{ fontSize: 13, color: 'var(--pf-text-muted)' }}>
                  Bạn có thể mở ma trận lịch tuần để chọn thêm ca còn trống.
                </p>
                <Button variant="secondary" size="sm" onClick={() => navigate('/shifts')}>
                  Mở ma trận lịch tuần
                </Button>
              </div>
            ) : (
              <div className={styles.timeline}>
                {myTodayShifts.map((s, idx) => {
                  const isNext = idx === 0;
                  const isLast = idx === myTodayShifts.length - 1;
                  return (
                    <div key={s.id} className={styles.timelineRow}>
                      <div className={styles.railCol}>
                        <span
                          className={cx(
                            styles.railDot,
                            isNext && styles.railDotNext,
                            !isNext && s.isAssigned && styles.railDotAssigned,
                          )}
                        />
                        {!isLast ? <span className={styles.railLine} /> : null}
                      </div>

                      <div
                        className={cx(
                          styles.shiftCard,
                          isNext && styles.shiftCardNext,
                          !isNext && s.isAssigned && styles.shiftCardAssigned,
                        )}
                      >
                        <div className={ui.rowBetween}>
                          <span className={styles.shiftTime}>
                            Ca {s.shiftNumber} · {s.startTime} – {s.endTime}
                          </span>
                          {isNext ? (
                            <Badge tone="primary" dot>
                              Sau 42 phút
                            </Badge>
                          ) : s.isAssigned ? (
                            <Badge tone="warning">Triệu tập</Badge>
                          ) : (
                            <Badge tone="neutral">Đã đăng ký</Badge>
                          )}
                        </div>

                        <div className={styles.shiftMeta}>
                          Phòng {room.temporaryRoom || room.roomCode} · Trưởng ca: <strong>{s.leadName}</strong> ·{' '}
                          <span className="pf-mono">
                            {s.registeredCount}/{s.maxSlot}
                          </span>{' '}
                          người
                        </div>

                        {isNext ? (
                          <div className={ui.row} style={{ marginTop: 4, gap: 8 }}>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => navigate('/attendance?tab=tickets')}
                            >
                              Xin nghỉ / Muộn
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => navigate('/shifts')}>
                              Xem sĩ số ca
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className={ui.cardFooter}>
            <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
              Tổng thời lượng hôm nay: <strong className="pf-mono">{myTodayShifts.length * 2} giờ</strong>
            </span>
            <button
              type="button"
              onClick={() => navigate('/shifts')}
              style={{
                fontSize: 12,
                fontWeight: 500,
                color: 'var(--pf-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              Xem lịch cả tuần (7×6) <ArrowRight size={13} />
            </button>
          </div>
        </section>

        {/* Right: Role-Aware Focus Panel (Trainee Deadlines vs Member/Leader Contributions) */}
        {currentUser.role === 'TRAINEE' ? <TrainingDeadlinePanel /> : <ContributionPanel />}
      </div>

      {/* ====================================================================
          TIER 3 — Single Compact Personal Metric Strip (Attendance & Contributions)
          ==================================================================== */}
      <section className={styles.metricStrip} aria-label="Tóm tắt chuyên cần và đóng góp cá nhân">
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Chuyên cần tháng này</span>
          <span className={styles.metricValue}>{formatPercentVi(currentUser.attendanceRate)}</span>
          <span className={styles.metricSub}>Đạt chuẩn xưởng (≥ 80%)</span>
        </div>

        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Chuỗi trực liên tiếp</span>
          <span className={styles.metricValue} style={{ color: 'var(--pf-warning)' }}>
            <Flame size={16} /> {currentUser.streakWeeks} tuần
          </span>
          <span className={styles.metricSub}>Không vắng không phép</span>
        </div>

        {canViewProjects || canViewTesting ? (
          <div className={styles.metricCell}>
            <span className={styles.metricLabel}>Đóng góp dự án &amp; QA</span>
            <span className={styles.metricValue}>{completedProjectsCount} dự án</span>
            <span className={styles.metricSub}>
              {mergedPrCount} PR · {qaBugCount} lỗi xử lý/kiểm tra
            </span>
          </div>
        ) : (
          <div className={styles.metricCell}>
            <span className={styles.metricLabel}>Lộ trình Training</span>
            <span className={styles.metricValue}>Bậc {currentUser.trainingLevel} / 3</span>
            <span className={styles.metricSub}>Hoàn thành để mở khóa Dự án &amp; QA</span>
          </div>
        )}

        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Thành tựu nổi bật ({currentUser.achievements.length})</span>
          <span className="pf-truncate" style={{ fontSize: 13, fontWeight: 600, color: 'var(--pf-text)' }}>
            {currentUser.achievements[0]?.title || 'Chưa có thành tựu'}
          </span>
          <button
            type="button"
            onClick={() => navigate('/profile?tab=achievements')}
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--pf-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              width: 'fit-content',
            }}
          >
            Xem hồ sơ &amp; thành tựu <ArrowRight size={12} />
          </button>
        </div>
      </section>

      {/* Quick Review Ticket Modal */}
      <Dialog
        open={Boolean(reviewTicket)}
        onClose={() => setReviewTicket(null)}
        title="Xét duyệt đơn xin phép"
        footer={
          reviewTicket ? (
            <>
              <Button variant="secondary" onClick={() => setReviewTicket(null)}>
                Đóng
              </Button>
              <Button
                variant="dangerSoft"
                onClick={() => {
                  reviewLeaveTicket(reviewTicket.id, 'REJECTED', 'Chưa đủ lý do minh chứng');
                  setReviewTicket(null);
                }}
              >
                Từ chối
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  reviewLeaveTicket(reviewTicket.id, 'APPROVED');
                  setReviewTicket(null);
                }}
              >
                Duyệt nghỉ có phép
              </Button>
            </>
          ) : null
        }
      >
        {reviewTicket ? (
          <div className={ui.stackSm} style={{ fontSize: 13 }}>
            <div>
              <strong>Sinh viên:</strong> {reviewTicket.studentName} ({reviewTicket.studentEmail})
            </div>
            <div>
              <strong>Loại đơn:</strong> {reviewTicket.type === 'LEAVE' ? 'Xin nghỉ có phép' : 'Xin đi muộn'}
            </div>
            <div>
              <strong>Ca trực:</strong> {reviewTicket.shiftLabel}
            </div>
            <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)' }}>
              <strong>Lý do:</strong> {reviewTicket.reason}
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* Room Status Update Dialog (Supports Room Switch + Closed + Auto Push) */}
      <Dialog
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={`Cập nhật trạng thái & đổi phòng ${room.roomCode}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoomModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleSaveRoom}>
              Lưu &amp; Phát thông báo
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveRoom} className={ui.stack}>
          <div className={ui.field}>
            <label htmlFor="t-room-status" className={ui.label}>
              Trạng thái vận hành xưởng
            </label>
            <select
              id="t-room-status"
              className={ui.select}
              value={roomActionMode}
              onChange={(e) => {
                const mode = e.target.value as typeof roomActionMode;
                setRoomActionMode(mode);
                if (mode === 'OPEN_NORMAL') {
                  setNextNote('Xưởng P407 mở cửa trực bình thường. Đủ 6 ca trực mỗi ngày.');
                } else if (mode === 'OPEN_TEMP_ROOM') {
                  setNextNote(`Hôm nay lớp khác mượn ${room.roomCode}, các ca trực tạm chuyển sang ${tempRoom || 'P409'}.`);
                } else if (mode === 'MAINTENANCE') {
                  setNextNote(`Phòng ${room.roomCode} bảo trì thiết bị, tạm chuyển sang ${tempRoom || 'P409'}.`);
                } else if (mode === 'CLOSED') {
                  setNextNote(`Xưởng ${room.roomCode} tạm đóng cửa. Sinh viên không cần lên xưởng trong thời gian này.`);
                } else if (mode === 'EMERGENCY') {
                  setNextNote(`Sự cố đột xuất tại ${room.roomCode}, các ca đang diễn ra được miễn điểm danh.`);
                }
              }}
            >
              <option value="OPEN_NORMAL">Mở cửa bình thường (Phòng {room.roomCode})</option>
              <option value="OPEN_TEMP_ROOM">Đổi phòng tạm thời (ví dụ chuyển từ {room.roomCode} sang P409)</option>
              <option value="MAINTENANCE">Đang bảo trì thiết bị (chuyển sang phòng khác)</option>
              <option value="CLOSED">Đóng cửa xưởng (ngoài giờ / ngày nghỉ / tạm ngừng)</option>
              <option value="EMERGENCY">Sự cố khẩn cấp (miễn phạt ca đang diễn ra)</option>
            </select>
          </div>

          {roomActionMode === 'OPEN_TEMP_ROOM' || roomActionMode === 'MAINTENANCE' ? (
            <div className={ui.grid2}>
              <div className={ui.field}>
                <label htmlFor="t-temp-room" className={ui.label}>
                  Phòng chuyển tới
                </label>
                <input
                  id="t-temp-room"
                  className={ui.input}
                  placeholder="vd: P409"
                  value={tempRoom}
                  onChange={(e) => setTempRoom(e.target.value)}
                />
              </div>
              <div className={ui.field}>
                <label htmlFor="t-revert" className={ui.label}>
                  Thời gian dự kiến quay lại
                </label>
                <input
                  id="t-revert"
                  className={ui.input}
                  value={revertAt}
                  onChange={(e) => setRevertAt(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          <div className={ui.field}>
            <label htmlFor="t-room-note" className={ui.label}>
              Thông báo hiển thị cho thành viên
            </label>
            <textarea
              id="t-room-note"
              rows={2}
              className={ui.textarea}
              placeholder="Ví dụ: Hôm nay lớp khác mượn P407 nên xưởng chuyển sang P409 hết ca tối..."
              value={nextNote}
              onChange={(e) => setNextNote(e.target.value)}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'var(--pf-text-secondary)' }}>
            <input
              type="checkbox"
              checked={autoBroadcastRoom}
              onChange={(e) => setAutoBroadcastRoom(e.target.checked)}
              style={{ marginTop: 2 }}
            />
            <span>
              Tự động ghim lên bảng tin Thông báo &amp; cập nhật Web Realtime (kèm Email @fpt.edu.vn cho thành viên nhận mail) khi đổi phòng hoặc đóng cửa.
            </span>
          </label>
        </form>
      </Dialog>
    </div>
  );
};
