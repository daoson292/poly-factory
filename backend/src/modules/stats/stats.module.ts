import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../database/prisma.service';

export type ContributionRange = 'week' | 'month' | 'all';

export interface MemberContributionRow {
  userId: string;
  fullName: string;
  teamName: string;
  role: UserRole;
  commitCount: number;
  mergedPrCount: number;
  openPrCount: number;
  bugsFixedCount: number;
  bugsVerifiedCount: number;
  achievementsCount: number;
  totalContributions: number;
}

export interface TopLeaderboardEntry {
  rank: number;
  userId: string;
  fullName: string;
  teamName: string;
  value: number;
}

export interface ContributionStatsResponse {
  locked: boolean;
  lockReason?: string;
  canViewAll: boolean;
  range: ContributionRange;
  me?: MemberContributionRow;
  leaderboards?: {
    topCommits: TopLeaderboardEntry[];
    topPrs: TopLeaderboardEntry[];
    topAchievements: TopLeaderboardEntry[];
  };
  allMembers?: MemberContributionRow[];
}

const LEADER_STATS_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'TEAM_LEAD',
  'LAB_MANAGER',
  'DEVELOPER',
]);

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_LEADERBOARD_LIMIT = 5;
const TRAINEE_LOCK_REASON =
  'Hoàn thành lộ trình Training và lên Thành viên chính thức để mở khóa Bảng xếp hạng.';

export function normalizeContributionRange(raw?: string): ContributionRange {
  if (raw === 'month' || raw === 'all') return raw;
  return 'week';
}

function getRangeCutoff(range: ContributionRange, now: Date): Date | undefined {
  if (range === 'week') return new Date(now.getTime() - 7 * DAY_MS);
  if (range === 'month') return new Date(now.getTime() - 30 * DAY_MS);
  return undefined;
}

function incrementMap(map: Map<string, number>, key: string | null | undefined) {
  if (!key) return;
  map.set(key, (map.get(key) || 0) + 1);
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getContributions(
    viewer: RequestUser,
    rawRange: ContributionRange | string = 'week',
    now: Date = new Date(),
  ): Promise<ContributionStatsResponse> {
    const range = normalizeContributionRange(rawRange);

    if (viewer.role === 'TRAINEE') {
      return {
        locked: true,
        canViewAll: false,
        lockReason: TRAINEE_LOCK_REASON,
        range,
      };
    }

    const canViewAll = LEADER_STATS_ROLES.has(viewer.role);
    const since = getRangeCutoff(range, now);

    const activeMembers = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', role: { not: 'TRAINEE' } },
      select: {
        id: true,
        fullName: true,
        teamName: true,
        role: true,
      },
    });

    const memberIds = activeMembers.map((u) => u.id);
    const queryUserIds = memberIds.includes(viewer.id) ? memberIds : [...memberIds, viewer.id];

    const [githubActivities, fixedBugs, verifiedBugs, achievements] =
      queryUserIds.length > 0
        ? await Promise.all([
            this.prisma.projectGithubActivity.findMany({
              where: {
                matchedUserId: { in: queryUserIds },
                ...(since ? { occurredAt: { gte: since } } : {}),
              },
              select: { matchedUserId: true, type: true },
            }),
            this.prisma.bugReport.findMany({
              where: {
                fixerId: { in: queryUserIds },
                status: { in: ['RESOLVED', 'CLOSED'] },
                ...(since ? { updatedAt: { gte: since } } : {}),
              },
              select: { fixerId: true },
            }),
            this.prisma.bugReport.findMany({
              where: {
                verifierId: { in: queryUserIds },
                status: 'CLOSED',
                ...(since ? { updatedAt: { gte: since } } : {}),
              },
              select: { verifierId: true },
            }),
            this.prisma.achievement.findMany({
              where: { userId: { in: queryUserIds } },
              select: { userId: true },
            }),
          ])
        : [[], [], [], []];

    const commitMap = new Map<string, number>();
    const mergedPrMap = new Map<string, number>();
    const openPrMap = new Map<string, number>();
    for (const act of githubActivities) {
      if (act.type === 'COMMIT') incrementMap(commitMap, act.matchedUserId);
      else if (act.type === 'PR_MERGED') incrementMap(mergedPrMap, act.matchedUserId);
      else if (act.type === 'PR_OPEN') incrementMap(openPrMap, act.matchedUserId);
    }

    const fixedMap = new Map<string, number>();
    for (const b of fixedBugs) incrementMap(fixedMap, b.fixerId);

    const verifiedMap = new Map<string, number>();
    for (const b of verifiedBugs) incrementMap(verifiedMap, b.verifierId);

    const achMap = new Map<string, number>();
    for (const a of achievements) incrementMap(achMap, a.userId);

    const buildRow = (u: { id: string; fullName: string; teamName: string; role: UserRole }): MemberContributionRow => {
      const commitCount = commitMap.get(u.id) || 0;
      const mergedPrCount = mergedPrMap.get(u.id) || 0;
      const openPrCount = openPrMap.get(u.id) || 0;
      const bugsFixedCount = fixedMap.get(u.id) || 0;
      const bugsVerifiedCount = verifiedMap.get(u.id) || 0;
      const achievementsCount = achMap.get(u.id) || 0;
      return {
        userId: u.id,
        fullName: u.fullName,
        teamName: u.teamName,
        role: u.role,
        commitCount,
        mergedPrCount,
        openPrCount,
        bugsFixedCount,
        bugsVerifiedCount,
        achievementsCount,
        totalContributions: commitCount + mergedPrCount + bugsFixedCount + bugsVerifiedCount,
      };
    };

    const rows = activeMembers.map(buildRow);
    const me =
      rows.find((r) => r.userId === viewer.id) ??
      buildRow({
        id: viewer.id,
        fullName: viewer.fullName,
        teamName: viewer.teamName,
        role: viewer.role,
      });

    const toTop = (
      sorted: MemberContributionRow[],
      pickValue: (row: MemberContributionRow) => number,
    ): TopLeaderboardEntry[] =>
      sorted.slice(0, TOP_LEADERBOARD_LIMIT).map((row, index) => ({
        rank: index + 1,
        userId: row.userId,
        fullName: row.fullName,
        teamName: row.teamName,
        value: pickValue(row),
      }));

    const topCommits = toTop(
      [...rows].sort(
        (a, b) =>
          b.commitCount - a.commitCount ||
          b.totalContributions - a.totalContributions ||
          a.fullName.localeCompare(b.fullName, 'vi'),
      ),
      (r) => r.commitCount,
    );

    const topPrs = toTop(
      [...rows].sort(
        (a, b) =>
          b.mergedPrCount - a.mergedPrCount ||
          b.openPrCount - a.openPrCount ||
          b.totalContributions - a.totalContributions ||
          a.fullName.localeCompare(b.fullName, 'vi'),
      ),
      (r) => r.mergedPrCount,
    );

    const topAchievements = toTop(
      [...rows].sort(
        (a, b) =>
          b.achievementsCount - a.achievementsCount ||
          b.totalContributions - a.totalContributions ||
          a.fullName.localeCompare(b.fullName, 'vi'),
      ),
      (r) => r.achievementsCount,
    );

    const response: ContributionStatsResponse = {
      locked: false,
      canViewAll,
      range,
      me,
      leaderboards: {
        topCommits,
        topPrs,
        topAchievements,
      },
    };

    if (canViewAll) {
      response.allMembers = [...rows].sort(
        (a, b) =>
          b.totalContributions - a.totalContributions ||
          b.commitCount - a.commitCount ||
          b.mergedPrCount - a.mergedPrCount ||
          a.fullName.localeCompare(b.fullName, 'vi'),
      );
    }

    return response;
  }
}

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('contributions')
  getContributions(
    @CurrentUser() user: RequestUser,
    @Query('range') range?: string,
  ): Promise<ContributionStatsResponse> {
    return this.statsService.getContributions(user, normalizeContributionRange(range));
  }
}

@Module({
  controllers: [StatsController],
  providers: [StatsService],
  exports: [StatsService],
})
export class StatsModule {}
