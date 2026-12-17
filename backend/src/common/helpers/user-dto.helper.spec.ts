import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { Achievement, User, UserRole } from '@prisma/client';
import { buildUsersResponse } from './user-dto.helper';

function makeUser(overrides: Partial<User> & { id: string; role: UserRole; achievements?: Achievement[] }): User & {
  achievements: Achievement[];
} {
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
    trainingLevel: 1,
    streakWeeks: 3,
    attendanceRate: 95,
    isAvailable: true,
    zaloUserId: null,
    zaloLinkedAt: null,
    emailAlertEnabled: true,
    tokenVersion: 0,
    createdAt: new Date('2026-10-01T08:00:00.000Z'),
    updatedAt: new Date('2026-10-02T08:00:00.000Z'),
    ...rest,
    achievements,
  };
}

function createMockPrisma() {
  return {
    projectMember: {
      findMany: async ({ where }: any) => {
        const ids: string[] = where?.userId?.in ?? [];
        const rows = [
          { userId: 'u-son' },
          { userId: 'u-son' },
          { userId: 'u-thao' },
        ];
        return rows.filter((r) => ids.includes(r.userId));
      },
    },
    projectGithubActivity: {
      findMany: async ({ where }: any) => {
        const ids: string[] = where?.matchedUserId?.in ?? [];
        const rows = [
          { matchedUserId: 'u-son' },
          { matchedUserId: 'u-son' },
          { matchedUserId: 'u-son' },
          { matchedUserId: 'u-thao' },
          { matchedUserId: 'u-an' },
        ];
        return rows.filter((r) => ids.includes(r.matchedUserId));
      },
    },
    bugReport: {
      findMany: async ({ where }: any) => {
        if (where?.fixerId) {
          const ids: string[] = where.fixerId.in ?? [];
          const rows = [{ fixerId: 'u-son' }, { fixerId: 'u-thao' }];
          return rows.filter((r) => ids.includes(r.fixerId));
        }
        if (where?.verifierId) {
          const ids: string[] = where.verifierId.in ?? [];
          const rows = [{ verifierId: 'u-thao' }, { verifierId: 'u-thao' }];
          return rows.filter((r) => ids.includes(r.verifierId));
        }
        return [];
      },
    },
  } as any;
}

describe('buildUsersResponse role-scoped stats privacy', () => {
  const users = [
    makeUser({ id: 'u-son', role: 'TEAM_LEAD', createdAt: new Date('2026-09-15T01:00:00.000Z') }),
    makeUser({ id: 'u-thao', role: 'MEMBER', createdAt: new Date('2026-10-01T02:00:00.000Z') }),
    makeUser({ id: 'u-an', role: 'TRAINEE', createdAt: new Date('2026-12-01T03:00:00.000Z') }),
  ];

  it('exposes createdAtIso on every returned user and masks other users stats for MEMBER viewer', async () => {
    const prisma = createMockPrisma();
    const res = await buildUsersResponse(prisma, users, { id: 'u-thao', role: 'MEMBER' });

    assert.equal(res.length, 3);
    assert.equal(res[0].createdAtIso, '2026-09-15T01:00:00.000Z');
    assert.equal(res[1].createdAtIso, '2026-10-01T02:00:00.000Z');
    assert.equal(res[2].createdAtIso, '2026-12-01T03:00:00.000Z');

    const sonDto = res.find((u: any) => u.id === 'u-son');
    const thaoDto = res.find((u: any) => u.id === 'u-thao');
    const anDto = res.find((u: any) => u.id === 'u-an');

    assert.equal(sonDto.stats, undefined);
    assert.equal(anDto.stats, undefined);
    assert.deepEqual(thaoDto.stats, {
      completedProjectsCount: 1,
      mergedPrCount: 1,
      bugsFixedCount: 1,
      bugsVerifiedCount: 2,
    });
  });

  it('masks other users stats for TRAINEE viewer while returning own stats', async () => {
    const prisma = createMockPrisma();
    const res = await buildUsersResponse(prisma, users, { id: 'u-an', role: 'TRAINEE' });

    const sonDto = res.find((u: any) => u.id === 'u-son');
    const thaoDto = res.find((u: any) => u.id === 'u-thao');
    const anDto = res.find((u: any) => u.id === 'u-an');

    assert.equal(sonDto.stats, undefined);
    assert.equal(thaoDto.stats, undefined);
    assert.deepEqual(anDto.stats, {
      completedProjectsCount: 0,
      mergedPrCount: 1,
      bugsFixedCount: 0,
      bugsVerifiedCount: 0,
    });
  });

  it('returns full stats for all users when viewer is TEAM_LEAD, LAB_MANAGER, or DEVELOPER', async () => {
    const prisma = createMockPrisma();

    for (const role of ['TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'] as UserRole[]) {
      const res = await buildUsersResponse(prisma, users, { id: 'u-son', role });
      const sonDto = res.find((u) => u.id === 'u-son')!;
      const thaoDto = res.find((u) => u.id === 'u-thao')!;
      const anDto = res.find((u) => u.id === 'u-an')!;

      assert.deepEqual(sonDto.stats, {
        completedProjectsCount: 2,
        mergedPrCount: 3,
        bugsFixedCount: 1,
        bugsVerifiedCount: 0,
      });
      assert.deepEqual(thaoDto.stats, {
        completedProjectsCount: 1,
        mergedPrCount: 1,
        bugsFixedCount: 1,
        bugsVerifiedCount: 2,
      });
      assert.deepEqual(anDto.stats, {
        completedProjectsCount: 0,
        mergedPrCount: 1,
        bugsFixedCount: 0,
        bugsVerifiedCount: 0,
      });
    }
  });

  it('masks stats on single-user lookup (GET /users/:id/achievements) when MEMBER views another user', async () => {
    const prisma = createMockPrisma();
    const [other] = await buildUsersResponse(prisma, [users[0]], { id: 'u-thao', role: 'MEMBER' });
    assert.equal(other.id, 'u-son');
    assert.equal(other.createdAtIso, '2026-09-15T01:00:00.000Z');
    assert.equal(other.stats, undefined);
  });
});
