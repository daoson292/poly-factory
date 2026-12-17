import { UserRole } from '@prisma/client';

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export type TrainingTaskSequenceState =
  | 'LOCKED_LEVEL'
  | 'LOCKED_PREVIOUS'
  | 'UNASSIGNED'
  | 'ACTIVE'
  | 'SUBMITTED_PENDING'
  | 'REJECTED'
  | 'APPROVED';

export interface ResolveTaskSequenceStateInput {
  taskLevel: number;
  traineeLevel: number;
  userRole: UserRole;
  priorRequiredTasksApproved: boolean;
  hasAssignment: boolean;
  latestSubmissionStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  hasAnySubmission: boolean;
}

/**
 * Computes a Vietnam (UTC+7) deadline following the workshop rule:
 * assignment calendar day is free (+1 day), plus `durationDays`, ending at 23:59:59+07:00.
 */
export function computeDeadlineVn(assignedAt: Date, durationDays: number): Date {
  const vnDate = new Date(assignedAt.getTime() + VN_OFFSET_MS);
  const year = vnDate.getUTCFullYear();
  const month = vnDate.getUTCMonth();
  const day = vnDate.getUTCDate();
  const safeDuration = Math.max(1, Math.floor(durationDays));
  const dueVnEndUtcMs = Date.UTC(year, month, day + 1 + safeDuration, 23, 59, 59, 0);
  return new Date(dueVnEndUtcMs - VN_OFFSET_MS);
}

/**
 * Extends a deadline by `extendDays` days.
 * If `currentDueAt` is still in the future relative to `now`, shifts it forward by exact `extendDays` days.
 * If `currentDueAt` is missing or already in the past, sets the new deadline to `23:59:59+07:00`
 * on `(todayVn + extendDays)` so the trainee receives the full extension from today.
 */
export function extendDeadlineVn(
  currentDueAt: Date | null | undefined,
  extendDays: number,
  now: Date = new Date(),
): Date {
  const safeDays = Math.max(1, Math.floor(extendDays));
  if (currentDueAt && currentDueAt.getTime() >= now.getTime()) {
    return new Date(currentDueAt.getTime() + safeDays * ONE_DAY_MS);
  }
  const vnNow = new Date(now.getTime() + VN_OFFSET_MS);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth();
  const day = vnNow.getUTCDate();
  const dueVnEndUtcMs = Date.UTC(year, month, day + safeDays, 23, 59, 59, 0);
  return new Date(dueVnEndUtcMs - VN_OFFSET_MS);
}

/**
 * Returns late minutes (>= 0). Any submission even 1ms past dueAt rounds up to at least 1 minute.
 */
export function computeLateMinutes(submittedAt: Date, dueAt?: Date | null): number {
  if (!dueAt) return 0;
  const diffMs = submittedAt.getTime() - dueAt.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / 60000);
}

/**
 * Formats a Date as `DD/MM/YYYY` in Vietnam timezone (UTC+7).
 */
export function formatDateVn(d: Date): string {
  const vn = new Date(d.getTime() + VN_OFFSET_MS);
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  const mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vn.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Formats a Date as `DD/MM/YYYY HH:mm` in Vietnam timezone (UTC+7).
 */
export function formatDateTimeVn(d: Date): string {
  const vn = new Date(d.getTime() + VN_OFFSET_MS);
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const min = String(vn.getUTCMinutes()).padStart(2, '0');
  return `${formatDateVn(d)} ${hh}:${min}`;
}

/**
 * Checks whether all required tasks preceding `targetTaskId` in `orderedLevelTasks`
 * have been APPROVED (optional tasks with `isRequired: false` never block later tasks).
 */
export function arePriorRequiredTasksApproved(
  orderedLevelTasks: ReadonlyArray<{ id: string; isRequired: boolean }>,
  targetTaskId: string,
  approvedTaskIds: ReadonlySet<string>,
): boolean {
  for (const task of orderedLevelTasks) {
    if (task.id === targetTaskId) {
      return true;
    }
    if (task.isRequired && !approvedTaskIds.has(task.id)) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves the sequential state of a Training task for a user.
 */
export function resolveTaskSequenceState(input: ResolveTaskSequenceStateInput): TrainingTaskSequenceState {
  if (input.userRole === 'TRAINEE') {
    if (input.taskLevel > input.traineeLevel) {
      return 'LOCKED_LEVEL';
    }
    if (!input.priorRequiredTasksApproved) {
      return 'LOCKED_PREVIOUS';
    }
    if (!input.hasAssignment && !input.hasAnySubmission) {
      return 'UNASSIGNED';
    }
  }

  if (input.latestSubmissionStatus === 'APPROVED') {
    return 'APPROVED';
  }
  if (input.latestSubmissionStatus === 'PENDING') {
    return 'SUBMITTED_PENDING';
  }
  if (input.latestSubmissionStatus === 'REJECTED') {
    return 'REJECTED';
  }

  return 'ACTIVE';
}
