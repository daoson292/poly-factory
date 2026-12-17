import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApprovalStatus, GithubActivityType, PositionKey } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, Public, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi, formatDateVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

class CreateProjectDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsString()
  @MinLength(4)
  name!: string;

  @IsString()
  @MinLength(5)
  description!: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^https?:\/\/(www\.)?github\.com\/.+/, { message: 'URL GitHub repository không hợp lệ.' })
  repoUrl?: string;
}

class ApplyProjectDto {
  @IsEnum(PositionKey)
  position!: PositionKey;

  @IsString()
  @MinLength(4)
  note!: string;
}

class ReviewApplicationDto {
  @IsEnum(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';
}

class UpdateMemberFlagDto {
  @IsOptional()
  @IsBoolean()
  canTest?: boolean;

  @IsOptional()
  @IsBoolean()
  isDeliverableVerified?: boolean;
}

class IssueCertificateDto {
  @IsString()
  memberEmail!: string;
}

function parseGithubSlug(repoUrl?: string | null): { owner: string; repo: string } | null {
  if (!repoUrl) return null;
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/#?]+)/i);
  if (!match) return null;
  return { owner: match[1], repo: match[2].replace(/\.git$/i, '') };
}

@Injectable()
export class GithubSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GithubSyncService.name);
  private bgTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    // Auto background sync every 15 minutes
    this.bgTimer = setInterval(() => {
      this.syncAllProjects().catch((err) => this.logger.warn(`Cron GitHub sync warning: ${(err as Error).message}`));
    }, 15 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.bgTimer) clearInterval(this.bgTimer);
  }

  async syncAllProjects() {
    const projects = await this.prisma.project.findMany({
      where: { status: { in: ['IN_PROGRESS', 'REVIEWING'] }, repoUrl: { not: null } },
      select: { id: true },
    });
    for (const p of projects) {
      await this.syncProject(p.id).catch(() => {});
    }
  }

  async syncProject(projectId: string) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new NotFoundException('Không tìm thấy dự án.');
    const slug = parseGithubSlug(project.repoUrl);
    if (!slug) {
      throw new BadRequestException('Dự án chưa gắn URL GitHub Repository hợp lệ để đồng bộ.');
    }

    const token = this.config.get<string>('GITHUB_TOKEN');
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'PolyFactory-P407-Sync',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const users = await this.prisma.user.findMany({
      where: { githubUsername: { not: null } },
      select: { id: true, githubUsername: true },
    });
    const usernameMap = new Map<string, string>();
    for (const u of users) {
      if (u.githubUsername) usernameMap.set(u.githubUsername.toLowerCase(), u.id);
    }

    let syncedCount = 0;
    let sourceLabel = 'GitHub REST API';
    try {
      const [prRes, commitRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${slug.owner}/${slug.repo}/pulls?state=all&per_page=8`, { headers }),
        fetch(`https://api.github.com/repos/${slug.owner}/${slug.repo}/commits?per_page=8`, { headers }),
      ]);

      if (!prRes.ok && !commitRes.ok) {
        if (prRes.status === 404 || prRes.status === 403 || prRes.status === 401) {
          throw new BadRequestException(
            token
              ? `GitHub API trả về mã ${prRes.status}. Kiểm tra lại quyền token hoặc đường dẫn repo ${slug.owner}/${slug.repo}.`
              : `Không thể truy cập repo ${slug.owner}/${slug.repo} (mã ${prRes.status}). Nếu là repo private hoặc hết hạn mức, hãy thêm GITHUB_TOKEN vào backend/.env.`,
          );
        }
      }

      if (prRes.ok) {
        const pulls = (await prRes.json()) as Array<{
          number: number;
          title: string;
          merged_at: string | null;
          html_url: string;
          created_at: string;
          user?: { login?: string };
          head?: { ref?: string };
        }>;
        for (const pr of pulls) {
          const ref = `PR #${pr.number}`;
          const login = pr.user?.login || 'github-user';
          const type: GithubActivityType = pr.merged_at ? 'PR_MERGED' : 'PR_OPEN';
          await this.prisma.projectGithubActivity.upsert({
            where: { projectId_externalRef: { projectId, externalRef: ref } },
            create: {
              projectId,
              externalRef: ref,
              type,
              branch: pr.head?.ref || 'main',
              message: pr.title,
              githubUsername: login,
              matchedUserId: usernameMap.get(login.toLowerCase()) || null,
              htmlUrl: pr.html_url,
              occurredAt: new Date(pr.merged_at || pr.created_at),
            },
            update: {
              type,
              message: pr.title,
              matchedUserId: usernameMap.get(login.toLowerCase()) || null,
            },
          });
          syncedCount += 1;
        }
      }

      if (commitRes.ok) {
        const commits = (await commitRes.json()) as Array<{
          sha: string;
          html_url: string;
          commit: { message: string; author?: { date?: string } };
          author?: { login?: string };
        }>;
        for (const c of commits.slice(0, 5)) {
          const shortSha = c.sha.slice(0, 7);
          const login = c.author?.login || 'github-user';
          await this.prisma.projectGithubActivity.upsert({
            where: { projectId_externalRef: { projectId, externalRef: shortSha } },
            create: {
              projectId,
              externalRef: shortSha,
              type: 'COMMIT',
              branch: 'main',
              message: (c.commit?.message || '').split('\n')[0].slice(0, 140),
              githubUsername: login,
              matchedUserId: usernameMap.get(login.toLowerCase()) || null,
              htmlUrl: c.html_url,
              occurredAt: new Date(c.commit?.author?.date || Date.now()),
            },
            update: {
              matchedUserId: usernameMap.get(login.toLowerCase()) || null,
            },
          });
          syncedCount += 1;
        }
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      sourceLabel = 'Offline Fallback';
      throw new BadRequestException(`Lỗi kết nối tới GitHub REST API (${sourceLabel}): ${(err as Error).message}`);
    }

    await this.prisma.project.update({
      where: { id: projectId },
      data: { lastGithubSyncAt: new Date() },
    });

    return { projectId, syncedCount };
  }
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly githubSync: GithubSyncService,
  ) {}

  async listProjects() {
    const projects = await this.prisma.project.findMany({
      include: {
        lead: true,
        members: { include: { user: { include: { achievements: true } } } },
        applications: { include: { user: true }, orderBy: { createdAt: 'desc' } },
        githubActivities: { include: { matchedUser: true }, orderBy: { occurredAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map((p) => {
      const verifiedCount = p.members.filter((m) => m.isDeliverableVerified).length;
      const progress =
        p.status === 'RELEASED'
          ? 100
          : p.members.length === 0
          ? 0
          : Math.round((verifiedCount / p.members.length) * 100);

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        repoUrl: p.repoUrl || '',
        status: p.status,
        visibility: 'PRIVATE',
        progress,
        leadName: p.lead.fullName,
        leadEmail: p.lead.email,
        lastGithubSyncAt: p.lastGithubSyncAt ? formatDateTimeVi(p.lastGithubSyncAt) : undefined,
        members: p.members.map((m) => ({
          id: m.id,
          fullName: m.user.fullName,
          email: m.user.email,
          position: m.position,
          isLead: m.userId === p.leadId,
          canTest: m.canTest,
          isDeliverableVerified: m.isDeliverableVerified,
          joinedAt: formatDateVi(m.joinedAt),
          teamName: m.user.teamName,
          role: m.user.role,
          githubUsername: m.user.githubUsername || undefined,
          positions: m.user.positions,
          achievements: [...m.user.achievements]
            .sort((a, b) => b.issuedDate.getTime() - a.issuedDate.getTime())
            .map((a) => ({
              id: a.id,
              title: a.title,
              category: a.category,
              projectCode: a.projectCode || undefined,
              issuedDate: formatDateVi(a.issuedDate),
              detail: a.detail,
            })),
        })),
        applications: p.applications.map((a) => ({
          id: a.id,
          fullName: a.user.fullName,
          email: a.user.email,
          position: a.position,
          note: a.note,
          status: a.status,
        })),
        githubActivities: p.githubActivities.map((g) => ({
          id: g.id,
          type: g.type,
          ref: g.externalRef,
          branch: g.branch,
          message: g.message,
          authorName: g.matchedUser?.fullName || g.githubUsername,
          githubUsername: g.githubUsername,
          filesChanged: g.filesChanged ?? undefined,
          htmlUrl: g.htmlUrl || undefined,
          timestamp: formatDateTimeVi(g.occurredAt),
        })),
      };
    });
  }

  async createProject(user: RequestUser, dto: CreateProjectDto) {
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.project.findUnique({ where: { code } });
    if (exists) throw new BadRequestException(`Mã dự án "${code}" đã tồn tại.`);

    const proj = await this.prisma.project.create({
      data: {
        code,
        name: dto.name.trim(),
        description: dto.description.trim(),
        repoUrl: dto.repoUrl?.trim() || null,
        status: 'IN_PROGRESS',
        leadId: user.id,
        members: {
          create: {
            userId: user.id,
            position: user.positions[0] || 'FULLSTACK',
            canTest: true,
            isDeliverableVerified: true,
          },
        },
      },
    });
    await this.auditService.log(user.email, 'PROJECT_CREATE', proj.code, `Tạo dự án ${proj.name}`);
    return proj;
  }

  async apply(user: RequestUser, projectId: string, dto: ApplyProjectDto) {
    const proj = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: { members: true },
    });
    if (!proj) throw new NotFoundException('Không tìm thấy dự án.');
    if (proj.members.some((m) => m.userId === user.id)) {
      throw new BadRequestException('Bạn đã là thành viên của dự án này.');
    }
    const app = await this.prisma.projectApplication.create({
      data: {
        projectId,
        userId: user.id,
        position: dto.position,
        note: dto.note.trim(),
      },
    });
    return { id: app.id, status: app.status };
  }

  async reviewApplication(actor: RequestUser, projectId: string, appId: string, dto: ReviewApplicationDto) {
    const app = await this.prisma.projectApplication.findUnique({
      where: { id: appId },
      include: { user: true },
    });
    if (!app || app.projectId !== projectId) throw new NotFoundException('Không tìm thấy đơn ứng tuyển.');

    await this.prisma.projectApplication.update({
      where: { id: appId },
      data: { status: dto.decision as ApprovalStatus, reviewedById: actor.id },
    });

    if (dto.decision === 'APPROVED') {
      await this.prisma.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: app.userId } },
        create: {
          projectId,
          userId: app.userId,
          position: app.position,
          canTest: app.position === 'QA_QC',
        },
        update: {},
      });
    }
    await this.auditService.log(actor.email, 'PROJECT_APP_REVIEW', app.user.email, `${dto.decision} ứng tuyển dự án`);
    return { ok: true };
  }

  async updateMemberFlags(projectId: string, memberId: string, dto: UpdateMemberFlagDto) {
    const m = await this.prisma.projectMember.findUnique({ where: { id: memberId } });
    if (!m || m.projectId !== projectId) throw new NotFoundException('Không tìm thấy thành viên dự án.');
    return this.prisma.projectMember.update({
      where: { id: memberId },
      data: {
        ...(dto.canTest !== undefined ? { canTest: dto.canTest } : {}),
        ...(dto.isDeliverableVerified !== undefined ? { isDeliverableVerified: dto.isDeliverableVerified } : {}),
      },
    });
  }

  async syncGithub(projectId: string) {
    return this.githubSync.syncProject(projectId);
  }

  async releaseProject(actor: RequestUser, projectId: string) {
    const proj = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!proj) throw new NotFoundException('Không tìm thấy dự án.');

    const blockingBugs = await this.prisma.bugReport.count({
      where: {
        projectId,
        severity: { in: ['CRITICAL', 'HIGH'] },
        status: { not: 'CLOSED' },
      },
    });
    if (blockingBugs > 0) {
      throw new BadRequestException(`Cổng nghiệm thu bị chặn: Còn ${blockingBugs} lỗi Nghiêm trọng/Cao chưa được đóng.`);
    }

    const updated = await this.prisma.project.update({
      where: { id: projectId },
      data: { status: 'RELEASED', releasedAt: new Date() },
    });
    await this.auditService.log(actor.email, 'PROJECT_RELEASE', proj.code, 'Đóng dấu xuất xưởng tại Cổng nghiệm thu');
    return { id: updated.id, status: updated.status };
  }

  async issueCertificate(actor: RequestUser, projectId: string, memberEmail: string) {
    const proj = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!proj) throw new NotFoundException('Không tìm thấy dự án.');
    const user = await this.prisma.user.findUnique({ where: { email: memberEmail.toLowerCase().trim() } });
    if (!user) throw new NotFoundException('Không tìm thấy thành viên.');

    const membership = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: user.id } },
    });
    if (!membership) throw new BadRequestException('Người nhận không thuộc dự án này.');

    const existing = await this.prisma.certificate.findUnique({
      where: { userId_projectId: { userId: user.id, projectId } },
    });
    if (existing) {
      return {
        code: existing.code,
        recipientName: user.fullName,
        recipientEmail: user.email,
        projectName: proj.name,
        projectCode: proj.code,
        position: existing.position,
        issuedDate: formatDateVi(existing.issuedDate),
        approvedBy: existing.approvedBy,
        summary: existing.summary,
      };
    }

    const count = await this.prisma.certificate.count();
    const code = `PF-CERT-2026-${String(count + 1).padStart(4, '0')}`;
    const cert = await this.prisma.certificate.create({
      data: {
        code,
        userId: user.id,
        projectId,
        position: membership.position,
        approvedBy: 'Chủ nhiệm Xưởng P407 — FPT Polytechnic Hà Nội',
        summary: `Hoàn thành xuất sắc dự án ${proj.name} (${proj.code})`,
      },
    });

    await this.auditService.log(actor.email, 'ISSUE_CERTIFICATE', user.email, `Cấp chứng chỉ ${cert.code}`);
    return {
      code: cert.code,
      recipientName: user.fullName,
      recipientEmail: user.email,
      projectName: proj.name,
      projectCode: proj.code,
      position: cert.position,
      issuedDate: formatDateVi(cert.issuedDate),
      approvedBy: cert.approvedBy,
      summary: cert.summary,
    };
  }

  async verifyCertificate(code: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: { user: true, project: true },
    });
    if (!cert) throw new NotFoundException(`Không tìm thấy chứng chỉ mã "${code}".`);
    return {
      code: cert.code,
      recipientName: cert.user.fullName,
      recipientEmail: cert.user.email,
      projectName: cert.project.name,
      projectCode: cert.project.code,
      position: cert.position,
      issuedDate: formatDateVi(cert.issuedDate),
      approvedBy: cert.approvedBy,
      summary: cert.summary,
    };
  }
}

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @RequirePerm('project.view.private')
  @Get()
  list() {
    return this.projectsService.listProjects();
  }

  @RequirePerm('project.create')
  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(user, dto);
  }

  @RequirePerm('project.apply')
  @Post(':id/apply')
  apply(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ApplyProjectDto) {
    return this.projectsService.apply(user, id, dto);
  }

  @RequirePerm('project.create')
  @Patch(':id/applications/:appId')
  reviewApplication(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Param('appId') appId: string,
    @Body() dto: ReviewApplicationDto,
  ) {
    return this.projectsService.reviewApplication(user, id, appId, dto);
  }

  @RequirePerm('project.create')
  @Patch(':id/members/:memberId')
  updateMemberFlags(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberFlagDto,
  ) {
    return this.projectsService.updateMemberFlags(id, memberId, dto);
  }

  @RequirePerm('project.view.private')
  @Post(':id/github-sync')
  syncGithub(@Param('id') id: string) {
    return this.projectsService.syncGithub(id);
  }

  @RequirePerm('project.complete')
  @Post(':id/release')
  release(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.projectsService.releaseProject(user, id);
  }

  @RequirePerm('project.complete')
  @Post(':id/certificates')
  issueCertificate(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: IssueCertificateDto,
  ) {
    return this.projectsService.issueCertificate(user, id, dto.memberEmail);
  }
}

@Controller('certificates')
export class CertificatesController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Public()
  @Get('verify/:code')
  verify(@Param('code') code: string) {
    return this.projectsService.verifyCertificate(code);
  }
}

@Module({
  controllers: [ProjectsController, CertificatesController],
  providers: [ProjectsService, GithubSyncService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
