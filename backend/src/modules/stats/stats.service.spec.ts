import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { AccountStatus, BugStatus, GithubActivityType, UserRole } from '@prisma/client';
import { StatsService } from './stats.module';
import { RequestUser } from '../../common/decorators/auth.decorators';

const FIXED_NOW = new Date('2026-12-17T10:00:00.000Z');
const daysAgo = (days: number) => new Date(FIXED_NOW.getTime() - days * 24 * 60 * 60 * 1000);

interface MockUserRow {
  id: string;
  fullName: string;
  teamName: string;
  role: UserRole;
  status: AccountStatus;
}

interface MockActivityRow {
  matchedUserId: string | null;
  type: GithubActivityType;
  occurredAt: Date;
}

interface MockBugRow {
  fixerId: string | null;
  verifierId: string | null;
  status: BugStatus;
  updatedAt: Date;
}

interface MockAchievementRow {
  userId: string;
  issuedDate: Date;
}

function makeViewer(overrides: Partial<RequestUser> & { id: string; role: UserRole }): RequestUser {
  return {
    id: overrides.id,
    email: `${overrides.id}@polyfactory.edu.vn`,
    fullName: `User ${overrides.id}`,
    role: overrides.role,
    status: overrides.status ?? 'ACTIVE',
    positions: ['BACKEND'],
    teamName: overrides.teamName ?? 'Ban Phát triển',
    githubUsername: `${overrides.id}-gh`,
    trainingLevel: 1,
    tokenVersion: 0,
  };
}

function buildMockPrisma() {
  // 7 active non-trainee members + 1 active trainee + 1 inactive alumni (should be excluded)
  const users: MockUserRow[] = [
    { id: 'm1', fullName: 'Member 1', teamName: 'Ban Phát triển', role: 'TEAM_LEAD', status: 'ACTIVE' },
    { id: 'm2', fullName: 'Member 2', teamName: 'Ban Phát triển', role: 'MEMBER', status: 'ACTIVE' },
    { id: 'm3', fullName: 'Member 3', teamName: 'Ban Kiểm thử', role: 'MEMBER', status: 'ACTIVE' },
    { id: 'm4', fullName: 'Member 4', teamName: 'Ban Vận hành', role: 'MEMBER', status: 'ACTIVE' },
    { id: 'm5', fullName: 'Member 5', teamName: 'Ban Phát triển', role: 'LAB_MANAGER', status: 'ACTIVE' },
    { id: 'm6', fullName: 'Member 6', teamName: 'Ban Kiểm thử', role: 'MEMBER', status: 'ACTIVE' },
    { id: 'm7', fullName: 'Member 7', teamName: 'Ban Vận hành', role: 'DEVELOPER', status: 'ACTIVE' },
    { id: 't1', fullName: 'Trainee 1', teamName: 'Ban Đào tạo', role: 'TRAINEE', status: 'ACTIVE' },
    { id: 'a1', fullName: 'Alumni 1', teamName: 'Ban Phát triển', role: 'MEMBER', status: 'ALUMNI' },
  ];

  // Activities:
  // Within 7d (week):
  //   commits: m1=7, m2=6, m3=5, m4=4, m5=3, m6=2, m7=1, t1=20 (excluded!)
  //   mergedPrs: m2=6, m3=5, m4=4, m5=3, m1=2, m6=1, m7=0
  //   openPrs: m1=1, m6=2
  // Within 8..30d (adds in month):
  //   commits: m7=10 (so in month m7=11 -> jumps to #1!), m6=5
  //   mergedPrs: m7=8
  // Older than 30d (adds in all):
  //   commits: m1=20
  //   mergedPrs: m1=10
  const activities: MockActivityRow[] = [];
  const pushAct = (userId: string, type: GithubActivityType, count: number, days: number) => {
    for (let i = 0; i < count; i++) {
      activities.push({ matchedUserId: userId, type, occurredAt: daysAgo(days) });
    }
  };

  // Week (daysAgo 1..6)
  pushAct('m1', 'COMMIT', 7, 1);
  pushAct('m2', 'COMMIT', 6, 2);
  pushAct('m3', 'COMMIT', 5, 2);
  pushAct('m4', 'COMMIT', 4, 3);
  pushAct('m5', 'COMMIT', 3, 4);
  pushAct('m6', 'COMMIT', 2, 5);
  pushAct('m7', 'COMMIT', 1, 6);
  pushAct('t1', 'COMMIT', 20, 1); // trainee must be excluded
  pushAct('a1', 'COMMIT', 15, 1); // alumni must be excluded

  pushAct('m2', 'PR_MERGED', 6, 1);
  pushAct('m3', 'PR_MERGED', 5, 2);
  pushAct('m4', 'PR_MERGED', 4, 3);
  pushAct('m5', 'PR_MERGED', 3, 4);
  pushAct('m1', 'PR_MERGED', 2, 5);
  pushAct('m6', 'PR_MERGED', 1, 5);

  pushAct('m1', 'PR_OPEN', 1, 1);
  pushAct('m6', 'PR_OPEN', 2, 2);

  // Month (daysAgo 10..25)
  pushAct('m7', 'COMMIT', 10, 12);
  pushAct('m6', 'COMMIT', 5, 15);
  pushAct('m7', 'PR_MERGED', 8, 14);

  // All-time (daysAgo 45+)
  pushAct('m1', 'COMMIT', 20, 45);
  pushAct('m1', 'PR_MERGED', 10, 50);

  // Bugs:
  // Within week: m1 fixed 2 (1 RESOLVED, 1 CLOSED), m3 verified 2 (CLOSED), m2 fixed 1 (OPEN -> should NOT count)
  // Within month: m2 fixed 3 (RESOLVED)
  // Older than 30d: m4 verified 4 (CLOSED)
  const bugs: MockBugRow[] = [
    { fixerId: 'm1', verifierId: null, status: 'RESOLVED', updatedAt: daysAgo(2) },
    { fixerId: 'm1', verifierId: 'm3', status: 'CLOSED', updatedAt: daysAgo(3) },
    { fixerId: 'm4', verifierId: 'm3', status: 'CLOSED', updatedAt: daysAgo(4) },
    { fixerId: 'm2', verifierId: null, status: 'OPEN', updatedAt: daysAgo(1) },
    { fixerId: 'm2', verifierId: null, status: 'RESOLVED', updatedAt: daysAgo(15) },
    { fixerId: 'm2', verifierId: null, status: 'RESOLVED', updatedAt: daysAgo(16) },
    { fixerId: 'm2', verifierId: null, status: 'RESOLVED', updatedAt: daysAgo(17) },
    { fixerId: 'm5', verifierId: 'm4', status: 'CLOSED', updatedAt: daysAgo(50) },
    { fixerId: 'm5', verifierId: 'm4', status: 'CLOSED', updatedAt: daysAgo(51) },
    { fixerId: 'm5', verifierId: 'm4', status: 'CLOSED', updatedAt: daysAgo(52) },
    { fixerId: 'm5', verifierId: 'm4', status: 'CLOSED', updatedAt: daysAgo(53) },
  ];

  // Achievements (all-time total used for topAchievements even when range='week')
  const achievements: MockAchievementRow[] = [];
  const pushAch = (userId: string, count: number, days: number) => {
    for (let i = 0; i < count; i++) {
      achievements.push({ userId, issuedDate: daysAgo(days) });
    }
  };
  pushAch('m3', 6, 40);
  pushAch('m1', 5, 40);
  pushAch('m5', 4, 20);
  pushAch('m2', 3, 15);
  pushAch('m4', 2, 5);
  pushAch('m6', 1, 2);
  pushAch('t1', 9, 1); // trainee must be excluded

  const prisma = {
    user: {
      findMany: async ({ where }: any = {}) => {
        return users.filter((u) => {
          if (where?.status && u.status !== where.status) return false;
          if (where?.role?.not && u.role === where.role.not) return false;
          return true;
        });
      },
    },
    projectGithubActivity: {
      findMany: async ({ where }: any = {}) => {
        const ids: string[] | undefined = where?.matchedUserId?.in;
        const gte: Date | undefined = where?.occurredAt?.gte;
        return activities.filter((a) => {
          if (ids && (!a.matchedUserId || !ids.includes(a.matchedUserId))) return false;
          if (gte && a.occurredAt < gte) return false;
          return true;
        });
      },
    },
    bugReport: {
      findMany: async ({ where }: any = {}) => {
        const gte: Date | undefined = where?.updatedAt?.gte;
        return bugs.filter((b) => {
          if (gte && b.updatedAt < gte) return false;
          if (where?.status?.in && !where.status.in.includes(b.status)) return false;
          if (typeof where?.status === 'string' && b.status !== where.status) return false;
          if (where?.fixerId?.in && (!b.fixerId || !where.fixerId.in.includes(b.fixerId))) return false;
          if (where?.verifierId?.in && (!b.verifierId || !where.verifierId.in.includes(b.verifierId))) return false;
          return true;
        });
      },
    },
    achievement: {
      findMany: async ({ where }: any = {}) => {
        const ids: string[] | undefined = where?.userId?.in;
        return achievements.filter((a) => (!ids ? true : ids.includes(a.userId)));
      },
    },
  } as any;

  return prisma;
}

describe('StatsService.getContributions', () => {
  it('returns locked response with zero data for TRAINEE viewer', async () => {
    const service = new StatsService(buildMockPrisma());
    const res = await service.getContributions(makeViewer({ id: 't1', role: 'TRAINEE' }), 'week', FIXED_NOW);

    assert.equal(res.locked, true);
    assert.equal(res.canViewAll, false);
    assert.equal(res.range, 'week');
    assert.ok(res.lockReason && res.lockReason.length > 0);
    assert.equal(res.me, undefined);
    assert.equal(res.leaderboards, undefined);
    assert.equal(res.allMembers, undefined);
  });

  it('returns own stats and top-5 leaderboards without allMembers or 6th/7th leak for MEMBER viewer', async () => {
    const service = new StatsService(buildMockPrisma());
    const res = await service.getContributions(makeViewer({ id: 'm6', role: 'MEMBER' }), 'week', FIXED_NOW);

    assert.equal(res.locked, false);
    assert.equal(res.canViewAll, false);
    assert.equal(res.range, 'week');
    assert.equal(res.allMembers, undefined);

    // m6 own stats in week: 2 commits, 1 mergedPr, 2 openPr, 0 bugsFixed, 0 bugsVerified, 1 achievement
    assert.deepEqual(res.me, {
      userId: 'm6',
      fullName: 'Member 6',
      teamName: 'Ban Kiểm thử',
      role: 'MEMBER',
      commitCount: 2,
      mergedPrCount: 1,
      openPrCount: 2,
      bugsFixedCount: 0,
      bugsVerifiedCount: 0,
      achievementsCount: 1,
      totalContributions: 3,
    });

    assert.ok(res.leaderboards);
    assert.equal(res.leaderboards.topCommits.length, 5);
    assert.equal(res.leaderboards.topPrs.length, 5);
    assert.equal(res.leaderboards.topAchievements.length, 5);

    // Top 5 commits in week: m1(7), m2(6), m3(5), m4(4), m5(3) -> m6 and m7 must NOT appear!
    assert.deepEqual(
      res.leaderboards.topCommits.map((e) => ({ rank: e.rank, userId: e.userId, value: e.value })),
      [
        { rank: 1, userId: 'm1', value: 7 },
        { rank: 2, userId: 'm2', value: 6 },
        { rank: 3, userId: 'm3', value: 5 },
        { rank: 4, userId: 'm4', value: 4 },
        { rank: 5, userId: 'm5', value: 3 },
      ],
    );

    // Top 5 PRs in week: m2(6), m3(5), m4(4), m5(3), m1(2)
    assert.deepEqual(
      res.leaderboards.topPrs.map((e) => ({ rank: e.rank, userId: e.userId, value: e.value })),
      [
        { rank: 1, userId: 'm2', value: 6 },
        { rank: 2, userId: 'm3', value: 5 },
        { rank: 3, userId: 'm4', value: 4 },
        { rank: 4, userId: 'm5', value: 3 },
        { rank: 5, userId: 'm1', value: 2 },
      ],
    );

    // Top 5 Achievements (all-time totals, even in 'week' range): m3(6), m1(5), m5(4), m2(3), m4(2)
    assert.deepEqual(
      res.leaderboards.topAchievements.map((e) => ({ rank: e.rank, userId: e.userId, value: e.value })),
      [
        { rank: 1, userId: 'm3', value: 6 },
        { rank: 2, userId: 'm1', value: 5 },
        { rank: 3, userId: 'm5', value: 4 },
        { rank: 4, userId: 'm2', value: 3 },
        { rank: 5, userId: 'm4', value: 2 },
      ],
    );

    // Zero leak of 7th member (m7) or trainee (t1) or alumni (a1) anywhere in payload
    const serialized = JSON.stringify(res);
    assert.equal(serialized.includes('"m7"'), false);
    assert.equal(serialized.includes('"t1"'), false);
    assert.equal(serialized.includes('"a1"'), false);
  });

  it('returns canViewAll=true and full allMembers list for TEAM_LEAD, LAB_MANAGER, and DEVELOPER', async () => {
    const service = new StatsService(buildMockPrisma());

    for (const [id, role] of [
      ['m1', 'TEAM_LEAD'],
      ['m5', 'LAB_MANAGER'],
      ['m7', 'DEVELOPER'],
    ] as [string, UserRole][]) {
      const res = await service.getContributions(makeViewer({ id, role }), 'week', FIXED_NOW);
      assert.equal(res.locked, false);
      assert.equal(res.canViewAll, true);
      assert.ok(res.allMembers);
      assert.equal(res.allMembers.length, 7);

      // Trainee t1 and Alumni a1 excluded
      assert.equal(res.allMembers.some((m) => m.userId === 't1' || m.userId === 'a1'), false);

      // Verify exact totalContributions = commitCount + mergedPrCount + bugsFixedCount + bugsVerifiedCount
      const m1 = res.allMembers.find((m) => m.userId === 'm1')!;
      assert.equal(m1.commitCount, 7);
      assert.equal(m1.mergedPrCount, 2);
      assert.equal(m1.openPrCount, 1);
      assert.equal(m1.bugsFixedCount, 2);
      assert.equal(m1.bugsVerifiedCount, 0);
      assert.equal(m1.achievementsCount, 5);
      assert.equal(m1.totalContributions, 7 + 2 + 2 + 0);

      const m3 = res.allMembers.find((m) => m.userId === 'm3')!;
      assert.equal(m3.bugsVerifiedCount, 2);
      assert.equal(m3.totalContributions, 5 + 5 + 0 + 2);
    }
  });

  it('filters correctly across week (7d), month (30d), and all ranges while keeping topAchievements all-time', async () => {
    const service = new StatsService(buildMockPrisma());
    const lead = makeViewer({ id: 'm1', role: 'TEAM_LEAD' });

    const weekRes = await service.getContributions(lead, 'week', FIXED_NOW);
    const monthRes = await service.getContributions(lead, 'month', FIXED_NOW);
    const allRes = await service.getContributions(lead, 'all', FIXED_NOW);

    // Week: m1 has 7 commits, m7 has 1 commit
    assert.equal(weekRes.leaderboards!.topCommits[0].userId, 'm1');
    assert.equal(weekRes.leaderboards!.topCommits[0].value, 7);

    // Month (last 30d): m7 gets +10 commits (total 11) and +8 mergedPrs (total 8) -> #1 in both!
    assert.equal(monthRes.leaderboards!.topCommits[0].userId, 'm7');
    assert.equal(monthRes.leaderboards!.topCommits[0].value, 11);
    assert.equal(monthRes.leaderboards!.topPrs[0].userId, 'm7');
    assert.equal(monthRes.leaderboards!.topPrs[0].value, 8);
    // Month bugs: m2 gets +3 fixed bugs in last 30d
    assert.equal(monthRes.allMembers!.find((m) => m.userId === 'm2')!.bugsFixedCount, 3);

    // All-time: m1 gets +20 commits (total 27) and +10 mergedPrs (total 12); m4 gets +4 verified bugs
    assert.equal(allRes.leaderboards!.topCommits[0].userId, 'm1');
    assert.equal(allRes.leaderboards!.topCommits[0].value, 27);
    assert.equal(allRes.leaderboards!.topPrs[0].userId, 'm1');
    assert.equal(allRes.leaderboards!.topPrs[0].value, 12);
    assert.equal(allRes.allMembers!.find((m) => m.userId === 'm4')!.bugsVerifiedCount, 4);

    // topAchievements stays identical (all-time) across all ranges
    assert.deepEqual(weekRes.leaderboards!.topAchievements, monthRes.leaderboards!.topAchievements);
    assert.deepEqual(monthRes.leaderboards!.topAchievements, allRes.leaderboards!.topAchievements);

    // Unknown range falls back to 'week'
    const fallbackRes = await service.getContributions(lead, 'invalid' as any, FIXED_NOW);
    assert.equal(fallbackRes.range, 'week');
  });
});
