import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { RequestUser } from '../../common/decorators/auth.decorators';
import { AnnouncementsService } from './announcements.module';
import { RoomsService } from '../rooms/rooms.module';

function makeUser(overrides: Partial<RequestUser> = {}): RequestUser {
  return {
    id: 'u-lead',
    email: 'lead@fpt.edu.vn',
    fullName: 'Nguyen Truong Ca',
    role: 'TEAM_LEAD',
    status: 'ACTIVE',
    positions: ['BACKEND'],
    teamName: 'Ban Backend',
    githubUsername: 'lead-dev',
    trainingLevel: 3,
    tokenVersion: 0,
    ...overrides,
  };
}

function createMocks(options?: {
  permissions?: Record<string, boolean>;
  activeUsers?: Array<{
    id: string;
    fullName: string;
    email: string;
    teamName: string;
    emailAlertEnabled: boolean;
  }>;
}) {
  const calls = {
    broadcastCreate: [] as any[],
    broadcastFindMany: [] as any[],
    broadcastAckUpsert: [] as any[],
    broadcastAckFindUnique: [] as any[],
    broadcastAckCreate: [] as any[],
    broadcastAckDelete: [] as any[],
    broadcastAckCreateMany: [] as any[],
    notificationCreateMany: [] as any[],
    notificationUpdateMany: [] as any[],
    notificationFindMany: [] as any[],
    roomUpsert: [] as any[],
    emitToAll: [] as Array<{ event: string; payload: any }>,
    emitToUsers: [] as Array<{ userIds: string[]; event: string; payload: any }>,
    auditLogs: [] as any[],
  };

  const activeUsers = options?.activeUsers ?? [
    {
      id: 'u-lead',
      fullName: 'Nguyen Truong Ca',
      email: 'lead@fpt.edu.vn',
      teamName: 'Ban Backend',
      emailAlertEnabled: true,
    },
    {
      id: 'u-mem1',
      fullName: 'Tran Thanh Vien',
      email: 'mem1@fpt.edu.vn',
      teamName: 'Ban Backend',
      emailAlertEnabled: true,
    },
    {
      id: 'u-mem2',
      fullName: 'Le Frontend',
      email: 'mem2@fpt.edu.vn',
      teamName: 'Ban Frontend',
      emailAlertEnabled: false,
    },
  ];

  const createdAt = new Date('2026-12-17T08:00:00.000Z');

  const prisma: any = {
    workshopBroadcast: {
      create: async (args: any) => {
        calls.broadcastCreate.push(args);
        return {
          id: 'bc-101',
          kind: args.data.kind,
          title: args.data.title,
          content: args.data.content,
          audienceType: args.data.audienceType,
          targetTeam: args.data.targetTeam ?? null,
          targetUserIds: args.data.targetUserIds ?? [],
          eventTimeOrDue: args.data.eventTimeOrDue ?? null,
          location: args.data.location ?? null,
          sendEmail: Boolean(args.data.sendEmail),
          requireAckModal: Boolean(args.data.requireAckModal),
          createdById: args.data.createdById,
          createdBy: { fullName: 'Nguyen Truong Ca' },
          createdAt,
          acks: [{ userId: args.data.createdById }],
        };
      },
      findMany: async (args: any) => {
        calls.broadcastFindMany.push(args);
        return [];
      },
    },
    user: {
      findMany: async () => activeUsers,
    },
    broadcastAck: {
      upsert: async (args: any) => {
        calls.broadcastAckUpsert.push(args);
        return { id: 'ack-1', ...args.create };
      },
      findUnique: async (args: any) => {
        calls.broadcastAckFindUnique.push(args);
        return null;
      },
      create: async (args: any) => {
        calls.broadcastAckCreate.push(args);
        return { id: 'ack-1', ...args.data };
      },
      delete: async (args: any) => {
        calls.broadcastAckDelete.push(args);
        return { id: args.where.id };
      },
      createMany: async (args: any) => {
        calls.broadcastAckCreateMany.push(args);
        return { count: args.data.length };
      },
    },
    notification: {
      createMany: async (args: any) => {
        calls.notificationCreateMany.push(args);
        return { count: args.data.length };
      },
      updateMany: async (args: any) => {
        calls.notificationUpdateMany.push(args);
        return { count: 1 };
      },
      findMany: async (args: any) => {
        calls.notificationFindMany.push(args);
        return [];
      },
    },
    roomState: {
      upsert: async (args: any) => {
        calls.roomUpsert.push(args);
        return {
          roomCode: 'P407',
          status: args.update.status,
          note: args.update.note || 'Bao tri may lanh',
          temporaryRoom: args.update.temporaryRoom,
          revertAt: args.update.revertAt,
          updatedById: args.update.updatedById,
          updatedBy: { fullName: 'Nguyen Truong Ca' },
          updatedAt: createdAt,
        };
      },
    },
  };

  const perms = options?.permissions ?? {
    'room.status.update': true,
    'schedule.assign': true,
    'project.view.private': true,
    'testing.run.execute': true,
    'testing.bug.report': true,
  };

  const auditService: any = {
    hasPermission: async (_role: string, node: string) => Boolean(perms[node]),
    log: async (...args: any[]) => {
      calls.auditLogs.push(args);
    },
  };

  const realtime: any = {
    emitToAll: (event: string, payload: any) => {
      calls.emitToAll.push({ event, payload });
    },
    emitToUsers: (userIds: string[], event: string, payload: any) => {
      calls.emitToUsers.push({ userIds, event, payload });
    },
  };

  const mailService: any = {
    sendSelectiveAlert: async () => {},
  };

  return { prisma, auditService, realtime, mailService, calls, createdAt };
}

describe('AnnouncementsService — unified notifications & 3-tier broadcast sync', () => {
  it('createBroadcast with kind ROOM_CHANGE defaults requireAckModal=true and links broadcastId in notification.createMany & WS payloads', async () => {
    const { prisma, auditService, realtime, mailService, calls, createdAt } = createMocks();
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const leader = makeUser();

    const result = await service.createBroadcast(leader, {
      kind: 'ROOM_CHANGE',
      title: 'Doi phong P407 sang P409',
      content: 'Phong P407 bao tri dien, toan xuong di chuyen sang P409.',
      audienceType: 'ALL',
    });

    assert.equal(calls.broadcastCreate.length, 1);
    assert.equal(calls.broadcastCreate[0].data.requireAckModal, true);

    assert.equal(calls.notificationCreateMany.length, 1);
    const createdNotifs = calls.notificationCreateMany[0].data;
    assert.equal(createdNotifs.length, 3);
    for (const row of createdNotifs) {
      assert.equal(row.broadcastId, 'bc-101');
    }

    assert.equal(result.requireAckModal, true);
    assert.equal(result.createdAtIso, createdAt.toISOString());
    assert.equal(result.eligibleCount, 3);
    assert.deepEqual(result.unackedUserNames, ['Tran Thanh Vien', 'Le Frontend']);

    const bcEvent = calls.emitToAll.find((e) => e.event === 'broadcast:new');
    assert.ok(bcEvent);
    assert.equal(bcEvent.payload.requireAckModal, true);
    assert.equal(bcEvent.payload.createdAtIso, createdAt.toISOString());
    assert.equal(bcEvent.payload.eligibleCount, 3);
    assert.equal(bcEvent.payload.unackedUserNames, undefined);

    const notifEvent = calls.emitToUsers.find((e) => e.event === 'notification:new');
    assert.ok(notifEvent);
    assert.equal(notifEvent.payload.broadcastId, 'bc-101');
  });

  it('createBroadcast respects explicit requireAckModal flag and defaults false for non-ROOM_CHANGE', async () => {
    const { prisma, auditService, realtime, mailService, calls } = createMocks();
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const leader = makeUser();

    const eventRes = await service.createBroadcast(leader, {
      kind: 'EVENT',
      title: 'Hop xuong thu 6',
      content: 'Hop tong ket sprint tai P407 luc 16h.',
      audienceType: 'ALL',
    });
    assert.equal(calls.broadcastCreate[0].data.requireAckModal, false);
    assert.equal(eventRes.requireAckModal, false);

    const forcedModalRes = await service.createBroadcast(leader, {
      kind: 'REMINDER',
      title: 'Khan: nop bao cao',
      content: 'Nop bao cao truoc 18h hom nay.',
      audienceType: 'ALL',
      requireAckModal: true,
    });
    assert.equal(calls.broadcastCreate[1].data.requireAckModal, true);
    assert.equal(forcedModalRes.requireAckModal, true);

    const optOutRoomRes = await service.createBroadcast(leader, {
      kind: 'ROOM_CHANGE',
      title: 'Thong bao nhe ve phong',
      content: 'Chi luu y nho, khong can bat modal.',
      audienceType: 'ALL',
      requireAckModal: false,
    });
    assert.equal(calls.broadcastCreate[2].data.requireAckModal, false);
    assert.equal(optOutRoomRes.requireAckModal, false);
  });

  it('listBroadcasts exposes requireAckModal, createdAtIso, eligibleCount and restricts unackedUserNames to leaders', async () => {
    const createdAt = new Date('2026-12-17T09:30:00.000Z');
    const mockBroadcasts = [
      {
        id: 'bc-team',
        kind: 'TASK',
        title: 'Review PR Backend',
        content: 'Moi nguoi review PR trong ngay.',
        audienceType: 'TEAM',
        targetTeam: 'Ban Backend',
        targetUserIds: [],
        eventTimeOrDue: null,
        location: null,
        sendEmail: false,
        requireAckModal: true,
        createdById: 'u-lead',
        createdBy: { fullName: 'Nguyen Truong Ca' },
        createdAt,
        acks: [{ userId: 'u-lead' }],
      },
    ];

    // Leader caller
    const leaderMocks = createMocks({
      permissions: { 'room.status.update': false, 'schedule.assign': true },
    });
    leaderMocks.prisma.workshopBroadcast.findMany = async () => mockBroadcasts;
    const leaderService = new AnnouncementsService(
      leaderMocks.prisma,
      leaderMocks.auditService,
      leaderMocks.realtime,
      leaderMocks.mailService,
    );
    const leaderList = await leaderService.listBroadcasts(makeUser(), {});
    assert.equal(leaderList.length, 1);
    assert.equal(leaderList[0].requireAckModal, true);
    assert.equal(leaderList[0].createdAtIso, createdAt.toISOString());
    assert.equal(leaderList[0].eligibleCount, 2);
    assert.deepEqual(leaderList[0].unackedUserNames, ['Tran Thanh Vien']);

    // Member caller (no room.status.update / schedule.assign)
    const memberMocks = createMocks({
      permissions: { 'room.status.update': false, 'schedule.assign': false },
    });
    memberMocks.prisma.workshopBroadcast.findMany = async () => mockBroadcasts;
    const memberService = new AnnouncementsService(
      memberMocks.prisma,
      memberMocks.auditService,
      memberMocks.realtime,
      memberMocks.mailService,
    );
    const memberList = await memberService.listBroadcasts(
      makeUser({ id: 'u-mem1', role: 'MEMBER' }),
      {},
    );
    assert.equal(memberList.length, 1);
    assert.equal(memberList[0].eligibleCount, 2);
    assert.equal(memberList[0].unackedUserNames, undefined);
    assert.equal(memberList[0].targetUserNames, undefined);
  });

  it('listBroadcasts & createBroadcast resolve targetUserNames when audienceType is USERS', async () => {
    const createdAt = new Date('2026-12-17T10:00:00.000Z');
    const mockBroadcasts = [
      {
        id: 'bc-users',
        kind: 'TASK',
        title: 'Hoan thien module bao cao',
        content: 'Hai ban phoi hop fix bug trong hom nay.',
        audienceType: 'USERS',
        targetTeam: null,
        targetUserIds: ['u-mem2', 'u-mem1', 'u-missing'],
        eventTimeOrDue: null,
        location: null,
        sendEmail: false,
        requireAckModal: false,
        createdById: 'u-lead',
        createdBy: { fullName: 'Nguyen Truong Ca' },
        createdAt,
        acks: [{ userId: 'u-lead' }],
      },
    ];

    const memberMocks = createMocks({
      permissions: { 'room.status.update': false, 'schedule.assign': false },
    });
    memberMocks.prisma.workshopBroadcast.findMany = async () => mockBroadcasts;
    const memberService = new AnnouncementsService(
      memberMocks.prisma,
      memberMocks.auditService,
      memberMocks.realtime,
      memberMocks.mailService,
    );
    const list = await memberService.listBroadcasts(makeUser({ id: 'u-mem1', role: 'MEMBER' }), {});
    assert.equal(list.length, 1);
    assert.deepEqual(list[0].targetUserNames, ['Le Frontend', 'Tran Thanh Vien']);

    const leaderMocks = createMocks();
    const leaderService = new AnnouncementsService(
      leaderMocks.prisma,
      leaderMocks.auditService,
      leaderMocks.realtime,
      leaderMocks.mailService,
    );
    const created = await leaderService.createBroadcast(makeUser(), {
      kind: 'TASK',
      title: 'Kiem tra tich hop',
      content: 'Thuc hien kiem tra tich hop truoc 17h.',
      audienceType: 'USERS',
      targetUserIds: ['u-mem1', 'u-mem2'],
    });
    assert.deepEqual(created.targetUserNames, ['Tran Thanh Vien', 'Le Frontend']);
    const bcEvent = leaderMocks.calls.emitToAll.find((e) => e.event === 'broadcast:new');
    assert.ok(bcEvent);
    assert.deepEqual(bcEvent.payload.targetUserNames, ['Tran Thanh Vien', 'Le Frontend']);
  });

  it('listNotifications exposes broadcastId on linked notifications and undefined on personal ones', async () => {
    const { prisma, auditService, realtime, mailService, createdAt } = createMocks();
    prisma.notification.findMany = async () => [
      {
        id: 'n-1',
        userId: 'u-mem1',
        broadcastId: 'bc-101',
        title: 'Doi phong',
        message: 'Chuyen sang P409',
        type: 'URGENT',
        route: '/announcements',
        isRead: false,
        createdAt,
      },
      {
        id: 'n-2',
        userId: 'u-mem1',
        broadcastId: null,
        title: 'Duoc giao bai',
        message: 'Bai 1 Lv1',
        type: 'SYSTEM',
        route: '/training',
        isRead: false,
        createdAt,
      },
    ];
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const list = await service.listNotifications(makeUser({ id: 'u-mem1', role: 'MEMBER' }));
    assert.equal(list.length, 2);
    assert.equal(list[0].broadcastId, 'bc-101');
    assert.equal(list[1].broadcastId, undefined);
  });

  it('toggleAck transitioning to acked=true marks matching Notification (userId + broadcastId) as isRead=true', async () => {
    const { prisma, auditService, realtime, mailService, calls } = createMocks();
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const member = makeUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.toggleAck(member, 'bc-101');
    assert.deepEqual(res, { broadcastId: 'bc-101', acked: true });
    assert.equal(calls.notificationUpdateMany.length, 1);
    assert.deepEqual(calls.notificationUpdateMany[0], {
      where: { userId: 'u-mem1', broadcastId: 'bc-101' },
      data: { isRead: true },
    });

    // When already acked -> transitions to acked=false and does not update Notification
    prisma.broadcastAck.findUnique = async () => ({ id: 'ack-existing' });
    const unackRes = await service.toggleAck(member, 'bc-101');
    assert.deepEqual(unackRes, { broadcastId: 'bc-101', acked: false });
    assert.equal(calls.notificationUpdateMany.length, 1);
  });

  it('markBroadcastRead marks matching Notification (userId + broadcastId) as isRead=true', async () => {
    const { prisma, auditService, realtime, mailService, calls } = createMocks();
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const member = makeUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.markBroadcastRead(member, 'bc-202');
    assert.deepEqual(res, { broadcastId: 'bc-202', acked: true });
    assert.equal(calls.broadcastAckUpsert.length, 1);
    assert.equal(calls.notificationUpdateMany.length, 1);
    assert.deepEqual(calls.notificationUpdateMany[0], {
      where: { userId: 'u-mem1', broadcastId: 'bc-202' },
      data: { isRead: true },
    });
  });

  it('markAllRead updates ONLY personal notifications (broadcastId: null) so broadcast-linked notifications are preserved', async () => {
    const { prisma, auditService, realtime, mailService, calls } = createMocks();
    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const member = makeUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.markAllRead(member);
    assert.deepEqual(res, { ok: true });
    assert.equal(calls.notificationUpdateMany.length, 1);
    assert.deepEqual(calls.notificationUpdateMany[0], {
      where: { userId: 'u-mem1', isRead: false, broadcastId: null },
      data: { isRead: true },
    });
  });

  it('markAllBroadcastsRead excludes requireAckModal=true broadcasts and only marks linked notifications of non-mandatory broadcasts', async () => {
    const { prisma, auditService, realtime, mailService, calls } = createMocks();
    prisma.workshopBroadcast.findMany = async (args: any) => {
      calls.broadcastFindMany.push(args);
      return [{ id: 'bc-regular-1' }, { id: 'bc-regular-2' }];
    };

    const service = new AnnouncementsService(prisma, auditService, realtime, mailService);
    const member = makeUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.markAllBroadcastsRead(member);
    assert.deepEqual(res, { ok: true, count: 2 });

    assert.equal(calls.broadcastFindMany.length, 1);
    assert.deepEqual(calls.broadcastFindMany[0].where, { requireAckModal: false });

    assert.equal(calls.broadcastAckCreateMany.length, 1);
    assert.deepEqual(calls.broadcastAckCreateMany[0].data, [
      { broadcastId: 'bc-regular-1', userId: 'u-mem1' },
      { broadcastId: 'bc-regular-2', userId: 'u-mem1' },
    ]);

    assert.equal(calls.notificationUpdateMany.length, 1);
    assert.deepEqual(calls.notificationUpdateMany[0], {
      where: {
        userId: 'u-mem1',
        isRead: false,
        broadcastId: { in: ['bc-regular-1', 'bc-regular-2'] },
      },
      data: { isRead: true },
    });
  });

  it('RoomsService.updateRoom auto-broadcasts ROOM_CHANGE with requireAckModal=true, createdAtIso, and broadcastId on notifications', async () => {
    const { prisma, auditService, realtime, mailService, calls, createdAt } = createMocks();
    const roomsService = new RoomsService(prisma, auditService, realtime, mailService);
    const leader = makeUser();

    await roomsService.updateRoom(leader, {
      status: 'MAINTENANCE',
      note: 'Bao tri may lanh',
      temporaryRoom: 'P409',
      revertAt: 'Het hom nay',
    });

    assert.equal(calls.broadcastCreate.length, 1);
    assert.equal(calls.broadcastCreate[0].data.kind, 'ROOM_CHANGE');
    assert.equal(calls.broadcastCreate[0].data.requireAckModal, true);

    assert.equal(calls.notificationCreateMany.length, 1);
    assert.equal(calls.notificationCreateMany[0].data.length, 3);
    for (const row of calls.notificationCreateMany[0].data) {
      assert.equal(row.broadcastId, 'bc-101');
    }

    const bcEvent = calls.emitToAll.find((e) => e.event === 'broadcast:new');
    assert.ok(bcEvent);
    assert.equal(bcEvent.payload.requireAckModal, true);
    assert.equal(bcEvent.payload.createdAtIso, createdAt.toISOString());
    assert.equal(bcEvent.payload.eligibleCount, 3);

    const notifEvent = calls.emitToAll.find((e) => e.event === 'notification:new');
    assert.ok(notifEvent);
    assert.equal(notifEvent.payload.broadcastId, 'bc-101');
  });
});
