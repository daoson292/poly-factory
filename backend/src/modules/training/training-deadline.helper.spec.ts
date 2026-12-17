import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  arePriorRequiredTasksApproved,
  computeDeadlineVn,
  computeLateMinutes,
  extendDeadlineVn,
  formatDateTimeVn,
  resolveTaskSequenceState,
} from './training-deadline.helper';

describe('training-deadline.helper', () => {
  describe('computeDeadlineVn', () => {
    it('adds 1 free day + durationDays and sets 23:59:59+07:00', () => {
      const assignedAt = new Date('2026-12-18T10:00:00+07:00');
      const dueAt = computeDeadlineVn(assignedAt, 7);
      const expected = new Date('2026-12-26T23:59:59+07:00');
      assert.equal(dueAt.toISOString(), expected.toISOString());
    });

    it('handles UTC midnight boundary (01:00+07:00 is previous calendar day in UTC)', () => {
      const assignedAt = new Date('2026-12-18T01:00:00+07:00'); // 2026-12-17T18:00:00Z
      const dueAt = computeDeadlineVn(assignedAt, 7);
      const expected = new Date('2026-12-26T23:59:59+07:00');
      assert.equal(dueAt.toISOString(), expected.toISOString());
    });

    it('handles month and year rollovers accurately in UTC+7', () => {
      const assignedAt = new Date('2026-12-29T23:30:00+07:00');
      const dueAt = computeDeadlineVn(assignedAt, 5);
      // 29 + 1 (free) + 5 = Jan 4, 2027 23:59:59+07:00
      const expected = new Date('2027-01-04T23:59:59+07:00');
      assert.equal(dueAt.toISOString(), expected.toISOString());
    });

    it('clamps non-positive durationDays to at least 1 day', () => {
      const assignedAt = new Date('2026-12-18T09:00:00+07:00');
      const dueAt = computeDeadlineVn(assignedAt, 0);
      const expected = new Date('2026-12-20T23:59:59+07:00');
      assert.equal(dueAt.toISOString(), expected.toISOString());
    });
  });

  describe('computeLateMinutes', () => {
    it('returns 0 when dueAt is null or undefined', () => {
      assert.equal(computeLateMinutes(new Date('2026-12-27T00:00:00+07:00'), null), 0);
      assert.equal(computeLateMinutes(new Date('2026-12-27T00:00:00+07:00'), undefined), 0);
    });

    it('returns 0 when submitted before or exactly at dueAt', () => {
      const dueAt = new Date('2026-12-26T23:59:59+07:00');
      assert.equal(computeLateMinutes(new Date('2026-12-26T12:00:00+07:00'), dueAt), 0);
      assert.equal(computeLateMinutes(new Date('2026-12-26T23:59:59+07:00'), dueAt), 0);
    });

    it('rounds up 1 second late to 1 minute', () => {
      const dueAt = new Date('2026-12-26T23:59:59+07:00');
      const submittedAt = new Date(dueAt.getTime() + 1000);
      assert.equal(computeLateMinutes(submittedAt, dueAt), 1);
    });

    it('returns 90 for 90 minutes late', () => {
      const dueAt = new Date('2026-12-26T23:59:59+07:00');
      const submittedAt = new Date(dueAt.getTime() + 90 * 60 * 1000);
      assert.equal(computeLateMinutes(submittedAt, dueAt), 90);
    });
  });

  describe('extendDeadlineVn', () => {
    it('shifts a future dueAt forward by exact extendDays', () => {
      const now = new Date('2026-12-20T10:00:00+07:00');
      const currentDueAt = new Date('2026-12-26T23:59:59+07:00');
      const extended = extendDeadlineVn(currentDueAt, 2, now);
      assert.equal(extended.toISOString(), new Date('2026-12-28T23:59:59+07:00').toISOString());
    });

    it('extends from today (UTC+7) when current dueAt is already in the past', () => {
      const now = new Date('2026-12-28T01:30:00+07:00');
      const pastDueAt = new Date('2026-12-20T23:59:59+07:00');
      const extended = extendDeadlineVn(pastDueAt, 2, now);
      // Today VN is 2026-12-28, +2 days => 2026-12-30T23:59:59+07:00
      assert.equal(extended.toISOString(), new Date('2026-12-30T23:59:59+07:00').toISOString());
    });
  });

  describe('formatDateTimeVn', () => {
    it('formats timestamp in UTC+7 regardless of host timezone', () => {
      const d = new Date('2026-12-26T16:59:59.000Z'); // 23:59:59+07:00
      assert.equal(formatDateTimeVn(d), '26/12/2026 23:59');
    });
  });

  describe('arePriorRequiredTasksApproved & resolveTaskSequenceState', () => {
    it('optional (isRequired: false) prior task does NOT block subsequent required task', () => {
      const orderedTasks = [
        { id: 't-opt', isRequired: false },
        { id: 't-req', isRequired: true },
      ];
      const approvedIds = new Set<string>(); // t-opt is NOT approved

      const priorOk = arePriorRequiredTasksApproved(orderedTasks, 't-req', approvedIds);
      assert.equal(priorOk, true);

      const state = resolveTaskSequenceState({
        taskLevel: 1,
        traineeLevel: 1,
        userRole: 'TRAINEE',
        priorRequiredTasksApproved: priorOk,
        hasAssignment: true,
        latestSubmissionStatus: null,
        hasAnySubmission: false,
      });
      assert.equal(state, 'ACTIVE');
    });

    it('unapproved required prior task blocks subsequent task with LOCKED_PREVIOUS', () => {
      const orderedTasks = [
        { id: 't-1', isRequired: true },
        { id: 't-2', isRequired: true },
      ];
      const approvedIds = new Set<string>();

      const priorOk = arePriorRequiredTasksApproved(orderedTasks, 't-2', approvedIds);
      assert.equal(priorOk, false);

      const state = resolveTaskSequenceState({
        taskLevel: 1,
        traineeLevel: 1,
        userRole: 'TRAINEE',
        priorRequiredTasksApproved: priorOk,
        hasAssignment: true,
        latestSubmissionStatus: null,
        hasAnySubmission: false,
      });
      assert.equal(state, 'LOCKED_PREVIOUS');
    });

    it('returns LOCKED_LEVEL when taskLevel > traineeLevel for TRAINEE', () => {
      const state = resolveTaskSequenceState({
        taskLevel: 2,
        traineeLevel: 1,
        userRole: 'TRAINEE',
        priorRequiredTasksApproved: true,
        hasAssignment: true,
        latestSubmissionStatus: null,
        hasAnySubmission: false,
      });
      assert.equal(state, 'LOCKED_LEVEL');
    });

    it('returns UNASSIGNED when no assignment and no prior submission', () => {
      const state = resolveTaskSequenceState({
        taskLevel: 1,
        traineeLevel: 1,
        userRole: 'TRAINEE',
        priorRequiredTasksApproved: true,
        hasAssignment: false,
        latestSubmissionStatus: null,
        hasAnySubmission: false,
      });
      assert.equal(state, 'UNASSIGNED');
    });

    it('exempts pre-existing submissions from UNASSIGNED when assignment is missing', () => {
      assert.equal(
        resolveTaskSequenceState({
          taskLevel: 1,
          traineeLevel: 1,
          userRole: 'TRAINEE',
          priorRequiredTasksApproved: true,
          hasAssignment: false,
          latestSubmissionStatus: 'PENDING',
          hasAnySubmission: true,
        }),
        'SUBMITTED_PENDING',
      );

      assert.equal(
        resolveTaskSequenceState({
          taskLevel: 1,
          traineeLevel: 1,
          userRole: 'TRAINEE',
          priorRequiredTasksApproved: true,
          hasAssignment: false,
          latestSubmissionStatus: 'REJECTED',
          hasAnySubmission: true,
        }),
        'REJECTED',
      );

      assert.equal(
        resolveTaskSequenceState({
          taskLevel: 1,
          traineeLevel: 1,
          userRole: 'TRAINEE',
          priorRequiredTasksApproved: true,
          hasAssignment: false,
          latestSubmissionStatus: 'APPROVED',
          hasAnySubmission: true,
        }),
        'APPROVED',
      );
    });

    it('does not level-lock or unassign non-TRAINEE roles', () => {
      assert.equal(
        resolveTaskSequenceState({
          taskLevel: 3,
          traineeLevel: 1,
          userRole: 'TEAM_LEAD',
          priorRequiredTasksApproved: false,
          hasAssignment: false,
          latestSubmissionStatus: null,
          hasAnySubmission: false,
        }),
        'ACTIVE',
      );
    });
  });
});
