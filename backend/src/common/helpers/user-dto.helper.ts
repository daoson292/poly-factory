import { Achievement, User, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface UserDtoViewer {
  id: string;
  role: UserRole;
}

const RESTRICTED_STATS_ROLES: ReadonlySet<UserRole> = new Set<UserRole>(['MEMBER', 'TRAINEE']);

export function canViewerSeeUserStats(userId: string, viewer?: UserDtoViewer): boolean {
  if (!viewer) return true;
  if (!RESTRICTED_STATS_ROLES.has(viewer.role)) return true;
  return userId === viewer.id;
}

export function formatDateVi(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTimeVi(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${formatDateVi(d)} ${hh}:${min}`;
}

export async function buildUsersResponse(
  prisma: PrismaService,
  users: (User & { achievements: Achievement[] })[],
  viewer?: UserDtoViewer,
) {
  if (users.length === 0) return [];

  const statsUserIds = users.filter((u) => canViewerSeeUserStats(u.id, viewer)).map((u) => u.id);

  const [releasedMemberships, mergedPrs, fixedBugs, verifiedBugs] =
    statsUserIds.length > 0
      ? await Promise.all([
          prisma.projectMember.findMany({
            where: { userId: { in: statsUserIds }, project: { status: 'RELEASED' } },
            select: { userId: true },
          }),
          prisma.projectGithubActivity.findMany({
            where: { matchedUserId: { in: statsUserIds }, type: 'PR_MERGED' },
            select: { matchedUserId: true },
          }),
          prisma.bugReport.findMany({
            where: { fixerId: { in: statsUserIds }, status: { in: ['RESOLVED', 'CLOSED'] } },
            select: { fixerId: true },
          }),
          prisma.bugReport.findMany({
            where: { verifierId: { in: statsUserIds }, status: 'CLOSED' },
            select: { verifierId: true },
          }),
        ])
      : [[], [], [], []];

  const countBy = (arr: Array<string | null | undefined>) => {
    const map = new Map<string, number>();
    for (const k of arr) {
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  };

  const projMap = countBy(releasedMemberships.map((m) => m.userId));
  const prMap = countBy(mergedPrs.map((m) => m.matchedUserId));
  const fixMap = countBy(fixedBugs.map((m) => m.fixerId));
  const verMap = countBy(verifiedBugs.map((m) => m.verifierId));

  return users.map((u) => {
    const includeStats = canViewerSeeUserStats(u.id, viewer);
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      status: u.status,
      positions: u.positions,
      teamName: u.teamName,
      githubUsername: u.githubUsername || undefined,
      trainingLevel: (u.trainingLevel === 1 || u.trainingLevel === 2 || u.trainingLevel === 3 ? u.trainingLevel : 1) as 1 | 2 | 3,
      streakWeeks: u.streakWeeks,
      attendanceRate: u.attendanceRate,
      isAvailable: u.isAvailable,
      createdAtIso: u.createdAt.toISOString(),
      zaloLinked: Boolean(u.zaloLinkedAt),
      zaloLinkedAt: u.zaloLinkedAt ? formatDateVi(u.zaloLinkedAt) : undefined,
      notificationPrefs: {
        emailAlertEnabled: u.emailAlertEnabled,
        webPushEnabled: false,
        botTagEnabled: false,
      },
      stats: includeStats
        ? {
            completedProjectsCount: projMap.get(u.id) || 0,
            mergedPrCount: prMap.get(u.id) || 0,
            bugsFixedCount: fixMap.get(u.id) || 0,
            bugsVerifiedCount: verMap.get(u.id) || 0,
          }
        : undefined,
      achievements: [...u.achievements]
        .sort((a, b) => b.issuedDate.getTime() - a.issuedDate.getTime())
        .map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          projectCode: a.projectCode || undefined,
          issuedDate: formatDateVi(a.issuedDate),
          detail: a.detail,
        })),
    };
  });
}
