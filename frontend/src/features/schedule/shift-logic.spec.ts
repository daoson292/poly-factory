/**
 * PolyFactory Milestone M0: Test Infrastructure & Phase 1 Unit / Contract Test Suites
 *
 * Scope:
 * 1. Weekly shift registration optimistic update and rollback contract (state mutation, rollback on error or undo).
 * 2. 2-hour cancellation cutoff rule (BR-060: shifts starting in < 2 hours cannot be cancelled).
 * 3. 7-day WeekStrip date calculations (start of week, 7 days Monday to Sunday, day formatting T2..CN).
 * 4. CommandMenu search filter & keyboard navigation logic (case-insensitive, category, shortcut, clamp/wrap).
 * 5. Notice banner dismiss state logic (dismissing hides notice without side effects, callback execution).
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

// ============================================================================
// 1. Shift Domain Interfaces & Contract Reducer Logic
// ============================================================================

export interface ShiftItem {
  id: string;
  shiftNumber: number; // 1 to 6
  workDate: string;    // YYYY-MM-DD
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  isRegistered: boolean;
  isAssigned: boolean;
  canCancel: boolean;
  capacity?: number;
  registeredCount?: number;
  roleRequired?: string;
}

export interface ShiftToast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface OptimisticMutationResult {
  nextShifts: ShiftItem[];
  previousShifts: ShiftItem[];
  toast: ShiftToast;
  undo: () => ShiftItem[];
}

/**
 * Optimistically register a shift with rollback capability.
 */
export function optimisticRegisterShift(
  shifts: ShiftItem[],
  shiftId: string,
  onUndoCallback?: () => void
): OptimisticMutationResult {
  const previousShifts = shifts.map(s => ({ ...s }));
  const targetShift = shifts.find(s => s.id === shiftId);

  if (!targetShift) {
    throw new Error(`Shift not found: ${shiftId}`);
  }

  if (targetShift.isAssigned) {
    throw new Error(`Cannot register an assigned mandatory shift: ${shiftId}`);
  }

  const nextShifts = shifts.map(s => {
    if (s.id === shiftId) {
      return {
        ...s,
        isRegistered: true,
        registeredCount: (s.registeredCount ?? 0) + (s.isRegistered ? 0 : 1)
      };
    }
    return { ...s };
  });

  const undo = () => {
    if (onUndoCallback) {
      onUndoCallback();
    }
    return previousShifts.map(s => ({ ...s }));
  };

  const toast: ShiftToast = {
    id: `toast-reg-${shiftId}`,
    message: `Đã đăng ký Ca ${targetShift.shiftNumber}`,
    type: 'success',
    actionLabel: 'Hoàn tác',
    onAction: undo
  };

  return {
    nextShifts,
    previousShifts,
    toast,
    undo
  };
}

/**
 * Optimistically cancel a shift registration, enforcing BR-060.
 */
export function optimisticCancelShift(
  shifts: ShiftItem[],
  shiftId: string,
  currentTime: Date
): OptimisticMutationResult {
  const previousShifts = shifts.map(s => ({ ...s }));
  const targetShift = shifts.find(s => s.id === shiftId);

  if (!targetShift) {
    throw new Error(`Shift not found: ${shiftId}`);
  }

  const cutoff = evaluateShiftCancellationCutoff(targetShift, currentTime);
  if (!cutoff.allowed) {
    throw new Error(cutoff.reason || 'Cancellation locked per BR-060');
  }

  const nextShifts = shifts.map(s => {
    if (s.id === shiftId) {
      return {
        ...s,
        isRegistered: false,
        registeredCount: Math.max(0, (s.registeredCount ?? 1) - (s.isRegistered ? 1 : 0))
      };
    }
    return { ...s };
  });

  const undo = () => previousShifts.map(s => ({ ...s }));

  const toast: ShiftToast = {
    id: `toast-cancel-${shiftId}`,
    message: `Đã hủy Ca ${targetShift.shiftNumber}`,
    type: 'info',
    actionLabel: 'Hoàn tác',
    onAction: undo
  };

  return {
    nextShifts,
    previousShifts,
    toast,
    undo
  };
}

/**
 * Rollback state when an async operation rejects.
 */
export function rollbackShiftMutation(
  _currentShifts: ShiftItem[],
  snapshotShifts: ShiftItem[],
  errorMessage: string
): { rolledBackShifts: ShiftItem[]; errorToast: ShiftToast } {
  return {
    rolledBackShifts: snapshotShifts.map(s => ({ ...s })),
    errorToast: {
      id: `toast-err-${Date.now()}`,
      message: `Thao tác thất bại: ${errorMessage}. Đã hoàn tác trạng thái.`,
      type: 'error'
    }
  };
}

// ============================================================================
// 2. BR-060 Cutoff Logic
// ============================================================================

export interface CutoffEvaluationResult {
  allowed: boolean;
  remainingMinutes: number;
  errorCode?: string;
  reason?: string;
}

/**
 * Evaluates whether a shift can be cancelled per rule BR-060 (minimum 2 hours / 120 minutes before start).
 */
export function evaluateShiftCancellationCutoff(
  shift: Pick<ShiftItem, 'workDate' | 'startTime' | 'canCancel' | 'isAssigned'>,
  currentDateTime: Date
): CutoffEvaluationResult {
  if (shift.isAssigned) {
    return {
      allowed: false,
      remainingMinutes: 0,
      errorCode: 'E-polyfactory-061',
      reason: 'Ca trực triệu tập bắt buộc, không được tự ý hủy'
    };
  }

  const [hours, minutes] = shift.startTime.split(':').map(Number);
  const [year, month, day] = shift.workDate.split('-').map(Number);

  // Construct shift start Date in UTC or local standard
  const shiftStartDate = new Date(year, month - 1, day, hours, minutes, 0, 0);

  const diffMs = shiftStartDate.getTime() - currentDateTime.getTime();
  const remainingMinutes = Math.floor(diffMs / (60 * 1000));

  if (diffMs < 0) {
    return {
      allowed: false,
      remainingMinutes,
      errorCode: 'E-polyfactory-062',
      reason: 'Ca trực đã diễn ra hoặc đang trong giờ trực'
    };
  }

  // Exactly 2 hours is 120 minutes (7,200,000 ms)
  if (diffMs < 2 * 60 * 60 * 1000) {
    return {
      allowed: false,
      remainingMinutes,
      errorCode: 'E-polyfactory-060',
      reason: 'Khóa hủy (< 2h) — Không thể hủy ca trực trước giờ bắt đầu dưới 2 tiếng (BR-060)'
    };
  }

  return {
    allowed: true,
    remainingMinutes
  };
}

// ============================================================================
// 3. 7-Day WeekStrip Date Calculations
// ============================================================================

export type DayOfWeekLabel = 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'CN';

export interface WeekDayItem {
  date: Date;
  isoDate: string; // YYYY-MM-DD
  dayOfWeekLabel: DayOfWeekLabel;
  dayOfMonth: number;
  isToday: boolean;
  dayIndex: number; // 0 for T2, 6 for CN
}

export const VIETNAMESE_DOW_LABELS: readonly DayOfWeekLabel[] = [
  'T2', // Thứ 2
  'T3', // Thứ 3
  'T4', // Thứ 4
  'T5', // Thứ 5
  'T6', // Thứ 6
  'T7', // Thứ 7
  'CN'  // Chủ Nhật
];

/**
 * Calculates the start of the week (Monday 00:00:00.000) for any given Date.
 */
export function getStartOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = d.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday

  // Calculate day difference to reach Monday
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;

  d.setDate(d.getDate() + diffToMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Formats a date to YYYY-MM-DD.
 */
export function formatIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Generates the 7 days of the week (Monday to Sunday) containing the given reference date.
 */
export function calculateWeekStripDays(referenceDate: Date, todayDate: Date = new Date()): WeekDayItem[] {
  const monday = getStartOfWeek(referenceDate);
  const todayIso = formatIsoDate(todayDate);

  const days: WeekDayItem[] = [];

  for (let i = 0; i < 7; i++) {
    const current = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const isoDate = formatIsoDate(current);

    days.push({
      date: current,
      isoDate,
      dayOfWeekLabel: VIETNAMESE_DOW_LABELS[i],
      dayOfMonth: current.getDate(),
      isToday: isoDate === todayIso,
      dayIndex: i
    });
  }

  return days;
}

// ============================================================================
// 4. CommandMenu Search Filter & Navigation Logic
// ============================================================================

export interface CommandItem {
  id: string;
  label: string;
  category: 'Navigation' | 'Action' | 'Settings';
  shortcut?: string;
  icon?: string;
  onSelect: () => void;
}

/**
 * Filters command palette items by query across label, category, and shortcut.
 */
export function filterCommandItems(items: CommandItem[], query: string): CommandItem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return items;
  }

  return items.filter(item => {
    const matchLabel = item.label.toLowerCase().includes(trimmed);
    const matchCategory = item.category.toLowerCase().includes(trimmed);
    const matchShortcut = item.shortcut ? item.shortcut.toLowerCase().includes(trimmed) : false;
    return matchLabel || matchCategory || matchShortcut;
  });
}

/**
 * Handles keyboard navigation (ArrowUp/ArrowDown) through command items.
 */
export function navigateCommandIndex(
  currentIndex: number,
  totalItems: number,
  direction: 'UP' | 'DOWN',
  wrap: boolean = true
): number {
  if (totalItems <= 0) {
    return -1;
  }

  if (direction === 'DOWN') {
    if (currentIndex >= totalItems - 1) {
      return wrap ? 0 : totalItems - 1;
    }
    return currentIndex + 1;
  }

  if (direction === 'UP') {
    if (currentIndex <= 0) {
      return wrap ? totalItems - 1 : 0;
    }
    return currentIndex - 1;
  }

  return currentIndex;
}

// ============================================================================
// 5. Notice Banner Dismiss State Logic
// ============================================================================

export interface NoticeState {
  id: string;
  title: string;
  message?: string;
  variant: 'accent' | 'warning' | 'info';
  actionUrl?: string;
  isVisible: boolean;
  isDismissed: boolean;
}

export function createNotice(
  id: string,
  title: string,
  variant: 'accent' | 'warning' | 'info' = 'accent',
  message?: string
): NoticeState {
  return {
    id,
    title,
    message,
    variant,
    isVisible: true,
    isDismissed: false
  };
}

export function dismissNotice(
  notice: NoticeState,
  onDismissCallback?: (id: string) => void
): NoticeState {
  if (notice.isDismissed) {
    return notice;
  }

  if (onDismissCallback) {
    onDismissCallback(notice.id);
  }

  return {
    ...notice,
    isVisible: false,
    isDismissed: true
  };
}

export function dismissNoticeById(
  notices: NoticeState[],
  targetId: string,
  onDismissCallback?: (id: string) => void
): NoticeState[] {
  return notices.map(n => {
    if (n.id === targetId) {
      return dismissNotice(n, onDismissCallback);
    }
    return { ...n };
  });
}

// ============================================================================
// ========================== TEST SUITES =====================================
// ============================================================================

describe('Shift Domain: Weekly Shift Optimistic Update & Rollback Contracts', () => {
  const createMockShifts = (): ShiftItem[] => [
    {
      id: 'shift-1',
      shiftNumber: 1,
      workDate: '2026-11-09',
      startTime: '07:30',
      endTime: '09:30',
      isRegistered: false,
      isAssigned: false,
      canCancel: true,
      registeredCount: 3,
      capacity: 5
    },
    {
      id: 'shift-2',
      shiftNumber: 2,
      workDate: '2026-11-09',
      startTime: '09:45',
      endTime: '11:45',
      isRegistered: true,
      isAssigned: false,
      canCancel: true,
      registeredCount: 4,
      capacity: 5
    },
    {
      id: 'shift-3',
      shiftNumber: 3,
      workDate: '2026-11-09',
      startTime: '12:30',
      endTime: '14:30',
      isRegistered: false,
      isAssigned: true,
      canCancel: false,
      registeredCount: 5,
      capacity: 5
    }
  ];

  it('should immediately mutate local state to isRegistered: true on onRegister', () => {
    const initialShifts = createMockShifts();
    const result = optimisticRegisterShift(initialShifts, 'shift-1');

    const updated = result.nextShifts.find(s => s.id === 'shift-1');
    assert.ok(updated, 'Target shift must exist');
    assert.strictEqual(updated.isRegistered, true, 'Target shift should be marked as registered');
    assert.strictEqual(updated.registeredCount, 4, 'Target shift count should increment by 1');

    // Verify other shifts are not mutated
    const otherShift = result.nextShifts.find(s => s.id === 'shift-2');
    assert.strictEqual(otherShift?.isRegistered, true);
    assert.strictEqual(otherShift?.registeredCount, 4);
  });

  it('should emit toast with "Đã đăng ký Ca {N}" and "Hoàn tác" action', () => {
    const initialShifts = createMockShifts();
    const result = optimisticRegisterShift(initialShifts, 'shift-1');

    assert.strictEqual(result.toast.message, 'Đã đăng ký Ca 1');
    assert.strictEqual(result.toast.actionLabel, 'Hoàn tác');
    assert.strictEqual(result.toast.type, 'success');
    assert.strictEqual(typeof result.toast.onAction, 'function');
  });

  it('should cleanly rollback to previous state when user clicks "Hoàn tác"', () => {
    const initialShifts = createMockShifts();
    let undoTriggered = false;

    const result = optimisticRegisterShift(initialShifts, 'shift-1', () => {
      undoTriggered = true;
    });

    assert.strictEqual(result.nextShifts.find(s => s.id === 'shift-1')?.isRegistered, true);

    // User clicks undo
    const rolledBack = result.undo();
    assert.strictEqual(undoTriggered, true, 'Undo callback should be called');

    const reverted = rolledBack.find(s => s.id === 'shift-1');
    assert.strictEqual(reverted?.isRegistered, false, 'Registration must revert to false');
    assert.strictEqual(reverted?.registeredCount, 3, 'Registered count must revert');
  });

  it('should rollback state and emit error toast when server request rejects', async () => {
    const initialShifts = createMockShifts();
    const result = optimisticRegisterShift(initialShifts, 'shift-1');

    // Simulate async network request that fails
    const mockApiCall = async (): Promise<boolean> => {
      throw new Error('Network timeout: Gateway 504');
    };

    let finalShifts = result.nextShifts;
    let errorToast: ShiftToast | null = null;

    try {
      await mockApiCall();
    } catch (err: any) {
      const rollback = rollbackShiftMutation(result.nextShifts, result.previousShifts, err.message);
      finalShifts = rollback.rolledBackShifts;
      errorToast = rollback.errorToast;
    }

    assert.ok(errorToast, 'Error toast must be produced');
    assert.strictEqual(errorToast?.type, 'error');
    assert.ok(errorToast?.message.includes('Network timeout: Gateway 504'));

    const targetShift = finalShifts.find(s => s.id === 'shift-1');
    assert.strictEqual(targetShift?.isRegistered, false, 'Shift must roll back to false on error');
    assert.strictEqual(targetShift?.registeredCount, 3, 'Count must roll back to original');
  });

  it('should prevent registering an assigned mandatory shift', () => {
    const initialShifts = createMockShifts();
    assert.throws(
      () => optimisticRegisterShift(initialShifts, 'shift-3'),
      /Cannot register an assigned mandatory shift/
    );
  });

  it('should preserve immutability and state isolation across multiple shifts', () => {
    const initialShifts = createMockShifts();
    const result = optimisticRegisterShift(initialShifts, 'shift-1');

    // Ensure original array was not mutated in place
    assert.strictEqual(initialShifts[0].isRegistered, false);
    assert.notStrictEqual(initialShifts, result.nextShifts);
    assert.notStrictEqual(initialShifts[0], result.nextShifts[0]);

    // Shifts that were not targeted remain structurally identical
    assert.deepStrictEqual(initialShifts[1], result.nextShifts[1]);
  });

  it('should support optimistic cancellation with rollback capability', () => {
    const initialShifts = createMockShifts();
    // Shift 2 is at 2026-11-09T09:45; reference time is at 2026-11-09T06:00 (> 3.5h away)
    const referenceTime = new Date(2026, 10, 9, 6, 0, 0);

    const cancelResult = optimisticCancelShift(initialShifts, 'shift-2', referenceTime);
    assert.strictEqual(cancelResult.nextShifts.find(s => s.id === 'shift-2')?.isRegistered, false);
    assert.strictEqual(cancelResult.toast.actionLabel, 'Hoàn tác');

    // Rollback cancellation
    const restored = cancelResult.undo();
    assert.strictEqual(restored.find(s => s.id === 'shift-2')?.isRegistered, true);
  });
});

describe('Shift Domain: 2-Hour Cancellation Cutoff Rule (BR-060)', () => {
  const baseShift: ShiftItem = {
    id: 'test-shift',
    shiftNumber: 2,
    workDate: '2026-11-07',
    startTime: '14:00',
    endTime: '16:00',
    isRegistered: true,
    isAssigned: false,
    canCancel: true
  };

  it('should ALLOW cancellation when shift start is > 2 hours away (e.g. 3 hours)', () => {
    // Current time: 11:00 (3 hours before 14:00)
    const now = new Date(2026, 10, 7, 11, 0, 0);
    const evalResult = evaluateShiftCancellationCutoff(baseShift, now);

    assert.strictEqual(evalResult.allowed, true);
    assert.strictEqual(evalResult.remainingMinutes, 180);
    assert.strictEqual(evalResult.errorCode, undefined);
  });

  it('should ALLOW cancellation at the EXACT 2-hour boundary (120 minutes)', () => {
    // Current time: 12:00:00 (exactly 120 minutes before 14:00)
    const now = new Date(2026, 10, 7, 12, 0, 0);
    const evalResult = evaluateShiftCancellationCutoff(baseShift, now);

    assert.strictEqual(evalResult.allowed, true);
    assert.strictEqual(evalResult.remainingMinutes, 120);
  });

  it('should BLOCK cancellation when shift start is < 2 hours away (e.g. 1 hour 59 minutes)', () => {
    // Current time: 12:01:00 (119 minutes before 14:00)
    const now = new Date(2026, 10, 7, 12, 1, 0);
    const evalResult = evaluateShiftCancellationCutoff(baseShift, now);

    assert.strictEqual(evalResult.allowed, false);
    assert.strictEqual(evalResult.remainingMinutes, 119);
    assert.strictEqual(evalResult.errorCode, 'E-polyfactory-060');
    assert.ok(evalResult.reason?.includes('Khóa hủy (< 2h)'));
  });

  it('should BLOCK cancellation when shift is imminent (30 minutes ahead)', () => {
    // Current time: 13:30:00 (30 minutes before 14:00)
    const now = new Date(2026, 10, 7, 13, 30, 0);
    const evalResult = evaluateShiftCancellationCutoff(baseShift, now);

    assert.strictEqual(evalResult.allowed, false);
    assert.strictEqual(evalResult.errorCode, 'E-polyfactory-060');
  });

  it('should BLOCK cancellation when shift is in the past or currently running', () => {
    // Current time: 14:15:00 (shift started 15 minutes ago)
    const now = new Date(2026, 10, 7, 14, 15, 0);
    const evalResult = evaluateShiftCancellationCutoff(baseShift, now);

    assert.strictEqual(evalResult.allowed, false);
    assert.strictEqual(evalResult.errorCode, 'E-polyfactory-062');
    assert.ok(evalResult.reason?.includes('đã diễn ra hoặc đang trong giờ trực'));
  });

  it('should BLOCK cancellation on mandatory assigned shift regardless of time', () => {
    const assignedShift: ShiftItem = { ...baseShift, isAssigned: true };
    // Current time: 08:00 (6 hours ahead)
    const now = new Date(2026, 10, 7, 8, 0, 0);
    const evalResult = evaluateShiftCancellationCutoff(assignedShift, now);

    assert.strictEqual(evalResult.allowed, false);
    assert.strictEqual(evalResult.errorCode, 'E-polyfactory-061');
    assert.ok(evalResult.reason?.includes('triệu tập bắt buộc'));
  });

  it('should correctly reject optimisticCancelShift with BR-060 error message', () => {
    // Current time is 13:00, 1 hour before 14:00
    const now = new Date(2026, 10, 7, 13, 0, 0);
    assert.throws(
      () => optimisticCancelShift([baseShift], 'test-shift', now),
      /Khóa hủy \(< 2h\)/
    );
  });
});

describe('Shift Domain: 7-Day WeekStrip Date Calculations', () => {
  it('should calculate correct Monday start of week for a Wednesday', () => {
    // 2026-11-04 is Wednesday
    const wednesday = new Date(2026, 10, 4);
    const monday = getStartOfWeek(wednesday);

    assert.strictEqual(monday.getFullYear(), 2026);
    assert.strictEqual(monday.getMonth(), 10); // November (0-indexed)
    assert.strictEqual(monday.getDate(), 2);    // Monday was Nov 2
  });

  it('should calculate correct Monday start of week when given Sunday (edge case: JS day 0)', () => {
    // 2026-11-08 is Sunday
    const sunday = new Date(2026, 10, 8);
    const monday = getStartOfWeek(sunday);

    assert.strictEqual(monday.getFullYear(), 2026);
    assert.strictEqual(monday.getMonth(), 10);
    assert.strictEqual(monday.getDate(), 2, 'Start of week for Sunday Nov 8 must be Monday Nov 2');
  });

  it('should calculate correct Monday start of week when given Monday itself', () => {
    // 2026-11-02 is Monday
    const mondayInput = new Date(2026, 10, 2);
    const mondayOutput = getStartOfWeek(mondayInput);

    assert.strictEqual(mondayOutput.getDate(), 2);
  });

  it('should generate exactly 7 consecutive days starting with T2 and ending with CN', () => {
    const referenceDate = new Date(2026, 10, 5); // Thursday Nov 5
    const week = calculateWeekStripDays(referenceDate);

    assert.strictEqual(week.length, 7);

    const labels = week.map(w => w.dayOfWeekLabel);
    assert.deepStrictEqual(labels, ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);

    const dates = week.map(w => w.dayOfMonth);
    assert.deepStrictEqual(dates, [2, 3, 4, 5, 6, 7, 8]);
  });

  it('should correctly flag isToday for today and false for other 6 days', () => {
    const referenceDate = new Date(2026, 10, 4); // Wednesday Nov 4
    const today = new Date(2026, 10, 4);        // Today is Nov 4

    const week = calculateWeekStripDays(referenceDate, today);
    const todayItems = week.filter(w => w.isToday);

    assert.strictEqual(todayItems.length, 1, 'Only one day should be flagged as isToday');
    assert.strictEqual(todayItems[0].dayOfWeekLabel, 'T4');
    assert.strictEqual(todayItems[0].isoDate, '2026-11-04');
  });

  it('should handle month boundary crossing (e.g. October to November)', () => {
    // Week starting Monday Oct 26, 2026 spans to Sunday Nov 1, 2026
    const refDate = new Date(2026, 9, 28); // Wednesday Oct 28
    const week = calculateWeekStripDays(refDate);

    assert.strictEqual(week[0].isoDate, '2026-10-26');
    assert.strictEqual(week[0].dayOfWeekLabel, 'T2');
    assert.strictEqual(week[5].isoDate, '2026-10-31');
    assert.strictEqual(week[5].dayOfWeekLabel, 'T7');
    assert.strictEqual(week[6].isoDate, '2026-11-01');
    assert.strictEqual(week[6].dayOfWeekLabel, 'CN');
  });

  it('should handle year boundary crossing (e.g. December to January)', () => {
    // Week starting Monday Dec 28, 2026 spans to Sunday Jan 3, 2027
    const refDate = new Date(2026, 11, 30); // Wednesday Dec 30
    const week = calculateWeekStripDays(refDate);

    assert.strictEqual(week[0].isoDate, '2026-12-28');
    assert.strictEqual(week[3].isoDate, '2026-12-31');
    assert.strictEqual(week[4].isoDate, '2027-01-01');
    assert.strictEqual(week[6].isoDate, '2027-01-03');
  });

  it('should handle leap year February 29 (e.g. 2028-02-29)', () => {
    // 2028 is a leap year. Feb 28, 2028 is Monday, Feb 29 is Tuesday
    const refDate = new Date(2028, 1, 29); // Feb 29, 2028
    const week = calculateWeekStripDays(refDate);

    assert.strictEqual(week[0].isoDate, '2028-02-28');
    assert.strictEqual(week[0].dayOfWeekLabel, 'T2');
    assert.strictEqual(week[1].isoDate, '2028-02-29');
    assert.strictEqual(week[1].dayOfWeekLabel, 'T3');
    assert.strictEqual(week[2].isoDate, '2028-03-01');
    assert.strictEqual(week[2].dayOfWeekLabel, 'T4');
  });
});

describe('UI Primitive: CommandMenu Search Filter & Keyboard Navigation', () => {
  const items: CommandItem[] = [
    {
      id: 'cmd-dashboard',
      label: 'Hôm nay & Lịch ca trực',
      category: 'Navigation',
      shortcut: 'G D',
      onSelect: () => {}
    },
    {
      id: 'cmd-projects',
      label: 'Danh sách Dự án',
      category: 'Navigation',
      shortcut: 'G P',
      onSelect: () => {}
    },
    {
      id: 'cmd-register-shift',
      label: 'Đăng ký ca trực tuần này',
      category: 'Action',
      shortcut: '⌘K S',
      onSelect: () => {}
    },
    {
      id: 'cmd-report-bug',
      label: 'Báo cáo lỗi (Report Bug)',
      category: 'Action',
      shortcut: '⌘K B',
      onSelect: () => {}
    },
    {
      id: 'cmd-settings-theme',
      label: 'Cài đặt giao diện (Theme)',
      category: 'Settings',
      shortcut: '⌘K T',
      onSelect: () => {}
    }
  ];

  it('should return all items when query is empty or whitespace only', () => {
    assert.strictEqual(filterCommandItems(items, '').length, 5);
    assert.strictEqual(filterCommandItems(items, '   ').length, 5);
  });

  it('should filter items case-insensitively by label substring', () => {
    const resultsLower = filterCommandItems(items, 'dự án');
    assert.strictEqual(resultsLower.length, 1);
    assert.strictEqual(resultsLower[0].id, 'cmd-projects');

    const resultsUpper = filterCommandItems(items, 'DỰ ÁN');
    assert.strictEqual(resultsUpper.length, 1);
    assert.strictEqual(resultsUpper[0].id, 'cmd-projects');
  });

  it('should filter items by category name', () => {
    const navItems = filterCommandItems(items, 'Navigation');
    assert.strictEqual(navItems.length, 2);

    const actionItems = filterCommandItems(items, 'action');
    assert.strictEqual(actionItems.length, 2);
  });

  it('should filter items by shortcut', () => {
    const shortcutMatch = filterCommandItems(items, 'G D');
    assert.strictEqual(shortcutMatch.length, 1);
    assert.strictEqual(shortcutMatch[0].id, 'cmd-dashboard');

    const cmdKMatches = filterCommandItems(items, '⌘K');
    assert.strictEqual(cmdKMatches.length, 3);
  });

  it('should return empty list when no items match query', () => {
    const results = filterCommandItems(items, 'khong_ton_tai_xyz');
    assert.strictEqual(results.length, 0);
  });

  it('should safely handle special regex characters without throwing', () => {
    assert.doesNotThrow(() => {
      const results = filterCommandItems(items, '(Report');
      assert.strictEqual(results.length, 1);
      assert.strictEqual(results[0].id, 'cmd-report-bug');
    });

    assert.doesNotThrow(() => {
      filterCommandItems(items, '[*+?^${}()|\\');
    });
  });

  it('should navigate down through items and wrap around at end', () => {
    // Total 5 items: index 0 to 4
    assert.strictEqual(navigateCommandIndex(0, 5, 'DOWN', true), 1);
    assert.strictEqual(navigateCommandIndex(3, 5, 'DOWN', true), 4);
    assert.strictEqual(navigateCommandIndex(4, 5, 'DOWN', true), 0, 'Should wrap back to 0');

    // Without wrapping
    assert.strictEqual(navigateCommandIndex(4, 5, 'DOWN', false), 4, 'Should clamp at 4');
  });

  it('should navigate up through items and wrap around at start', () => {
    assert.strictEqual(navigateCommandIndex(3, 5, 'UP', true), 2);
    assert.strictEqual(navigateCommandIndex(1, 5, 'UP', true), 0);
    assert.strictEqual(navigateCommandIndex(0, 5, 'UP', true), 4, 'Should wrap to 4');

    // Without wrapping
    assert.strictEqual(navigateCommandIndex(0, 5, 'UP', false), 0, 'Should clamp at 0');
  });

  it('should return -1 when navigating an empty list', () => {
    assert.strictEqual(navigateCommandIndex(0, 0, 'DOWN'), -1);
    assert.strictEqual(navigateCommandIndex(0, 0, 'UP'), -1);
  });

  it('should execute onSelect callback on selection', () => {
    let selected = false;
    const testItem: CommandItem = {
      id: 'test',
      label: 'Test Item',
      category: 'Action',
      onSelect: () => {
        selected = true;
      }
    };

    testItem.onSelect();
    assert.strictEqual(selected, true);
  });
});

describe('UI Primitive: Notice Banner Dismiss State Logic', () => {
  it('should initialize with isVisible: true and isDismissed: false', () => {
    const notice = createNotice('notice-room-change', 'Phòng trực hôm nay đổi sang P407', 'accent');

    assert.strictEqual(notice.id, 'notice-room-change');
    assert.strictEqual(notice.isVisible, true);
    assert.strictEqual(notice.isDismissed, false);
    assert.strictEqual(notice.variant, 'accent');
  });

  it('should update state to isVisible: false and isDismissed: true on dismiss', () => {
    const notice = createNotice('notice-maintenance', 'Hệ thống bảo trì 23:00', 'warning');
    let callbackFired = false;

    const dismissed = dismissNotice(notice, (id) => {
      callbackFired = true;
      assert.strictEqual(id, 'notice-maintenance');
    });

    assert.strictEqual(dismissed.isVisible, false);
    assert.strictEqual(dismissed.isDismissed, true);
    assert.strictEqual(callbackFired, true);
    assert.strictEqual(dismissed.variant, 'warning', 'Variant must be preserved');
  });

  it('should be idempotent and not trigger callback on already dismissed notice', () => {
    const notice = createNotice('notice-1', 'Notice 1');
    const dismissed = dismissNotice(notice);

    let callbackFired = false;
    const dismissedAgain = dismissNotice(dismissed, () => {
      callbackFired = true;
    });

    assert.strictEqual(dismissedAgain.isVisible, false);
    assert.strictEqual(dismissedAgain.isDismissed, true);
    assert.strictEqual(callbackFired, false, 'Callback should not re-fire');
  });

  it('should isolate dismissals within a notice collection', () => {
    const notices: NoticeState[] = [
      createNotice('n1', 'Thông báo 1'),
      createNotice('n2', 'Thông báo 2'),
      createNotice('n3', 'Thông báo 3')
    ];

    const updated = dismissNoticeById(notices, 'n2');

    assert.strictEqual(updated.find(n => n.id === 'n1')?.isVisible, true);
    assert.strictEqual(updated.find(n => n.id === 'n2')?.isVisible, false);
    assert.strictEqual(updated.find(n => n.id === 'n2')?.isDismissed, true);
    assert.strictEqual(updated.find(n => n.id === 'n3')?.isVisible, true);
  });

  it('should maintain immutability when dismissing notices in collection', () => {
    const notices: NoticeState[] = [createNotice('n1', 'Thông báo 1')];
    const updated = dismissNoticeById(notices, 'n1');

    assert.notStrictEqual(notices, updated);
    assert.strictEqual(notices[0].isVisible, true);
    assert.strictEqual(updated[0].isVisible, false);
  });
});
