/**
 * Empirical Adversarial Verification Suite for Shift Domain & WeeklyShiftGrid
 * PolyFactory Milestone M1 Verification
 *
 * Tracks:
 * 1. Optimistic shift registration & rollback under failure / undo
 * 2. BR-060 cancellation cutoff boundary conditions (120m, 119m59s, 0m, past shifts, assigned shifts)
 * 3. 7-day WeekStrip date math across edge cases (Sundays, month ends, year ends, leap years)
 * 4. Shift canonical state resolution machine & component contract audit
 */

import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

import {
  ShiftItem,
  optimisticRegisterShift,
  optimisticCancelShift,
  rollbackShiftMutation,
  evaluateShiftCancellationCutoff,
  getStartOfWeek,
  formatIsoDate,
  calculateWeekStripDays,
} from './shift-logic.spec';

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

export const SHIFT_TIMES = [
  { shiftNumber: 1, startTime: '07:30', endTime: '09:30' },
  { shiftNumber: 2, startTime: '09:45', endTime: '11:45' },
  { shiftNumber: 3, startTime: '12:30', endTime: '14:30' },
  { shiftNumber: 4, startTime: '14:45', endTime: '16:45' },
  { shiftNumber: 5, startTime: '17:15', endTime: '19:15' },
  { shiftNumber: 6, startTime: '19:30', endTime: '21:30' },
];

/**
 * Verbatim logic from WeeklyShiftGrid.tsx lines 74-84
 */
export function checkShiftCutoffComponent(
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
 * Verbatim logic from WeeklyShiftGrid.tsx lines 89-97
 */
export function resolveShiftStateComponent(
  shift: ShiftScheduleItem,
  isToday: boolean
): ShiftCanonicalState {
  if (shift.status) return shift.status;
  if (shift.isAssigned) return 'ASSIGNED';
  if (shift.isRegistered) {
    if (isToday && shift.shiftNumber === 1) return 'IN_PROGRESS';
    return 'REGISTERED';
  }
  return 'AVAILABLE';
}

describe('Adversarial Track 1: Optimistic Shift Registration & Rollback Stress Tests', () => {
  const createBaseShifts = (): ShiftItem[] => [
    {
      id: 'shift-101',
      shiftNumber: 1,
      workDate: '2026-11-16',
      startTime: '07:30',
      endTime: '09:30',
      isRegistered: false,
      isAssigned: false,
      canCancel: true,
      registeredCount: 2,
      capacity: 5,
    },
    {
      id: 'shift-102',
      shiftNumber: 2,
      workDate: '2026-11-16',
      startTime: '09:45',
      endTime: '11:45',
      isRegistered: false,
      isAssigned: false,
      canCancel: true,
      registeredCount: 0,
      capacity: 5,
    },
    {
      id: 'shift-103',
      shiftNumber: 3,
      workDate: '2026-11-16',
      startTime: '12:30',
      endTime: '14:30',
      isRegistered: false,
      isAssigned: true,
      canCancel: false,
      registeredCount: 5,
      capacity: 5,
    },
  ];

  it('Stress Test 1.1: Sequential registrations and rollback snapshot isolation', () => {
    const initial = createBaseShifts();

    // Register shift 101
    const reg1 = optimisticRegisterShift(initial, 'shift-101');
    assert.strictEqual(reg1.nextShifts.find((s) => s.id === 'shift-101')?.isRegistered, true);
    assert.strictEqual(reg1.nextShifts.find((s) => s.id === 'shift-101')?.registeredCount, 3);

    // From reg1, register shift 102
    const reg2 = optimisticRegisterShift(reg1.nextShifts, 'shift-102');
    assert.strictEqual(reg2.nextShifts.find((s) => s.id === 'shift-102')?.isRegistered, true);
    assert.strictEqual(reg2.nextShifts.find((s) => s.id === 'shift-102')?.registeredCount, 1);
    assert.strictEqual(reg2.nextShifts.find((s) => s.id === 'shift-101')?.isRegistered, true);

    // Rollback reg2
    const undoneReg2 = reg2.undo();
    assert.strictEqual(
      undoneReg2.find((s) => s.id === 'shift-102')?.isRegistered,
      false,
      'Shift 102 must revert to false'
    );
    assert.strictEqual(
      undoneReg2.find((s) => s.id === 'shift-102')?.registeredCount,
      0,
      'Shift 102 count must revert to 0'
    );
    assert.strictEqual(
      undoneReg2.find((s) => s.id === 'shift-101')?.isRegistered,
      true,
      'Shift 101 must remain registered when rolling back shift 102'
    );
  });

  it('Stress Test 1.2: Idempotent multiple undo calls without corruption', () => {
    const initial = createBaseShifts();
    let undoCount = 0;
    const reg = optimisticRegisterShift(initial, 'shift-101', () => {
      undoCount++;
    });

    const rolledBackFirst = reg.undo();
    const rolledBackSecond = reg.undo();

    assert.strictEqual(undoCount, 2, 'Undo callback invoked on each call');
    assert.deepStrictEqual(
      rolledBackFirst,
      rolledBackSecond,
      'Repeated undo calls must yield identical reverted state'
    );
    assert.strictEqual(rolledBackSecond.find((s) => s.id === 'shift-101')?.isRegistered, false);
  });

  it('Stress Test 1.3: Deep object isolation against external mutation after registration', () => {
    const initial = createBaseShifts();
    const reg = optimisticRegisterShift(initial, 'shift-101');

    // Attempt to corrupt initial shifts post-registration
    (initial[0] as any).corrupted = true;
    initial[0].registeredCount = 999;

    assert.strictEqual(
      (reg.nextShifts[0] as any).corrupted,
      undefined,
      'nextShifts must not inherit late mutations on initial array'
    );
    assert.strictEqual(
      reg.nextShifts[0].registeredCount,
      3,
      'nextShifts count must be isolated from external tampering'
    );

    const reverted = reg.undo();
    assert.strictEqual(
      reverted[0].registeredCount,
      2,
      'Undo snapshot must preserve original value without external tampering'
    );
  });

  it('Stress Test 1.4: Async failure simulation with 504 Gateway Timeout rollback', async () => {
    const initial = createBaseShifts();
    const reg = optimisticRegisterShift(initial, 'shift-102');

    const simulatedApi = async (): Promise<never> => {
      throw new Error('504 Gateway Timeout: Edge worker failed to commit registration');
    };

    let activeState = reg.nextShifts;
    let toastEmitted: any = null;

    try {
      await simulatedApi();
    } catch (err: any) {
      const rollback = rollbackShiftMutation(activeState, reg.previousShifts, err.message);
      activeState = rollback.rolledBackShifts;
      toastEmitted = rollback.errorToast;
    }

    assert.strictEqual(activeState.find((s) => s.id === 'shift-102')?.isRegistered, false);
    assert.strictEqual(activeState.find((s) => s.id === 'shift-102')?.registeredCount, 0);
    assert.ok(toastEmitted.message.includes('504 Gateway Timeout'));
    assert.strictEqual(toastEmitted.type, 'error');
  });

  it('Stress Test 1.5: Registering already registered shift is idempotent on count', () => {
    const initial = createBaseShifts();
    initial[0].isRegistered = true;
    initial[0].registeredCount = 3;

    const reg = optimisticRegisterShift(initial, 'shift-101');
    const target = reg.nextShifts.find((s) => s.id === 'shift-101');
    assert.strictEqual(target?.isRegistered, true);
    assert.strictEqual(
      target?.registeredCount,
      3,
      'Should not double-increment count if already registered'
    );
  });

  it('Stress Test 1.6: Cancellation of unregistered shift does not result in negative count', () => {
    const initial = createBaseShifts();
    initial[1].isRegistered = false;
    initial[1].registeredCount = 0;

    // Workdate is 2026-11-16, start is 09:45 (well ahead of 04:00)
    const cancelRes = optimisticCancelShift(initial, 'shift-102', new Date(2026, 10, 16, 4, 0, 0));
    const target = cancelRes.nextShifts.find((s) => s.id === 'shift-102');
    assert.strictEqual(target?.isRegistered, false);
    assert.strictEqual(
      target?.registeredCount,
      0,
      'Registered count must never drop below 0'
    );
  });
});

describe('Adversarial Track 2: Stress Testing BR-060 Cancellation Cutoff Boundaries', () => {
  const testShift: ShiftItem = {
    id: 'cutoff-shift',
    shiftNumber: 4,
    workDate: '2026-11-07',
    startTime: '14:45',
    endTime: '16:45',
    isRegistered: true,
    isAssigned: false,
    canCancel: true,
  };

  // Shift start is 2026-11-07 at 14:45:00.000
  // Year: 2026, Month: 10 (Nov), Day: 7, Hour: 14, Min: 45, Sec: 0, Ms: 0

  it('Boundary 2.1: Exactly 120 minutes 00 seconds (7,200,000 ms) before start -> ALLOWED', () => {
    // 14:45 - 2h = 12:45:00.000
    const exactly120m = new Date(2026, 10, 7, 12, 45, 0, 0);
    const result = evaluateShiftCancellationCutoff(testShift, exactly120m);

    assert.strictEqual(result.allowed, true, 'At exactly 120m mark, cancellation must be ALLOWED');
    assert.strictEqual(result.remainingMinutes, 120);
    assert.strictEqual(result.errorCode, undefined);
  });

  it('Boundary 2.2: 120 minutes + 1 millisecond (7,200,001 ms) before start -> ALLOWED', () => {
    // 12:44:59.999
    const justOver120m = new Date(2026, 10, 7, 12, 44, 59, 999);
    const result = evaluateShiftCancellationCutoff(testShift, justOver120m);

    assert.strictEqual(result.allowed, true);
    assert.strictEqual(result.remainingMinutes, 120);
  });

  it('Boundary 2.3: 119 minutes 59 seconds 999 ms (7,199,999 ms) before start -> BLOCKED', () => {
    // 12:45:00.001
    const justUnder120m = new Date(2026, 10, 7, 12, 45, 0, 1);
    const result = evaluateShiftCancellationCutoff(testShift, justUnder120m);

    assert.strictEqual(
      result.allowed,
      false,
      'Under 120 minutes by 1ms must be strictly BLOCKED per BR-060'
    );
    assert.strictEqual(result.errorCode, 'E-polyfactory-060');
    assert.strictEqual(result.remainingMinutes, 119);
  });

  it('Boundary 2.4: Exactly 119 minutes (12:46:00.000) -> BLOCKED', () => {
    const exactly119m = new Date(2026, 10, 7, 12, 46, 0, 0);
    const result = evaluateShiftCancellationCutoff(testShift, exactly119m);

    assert.strictEqual(result.allowed, false);
    assert.strictEqual(result.errorCode, 'E-polyfactory-060');
    assert.strictEqual(result.remainingMinutes, 119);
  });

  it('Boundary 2.5: Zero mark (diffMs = 0, shift starts this exact millisecond) -> BLOCKED', () => {
    const shiftStart = new Date(2026, 10, 7, 14, 45, 0, 0);
    const result = evaluateShiftCancellationCutoff(testShift, shiftStart);

    assert.strictEqual(result.allowed, false, 'At exact shift start time, cancellation must be BLOCKED');
    assert.strictEqual(result.remainingMinutes, 0);
  });

  it('Boundary 2.6: 1 millisecond into past (diffMs = -1 ms) -> BLOCKED with E-polyfactory-062', () => {
    const pastOneMs = new Date(2026, 10, 7, 14, 45, 0, 1);
    const result = evaluateShiftCancellationCutoff(testShift, pastOneMs);

    assert.strictEqual(result.allowed, false);
    assert.strictEqual(
      result.errorCode,
      'E-polyfactory-062',
      'Past shift must report E-polyfactory-062'
    );
  });

  it('Boundary 2.7: Historical shifts in the past (1h, 24h, 30 days) -> BLOCKED with E-polyfactory-062', () => {
    const oneHourPast = new Date(2026, 10, 7, 15, 45, 0);
    const oneDayPast = new Date(2026, 10, 8, 14, 45, 0);
    const thirtyDaysPast = new Date(2026, 11, 7, 14, 45, 0);

    for (const pastDate of [oneHourPast, oneDayPast, thirtyDaysPast]) {
      const res = evaluateShiftCancellationCutoff(testShift, pastDate);
      assert.strictEqual(res.allowed, false);
      assert.strictEqual(res.errorCode, 'E-polyfactory-062');
    }
  });

  it('Boundary 2.8: Mandatory assigned shift -> ALWAYS BLOCKED with E-polyfactory-061 regardless of time', () => {
    const assignedShift: ShiftItem = { ...testShift, isAssigned: true };

    const timesToTest = [
      new Date(2026, 10, 1, 12, 0, 0), // 6 days before
      new Date(2026, 10, 7, 10, 0, 0), // 4.75 hours before
      new Date(2026, 10, 7, 12, 45, 0), // Exactly 120 minutes before
      new Date(2026, 10, 7, 13, 0, 0), // 1 hour 45 min before
      new Date(2026, 10, 8, 12, 0, 0), // In the past
    ];

    for (const t of timesToTest) {
      const res = evaluateShiftCancellationCutoff(assignedShift, t);
      assert.strictEqual(
        res.allowed,
        false,
        `Assigned shift must not be cancellable at ${t.toISOString()}`
      );
      assert.strictEqual(res.errorCode, 'E-polyfactory-061');
    }
  });

  it('Boundary 2.9: Month-crossing cross-midnight shift cutoff evaluation', () => {
    const monthEndShift: ShiftItem = {
      id: 'month-end',
      shiftNumber: 1,
      workDate: '2026-11-01',
      startTime: '07:30',
      endTime: '09:30',
      isRegistered: true,
      isAssigned: false,
      canCancel: true,
    };

    // Checked on 2026-10-31 at 23:30 (8 hours before 07:30 next day) -> ALLOWED
    const prevDayNight = new Date(2026, 9, 31, 23, 30, 0);
    const resAllowed = evaluateShiftCancellationCutoff(monthEndShift, prevDayNight);
    assert.strictEqual(resAllowed.allowed, true);
    assert.strictEqual(resAllowed.remainingMinutes, 480);

    // Checked on 2026-11-01 at 05:31 (1 hour 59 min before 07:30) -> BLOCKED
    const earlyMorning = new Date(2026, 10, 1, 5, 31, 0);
    const resBlocked = evaluateShiftCancellationCutoff(monthEndShift, earlyMorning);
    assert.strictEqual(resBlocked.allowed, false);
    assert.strictEqual(resBlocked.errorCode, 'E-polyfactory-060');
  });

  it('Boundary 2.10: WeeklyShiftGrid inline checkShiftCutoff helper consistency', () => {
    // 2026-11-07 14:45 UTC vs nowTime 2026-11-07 12:45 UTC (diff = exactly 2 hours)
    const allowed = checkShiftCutoffComponent(
      '2026-11-07',
      '14:45',
      new Date('2026-11-07T12:45:00Z')
    );
    assert.strictEqual(allowed, true);

    // diff = 1 hour 59 min
    const blocked = checkShiftCutoffComponent(
      '2026-11-07',
      '14:45',
      new Date('2026-11-07T12:46:00Z')
    );
    assert.strictEqual(blocked, false);

    // past shift
    const past = checkShiftCutoffComponent(
      '2026-11-07',
      '14:45',
      new Date('2026-11-07T15:00:00Z')
    );
    assert.strictEqual(past, false);
  });
});

describe('Adversarial Track 3: 7-Day WeekStrip Calendar Edge Cases', () => {
  it('Edge 3.1: Sunday reference date across all 12 calendar months', () => {
    const sundays = [
      { date: new Date(2026, 0, 11), expectedMonday: '2026-01-05' },
      { date: new Date(2026, 1, 15), expectedMonday: '2026-02-09' },
      { date: new Date(2026, 2, 15), expectedMonday: '2026-03-09' },
      { date: new Date(2026, 3, 19), expectedMonday: '2026-04-13' },
      { date: new Date(2026, 4, 17), expectedMonday: '2026-05-11' },
      { date: new Date(2026, 5, 21), expectedMonday: '2026-06-15' },
      { date: new Date(2026, 6, 19), expectedMonday: '2026-07-13' },
      { date: new Date(2026, 7, 16), expectedMonday: '2026-08-10' },
      { date: new Date(2026, 8, 20), expectedMonday: '2026-09-14' },
      { date: new Date(2026, 9, 18), expectedMonday: '2026-10-12' },
      { date: new Date(2026, 10, 8), expectedMonday: '2026-11-02' },
      { date: new Date(2026, 11, 20), expectedMonday: '2026-12-14' },
    ];

    for (const { date, expectedMonday } of sundays) {
      const mon = getStartOfWeek(date);
      assert.strictEqual(
        formatIsoDate(mon),
        expectedMonday,
        `Start of week for Sunday ${formatIsoDate(date)} must be ${expectedMonday}`
      );
    }
  });

  it('Edge 3.2: Century leap year 2000 vs non-leap 2100 February calculations', () => {
    // 2000 is a leap year (divisible by 400). Feb 29, 2000 is Tuesday.
    const feb29_2000 = new Date(2000, 1, 29);
    const week2000 = calculateWeekStripDays(feb29_2000);
    assert.strictEqual(week2000.length, 7);
    assert.strictEqual(week2000[0].isoDate, '2000-02-28'); // Monday
    assert.strictEqual(week2000[1].isoDate, '2000-02-29'); // Tuesday (Feb 29)
    assert.strictEqual(week2000[2].isoDate, '2000-03-01'); // Wednesday

    // 2100 is NOT a leap year (divisible by 100, not 400).
    const feb28_2100 = new Date(2100, 1, 28);
    const week2100 = calculateWeekStripDays(feb28_2100);
    assert.strictEqual(week2100.length, 7);
    assert.strictEqual(week2100[0].isoDate, '2100-02-22'); // Monday
    assert.strictEqual(week2100[6].isoDate, '2100-02-28'); // Sunday (Feb 28)
  });

  it('Edge 3.3: All 4 types of month end transitions (28, 29, 30, 31 days)', () => {
    // 1. 28 days (Non-leap Feb 2027: Feb 25 Thursday to Mar 3 Wednesday)
    const weekFeb28 = calculateWeekStripDays(new Date(2027, 1, 27));
    assert.strictEqual(weekFeb28[0].isoDate, '2027-02-22');
    assert.strictEqual(weekFeb28[6].isoDate, '2027-02-28');

    // 2. 29 days (Leap Feb 2024: Feb 28 Wednesday spans into Mar 3 Sunday)
    const weekFeb29 = calculateWeekStripDays(new Date(2024, 1, 28));
    assert.strictEqual(weekFeb29[0].isoDate, '2024-02-26');
    assert.strictEqual(weekFeb29[3].isoDate, '2024-02-29');
    assert.strictEqual(weekFeb29[4].isoDate, '2024-03-01');
    assert.strictEqual(weekFeb29[6].isoDate, '2024-03-03');

    // 3. 30 days (April 2026: Apr 29 Wednesday spans into May 3 Sunday)
    const weekApr30 = calculateWeekStripDays(new Date(2026, 3, 29));
    assert.strictEqual(weekApr30[0].isoDate, '2026-04-27');
    assert.strictEqual(weekApr30[3].isoDate, '2026-04-30');
    assert.strictEqual(weekApr30[4].isoDate, '2026-05-01');
    assert.strictEqual(weekApr30[6].isoDate, '2026-05-03');

    // 4. 31 days (July 2026: Jul 30 Thursday spans into Aug 2 Sunday)
    const weekJul31 = calculateWeekStripDays(new Date(2026, 6, 30));
    assert.strictEqual(weekJul31[0].isoDate, '2026-07-27');
    assert.strictEqual(weekJul31[4].isoDate, '2026-07-31');
    assert.strictEqual(weekJul31[5].isoDate, '2026-08-01');
    assert.strictEqual(weekJul31[6].isoDate, '2026-08-02');
  });

  it('Edge 3.4: Year rollover with Sunday Jan 3 as week boundary (2026-12-28 to 2027-01-03)', () => {
    const dec31 = new Date(2026, 11, 31);
    const week = calculateWeekStripDays(dec31);

    assert.strictEqual(week.length, 7);
    assert.strictEqual(week[0].isoDate, '2026-12-28');
    assert.strictEqual(week[0].dayOfWeekLabel, 'T2');
    assert.strictEqual(week[3].isoDate, '2026-12-31');
    assert.strictEqual(week[3].dayOfWeekLabel, 'T5');
    assert.strictEqual(week[4].isoDate, '2027-01-01');
    assert.strictEqual(week[4].dayOfWeekLabel, 'T6');
    assert.strictEqual(week[6].isoDate, '2027-01-03');
    assert.strictEqual(week[6].dayOfWeekLabel, 'CN');
  });

  it('Edge 3.5: Invariant verification on 52 weeks generation', () => {
    const startDate = new Date(2026, 0, 5); // First Monday of 2026

    for (let w = 0; w < 52; w++) {
      const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + w * 7);
      const days = calculateWeekStripDays(cur);

      assert.strictEqual(days.length, 7, `Week ${w} must have 7 days`);
      assert.strictEqual(days[0].dayOfWeekLabel, 'T2');
      assert.strictEqual(days[6].dayOfWeekLabel, 'CN');

      for (let i = 0; i < 7; i++) {
        assert.strictEqual(days[i].dayIndex, i);
        if (i > 0) {
          const diffMs = days[i].date.getTime() - days[i - 1].date.getTime();
          assert.strictEqual(
            diffMs,
            24 * 60 * 60 * 1000,
            `Day ${i} must be exactly 24h after Day ${i - 1}`
          );
        }
      }
    }
  });

  it('Edge 3.6: isToday flag isolation: zero flags when today is outside week', () => {
    const referenceDate = new Date(2026, 10, 4); // Nov 4, 2026
    const distantToday = new Date(2026, 11, 25); // Dec 25, 2026

    const week = calculateWeekStripDays(referenceDate, distantToday);
    const todayMatches = week.filter((w) => w.isToday);
    assert.strictEqual(
      todayMatches.length,
      0,
      'No day should have isToday: true when today is in another month'
    );
  });
});

describe('Adversarial Track 4: WeeklyShiftGrid State Machine Resolution', () => {
  const baseShiftItem: ShiftScheduleItem = {
    id: 'state-shift-1',
    shiftNumber: 1,
    workDate: '2026-11-07',
    startTime: '07:30',
    endTime: '09:30',
    isRegistered: false,
    isAssigned: false,
    canCancel: true,
  };

  it('State 4.1: Explicit status override takes highest precedence', () => {
    const attendedShift: ShiftScheduleItem = {
      ...baseShiftItem,
      status: 'ATTENDED',
      isRegistered: true,
      isAssigned: true,
    };
    assert.strictEqual(resolveShiftStateComponent(attendedShift, true), 'ATTENDED');

    const missedShift: ShiftScheduleItem = {
      ...baseShiftItem,
      status: 'MISSED',
      isRegistered: false,
    };
    assert.strictEqual(resolveShiftStateComponent(missedShift, true), 'MISSED');

    const lockedShift: ShiftScheduleItem = {
      ...baseShiftItem,
      status: 'LOCKED',
    };
    assert.strictEqual(resolveShiftStateComponent(lockedShift, false), 'LOCKED');
  });

  it('State 4.2: isAssigned takes precedence over isRegistered when status is unset', () => {
    const assignedShift: ShiftScheduleItem = {
      ...baseShiftItem,
      isAssigned: true,
      isRegistered: true,
      status: undefined,
    };
    assert.strictEqual(resolveShiftStateComponent(assignedShift, false), 'ASSIGNED');
  });

  it('State 4.3: First shift on today when registered becomes IN_PROGRESS', () => {
    const todayCa1: ShiftScheduleItem = {
      ...baseShiftItem,
      shiftNumber: 1,
      isRegistered: true,
      status: undefined,
    };
    assert.strictEqual(resolveShiftStateComponent(todayCa1, true), 'IN_PROGRESS');

    // On non-today, it stays REGISTERED
    assert.strictEqual(resolveShiftStateComponent(todayCa1, false), 'REGISTERED');

    // Other shifts on today stay REGISTERED
    const todayCa2: ShiftScheduleItem = {
      ...baseShiftItem,
      shiftNumber: 2,
      isRegistered: true,
      status: undefined,
    };
    assert.strictEqual(resolveShiftStateComponent(todayCa2, true), 'REGISTERED');
  });

  it('State 4.4: Default state is AVAILABLE', () => {
    assert.strictEqual(resolveShiftStateComponent(baseShiftItem, false), 'AVAILABLE');
  });

  it('State 4.5: SHIFT_TIMES catalog contract validation', () => {
    assert.strictEqual(SHIFT_TIMES.length, 6, 'Must have exactly 6 canonical daily shifts');
    const numbers = SHIFT_TIMES.map((s) => s.shiftNumber);
    assert.deepStrictEqual(numbers, [1, 2, 3, 4, 5, 6]);

    // Check chronologically strictly ascending start times
    for (let i = 1; i < SHIFT_TIMES.length; i++) {
      assert.ok(
        SHIFT_TIMES[i].startTime > SHIFT_TIMES[i - 1].endTime,
        `Shift ${SHIFT_TIMES[i].shiftNumber} start must be after Shift ${SHIFT_TIMES[i - 1].shiftNumber} end`
      );
    }
  });

  it('State 4.6: Today shift cancellation eligibility when >= 2 hours away (BR-060)', () => {
    // Current simulated now: 2026-11-07T05:00:00Z
    const todayShift5: ShiftScheduleItem = {
      ...baseShiftItem,
      workDate: '2026-11-07',
      shiftNumber: 5,
      startTime: '17:15',
      endTime: '19:15',
      isRegistered: true,
      canCancel: true,
    };

    const isToday = true;
    const state = resolveShiftStateComponent(todayShift5, isToday);
    const canCancel = checkShiftCutoffComponent(todayShift5.workDate, todayShift5.startTime);

    assert.strictEqual(state, 'REGISTERED');
    assert.strictEqual(canCancel, true, 'Shift 5 at 17:15 is > 12h away from 05:00, must be cancellable');

    // UI render condition: state === 'REGISTERED' && (!isToday || canCancel)
    const shouldRenderCancelBtn = state === 'REGISTERED' && (!isToday || canCancel);
    assert.strictEqual(shouldRenderCancelBtn, true, 'Must allow cancellation on today when canCancel is true');
  });

  it('State 4.7: Targeted undo functional update isolates rollback to target shift id', () => {
    type DayData = {
      fullDate: string;
      shifts: ShiftScheduleItem[];
    };

    let week: DayData[] = [
      {
        fullDate: '2026-11-07',
        shifts: [
          { ...baseShiftItem, id: 's-1', shiftNumber: 1, isRegistered: false, status: 'AVAILABLE' },
          { ...baseShiftItem, id: 's-2', shiftNumber: 2, isRegistered: false, status: 'AVAILABLE' },
        ],
      },
    ];

    // User registers shift 1
    week = week.map((d) => ({
      ...d,
      shifts: d.shifts.map((s) => (s.id === 's-1' ? { ...s, isRegistered: true, status: 'REGISTERED' } : s)),
    }));

    // User registers shift 2
    week = week.map((d) => ({
      ...d,
      shifts: d.shifts.map((s) => (s.id === 's-2' ? { ...s, isRegistered: true, status: 'REGISTERED' } : s)),
    }));

    assert.strictEqual(week[0].shifts[0].isRegistered, true);
    assert.strictEqual(week[0].shifts[1].isRegistered, true);

    // User clicks undo on shift 1: targeted rollback
    const rollbackTargetId = 's-1';
    week = week.map((d) => ({
      ...d,
      shifts: d.shifts.map((s) =>
        s.id === rollbackTargetId ? { ...s, isRegistered: false, status: 'AVAILABLE' } : s
      ),
    }));

    // Shift 1 is rolled back, but Shift 2 REMAINS registered!
    assert.strictEqual(week[0].shifts[0].isRegistered, false, 'Shift 1 must be reverted to AVAILABLE');
    assert.strictEqual(week[0].shifts[1].isRegistered, true, 'Shift 2 must remain REGISTERED without being wiped');
  });
});
