import React, { useState, useMemo, useCallback } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Lock,
  QrCode,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { cx } from '@/ui/cx';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Modal } from '@/ui/Modal';
import { useToast } from '@/ui/Toast';
import styles from './WeeklyShiftGrid.module.css';

export type ShiftCanonicalState =
  | 'AVAILABLE'
  | 'REGISTERED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ATTENDED'
  | 'MISSED'
  | 'CANCELLED'
  | 'LOCKED';

export interface ShiftScheduleItem {
  id: string;
  shiftNumber: number; // 1 to 6
  workDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isRegistered: boolean;
  isAssigned: boolean;
  canCancel: boolean;
  status?: ShiftCanonicalState;
  capacity?: number;
  registeredCount?: number;
  roleRequired?: string;
}

export interface DaySchedule {
  dow: string;
  date: string;
  fullDate: string; // YYYY-MM-DD
  label: string;
  shifts: ShiftScheduleItem[];
}

export interface WeeklyShiftGridProps {
  shifts?: ShiftScheduleItem[];
  onRegisterShift?: (shiftId: string) => Promise<boolean | void> | void;
  onCancelShift?: (shiftId: string) => Promise<boolean | void> | void;
  onCheckInShift?: (shiftId: string) => void;
  onCopyLastWeek?: () => void;
  onRequestAbsenceTicket?: (shift: ShiftScheduleItem) => void;
  onOpenRoster?: (shift: ShiftScheduleItem) => void;
  currentDateStr?: string; // defaults to '2026-11-07'
  className?: string;
}

export const SHIFT_TIMES = [
  { shiftNumber: 1, startTime: '07:30', endTime: '09:30' },
  { shiftNumber: 2, startTime: '09:45', endTime: '11:45' },
  { shiftNumber: 3, startTime: '12:30', endTime: '14:30' },
  { shiftNumber: 4, startTime: '14:45', endTime: '16:45' },
  { shiftNumber: 5, startTime: '17:15', endTime: '19:15' },
  { shiftNumber: 6, startTime: '19:30', endTime: '21:30' },
];

/**
 * Checks whether a shift registration or cancellation is allowed per 2-hour cutoff rule (BR-060).
 */
export function checkShiftCutoff(
  shiftDate: string,
  startTime: string,
  nowTime: Date = new Date('2026-11-07T05:00:00Z')
): boolean {
  const [hours, minutes] = startTime.split(':').map(Number);
  const shiftStart = new Date(`${shiftDate}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00Z`);
  const diffMs = shiftStart.getTime() - nowTime.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours >= 2;
}

/**
 * Resolves the canonical state of a shift item
 */
export function resolveShiftState(shift: ShiftScheduleItem, isToday: boolean): ShiftCanonicalState {
  if (shift.status) return shift.status;
  if (shift.isAssigned) return 'ASSIGNED';
  if (shift.isRegistered) {
    if (isToday && shift.shiftNumber === 1) return 'IN_PROGRESS';
    return 'REGISTERED';
  }
  return 'AVAILABLE';
}

const DEFAULT_DAYS: { dow: string; date: string; fullDate: string; label: string; initialStatuses: ShiftCanonicalState[] }[] = [
  {
    dow: 'T2',
    date: '02',
    fullDate: '2026-11-02',
    label: 'Thứ Hai, 02/11',
    initialStatuses: ['ATTENDED', 'ATTENDED', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'T3',
    date: '03',
    fullDate: '2026-11-03',
    label: 'Thứ Ba, 03/11',
    initialStatuses: ['AVAILABLE', 'REGISTERED', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'T4',
    date: '04',
    fullDate: '2026-11-04',
    label: 'Thứ Tư, 04/11',
    initialStatuses: ['ATTENDED', 'AVAILABLE', 'AVAILABLE', 'ASSIGNED', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'T5',
    date: '05',
    fullDate: '2026-11-05',
    label: 'Thứ Năm, 05/11',
    initialStatuses: ['AVAILABLE', 'AVAILABLE', 'REGISTERED', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'T6',
    date: '06',
    fullDate: '2026-11-06',
    label: 'Thứ Sáu, 06/11',
    initialStatuses: ['REGISTERED', 'REGISTERED', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'T7',
    date: '07',
    fullDate: '2026-11-07',
    label: 'Thứ Bảy, 07/11',
    initialStatuses: ['REGISTERED', 'AVAILABLE', 'ASSIGNED', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
  {
    dow: 'CN',
    date: '08',
    fullDate: '2026-11-08',
    label: 'Chủ Nhật, 08/11',
    initialStatuses: ['AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'AVAILABLE'],
  },
];

export const WeeklyShiftGrid: React.FC<WeeklyShiftGridProps> = ({
  shifts: incomingShifts,
  onRegisterShift,
  onCancelShift,
  onCheckInShift,
  onCopyLastWeek,
  onRequestAbsenceTicket,
  onOpenRoster,
  currentDateStr = '2026-11-07',
  className,
}) => {
  const toast = useToast();
  const [selectedDayIndex, setSelectedDayIndex] = useState(5); // Saturday (07/11) is index 5
  const [cancelModalShift, setCancelModalShift] = useState<ShiftScheduleItem | null>(null);

  // Initialize schedule items across all 7 days
  const [weekData, setWeekData] = useState<DaySchedule[]>(() => {
    return DEFAULT_DAYS.map((d) => {
      const dayShifts: ShiftScheduleItem[] = SHIFT_TIMES.map((st, i) => {
        const id = `shift-${d.fullDate}-${st.shiftNumber}`;
        const status = d.initialStatuses[i] || 'AVAILABLE';
        const isRegistered = status === 'REGISTERED' || status === 'ATTENDED' || status === 'IN_PROGRESS';
        const isAssigned = status === 'ASSIGNED';
        const canCancel = checkShiftCutoff(d.fullDate, st.startTime);

        return {
          id,
          shiftNumber: st.shiftNumber,
          workDate: d.fullDate,
          startTime: st.startTime,
          endTime: st.endTime,
          isRegistered,
          isAssigned,
          canCancel,
          status,
        };
      });

      return {
        dow: d.dow,
        date: d.date,
        fullDate: d.fullDate,
        label: d.label,
        shifts: dayShifts,
      };
    });
  });

  // Sync with incomingShifts if provided for today's date
  const activeDay = weekData[selectedDayIndex];
  const isToday = activeDay.fullDate === currentDateStr;

  // Compute registered & assigned count for footer summary
  const totalRegisteredCount = useMemo(() => {
    let count = 0;
    weekData.forEach((d) => {
      d.shifts.forEach((s) => {
        if (s.isRegistered || s.isAssigned || s.status === 'ATTENDED') {
          count += 1;
        }
      });
    });
    return count;
  }, [weekData]);

  // Handle optimistic registration with rollback
  const handleRegister = useCallback(
    async (shift: ShiftScheduleItem) => {
      // Functional targeted rollback helper
      const rollbackRegister = () => {
        setWeekData((prev) =>
          prev.map((d) => {
            if (d.fullDate !== shift.workDate) return d;
            return {
              ...d,
              shifts: d.shifts.map((s) => {
                if (s.id !== shift.id) return s;
                return {
                  ...s,
                  isRegistered: false,
                  status: 'AVAILABLE',
                };
              }),
            };
          })
        );
      };

      // Optimistic transition
      setWeekData((prev) =>
        prev.map((d) => {
          if (d.fullDate !== shift.workDate) return d;
          return {
            ...d,
            shifts: d.shifts.map((s) => {
              if (s.id !== shift.id) return s;
              return {
                ...s,
                isRegistered: true,
                status: 'REGISTERED',
              };
            }),
          };
        })
      );

      // Toast with positive note (EXP awarded at check-in)
      toast.show(
        `Đã đăng ký Ca ${shift.shiftNumber} (Nhớ quét QR đúng giờ để nhận +10 EXP nhé!)`,
        'success'
      );

      // Background API sync
      if (onRegisterShift) {
        try {
          const res = await onRegisterShift(shift.id);
          if (res === false) {
            rollbackRegister();
            toast.error(`Không thể đăng ký Ca ${shift.shiftNumber}. Đã hoàn nguyên.`);
          }
        } catch {
          rollbackRegister();
          toast.error(`Lỗi hệ thống khi đăng ký Ca ${shift.shiftNumber}. Đã hoàn nguyên.`);
        }
      }
    },
    [toast, onRegisterShift]
  );

  // Handle cancellation trigger (zero-modal inline with 3s undo, or ticket drawer if < 2h)
  const handleCancelClick = useCallback(
    (shift: ShiftScheduleItem) => {
      const canCancel = checkShiftCutoff(shift.workDate, shift.startTime);
      if (!canCancel || shift.isAssigned) {
        if (onRequestAbsenceTicket) {
          onRequestAbsenceTicket(shift);
        } else {
          toast.error(
            `Theo quy định BR-060, không thể tự hủy ca trực dưới 2 tiếng hoặc ca triệu tập. Vui lòng gửi đơn xin nghỉ.`
          );
        }
        return;
      }

      // Inline cancellation with 3s undo
      const rollbackCancel = () => {
        setWeekData((prev) =>
          prev.map((d) => {
            if (d.fullDate !== shift.workDate) return d;
            return {
              ...d,
              shifts: d.shifts.map((s) => {
                if (s.id !== shift.id) return s;
                return {
                  ...s,
                  isRegistered: true,
                  status: 'REGISTERED',
                };
              }),
            };
          })
        );
      };

      // Optimistic transition
      setWeekData((prev) =>
        prev.map((d) => {
          if (d.fullDate !== shift.workDate) return d;
          return {
            ...d,
            shifts: d.shifts.map((s) => {
              if (s.id !== shift.id) return s;
              return {
                ...s,
                isRegistered: false,
                status: 'AVAILABLE',
              };
            }),
          };
        })
      );

      toast.show(
        `Đã hủy Ca ${shift.shiftNumber}. Bạn có thể đăng ký lại trước 2 giờ.`,
        'info',
        {
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            rollbackCancel();
            toast.info(`Đã khôi phục Ca ${shift.shiftNumber}.`);
          },
        }
      );

      if (onCancelShift) {
        try {
          onCancelShift(shift.id);
        } catch {
          rollbackCancel();
          toast.error(`Lỗi khi hủy Ca ${shift.shiftNumber}. Đã hoàn nguyên.`);
        }
      }
    },
    [toast, onRequestAbsenceTicket, onCancelShift]
  );

  // Confirm cancellation
  const handleConfirmCancel = useCallback(async () => {
    if (!cancelModalShift) return;
    const shift = cancelModalShift;

    setCancelModalShift(null);

    // Functional targeted rollback helper
    const rollbackCancel = () => {
      setWeekData((prev) =>
        prev.map((d) => {
          if (d.fullDate !== shift.workDate) return d;
          return {
            ...d,
            shifts: d.shifts.map((s) => {
              if (s.id !== shift.id) return s;
              return {
                ...s,
                isRegistered: true,
                status: 'REGISTERED',
              };
            }),
          };
        })
      );
    };

    // Optimistic transition
    setWeekData((prev) =>
      prev.map((d) => {
        if (d.fullDate !== shift.workDate) return d;
        return {
          ...d,
          shifts: d.shifts.map((s) => {
            if (s.id !== shift.id) return s;
            return {
              ...s,
              isRegistered: false,
              status: 'AVAILABLE',
            };
          }),
        };
      })
    );

    toast.show(
      `Đã hủy Ca ${shift.shiftNumber}. Bạn có thể đăng ký lại trước 2 giờ.`,
      'info',
      {
        undoLabel: 'Hoàn tác',
        onUndo: () => {
          rollbackCancel();
          toast.info(`Đã khôi phục Ca ${shift.shiftNumber}.`);
        },
      }
    );

    if (onCancelShift) {
      try {
        const res = await onCancelShift(shift.id);
        if (res === false) {
          rollbackCancel();
          toast.error(`Không thể hủy Ca ${shift.shiftNumber}. Đã hoàn nguyên.`);
        }
      } catch {
        rollbackCancel();
        toast.error(`Lỗi khi hủy Ca ${shift.shiftNumber}. Đã hoàn nguyên.`);
      }
    }
  }, [cancelModalShift, toast, onCancelShift]);

  // Handle check-in
  const handleCheckIn = useCallback(
    (shift: ShiftScheduleItem) => {
      setWeekData((prev) =>
        prev.map((d) => {
          if (d.fullDate !== shift.workDate) return d;
          return {
            ...d,
            shifts: d.shifts.map((s) => {
              if (s.id !== shift.id) return s;
              return {
                ...s,
                status: 'ATTENDED',
              };
            }),
          };
        })
      );
      toast.success(`Điểm danh Ca ${shift.shiftNumber} thành công · +10 EXP`);
      onCheckInShift?.(shift.id);
    },
    [toast, onCheckInShift]
  );

  return (
    <section className={cx(styles.card, className)} aria-labelledby="scheduleTitle">
      <div className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle} id="scheduleTitle">
            <span className={styles.cardTitleIcon}>
              <Calendar size={16} strokeWidth={1.8} aria-hidden="true" />
            </span>
            Lịch trực tuần này
          </h2>
          <p className={styles.cardSub}>Tuần 45 · 02/11 – 08/11 · Đăng ký trước 2 giờ</p>
        </div>
        <div className={styles.cardTools}>
          <button
            type="button"
            className={styles.copyWeekBtn}
            style={{ marginRight: 8, padding: '4px 10px', fontSize: 12 }}
            onClick={() => {
              onCopyLastWeek?.();
              toast.success('Đã sao chép lịch tuần trước thành công (+70 EXP)');
            }}
          >
            <ClipboardList size={13} strokeWidth={1.8} style={{ marginRight: 4 }} />
            Sao chép tuần trước
          </button>
          <button
            type="button"
            className={styles.toolIconBtn}
            aria-label="Tuần trước"
            onClick={() => toast.info('Đang xem Tuần 45 (hiện tại)')}
          >
            <ChevronLeft size={16} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => {
              setSelectedDayIndex(5);
              toast.info('Đã trở về ngày hôm nay');
            }}
          >
            Hôm nay
          </button>
          <button
            type="button"
            className={styles.toolIconBtn}
            aria-label="Tuần sau"
            onClick={() => toast.info('Tuần 46 chưa mở đăng ký')}
          >
            <ChevronRight size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className={styles.scheduleBody}>
        {/* 7-Day Week Strip */}
        <div className={styles.weekStrip} role="group" aria-label="Chọn ngày trong tuần">
          {weekData.map((d, index) => {
            const isDayToday = d.fullDate === currentDateStr;
            const isSelected = index === selectedDayIndex;

            // Compute status dots: max 3 dots
            const hasAssigned = d.shifts.some((s) => s.isAssigned);
            const registeredCount = d.shifts.filter(
              (s) => s.isRegistered || s.status === 'ATTENDED'
            ).length;

            return (
              <button
                key={d.fullDate}
                type="button"
                className={cx(
                  styles.day,
                  isDayToday && styles.isToday,
                  isSelected && styles.isSelected
                )}
                onClick={() => setSelectedDayIndex(index)}
                aria-pressed={isSelected}
              >
                <span className={styles.dayDow}>{d.dow}</span>
                <span className={styles.dayNum}>{d.date}</span>
                <div className={styles.dayDots} aria-hidden="true">
                  {registeredCount > 0 && <i className={cx(styles.dot, styles.on)} />}
                  {registeredCount > 1 && <i className={cx(styles.dot, styles.on)} />}
                  {hasAssigned && <i className={cx(styles.dot, styles.violet)} />}
                  {registeredCount === 0 && !hasAssigned && <i className={styles.dot} />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Schedule Divider & Legend */}
        <div className={styles.scheduleDivider}>
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <i className={styles.legendDot} />
              Đã đăng ký
            </span>
            <span className={styles.legendItem}>
              <i className={cx(styles.legendDot, styles.violet)} />
              Triệu tập
            </span>
            <span className={styles.legendItem}>
              <i className={cx(styles.legendDot, styles.open)} />
              Còn trống
            </span>
          </div>
          <span className={styles.dividerLine} />
          <span className={styles.shiftRateText}>6 ca / ngày</span>
        </div>

        {/* Selected Day Header */}
        <div className={styles.selectedDayLabel}>
          <strong>{activeDay.label}</strong>
          <span>
            {activeDay.shifts.filter((s) => s.isRegistered || s.status === 'ATTENDED').length} ca đã đăng ký
            {activeDay.shifts.some((s) => s.isAssigned) ? ' · 1 ca triệu tập' : ''}
          </span>
        </div>

        {/* 6 Shifts for Selected Day */}
        <div className={styles.shiftList}>
          {activeDay.shifts.map((shift) => {
            const state = resolveShiftState(shift, isToday);
            const isCurrent = isToday && shift.shiftNumber === 1;
            const canCancel = checkShiftCutoff(shift.workDate, shift.startTime);

            return (
              <div
                key={shift.id}
                className={cx(styles.shiftRow, isCurrent && styles.isCurrent)}
              >
                <div
                  className={styles.shiftTime}
                  onClick={() => onOpenRoster?.(shift)}
                  style={{ cursor: onOpenRoster ? 'pointer' : 'default' }}
                  title={onOpenRoster ? 'Bấm để xem danh sách thành viên cùng trực' : undefined}
                >
                  <div className={styles.shiftNum}>
                    {String(shift.shiftNumber).padStart(2, '0')}
                  </div>
                  <div className={styles.shiftTimeCopy}>
                    <div className={styles.shiftName}>
                      Ca {shift.shiftNumber}
                      {isCurrent && ' · Sắp tới'}
                    </div>
                    <div className={styles.shiftHours}>
                      {shift.startTime} – {shift.endTime}
                    </div>
                  </div>
                </div>

                <div className={styles.shiftState}>
                  {state === 'ATTENDED' && (
                    <Badge variant="success">Đã điểm danh</Badge>
                  )}
                  {state === 'REGISTERED' && (
                    <Badge variant="success">Đã đăng ký</Badge>
                  )}
                  {state === 'IN_PROGRESS' && (
                    <Badge variant="primary">Đang diễn ra</Badge>
                  )}
                  {state === 'ASSIGNED' && (
                    <Badge variant="violet">
                      <Lock size={10} strokeWidth={2} style={{ marginRight: 2 }} />
                      Triệu tập
                    </Badge>
                  )}
                  {state === 'AVAILABLE' && (
                    <Badge variant="neutral">Còn trống</Badge>
                  )}
                  {state === 'MISSED' && (
                    <Badge variant="danger">Vắng</Badge>
                  )}
                  {state === 'CANCELLED' && (
                    <Badge variant="neutral">Đã hủy</Badge>
                  )}
                  {state === 'LOCKED' && (
                    <Badge variant="neutral">Đã khóa</Badge>
                  )}

                  <span className={styles.shiftExp}>+10 EXP</span>
                </div>

                <div className={styles.shiftAction}>
                  {state === 'ATTENDED' && (
                    <Button variant="ghost" size="sm" className={styles.actionBtn} disabled>
                      <Check size={12} strokeWidth={2} style={{ marginRight: 4 }} />
                      Đã xong
                    </Button>
                  )}

                  {(state === 'IN_PROGRESS' || (state === 'REGISTERED' && isToday)) && (
                    <Button
                      variant="primary"
                      size="sm"
                      className={styles.actionBtn}
                      leadingIcon={<QrCode size={13} strokeWidth={1.8} />}
                      onClick={() => handleCheckIn(shift)}
                    >
                      Điểm danh
                    </Button>
                  )}

                  {state === 'REGISTERED' && (!isToday || canCancel) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className={styles.actionBtn}
                      disabled={!canCancel}
                      onClick={() => handleCancelClick(shift)}
                      title={!canCancel ? 'Khóa hủy do trước giờ bắt đầu dưới 2 tiếng (BR-060)' : undefined}
                    >
                      {canCancel ? 'Hủy' : 'Khóa hủy (< 2h)'}
                    </Button>
                  )}

                  {state === 'ASSIGNED' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className={styles.actionBtn}
                      leadingIcon={<Lock size={12} strokeWidth={1.8} />}
                      onClick={() =>
                        toast.info(
                          `Ca ${shift.shiftNumber} · ${shift.startTime}–${shift.endTime} · Ca triệu tập bắt buộc`
                        )
                      }
                    >
                      Chi tiết
                    </Button>
                  )}

                  {state === 'AVAILABLE' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className={styles.actionBtn}
                      onClick={() => handleRegister(shift)}
                    >
                      Đăng ký
                    </Button>
                  )}

                  {state === 'MISSED' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className={styles.actionBtn}
                      onClick={() => toast.info('Vắng không phép. Vui lòng liên hệ Trưởng ca.')}
                    >
                      Xem lý do
                    </Button>
                  )}

                  {(state === 'CANCELLED' || state === 'LOCKED') && (
                    <Button variant="secondary" size="sm" className={styles.actionBtn} disabled>
                      Đã khóa
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Summary */}
        <div className={styles.scheduleFoot}>
          <span>
            <strong>{totalRegisteredCount} ca</strong> đã đăng ký &amp; triệu tập ·{' '}
            <strong>+{totalRegisteredCount * 10} EXP</strong>
          </span>
          <button
            type="button"
            className={styles.copyWeekBtn}
            onClick={() => {
              onCopyLastWeek?.();
              toast.success('Đã sao chép lịch tuần trước thành công (+70 EXP)');
            }}
          >
            <ClipboardList size={14} strokeWidth={1.8} />
            Sao chép tuần trước
          </button>
        </div>
      </div>

      {/* Cancellation Confirmation Dialog */}
      {cancelModalShift && (
        <Modal
          open={true}
          onClose={() => setCancelModalShift(null)}
          size="sm"
        >
          <Modal.Header
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} color="var(--pf-warning)" />
                Hủy đăng ký Ca {cancelModalShift.shiftNumber}?
              </span>
            }
            onClose={() => setCancelModalShift(null)}
          />
          <Modal.Body>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--pf-text-secondary)', lineHeight: 1.5 }}>
              Ca {cancelModalShift.shiftNumber} ({cancelModalShift.startTime} – {cancelModalShift.endTime}) vào ngày{' '}
              <strong>{cancelModalShift.workDate}</strong> sẽ mở lại cho thành viên khác trong xưởng. Bạn có thể đăng ký lại nếu còn chỗ trống trước giờ bắt đầu tối thiểu 2 tiếng.
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setCancelModalShift(null)}
            >
              Không hủy
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmCancel}
            >
              Hủy ca
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </section>
  );
};

export default WeeklyShiftGrid;
