import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { Achievement, User, UserRole } from '@prisma/client';
import { RequestUser } from '../../common/decorators/auth.decorators';
import { UsersService } from './users.module';

function makeRequestUser(overrides: Partial<RequestUser> & { id: string; role: UserRole }): RequestUser {
  return {
    email: `${overrides.id}@polyfactory.edu.vn`,
    fullName: `User ${overrides.id}`,
    status: 'ACTIVE',
    positions: ['BACKEND'],
    teamName: 'Ban Phát triển',
    githubUsername: `${overrides.id}-gh`,
    trainingLevel: 2,
    tokenVersion: 0,
    ...overrides,
  };
}

function makeDbUser(
  overrides: Partial<User> & { id: string; role: UserRole; achievements?: Achievement[] },
): User & { achievements: Achievement[]; certificates: any[] } {
  const { achievements = [], ...rest } = overrides;
  return {
    id: rest.id,
    email: `${rest.id}@polyfactory.edu.vn`,
    fullName: `User ${rest.id}`,
    role: rest.role,
    status: 'ACTIVE',
    positions: ['BACKEND'],
    teamName: 'Ban Phát triển',
    githubUsername: `${rest.id}-gh`,
    trainingLevel: 2,
    streakWeeks: 4,
    attendanceRate: 96,
    isAvailable: true,
    zaloUserId: null,
    zaloLinkedAt: null,
    emailAlertEnabled: true,
    tokenVersion: 0,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-02T08:00:00.000Z'),
    ...rest,
    achievements,
    certificates: [],
  };
}

function createMockPrisma(options?: {
  users?: Array<User & { achievements: Achievement[]; certificates: any[] }>;
  projectMemberships?: Array<{ projectId: string; userId: string }>;
}) {
  const users = options?.users ?? [
    makeDbUser({ id: 'u-lead', role: 'TEAM_LEAD' }),
    makeDbUser({ id: 'u-mem1', role: 'MEMBER' }),
    makeDbUser({ id: 'u-mem2', role: 'MEMBER' }),
    makeDbUser({ id: 'u-other', role: 'MEMBER' }),
    makeDbUser({ id: 'u-trainee', role: 'TRAINEE' }),
  ];

  const memberships = options?.projectMemberships ?? [
    { projectId: 'proj-1', userId: 'u-mem1' },
    { projectId: 'proj-1', userId: 'u-mem2' },
    { projectId: 'proj-2', userId: 'u-other' },
  ];

  const prisma: any = {
    user: {
      findMany: async () => users,
      findUnique: async ({ where }: any) => users.find((u) => u.id === where.id) ?? null,
    },
    projectMember: {
      findFirst: async ({ where }: any) => {
        const targetUserId: string | undefined = where?.userId;
        const viewerUserId: string | undefined = where?.project?.members?.some?.userId;
        if (!targetUserId || !viewerUserId) return null;
        const targetProjects = new Set(
          memberships.filter((m) => m.userId === targetUserId).map((m) => m.projectId),
        );
        const shared = memberships.find(
          (m) => m.userId === viewerUserId && targetProjects.has(m.projectId),
        );
        return shared ? { id: `pm-${shared.projectId}-${targetUserId}` } : null;
      },
      findMany: async ({ where }: any) => {
        const ids: string[] = where?.userId?.in ?? [];
        const released = [{ userId: 'u-mem1' }, { userId: 'u-mem2' }, { userId: 'u-lead' }];
        return released.filter((r) => ids.includes(r.userId));
      },
    },
    projectGithubActivity: {
      findMany: async ({ where }: any) => {
        const ids: string[] = where?.matchedUserId?.in ?? [];
        const prs = [{ matchedUserId: 'u-mem1' }, { matchedUserId: 'u-mem2' }];
        return prs.filter((r) => ids.includes(r.matchedUserId));
      },
    },
    bugReport: {
      findMany: async () => [],
    },
  };

  const auditService: any = {
    log: async () => {},
  };

  return { prisma, auditService };
}

describe('UsersService — role-restricted HR directory & project-scoped achievements', () => {
  it('throws ForbiddenException when TRAINEE calls listUsers', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const trainee = makeRequestUser({ id: 'u-trainee', role: 'TRAINEE' });

    await assert.rejects(
      () => service.listUsers(trainee, {}),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        assert.equal(
          err.message,
          'Chỉ Trưởng nhóm / Chủ nhiệm xưởng mới có quyền xem danh sách nhân sự toàn xưởng.',
        );
        return true;
      },
    );
  });

  it('throws ForbiddenException when MEMBER calls listUsers', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const member = makeRequestUser({ id: 'u-mem1', role: 'MEMBER' });

    await assert.rejects(
      () => service.listUsers(member, {}),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        assert.equal(
          err.message,
          'Chỉ Trưởng nhóm / Chủ nhiệm xưởng mới có quyền xem danh sách nhân sự toàn xưởng.',
        );
        return true;
      },
    );
  });

  it('allows TEAM_LEAD, LAB_MANAGER, and DEVELOPER to call listUsers', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);

    for (const role of ['TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'] as UserRole[]) {
      const viewer = makeRequestUser({ id: 'u-lead', role });
      const result = await service.listUsers(viewer, {});
      assert.equal(result.length, 5);
    }
  });

  it('allows MEMBER to call getMemberAchievements for self with own stats included', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const member = makeRequestUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.getMemberAchievements(member, 'u-mem1');
    assert.equal(res.id, 'u-mem1');
    assert.deepEqual(res.stats, {
      completedProjectsCount: 1,
      mergedPrCount: 1,
      bugsFixedCount: 0,
      bugsVerifiedCount: 0,
    });
  });

  it('allows MEMBER to call getMemberAchievements for a teammate sharing a project with non-self stats masked', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const member = makeRequestUser({ id: 'u-mem1', role: 'MEMBER' });

    const res = await service.getMemberAchievements(member, 'u-mem2');
    assert.equal(res.id, 'u-mem2');
    assert.equal(res.stats, undefined);
  });

  it('throws ForbiddenException when MEMBER calls getMemberAchievements for an unrelated user', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const member = makeRequestUser({ id: 'u-mem1', role: 'MEMBER' });

    await assert.rejects(
      () => service.getMemberAchievements(member, 'u-other'),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        assert.equal(err.message, 'Bạn chỉ có thể xem thông tin thành viên trong cùng dự án.');
        return true;
      },
    );
  });

  it('throws ForbiddenException when TRAINEE calls getMemberAchievements for another user', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const trainee = makeRequestUser({ id: 'u-trainee', role: 'TRAINEE' });

    await assert.rejects(
      () => service.getMemberAchievements(trainee, 'u-mem1'),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        assert.equal(err.message, 'Bạn chỉ có thể xem thông tin thành viên trong cùng dự án.');
        return true;
      },
    );
  });

  it('allows TRAINEE to call getMemberAchievements for self', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const trainee = makeRequestUser({ id: 'u-trainee', role: 'TRAINEE' });

    const res = await service.getMemberAchievements(trainee, 'u-trainee');
    assert.equal(res.id, 'u-trainee');
    assert.ok(res.stats !== undefined);
  });

  it('allows TEAM_LEAD to call getMemberAchievements for any user with full stats', async () => {
    const { prisma, auditService } = createMockPrisma();
    const service = new UsersService(prisma, auditService);
    const lead = makeRequestUser({ id: 'u-lead', role: 'TEAM_LEAD' });

    const res = await service.getMemberAchievements(lead, 'u-mem2');
    assert.equal(res.id, 'u-mem2');
    assert.deepEqual(res.stats, {
      completedProjectsCount: 1,
      mergedPrCount: 1,
      bugsFixedCount: 0,
      bugsVerifiedCount: 0,
    });
  });
});
