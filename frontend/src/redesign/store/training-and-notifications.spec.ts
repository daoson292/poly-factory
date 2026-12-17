import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeUnifiedUnreadCount,
  formatCountdownVi,
  formatDurationMinutesVi,
  getPendingMandatoryBroadcast,
  getTopUnreadPreviewBroadcast,
  isBroadcastRelevantToUser,
  previewDeadlineVnLabel,
} from './training-and-notifications';
import { NotificationItem, UserAccount, WorkshopBroadcast } from './types';

function makeUser(overrides: Partial<UserAccount> = {}): UserAccount {
  return {
    id: 'u-thao',
    fullName: 'Nguyễn Thị Phương Thảo',
    email: 'thao@fpt.edu.vn',
    role: 'MEMBER',
    status: 'ACTIVE',
    positions: ['FRONTEND'],
    teamName: 'Ban Frontend',
    trainingLevel: 3,
    streakWeeks: 4,
    attendanceRate: 95,
    isAvailable: true,
    zaloLinked: true,
    createdAtIso: '2026-12-10T00:00:00.000Z',
    achievements: [],
    ...overrides,
  };
}

function makeBroadcast(overrides: Partial<WorkshopBroadcast> = {}): WorkshopBroadcast {
  return {
    id: 'bc-1',
    kind: 'EVENT',
    title: 'Họp xưởng tuần mới',
    content: 'Mọi người tập trung đúng giờ tại phòng P407.',
    audienceType: 'ALL',
    channels: ['WEB_ZALO_APP'],
    requireAckModal: false,
    createdAt: '17/12/2026 09:00',
    createdAtIso: '2026-12-17T02:00:00.000Z',
    createdBy: 'Đào Sơn',
    acknowledgedByIds: [],
    ...overrides,
  };
}

function makeNotif(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: 'n-1',
    title: 'Đơn xin nghỉ đã duyệt',
    message: 'Trưởng ca đã duyệt đơn nghỉ Ca 1 của bạn.',
    type: 'SYSTEM',
    createdAt: '17/12/2026 09:05',
    isRead: false,
    ...overrides,
  };
}

describe('training-and-notifications helpers', () => {
  it('isBroadcastRelevantToUser matches ALL, TEAM, and USERS audiences accurately', () => {
    const user = makeUser({ id: 'u-thao', teamName: 'Ban Frontend' });

    assert.equal(isBroadcastRelevantToUser(makeBroadcast({ audienceType: 'ALL' }), user), true);
    assert.equal(
      isBroadcastRelevantToUser(makeBroadcast({ audienceType: 'TEAM', targetTeam: 'Ban Frontend' }), user),
      true,
    );
    assert.equal(
      isBroadcastRelevantToUser(makeBroadcast({ audienceType: 'TEAM', targetTeam: 'Ban Backend' }), user),
      false,
    );
    assert.equal(
      isBroadcastRelevantToUser(makeBroadcast({ audienceType: 'USERS', targetUserIds: ['u-thao', 'u-an'] }), user),
      true,
    );
    assert.equal(
      isBroadcastRelevantToUser(makeBroadcast({ audienceType: 'USERS', targetUserIds: ['u-an'] }), user),
      false,
    );
  });

  it('computeUnifiedUnreadCount deduplicates broadcast-linked notifications and ignores irrelevant broadcasts', () => {
    const user = makeUser({ id: 'u-thao', teamName: 'Ban Frontend' });
    const notifications: NotificationItem[] = [
      makeNotif({ id: 'n-personal-unread', isRead: false, broadcastId: undefined }),
      makeNotif({ id: 'n-personal-read', isRead: true, broadcastId: undefined }),
      makeNotif({ id: 'n-bc-linked', isRead: false, broadcastId: 'bc-1' }),
    ];
    const broadcasts: WorkshopBroadcast[] = [
      makeBroadcast({ id: 'bc-1', audienceType: 'ALL', acknowledgedByIds: [] }),
      makeBroadcast({ id: 'bc-2-acked', audienceType: 'ALL', acknowledgedByIds: ['u-thao'] }),
      makeBroadcast({ id: 'bc-3-other-team', audienceType: 'TEAM', targetTeam: 'Ban Backend', acknowledgedByIds: [] }),
    ];

    // 1 personal unread + 1 unacked relevant broadcast (bc-1) = 2 (NOT 3)
    assert.equal(computeUnifiedUnreadCount(notifications, broadcasts, user), 2);
  });

  it('getPendingMandatoryBroadcast returns only unacked requireAckModal broadcasts created at or after user.createdAtIso', () => {
    const user = makeUser({ id: 'u-thao', createdAtIso: '2026-12-15T00:00:00.000Z' });

    const broadcasts: WorkshopBroadcast[] = [
      // Not mandatory -> ignored
      makeBroadcast({
        id: 'bc-normal',
        requireAckModal: false,
        createdAtIso: '2026-12-17T08:00:00.000Z',
        acknowledgedByIds: [],
      }),
      // Already acked -> ignored
      makeBroadcast({
        id: 'bc-acked',
        requireAckModal: true,
        createdAtIso: '2026-12-17T08:00:00.000Z',
        acknowledgedByIds: ['u-thao'],
      }),
      // Created BEFORE user account -> ignored
      makeBroadcast({
        id: 'bc-old',
        requireAckModal: true,
        createdAtIso: '2026-12-14T23:59:59.000Z',
        acknowledgedByIds: [],
      }),
      // Wrong audience -> ignored
      makeBroadcast({
        id: 'bc-other-team',
        audienceType: 'TEAM',
        targetTeam: 'Ban Backend',
        requireAckModal: true,
        createdAtIso: '2026-12-17T08:00:00.000Z',
        acknowledgedByIds: [],
      }),
      // Valid pending mandatory broadcast
      makeBroadcast({
        id: 'bc-urgent-room',
        kind: 'ROOM_CHANGE',
        requireAckModal: true,
        createdAtIso: '2026-12-15T00:00:00.000Z',
        acknowledgedByIds: [],
      }),
    ];

    const pending = getPendingMandatoryBroadcast(broadcasts, user);
    assert.ok(pending);
    assert.equal(pending.id, 'bc-urgent-room');

    // Once acknowledged, returns null
    const afterAck = broadcasts.map((b) =>
      b.id === 'bc-urgent-room' ? { ...b, acknowledgedByIds: ['u-thao'] } : b,
    );
    assert.equal(getPendingMandatoryBroadcast(afterAck, user), null);
  });

  it('getTopUnreadPreviewBroadcast returns top relevant unacked broadcast and total count', () => {
    const user = makeUser({ id: 'u-thao', teamName: 'Ban Frontend' });
    const broadcasts: WorkshopBroadcast[] = [
      makeBroadcast({ id: 'bc-acked', acknowledgedByIds: ['u-thao'] }),
      makeBroadcast({ id: 'bc-top', acknowledgedByIds: [] }),
      makeBroadcast({ id: 'bc-second', acknowledgedByIds: [] }),
      makeBroadcast({ id: 'bc-other', audienceType: 'TEAM', targetTeam: 'Ban Backend', acknowledgedByIds: [] }),
    ];

    const preview = getTopUnreadPreviewBroadcast(broadcasts, user);
    assert.ok(preview);
    assert.equal(preview.current.id, 'bc-top');
    assert.equal(preview.totalUnread, 2);
  });

  it('formatCountdownVi flags urgent <= 24h and computes positive lateMinutes with Vietnamese overdue text', () => {
    const dueIso = '2026-12-26T23:59:59+07:00';
    const dueMs = Date.parse(dueIso);

    // 5 hours before deadline -> not overdue, urgent
    const fiveHoursLeft = formatCountdownVi(dueIso, dueMs - 5 * 60 * 60 * 1000);
    assert.equal(fiveHoursLeft.isOverdue, false);
    assert.equal(fiveHoursLeft.isUrgent, true);
    assert.equal(fiveHoursLeft.lateMinutes, 0);
    assert.match(fiveHoursLeft.text, /Còn/);

    // 36 hours before deadline -> not overdue, not urgent
    const farLeft = formatCountdownVi(dueIso, dueMs - 36 * 60 * 60 * 1000);
    assert.equal(farLeft.isOverdue, false);
    assert.equal(farLeft.isUrgent, false);
    assert.equal(farLeft.lateMinutes, 0);

    // 90 minutes past deadline -> overdue, lateMinutes = 90, Vietnamese "Quá hạn"
    const ninetyMinLate = formatCountdownVi(dueIso, dueMs + 90 * 60 * 1000);
    assert.equal(ninetyMinLate.isOverdue, true);
    assert.equal(ninetyMinLate.lateMinutes, 90);
    assert.match(ninetyMinLate.text, /Quá hạn/);
    assert.match(ninetyMinLate.text, /1 giờ 30 phút/);
  });

  it('formatDurationMinutesVi formats minutes cleanly in Vietnamese', () => {
    assert.equal(formatDurationMinutesVi(0), '0 phút');
    assert.equal(formatDurationMinutesVi(45), '45 phút');
    assert.equal(formatDurationMinutesVi(90), '1 giờ 30 phút');
    assert.equal(formatDurationMinutesVi(25 * 60), '1 ngày 1 giờ');
  });

  it('previewDeadlineVnLabel applies Vietnam +1 free day rule and ends at 23:59', () => {
    assert.equal(previewDeadlineVnLabel('2026-12-18', 7), '26/12/2026 23:59');
    assert.equal(previewDeadlineVnLabel('2026-12-28', 7), '05/01/2027 23:59');
    // ISO timestamp at 01:00+07:00 (previous calendar day in UTC) still uses VN calendar date 18/12
    assert.equal(previewDeadlineVnLabel('2026-12-18T01:00:00+07:00', 7), '26/12/2026 23:59');
  });
});
