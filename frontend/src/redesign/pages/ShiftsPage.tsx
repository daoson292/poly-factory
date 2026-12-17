import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Lock,
  QrCode,
  Users,
} from 'lucide-react';
import { useRouter } from '../router/RouterContext';
import { useAppStore } from '../store/AppStoreContext';
import { WEEK_DAYS } from '../store/initialData';
import { ShiftItem } from '../store/types';
import { Avatar, Badge, Button, Dialog, Drawer, cx } from '../components/Primitives';
import styles from './ShiftsPage.module.css';
import ui from '../styles/ui.module.css';

const SHIFT_SLOTS: Array<{ num: 1 | 2 | 3 | 4 | 5 | 6; start: string; end: string }> = [
  { num: 1, start: '07:15', end: '09:15' },
  { num: 2, start: '09:30', end: '11:30' },
  { num: 3, start: '12:30', end: '14:30' },
  { num: 4, start: '14:45', end: '16:45' },
  { num: 5, start: '17:00', end: '19:00' },
  { num: 6, start: '19:15', end: '21:15' },
];

export const ShiftsPage: React.FC = () => {
  const { navigate } = useRouter();
  const {
    currentUser,
    room,
    shifts,
    hasPermission,
    toggleShiftRegistration,
    copyLastWeekShifts,
    submitLeaveTicket,
  } = useAppStore();

  const isLead = hasPermission('attendance.qr.create');

  // Toolbar state
  const [weekOffset, setWeekOffset] = useState(0);
  const [filterMode, setFilterMode] = useState<'ALL' | 'MINE' | 'OPEN'>('ALL');
  const [mobileDay, setMobileDay] = useState<ShiftItem['dayKey']>('T7');

  // Detail Drawer & Actions
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'LEAVE' | 'LATE'>('LEAVE');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveErr, setLeaveErr] = useState<string | null>(null);

  const shiftMap = useMemo(() => {
    const map = new Map<string, ShiftItem>();
    shifts.forEach((s) => map.set(`${s.dayKey}-${s.shiftNumber}`, s));
    return map;
  }, [shifts]);

  const selectedShift = useMemo(
    () => shifts.find((s) => s.id === selectedShiftId) || null,
    [shifts, selectedShiftId]
  );

  const myRegisteredCount = useMemo(
    () => shifts.filter((s) => s.isRegistered || s.isAssigned).length,
    [shifts]
  );

  const weekTitle =
    weekOffset === 0
      ? 'Tuần 45 · 02/11 – 08/11/2026'
      : weekOffset > 0
      ? `Tuần ${45 + weekOffset} · Tuần tới (+${weekOffset})`
      : `Tuần ${45 + weekOffset} · Tuần trước (${weekOffset})`;

  const matchesFilter = (s: ShiftItem) => {
    if (filterMode === 'MINE') return s.isRegistered || s.isAssigned;
    if (filterMode === 'OPEN') {
      const full = s.registeredCount >= s.maxSlot;
      const locked = s.hoursUntilStart < 2;
      return !s.isRegistered && !full && !locked;
    }
    return true;
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (leaveReason.trim().length < 10) {
      setLeaveErr('Vui lòng nhập lý do rõ ràng (tối thiểu 10 ký tự) để Trưởng ca xem xét.');
      return;
    }
    if (selectedShift) {
      const d = WEEK_DAYS.find((x) => x.key === selectedShift.dayKey);
      submitLeaveTicket(
        `Ca ${selectedShift.shiftNumber} · ${d?.label || selectedShift.dayKey}, ${d?.shortDate || ''} (${selectedShift.startTime} – ${selectedShift.endTime})`,
        leaveType,
        leaveReason.trim()
      );
    }
    setLeaveDialogOpen(false);
    setLeaveReason('');
    setLeaveErr(null);
  };

  const mobileDayShifts = useMemo(
    () => shifts.filter((s) => s.dayKey === mobileDay),
    [shifts, mobileDay]
  );

  const selectedDayMeta = selectedShift
    ? WEEK_DAYS.find((d) => d.key === selectedShift.dayKey)
    : null;
  const selectedIsFull = selectedShift
    ? selectedShift.registeredCount >= selectedShift.maxSlot && !selectedShift.isRegistered
    : false;
  const selectedRegLocked = selectedShift
    ? !selectedShift.isRegistered && selectedShift.hoursUntilStart < 2
    : false;
  const selectedCancelLocked = selectedShift
    ? selectedShift.isRegistered && (selectedShift.hoursUntilStart < 4 || selectedShift.isAssigned)
    : false;

  return (
    <div className={ui.pageWide}>
      {/* Page Header */}
      <div className={ui.pageHead}>
        <div style={{ maxWidth: 560 }}>
          <h1 className={ui.pageTitle}>Lịch trực xưởng</h1>
          <p className={ui.pageSub}>
            Ma trận 6 ca trực/ngày tại phòng {room.roomCode}. Bấm vào từng ô ca để xem sĩ số, đăng ký hoặc hủy ca.
          </p>
        </div>

        <div className={ui.row}>
          <Button variant="secondary" size="sm" onClick={copyLastWeekShifts}>
            <Copy size={14} /> Sao chép tuần trước
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/attendance')}>
            <QrCode size={14} /> {isLead ? 'Mở trạm điểm danh QR' : 'Điểm danh ca hiện tại'}
          </Button>
        </div>
      </div>

      {/* Unified Calendar Toolbar */}
      <div className={styles.toolbarCard}>
        <div className={ui.row}>
          <div className={styles.weekNav}>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Tuần trước"
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              <ChevronLeft size={15} />
            </Button>
            <span className={styles.weekLabel}>{weekTitle}</span>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Tuần sau"
              onClick={() => setWeekOffset((w) => w + 1)}
            >
              <ChevronRight size={15} />
            </Button>
          </div>

          {weekOffset !== 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)}>
              Về tuần này
            </Button>
          ) : null}
        </div>

        <div className={ui.row}>
          <div className={ui.segmented} role="group" aria-label="Lọc hiển thị ca">
            <button
              type="button"
              className={cx(ui.segmentedBtn, filterMode === 'ALL' && ui.segmentedBtnActive)}
              onClick={() => setFilterMode('ALL')}
            >
              Tất cả ca
            </button>
            <button
              type="button"
              className={cx(ui.segmentedBtn, filterMode === 'MINE' && ui.segmentedBtnActive)}
              onClick={() => setFilterMode('MINE')}
            >
              Ca của tôi ({myRegisteredCount})
            </button>
            <button
              type="button"
              className={cx(ui.segmentedBtn, filterMode === 'OPEN' && ui.segmentedBtnActive)}
              onClick={() => setFilterMode('OPEN')}
            >
              Còn chỗ
            </button>
          </div>

          <span className={styles.summaryStat}>
            Tuần này: <strong>{myRegisteredCount} ca</strong> ({myRegisteredCount * 2} giờ)
          </span>
        </div>
      </div>

      {/* Desktop 7x6 Weekly Matrix */}
      <section className={styles.matrixWrap} aria-label="Ma trận lịch trực 7 ngày x 6 ca">
        <table className={styles.matrixTable}>
          <thead>
            <tr>
              <th className={styles.cornerTh}>Khung ca</th>
              {WEEK_DAYS.map((day) => {
                const isToday = weekOffset === 0 && day.key === 'T7';
                return (
                  <th key={day.key} className={cx(styles.dayTh, isToday && styles.dayThToday)}>
                    <div className={styles.dayKey}>{day.label}</div>
                    <div className={styles.dayDate}>{day.shortDate}</div>
                    {isToday ? <span className={styles.todayTag}>Hôm nay</span> : null}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {SHIFT_SLOTS.map((slot) => (
              <tr key={slot.num}>
                <td className={styles.timeCell}>
                  <div className={styles.shiftLabel}>Ca {slot.num}</div>
                  <div className={styles.shiftHours}>
                    {slot.start} – {slot.end}
                  </div>
                </td>

                {WEEK_DAYS.map((day) => {
                  const item = shiftMap.get(`${day.key}-${slot.num}`);
                  if (!item) return <td key={day.key} />;

                  const isFull = item.registeredCount >= item.maxSlot && !item.isRegistered;
                  const isLocked = !item.isRegistered && item.hoursUntilStart < 2;
                  const dimmed = !matchesFilter(item);
                  const fillPct = Math.min(100, Math.round((item.registeredCount / item.maxSlot) * 100));

                  const slotVariant = item.isAssigned
                    ? styles.slotAssigned
                    : item.isRegistered
                    ? styles.slotRegistered
                    : isFull
                    ? styles.slotFull
                    : isLocked
                    ? styles.slotLocked
                    : styles.slotOpen;

                  return (
                    <td key={day.key}>
                      <button
                        type="button"
                        onClick={() => setSelectedShiftId(item.id)}
                        className={cx(styles.slot, slotVariant, dimmed && styles.slotDimmed)}
                        aria-label={`${day.label} ${day.shortDate} Ca ${item.shiftNumber}`}
                      >
                        <div className={styles.slotTop}>
                          {item.isAssigned ? (
                            <span className={cx(styles.slotState, styles.slotStateAssigned)}>Triệu tập</span>
                          ) : item.isRegistered ? (
                            <span className={cx(styles.slotState, styles.slotStateReg)}>Đã đăng ký</span>
                          ) : isFull ? (
                            <span className={cx(styles.slotState, styles.slotStateMuted)}>Đủ chỗ</span>
                          ) : isLocked ? (
                            <span className={cx(styles.slotState, styles.slotStateMuted)}>
                              <Lock size={11} /> Đã khóa
                            </span>
                          ) : (
                            <span className={cx(styles.slotState, styles.slotStateOpen)}>Còn trống</span>
                          )}
                          <span className={styles.slotCount}>
                            {item.registeredCount}/{item.maxSlot}
                          </span>
                        </div>

                        <div className={styles.slotLead}>{item.leadName}</div>

                        <div className={styles.slotFoot}>
                          <div className={styles.slotBar}>
                            <div className={styles.slotBarFill} style={{ width: `${fillPct}%` }} />
                          </div>
                          {!item.isRegistered && !isFull && !isLocked ? (
                            <span className={styles.slotHoverHint}>+ Chọn</span>
                          ) : null}
                        </div>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Legend Footer */}
        <div className={styles.legendBar}>
          <div className={styles.legendItems}>
            <span className={styles.legendItem}>
              <span
                className={styles.legendSwatch}
                style={{
                  background: 'var(--pf-primary-soft)',
                  borderColor: 'var(--pf-primary-border)',
                  borderLeftColor: 'var(--pf-primary)',
                }}
              />
              Đã đăng ký
            </span>
            <span className={styles.legendItem}>
              <span
                className={styles.legendSwatch}
                style={{
                  background: 'var(--pf-warning-soft)',
                  borderColor: 'var(--pf-warning-border)',
                  borderLeftColor: 'var(--pf-warning)',
                }}
              />
              Ca triệu tập
            </span>
            <span className={styles.legendItem}>
              <span
                className={styles.legendSwatch}
                style={{
                  background: 'var(--pf-surface)',
                  borderColor: 'var(--pf-border)',
                  borderLeftColor: 'var(--pf-border-strong)',
                }}
              />
              Còn trống
            </span>
            <span className={styles.legendItem}>
              <span
                className={styles.legendSwatch}
                style={{
                  background: 'var(--pf-surface-subtle)',
                  borderColor: 'var(--pf-border)',
                  borderLeftColor: 'var(--pf-border)',
                }}
              />
              Đã đầy / Khóa (&lt; 2h)
            </span>
          </div>
          <span>Quy định: Đăng ký trước ≥ 2 tiếng · Hủy trực tiếp trước ≥ 4 tiếng</span>
        </div>
      </section>

      {/* Mobile Clean Day View (< 820px) */}
      <div className={styles.mobileView}>
        <div className={styles.mobileDayStrip}>
          {WEEK_DAYS.map((day) => {
            const active = day.key === mobileDay;
            return (
              <button
                key={day.key}
                type="button"
                className={cx(styles.mobileDayBtn, active && styles.mobileDayBtnActive)}
                onClick={() => setMobileDay(day.key)}
              >
                <span>{day.key}</span>
                <strong className="pf-mono">{day.shortDate.slice(0, 2)}</strong>
              </button>
            );
          })}
        </div>

        <div className={ui.stackSm}>
          {mobileDayShifts
            .filter((s) => matchesFilter(s))
            .map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedShiftId(s.id)}
                className={cx(ui.card, ui.cardClickable)}
                style={{
                  padding: 14,
                  textAlign: 'left',
                  borderLeft: `3px solid ${
                    s.isAssigned
                      ? 'var(--pf-warning)'
                      : s.isRegistered
                      ? 'var(--pf-primary)'
                      : 'var(--pf-border-strong)'
                  }`,
                }}
              >
                <div className={ui.rowBetween}>
                  <div>
                    <div className="pf-mono" style={{ fontSize: 14, fontWeight: 600 }}>
                      Ca {s.shiftNumber} · {s.startTime} – {s.endTime}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--pf-text-muted)', marginTop: 2 }}>
                      Trưởng ca: {s.leadName} · {s.registeredCount}/{s.maxSlot} chỗ
                    </div>
                  </div>
                  <Badge
                    tone={
                      s.isAssigned
                        ? 'warning'
                        : s.isRegistered
                        ? 'primary'
                        : s.registeredCount >= s.maxSlot
                        ? 'neutral'
                        : 'success'
                    }
                  >
                    {s.isAssigned
                      ? 'Triệu tập'
                      : s.isRegistered
                      ? 'Đã đăng ký'
                      : s.registeredCount >= s.maxSlot
                      ? 'Đủ chỗ'
                      : 'Còn trống'}
                  </Badge>
                </div>
              </button>
            ))}
        </div>
      </div>

      {/* Shift Detail Drawer — single clean place for all actions on the clicked shift */}
      <Drawer
        open={Boolean(selectedShift)}
        onClose={() => setSelectedShiftId(null)}
        title={
          selectedShift
            ? `Ca ${selectedShift.shiftNumber} · ${selectedDayMeta?.label}, ${selectedDayMeta?.shortDate}`
            : 'Chi tiết ca trực'
        }
        footer={
          selectedShift ? (
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              {isLead ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedShiftId(null);
                    navigate('/attendance');
                  }}
                >
                  Điểm danh ca này <ArrowRight size={14} />
                </Button>
              ) : (
                <span />
              )}

              <div className={ui.row}>
                {selectedShift.isRegistered ? (
                  selectedCancelLocked ? (
                    <Button
                      variant="primary"
                      onClick={() => {
                        setLeaveErr(null);
                        setLeaveDialogOpen(true);
                      }}
                    >
                      <FileText size={14} /> Gửi đơn xin nghỉ / muộn
                    </Button>
                  ) : (
                    <Button variant="dangerSoft" onClick={() => setCancelConfirmOpen(true)}>
                      Hủy đăng ký ca này
                    </Button>
                  )
                ) : (
                  <Button
                    variant="primary"
                    disabled={selectedIsFull || selectedRegLocked || currentUser.status === 'ALUMNI'}
                    onClick={() => toggleShiftRegistration(selectedShift.id)}
                  >
                    {selectedIsFull
                      ? 'Ca đã đủ 12/12 chỗ'
                      : selectedRegLocked
                      ? 'Đã khóa đăng ký (< 2 tiếng)'
                      : 'Đăng ký ca trực này'}
                  </Button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {selectedShift ? (
          <div className={ui.stack}>
            <div className={ui.row} style={{ gap: 8 }}>
              <Badge tone="neutral">
                <Clock size={12} /> <span className="pf-mono">{selectedShift.startTime} – {selectedShift.endTime}</span>
              </Badge>
              <Badge tone="neutral">
                <Calendar size={12} /> Phòng {room.roomCode}
              </Badge>
              {selectedShift.isAssigned ? (
                <Badge tone="warning">Ca triệu tập bắt buộc</Badge>
              ) : selectedShift.isRegistered ? (
                <Badge tone="primary">Bạn đã đăng ký</Badge>
              ) : selectedIsFull ? (
                <Badge tone="neutral">Đã đầy</Badge>
              ) : (
                <Badge tone="success">Còn {selectedShift.maxSlot - selectedShift.registeredCount} chỗ trống</Badge>
              )}
            </div>

            <div className={ui.grid2} style={{ padding: 14, borderRadius: 10, background: 'var(--pf-surface-subtle)', fontSize: 13 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Trưởng ca phụ trách</div>
                <div style={{ fontWeight: 600, marginTop: 2 }}>{selectedShift.leadName}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>Sĩ số ca trực</div>
                <div className="pf-mono" style={{ fontWeight: 600, marginTop: 2 }}>
                  {selectedShift.registeredCount} / {selectedShift.maxSlot} thành viên
                </div>
              </div>
            </div>

            {selectedCancelLocked ? (
              <div className={cx(ui.notice, ui.noticeWarning)}>
                <span>
                  {selectedShift.isAssigned
                    ? 'Đây là ca triệu tập bắt buộc nên không thể tự hủy. Nếu có việc đột xuất, hãy gửi đơn xin phép cho Trưởng ca.'
                    : 'Ca trực sắp bắt đầu trong vòng dưới 4 tiếng nên đã khóa hủy trực tiếp. Bạn có thể gửi đơn xin nghỉ / đi muộn để bảo toàn chuyên cần.'}
                </span>
              </div>
            ) : null}

            <div className={ui.stackSm}>
              <div className={ui.rowBetween}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Users size={15} /> Thành viên cùng trực ({selectedShift.roster.length} hiển thị mẫu)
                </span>
              </div>
              <div className={ui.card} style={{ overflow: 'hidden' }}>
                <div className={ui.dividerList}>
                  {selectedShift.roster.map((m) => (
                    <div key={m.id} style={{ padding: '10px 14px' }} className={ui.rowBetween}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <Avatar name={m.fullName} size="sm" />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500 }}>{m.fullName}</div>
                          <div style={{ fontSize: 11, color: 'var(--pf-text-muted)' }}>{m.email}</div>
                        </div>
                      </div>
                      <Badge tone={m.status === 'CHECKED_IN' ? 'success' : m.status === 'EXCUSED' ? 'warning' : 'neutral'}>
                        {m.status === 'CHECKED_IN' ? 'Đã vào ca' : m.status === 'EXCUSED' ? 'Nghỉ có phép' : 'Đã đăng ký'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Confirm Cancel Dialog */}
      <Dialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        title="Xác nhận hủy đăng ký ca trực"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelConfirmOpen(false)}>
              Giữ lại ca
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (selectedShift) toggleShiftRegistration(selectedShift.id);
                setCancelConfirmOpen(false);
              }}
            >
              Xác nhận hủy ca
            </Button>
          </>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--pf-text-secondary)' }}>
          Bạn muốn hủy đăng ký{' '}
          <strong>
            Ca {selectedShift?.shiftNumber} ({selectedShift?.startTime} – {selectedShift?.endTime})
          </strong>
          ? Chỗ trống sẽ mở lại cho thành viên khác.
        </p>
      </Dialog>

      {/* Leave Ticket Dialog */}
      <Dialog
        open={leaveDialogOpen}
        onClose={() => setLeaveDialogOpen(false)}
        title="Gửi đơn xin nghỉ / đi muộn"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeaveDialogOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handleLeaveSubmit}>
              Gửi đơn cho Trưởng ca
            </Button>
          </>
        }
      >
        <form onSubmit={handleLeaveSubmit} className={ui.stack}>
          <div style={{ padding: 12, borderRadius: 8, background: 'var(--pf-surface-subtle)', fontSize: 13 }}>
            <strong>Ca áp dụng:</strong> Ca {selectedShift?.shiftNumber} · {selectedDayMeta?.label},{' '}
            {selectedDayMeta?.shortDate} ({selectedShift?.startTime} – {selectedShift?.endTime})
          </div>
          <div className={ui.field}>
            <label htmlFor="sh-lv-type" className={ui.label}>
              Loại đơn
            </label>
            <select
              id="sh-lv-type"
              className={ui.select}
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as 'LEAVE' | 'LATE')}
            >
              <option value="LEAVE">Xin nghỉ có phép (bảo toàn chuỗi chuyên cần)</option>
              <option value="LATE">Xin đến muộn 15 – 30 phút</option>
            </select>
          </div>
          <div className={ui.field}>
            <label htmlFor="sh-lv-reason" className={ui.label}>
              Lý do cụ thể (tối thiểu 10 ký tự)
            </label>
            <textarea
              id="sh-lv-reason"
              className={cx(ui.textarea, Boolean(leaveErr) && ui.inputInvalid)}
              placeholder="Ví dụ: Trùng lịch thi môn Cơ sở dữ liệu tại phòng P302..."
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
            />
            {leaveErr ? <span className={ui.fieldError}>{leaveErr}</span> : null}
          </div>
        </form>
      </Dialog>
    </div>
  );
};
