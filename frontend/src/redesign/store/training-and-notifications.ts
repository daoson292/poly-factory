import { NotificationItem, UserAccount, WorkshopBroadcast } from './types';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const URGENT_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export function isBroadcastRelevantToUser(bc: WorkshopBroadcast, user: UserAccount): boolean {
  if (bc.audienceType === 'ALL') return true;
  if (bc.audienceType === 'TEAM') {
    return Boolean(bc.targetTeam && bc.targetTeam === user.teamName);
  }
  if (bc.audienceType === 'USERS') {
    return Boolean(bc.targetUserIds && bc.targetUserIds.includes(user.id));
  }
  return false;
}

export function computeUnifiedUnreadCount(
  notifications: NotificationItem[],
  broadcasts: WorkshopBroadcast[],
  user: UserAccount,
): number {
  const personalUnread = notifications.filter((n) => !n.isRead && !n.broadcastId).length;
  const unackedBroadcasts = broadcasts.filter(
    (bc) => isBroadcastRelevantToUser(bc, user) && !bc.acknowledgedByIds.includes(user.id),
  ).length;
  return personalUnread + unackedBroadcasts;
}

export function getPendingMandatoryBroadcast(
  broadcasts: WorkshopBroadcast[],
  user: UserAccount,
): WorkshopBroadcast | null {
  const userCreatedMs = user.createdAtIso ? Date.parse(user.createdAtIso) : NaN;
  const hasUserCreated = !Number.isNaN(userCreatedMs);

  for (const bc of broadcasts) {
    if (bc.requireAckModal !== true) continue;
    if (!isBroadcastRelevantToUser(bc, user)) continue;
    if (bc.acknowledgedByIds.includes(user.id)) continue;

    if (hasUserCreated) {
      if (!bc.createdAtIso) continue;
      const bcCreatedMs = Date.parse(bc.createdAtIso);
      if (Number.isNaN(bcCreatedMs) || bcCreatedMs < userCreatedMs) continue;
    }

    return bc;
  }

  return null;
}

export function getTopUnreadPreviewBroadcast(
  broadcasts: WorkshopBroadcast[],
  user: UserAccount,
): { current: WorkshopBroadcast; totalUnread: number } | null {
  const unacked = broadcasts.filter(
    (bc) => isBroadcastRelevantToUser(bc, user) && !bc.acknowledgedByIds.includes(user.id),
  );
  if (unacked.length === 0) return null;
  return {
    current: unacked[0],
    totalUnread: unacked.length,
  };
}

export function formatDurationMinutesVi(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total === 0) return '0 phút';

  const days = Math.floor(total / (24 * 60));
  const hours = Math.floor((total % (24 * 60)) / 60);
  const mins = total % 60;

  if (days > 0) {
    if (hours > 0) return `${days} ngày ${hours} giờ`;
    if (mins > 0) return `${days} ngày ${mins} phút`;
    return `${days} ngày`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`;
  }
  return `${mins} phút`;
}

export function formatCountdownVi(
  dueAtIso: string,
  nowMs: number,
): { isOverdue: boolean; isUrgent: boolean; text: string; lateMinutes: number } {
  const dueMs = Date.parse(dueAtIso);
  if (Number.isNaN(dueMs)) {
    return {
      isOverdue: false,
      isUrgent: false,
      text: 'Chưa xác định hạn',
      lateMinutes: 0,
    };
  }

  const diffMs = dueMs - nowMs;
  if (diffMs < 0) {
    const overdueMs = Math.abs(diffMs);
    const lateMinutes = Math.max(1, Math.ceil(overdueMs / 60000));
    const totalSec = Math.floor(overdueMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);

    let text: string;
    if (days > 0) {
      text = `Quá hạn ${days} ngày ${hours} giờ ${mins} phút`;
    } else if (hours > 0) {
      text = mins > 0 ? `Quá hạn ${hours} giờ ${mins} phút` : `Quá hạn ${hours} giờ`;
    } else {
      text = `Quá hạn ${Math.max(1, lateMinutes)} phút`;
    }

    return {
      isOverdue: true,
      isUrgent: true,
      text,
      lateMinutes,
    };
  }

  const isUrgent = diffMs <= URGENT_THRESHOLD_MS;
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  let text: string;
  if (days > 0) {
    text = `Còn ${days} ngày ${hours} giờ ${mins} phút`;
  } else if (hours > 0) {
    text = `Còn ${hours} giờ ${mins} phút ${secs} giây`;
  } else if (mins > 0) {
    text = `Còn ${mins} phút ${secs} giây`;
  } else {
    text = `Còn ${secs} giây`;
  }

  return {
    isOverdue: false,
    isUrgent,
    text,
    lateMinutes: 0,
  };
}

export function previewDeadlineVnLabel(assignedDateStr: string, durationDays: number): string {
  const safeDays = Math.max(1, Math.floor(Number(durationDays) || 1));
  const plainDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(assignedDateStr.trim());

  let year: number;
  let month: number;
  let day: number;

  if (plainDateMatch) {
    year = Number(plainDateMatch[1]);
    month = Number(plainDateMatch[2]);
    day = Number(plainDateMatch[3]);
  } else {
    const parsedMs = Date.parse(assignedDateStr);
    const vnDate = new Date((Number.isNaN(parsedMs) ? Date.now() : parsedMs) + VN_OFFSET_MS);
    year = vnDate.getUTCFullYear();
    month = vnDate.getUTCMonth() + 1;
    day = vnDate.getUTCDate();
  }

  // Free assignment day (+1) + durationDays, ending at 23:59 VN time
  const dueVn = new Date(Date.UTC(year, month - 1, day + 1 + safeDays));
  const dd = String(dueVn.getUTCDate()).padStart(2, '0');
  const mm = String(dueVn.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = dueVn.getUTCFullYear();
  return `${dd}/${mm}/${yyyy} 23:59`;
}
