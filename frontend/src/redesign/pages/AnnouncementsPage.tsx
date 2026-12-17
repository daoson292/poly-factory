import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Megaphone,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { isBroadcastRelevantToUser } from '../store/training-and-notifications';
import {
  BroadcastAudience,
  BroadcastKind,
  DeliveryChannel,
  WorkshopBroadcast,
} from '../store/types';
import { Badge, Button, Dialog, EmptyState, cx } from '../components/Primitives';
import styles from './AnnouncementsPage.module.css';
import ui from '../styles/ui.module.css';

const CHANNEL_LABELS: Record<DeliveryChannel, string> = {
  WEB_ZALO_APP: 'Web Realtime + Zalo App',
  EMAIL_FPT: 'Email @fpt.edu.vn (chọn lọc)',
};

const KIND_META: Record<
  BroadcastKind,
  {
    label: string;
    tone: 'primary' | 'warning' | 'danger' | 'neutral';
    iconClass: string;
    unreadClass: string;
  }
> = {
  ROOM_CHANGE: {
    label: 'Đổi phòng',
    tone: 'danger',
    iconClass: styles.iconRoom,
    unreadClass: styles.rowUnreadRoom,
  },
  EVENT: {
    label: 'Sự kiện',
    tone: 'primary',
    iconClass: styles.iconEvent,
    unreadClass: styles.rowUnreadEvent,
  },
  TASK: {
    label: 'Nhiệm vụ',
    tone: 'warning',
    iconClass: styles.iconTask,
    unreadClass: styles.rowUnreadTask,
  },
  REMINDER: {
    label: 'Nhắc nhở',
    tone: 'neutral',
    iconClass: styles.iconReminder,
    unreadClass: styles.rowUnreadReminder,
  },
};

function renderKindIcon(kind: BroadcastKind) {
  if (kind === 'ROOM_CHANGE') return <AlertTriangle size={17} aria-hidden="true" />;
  if (kind === 'EVENT') return <Calendar size={17} aria-hidden="true" />;
  if (kind === 'TASK') return <ClipboardCheck size={17} aria-hidden="true" />;
  return <Bell size={17} aria-hidden="true" />;
}

function formatShortTime(ts: string): string {
  const parts = ts.split(' ');
  if (parts.length === 2) return parts[1];
  return ts;
}

export const AnnouncementsPage: React.FC = () => {
  const {
    currentUser,
    users,
    room,
    broadcasts,
    hasPermission,
    createBroadcast,
    toggleBroadcastAck,
    markAllBroadcastsRead,
    notify,
  } = useAppStore();

  const canCreateBroadcast = hasPermission('room.status.update') || hasPermission('schedule.assign');

  const [feedFilter, setFeedFilter] = useState<'ALL' | 'UNREAD' | BroadcastKind>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected detail popup + opener ref for accessible focus return
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [ackInspectorId, setAckInspectorId] = useState<string | null>(null);
  const openerBtnRef = useRef<HTMLButtonElement | null>(null);

  // Create modal state (Managers / Leads)
  const [bcModalOpen, setBcModalOpen] = useState(false);
  const [bcKind, setBcKind] = useState<BroadcastKind>('EVENT');
  const [bcAudience, setBcAudience] = useState<BroadcastAudience>('ALL');
  const [bcTeam, setBcTeam] = useState('Ban Backend');
  const [bcTargetUsers, setBcTargetUsers] = useState<string[]>([]);
  const [bcTitle, setBcTitle] = useState('');
  const [bcTime, setBcTime] = useState('');
  const [bcLocation, setBcLocation] = useState(`Phòng ${room.temporaryRoom || room.roomCode}`);
  const [bcContent, setBcContent] = useState('');
  const [bcChannels, setBcChannels] = useState<DeliveryChannel[]>(['WEB_ZALO_APP']);
  const [bcRequireAckModal, setBcRequireAckModal] = useState(false);
  const [bcErr, setBcErr] = useState<string | null>(null);

  const activeMembers = useMemo(() => users.filter((u) => u.status === 'ACTIVE'), [users]);

  const unreadCount = useMemo(
    () =>
      broadcasts.filter(
        (b) => isBroadcastRelevantToUser(b, currentUser) && !b.acknowledgedByIds.includes(currentUser.id),
      ).length,
    [broadcasts, currentUser],
  );

  const nonMandatoryUnreadCount = useMemo(
    () =>
      broadcasts.filter(
        (b) =>
          isBroadcastRelevantToUser(b, currentUser) &&
          b.requireAckModal !== true &&
          !b.acknowledgedByIds.includes(currentUser.id),
      ).length,
    [broadcasts, currentUser],
  );

  const selectedBroadcast = useMemo(
    () => (selectedId ? broadcasts.find((b) => b.id === selectedId) || null : null),
    [broadcasts, selectedId],
  );

  const ackInspectorBroadcast = useMemo(
    () => (ackInspectorId ? broadcasts.find((b) => b.id === ackInspectorId) || null : null),
    [broadcasts, ackInspectorId],
  );

  const getAckSummary = (bc: WorkshopBroadcast) => {
    const eligibleMembers = activeMembers.filter((m) => isBroadcastRelevantToUser(bc, m));
    const eligibleCount = bc.eligibleCount ?? eligibleMembers.length;
    const ackedCount = bc.acknowledgedByIds.length;
    const unackedNames =
      bc.unackedUserNames !== undefined
        ? bc.unackedUserNames
        : eligibleMembers
            .filter((m) => !bc.acknowledgedByIds.includes(m.id))
            .map((m) => m.fullName);
    return { ackedCount, eligibleCount, unackedNames };
  };

  const filteredBroadcasts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return broadcasts.filter((bc) => {
      if (
        feedFilter === 'UNREAD' &&
        (!isBroadcastRelevantToUser(bc, currentUser) || bc.acknowledgedByIds.includes(currentUser.id))
      ) {
        return false;
      }
      if (feedFilter !== 'ALL' && feedFilter !== 'UNREAD' && bc.kind !== feedFilter) return false;
      if (q) {
        const hay = `${bc.title} ${bc.content} ${bc.createdBy} ${bc.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [broadcasts, feedFilter, searchQuery, currentUser]);

  const handleOpenDetail = (bc: WorkshopBroadcast, btnEl: HTMLButtonElement | null) => {
    openerBtnRef.current = btnEl;
    setSelectedId(bc.id);
  };

  const handleCloseDetail = () => {
    setSelectedId(null);
    window.requestAnimationFrame(() => {
      openerBtnRef.current?.focus();
    });
  };

  const handleKindChange = (nextKind: BroadcastKind) => {
    setBcKind(nextKind);
    if (nextKind === 'ROOM_CHANGE') {
      setBcRequireAckModal(true);
    } else {
      setBcRequireAckModal(false);
    }
  };

  const handleCreateBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (bcTitle.trim().length < 4) {
      setBcErr('Vui lòng nhập tiêu đề ngắn gọn (ít nhất 4 ký tự).');
      return;
    }
    if (bcContent.trim().length < 6) {
      setBcErr('Vui lòng nhập nội dung chi tiết.');
      return;
    }
    if (bcAudience === 'USERS' && bcTargetUsers.length === 0) {
      setBcErr('Hãy chọn ít nhất 1 thành viên được giao.');
      return;
    }
    setBcErr(null);
    createBroadcast({
      kind: bcKind,
      title: bcTitle,
      content: bcContent,
      audienceType: bcAudience,
      targetTeam: bcAudience === 'TEAM' ? bcTeam : undefined,
      targetUserIds: bcAudience === 'USERS' ? bcTargetUsers : undefined,
      eventTimeOrDue: bcTime,
      location: bcLocation,
      channels: bcChannels,
      requireAckModal: bcRequireAckModal,
    });
    setBcModalOpen(false);
    setBcTitle('');
    setBcTime('');
    setBcContent('');
    setBcTargetUsers([]);
    setBcKind('EVENT');
    setBcRequireAckModal(false);
  };

  const getAudienceLabel = (bc: WorkshopBroadcast) => {
    if (bc.audienceType === 'ALL') return 'Toàn xưởng';
    if (bc.audienceType === 'TEAM') return bc.targetTeam || 'Theo ban';
    if (bc.targetUserNames && bc.targetUserNames.length > 0) {
      return bc.targetUserNames.join(', ');
    }
    const names = (bc.targetUserIds || [])
      .map((id) => users.find((u) => u.id === id)?.fullName)
      .filter(Boolean);
    return names.length > 0 ? names.join(', ') : 'Thành viên được chọn';
  };

  const copyBroadcastForZalo = (bc: WorkshopBroadcast) => {
    const text = `[${KIND_META[bc.kind].label.toUpperCase()}] ${bc.title}\n- Đối tượng: ${getAudienceLabel(bc)}${
      bc.eventTimeOrDue ? `\n- Thời gian / Hạn: ${bc.eventTimeOrDue}` : ''
    }${bc.location ? `\n- Địa điểm: ${bc.location}` : ''}\n- Nội dung: ${bc.content}\n👉 Xem trên Web / Zalo Mini App PolyFactory.`;
    navigator.clipboard?.writeText(text).catch(() => {});
    notify('Đã sao chép mẫu tin gửi nhóm Zalo!');
  };

  return (
    <div className={ui.page}>
      {/* Minimal Clean Header with single Read All action */}
      <div className={ui.pageHead}>
        <div>
          <h1 className={ui.pageTitle}>Bảng tin xưởng & Thông báo</h1>
          <p className={ui.pageSub}>
            Bấm vào từng tin để xem chi tiết và nhấn “Xác nhận đã nắm” để đồng bộ với chuông thông báo.
          </p>
        </div>

        <div className={ui.row}>
          <Button
            variant="secondary"
            size="sm"
            disabled={nonMandatoryUnreadCount === 0}
            onClick={markAllBroadcastsRead}
          >
            <CheckCheck size={15} />
            {nonMandatoryUnreadCount > 0 ? `Xác nhận tin thường (${nonMandatoryUnreadCount})` : 'Đã nắm các tin thường'}
          </Button>
          {canCreateBroadcast ? (
            <Button variant="primary" size="sm" onClick={() => setBcModalOpen(true)}>
              <Plus size={15} /> Tạo thông báo
            </Button>
          ) : null}
        </div>
      </div>

      {/* Unified Clean Inbox Card */}
      <section className={ui.card} style={{ overflow: 'hidden' }} aria-label="Danh sách thông báo xưởng">
        {/* Category Filters & Compact Search */}
        <div className={styles.toolbar}>
          <div className={styles.filterGroup} role="tablist" aria-label="Lọc theo loại thông báo">
            {[
              { id: 'ALL', label: `Tất cả (${broadcasts.length})` },
              { id: 'UNREAD', label: `Chưa đọc (${unreadCount})` },
              { id: 'ROOM_CHANGE', label: 'Đổi phòng' },
              { id: 'EVENT', label: 'Sự kiện' },
              { id: 'TASK', label: 'Nhiệm vụ' },
              { id: 'REMINDER', label: 'Nhắc nhở' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={feedFilter === tab.id}
                className={cx(ui.chip, feedFilter === tab.id && ui.chipActive)}
                style={{ minHeight: 30 }}
                onClick={() => setFeedFilter(tab.id as typeof feedFilter)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={ui.input}
              style={{ paddingLeft: 30, minHeight: 34, fontSize: 13 }}
              placeholder="Tìm tiêu đề, nội dung..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Scannable 2-Line Inbox Rows */}
        {filteredBroadcasts.length === 0 ? (
          <EmptyState
            icon={<Megaphone size={22} />}
            title={feedFilter === 'UNREAD' ? 'Bạn đã đọc hết thông báo' : 'Không có thông báo nào phù hợp'}
            description={
              feedFilter === 'UNREAD'
                ? 'Không còn tin mới nào chưa đọc.'
                : 'Thử chuyển sang mục Tất cả hoặc xóa từ khóa tìm kiếm.'
            }
            action={
              feedFilter !== 'ALL' || searchQuery ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFeedFilter('ALL');
                    setSearchQuery('');
                  }}
                >
                  Xem tất cả
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className={styles.inboxList}>
            {filteredBroadcasts.map((bc) => {
              const isAcked = bc.acknowledgedByIds.includes(currentUser.id);
              const meta = KIND_META[bc.kind];
              const isAssignedToMe =
                bc.audienceType === 'USERS' && bc.targetUserIds?.includes(currentUser.id);
              const ackSummary = canCreateBroadcast ? getAckSummary(bc) : null;

              return (
                <div
                  key={bc.id}
                  className={cx(styles.row, isAcked ? styles.rowRead : meta.unreadClass)}
                  style={{ cursor: 'default' }}
                >
                  <button
                    type="button"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      flex: 1,
                      minWidth: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                    onClick={(e) => handleOpenDetail(bc, e.currentTarget)}
                  >
                    <span className={cx(styles.iconBox, meta.iconClass)}>{renderKindIcon(bc.kind)}</span>

                    <div className={styles.rowMain}>
                      <div className={styles.rowTitleLine}>
                        {!isAcked ? <span className={styles.unreadDot} aria-label="Chưa xác nhận" /> : null}
                        <span className={isAcked ? styles.titleRead : styles.titleUnread}>{bc.title}</span>
                        {bc.requireAckModal ? <Badge tone="danger">Bắt buộc</Badge> : null}
                        {isAssignedToMe ? <Badge tone="primary">Cho bạn</Badge> : null}
                      </div>
                      <div className={styles.preview}>{bc.content}</div>
                    </div>
                  </button>

                  <div className={styles.rowMeta}>
                    {ackSummary ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setAckInspectorId(bc.id)}
                        title="Xem danh sách thành viên chưa xác nhận"
                      >
                        <Users size={12} />
                        <span className="pf-mono">
                          Đã nắm: {ackSummary.ackedCount}/{ackSummary.eligibleCount}
                        </span>
                      </Button>
                    ) : null}
                    {!isAcked && isBroadcastRelevantToUser(bc, currentUser) ? (
                      <Button variant="primary" size="sm" onClick={() => toggleBroadcastAck(bc.id)}>
                        <CheckCircle2 size={12} /> Đã nắm
                      </Button>
                    ) : null}
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className={cx(styles.timeText, 'pf-mono')} title={bc.createdAt}>
                      {formatShortTime(bc.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Detail Popup (Explicit "Xác nhận đã nắm" button — no auto-ack on open) */}
      <Dialog
        open={Boolean(selectedBroadcast)}
        onClose={handleCloseDetail}
        title={selectedBroadcast?.title || 'Chi tiết thông báo'}
        footer={
          selectedBroadcast ? (
            <div className={ui.rowBetween} style={{ width: '100%', flexWrap: 'wrap', gap: 8 }}>
              <div className={ui.row} style={{ gap: 8 }}>
                {canCreateBroadcast ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAckInspectorId(selectedBroadcast.id)}
                  >
                    <Users size={13} />
                    Đã nắm: {getAckSummary(selectedBroadcast).ackedCount}/{getAckSummary(selectedBroadcast).eligibleCount} thành viên
                  </Button>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Đã xác nhận bởi {selectedBroadcast.acknowledgedByIds.length} thành viên
                  </span>
                )}
              </div>
              <div className={ui.row}>
                <Button variant="secondary" size="sm" onClick={() => copyBroadcastForZalo(selectedBroadcast)}>
                  <Copy size={13} /> Copy
                </Button>
                {selectedBroadcast.acknowledgedByIds.includes(currentUser.id) ? (
                  <Button variant="secondary" size="sm" onClick={handleCloseDetail}>
                    Đóng
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => toggleBroadcastAck(selectedBroadcast.id)}
                  >
                    <CheckCircle2 size={13} /> Xác nhận đã nắm
                  </Button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {selectedBroadcast ? (
          <div className={ui.stack}>
            <div className={ui.row} style={{ gap: 8 }}>
              <Badge tone={KIND_META[selectedBroadcast.kind].tone}>
                {KIND_META[selectedBroadcast.kind].label}
              </Badge>
              {selectedBroadcast.requireAckModal ? (
                <Badge tone="danger">Bắt buộc xác nhận</Badge>
              ) : null}
              {selectedBroadcast.acknowledgedByIds.includes(currentUser.id) ? (
                <Badge tone="success">
                  <CheckCircle2 size={12} /> Đã nắm
                </Badge>
              ) : (
                <Badge tone="warning">Chưa xác nhận</Badge>
              )}
              <span className="pf-mono" style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                {selectedBroadcast.createdAt}
              </span>
            </div>

            <div className={styles.detailMetaGrid}>
              <div className={styles.detailMetaItem}>
                <span className={styles.detailMetaLabel}>Người đăng</span>
                <span className={styles.detailMetaValue}>{selectedBroadcast.createdBy}</span>
              </div>
              <div className={styles.detailMetaItem}>
                <span className={styles.detailMetaLabel}>Đối tượng nhận</span>
                <span className={styles.detailMetaValue}>{getAudienceLabel(selectedBroadcast)}</span>
              </div>
              {selectedBroadcast.eventTimeOrDue ? (
                <div className={styles.detailMetaItem}>
                  <span className={styles.detailMetaLabel}>Thời gian / Hạn</span>
                  <span className={styles.detailMetaValue}>{selectedBroadcast.eventTimeOrDue}</span>
                </div>
              ) : null}
              {selectedBroadcast.location ? (
                <div className={styles.detailMetaItem}>
                  <span className={styles.detailMetaLabel}>Địa điểm / Phòng</span>
                  <span className={styles.detailMetaValue}>{selectedBroadcast.location}</span>
                </div>
              ) : null}
            </div>

            <div className={styles.detailBody}>{selectedBroadcast.content}</div>
          </div>
        ) : null}
      </Dialog>

      {/* Leader Ack Progress & Unacked Members Modal */}
      <Dialog
        open={Boolean(ackInspectorBroadcast)}
        onClose={() => setAckInspectorId(null)}
        title="Tiến độ xác nhận đã nắm"
        footer={
          <Button variant="primary" size="sm" onClick={() => setAckInspectorId(null)}>
            Đóng
          </Button>
        }
      >
        {ackInspectorBroadcast ? (
          (() => {
            const summary = getAckSummary(ackInspectorBroadcast);
            return (
              <div className={ui.stack}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--pf-text)' }}>
                  {ackInspectorBroadcast.title}
                </div>
                <div className={ui.rowBetween}>
                  <Badge tone={summary.unackedNames.length === 0 ? 'success' : 'warning'}>
                    Đã nắm: {summary.ackedCount}/{summary.eligibleCount} thành viên
                  </Badge>
                  <span style={{ fontSize: 12, color: 'var(--pf-text-muted)' }}>
                    Chưa xác nhận: {summary.unackedNames.length}
                  </span>
                </div>
                {summary.unackedNames.length === 0 ? (
                  <div className={cx(ui.notice, ui.noticeSuccess)}>
                    <CheckCircle2 size={16} />
                    <span>Tất cả thành viên trong đối tượng nhận đều đã xác nhận thông tin này.</span>
                  </div>
                ) : (
                  <div className={ui.stackSm}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--pf-text-secondary)' }}>
                      Danh sách chưa bấm “Đã nắm”:
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--pf-border)',
                        background: 'var(--pf-surface-subtle)',
                      }}
                    >
                      {summary.unackedNames.map((name) => (
                        <Badge key={name} tone="neutral">
                          {name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        ) : null}
      </Dialog>

      {/* Create Workshop Event / Task / Reminder Dialog */}
      <Dialog
        open={bcModalOpen}
        onClose={() => setBcModalOpen(false)}
        size="lg"
        title="Tạo thông báo mới"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBcModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleCreateBroadcast}>
              Đăng thông báo
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateBroadcast} className={ui.stack}>
          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="bc-kind" className={ui.label}>
                Loại thông báo
              </label>
              <select
                id="bc-kind"
                className={ui.select}
                value={bcKind}
                onChange={(e) => handleKindChange(e.target.value as BroadcastKind)}
              >
                <option value="EVENT">Sự kiện / Họp xưởng</option>
                <option value="TASK">Giao nhiệm vụ cụ thể</option>
                <option value="REMINDER">Nhắc nhở lịch trực / Hạn chót</option>
                <option value="ROOM_CHANGE">Đổi phòng / Thông báo khẩn</option>
              </select>
            </div>

            <div className={ui.field}>
              <label htmlFor="bc-aud" className={ui.label}>
                Đối tượng nhận thông báo
              </label>
              <select
                id="bc-aud"
                className={ui.select}
                value={bcAudience}
                onChange={(e) => setBcAudience(e.target.value as BroadcastAudience)}
              >
                <option value="ALL">Toàn xưởng</option>
                <option value="TEAM">Theo ban chuyên môn</option>
                <option value="USERS">Chọn đích danh từng thành viên</option>
              </select>
            </div>
          </div>

          {bcAudience === 'TEAM' ? (
            <div className={ui.field}>
              <label htmlFor="bc-team" className={ui.label}>
                Chọn ban
              </label>
              <select
                id="bc-team"
                className={ui.select}
                value={bcTeam}
                onChange={(e) => setBcTeam(e.target.value)}
              >
                <option value="Ban Backend">Ban Backend</option>
                <option value="Ban Frontend">Ban Frontend</option>
                <option value="Ban QA / Kiểm thử">Ban QA / Kiểm thử</option>
                <option value="Ban Đào tạo">Ban Đào tạo (Training)</option>
              </select>
            </div>
          ) : null}

          {bcAudience === 'USERS' ? (
            <div className={ui.field}>
              <span className={ui.label}>Chọn thành viên nhận việc</span>
              <div className={ui.row} style={{ gap: 6 }}>
                {activeMembers.map((m) => {
                  const selected = bcTargetUsers.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={cx(ui.chip, selected && ui.chipActive)}
                      onClick={() =>
                        setBcTargetUsers((prev) =>
                          prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                        )
                      }
                    >
                      {m.fullName}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className={ui.field}>
            <label htmlFor="bc-title" className={ui.label}>
              Tiêu đề
            </label>
            <input
              id="bc-title"
              className={ui.input}
              placeholder="Ví dụ: Chuyển phòng trực tối sang P409 / Dọn kho thiết bị Test"
              value={bcTitle}
              onChange={(e) => setBcTitle(e.target.value)}
            />
          </div>

          <div className={ui.grid2}>
            <div className={ui.field}>
              <label htmlFor="bc-time" className={ui.label}>
                Thời gian / Hạn hoàn thành
              </label>
              <input
                id="bc-time"
                className={ui.input}
                placeholder="Ví dụ: 14:00 · 08/11/2026"
                value={bcTime}
                onChange={(e) => setBcTime(e.target.value)}
              />
            </div>
            <div className={ui.field}>
              <label htmlFor="bc-loc" className={ui.label}>
                Địa điểm / Phòng
              </label>
              <input
                id="bc-loc"
                className={ui.input}
                placeholder="Ví dụ: Phòng P407 hoặc Google Meet"
                value={bcLocation}
                onChange={(e) => setBcLocation(e.target.value)}
              />
            </div>
          </div>

          <div className={ui.field}>
            <label htmlFor="bc-content" className={ui.label}>
              Nội dung chi tiết
            </label>
            <textarea
              id="bc-content"
              rows={3}
              className={ui.textarea}
              placeholder="Mô tả rõ yêu cầu, link tài liệu hoặc hướng dẫn di chuyển phòng..."
              value={bcContent}
              onChange={(e) => setBcContent(e.target.value)}
            />
          </div>

          <div className={ui.field}>
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--pf-border)',
                background: bcRequireAckModal ? 'var(--pf-warning-soft)' : 'var(--pf-surface-subtle)',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              <input
                type="checkbox"
                checked={bcRequireAckModal}
                onChange={(e) => setBcRequireAckModal(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                <strong>Bắt buộc thành viên bấm xác nhận (hiện hộp thoại khi mở web)</strong>
                <span style={{ display: 'block', fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                  Tự động bật cho tin Đổi phòng / Khẩn cấp. Thành viên phải nhấn “Tôi đã nắm thông tin” mới đóng được hộp thoại.
                </span>
              </span>
            </label>
          </div>

          <div className={ui.field}>
            <span className={ui.label}>Kênh phát thông báo (tùy chọn gửi Email có chọn lọc để tránh spam)</span>
            <div className={ui.row} style={{ gap: 8 }}>
              {(['WEB_ZALO_APP', 'EMAIL_FPT'] as DeliveryChannel[]).map((ch) => {
                const active = bcChannels.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    disabled={ch === 'WEB_ZALO_APP'}
                    className={cx(ui.chip, active && ui.chipActive)}
                    onClick={() =>
                      setBcChannels((prev) =>
                        prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch],
                      )
                    }
                  >
                    {CHANNEL_LABELS[ch]}
                  </button>
                );
              })}
            </div>
          </div>

          {bcErr ? <span className={ui.fieldError}>{bcErr}</span> : null}
        </form>
      </Dialog>
    </div>
  );
};
