import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { BugSeverity, BugStatus, TestResultStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, Matches, MinLength, ValidateNested } from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

class EvidenceLinkDto {
  @IsString()
  name!: string;

  @IsString()
  @Matches(/^https?:\/\/.+/, { message: 'Link minh chứng phải bắt đầu bằng https://' })
  url!: string;
}

class UpdateTestResultDto {
  @IsEnum(TestResultStatus)
  status!: TestResultStatus;

  @IsString()
  actualResult!: string;
}

class CreateBugDto {
  @IsString()
  projectId!: string;

  @IsString()
  @MinLength(4)
  title!: string;

  @IsEnum(BugSeverity)
  severity!: BugSeverity;

  @IsString()
  stepsToReproduce!: string;

  @IsString()
  expectedResult!: string;

  @IsString()
  actualResult!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvidenceLinkDto)
  evidenceUrls?: EvidenceLinkDto[];
}

class UpdateBugStatusDto {
  @IsEnum(BugStatus)
  status!: BugStatus;

  @IsOptional()
  @IsString()
  fixReference?: string;
}

class TriageBugDto {
  @IsEnum(BugSeverity)
  severity!: BugSeverity;

  @IsOptional()
  @IsString()
  fixerEmail?: string;
}

@Injectable()
export class TestingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getOverview(projectId?: string) {
    const where = projectId ? { projectId } : undefined;
    const [testCases, testRuns, bugs] = await Promise.all([
      this.prisma.testCase.findMany({ where, orderBy: { code: 'asc' } }),
      this.prisma.testRun.findMany({
        where,
        include: { tester: true, results: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.bugReport.findMany({
        where,
        include: { reporter: true, fixer: true },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return {
      testCases: testCases.map((tc) => ({
        id: tc.id,
        projectId: tc.projectId,
        code: tc.code,
        title: tc.title,
        precondition: tc.precondition,
        steps: tc.steps,
        expectedResult: tc.expectedResult,
      })),
      testRuns: testRuns.map((run) => ({
        id: run.id,
        projectId: run.projectId,
        title: run.title,
        testerName: run.tester.fullName,
        testerEmail: run.tester.email,
        createdAt: formatDateTimeVi(run.createdAt),
        status: run.status,
        results: run.results.map((r) => ({
          id: r.id,
          testCaseId: r.testCaseId,
          status: r.status,
          actualResult: r.actualResult || '',
        })),
      })),
      bugs: bugs.map((b) => ({
        id: b.id,
        projectId: b.projectId,
        code: b.code,
        title: b.title,
        severity: b.severity,
        status: b.status,
        stepsToReproduce: b.stepsToReproduce,
        expectedResult: b.expectedResult,
        actualResult: b.actualResult,
        reporterEmail: b.reporter.email,
        reporterName: b.reporter.fullName,
        fixerEmail: b.fixer?.email || undefined,
        fixerName: b.fixer?.fullName || undefined,
        fixReference: b.fixReference || undefined,
        evidenceUrls: (b.evidenceLinksJson as Array<{ name: string; url: string }>) || [],
        updatedAt: formatDateTimeVi(b.updatedAt),
      })),
    };
  }

  async updateTestRunResult(runId: string, resultId: string, dto: UpdateTestResultDto) {
    const res = await this.prisma.testRunResult.findUnique({ where: { id: resultId } });
    if (!res || res.runId !== runId) throw new NotFoundException('Không tìm thấy bước kiểm thử.');
    return this.prisma.testRunResult.update({
      where: { id: resultId },
      data: { status: dto.status, actualResult: dto.actualResult },
    });
  }

  async closeTestRun(actor: RequestUser, runId: string) {
    const run = await this.prisma.testRun.update({
      where: { id: runId },
      data: { status: 'CLOSED', closedAt: new Date() },
    });
    await this.auditService.log(actor.email, 'TEST_RUN_CLOSE', run.title, 'Đóng phiên chạy kiểm thử');
    return { id: run.id, status: run.status };
  }

  async createBug(actor: RequestUser, dto: CreateBugDto) {
    const count = await this.prisma.bugReport.count({ where: { projectId: dto.projectId } });
    const code = `BUG-${count + 14}`;
    const bug = await this.prisma.bugReport.create({
      data: {
        projectId: dto.projectId,
        code,
        title: dto.title.trim(),
        severity: dto.severity,
        status: 'OPEN',
        stepsToReproduce: dto.stepsToReproduce.trim(),
        expectedResult: dto.expectedResult.trim(),
        actualResult: dto.actualResult.trim(),
        reporterId: actor.id,
        evidenceLinksJson: (dto.evidenceUrls || []) as unknown as object,
      },
      include: { reporter: true },
    });
    await this.auditService.log(actor.email, 'BUG_REPORT', bug.code, bug.title);
    return {
      id: bug.id,
      projectId: bug.projectId,
      code: bug.code,
      title: bug.title,
      severity: bug.severity,
      status: bug.status,
      stepsToReproduce: bug.stepsToReproduce,
      expectedResult: bug.expectedResult,
      actualResult: bug.actualResult,
      reporterEmail: bug.reporter.email,
      reporterName: bug.reporter.fullName,
      evidenceUrls: (bug.evidenceLinksJson as Array<{ name: string; url: string }>) || [],
      updatedAt: formatDateTimeVi(bug.updatedAt),
    };
  }

  async updateBugStatus(actor: RequestUser, bugId: string, dto: UpdateBugStatusDto) {
    const bug = await this.prisma.bugReport.findUnique({ where: { id: bugId } });
    if (!bug) throw new NotFoundException('Không tìm thấy lỗi.');

    if (dto.status === 'CLOSED') {
      const canVerify = await this.auditService.hasPermission(actor.role, 'testing.bug.verify');
      if (!canVerify) {
        throw new ForbiddenException('Bạn không có quyền xác minh đóng lỗi.');
      }
      if (bug.fixerId && bug.fixerId === actor.id) {
        throw new ForbiddenException('Vi phạm luật 4 mắt: Người sửa lỗi không thể tự xác minh đóng lỗi của chính mình.');
      }
    }

    if (dto.status === 'RESOLVED' && !dto.fixReference?.trim() && !bug.fixReference) {
      throw new BadRequestException('Vui lòng nhập mã PR hoặc Commit đã sửa khi chuyển trạng thái Đã sửa.');
    }

    const updated = await this.prisma.bugReport.update({
      where: { id: bugId },
      data: {
        status: dto.status,
        fixReference: dto.fixReference?.trim() || bug.fixReference,
        ...(dto.status === 'RESOLVED' && !bug.fixerId ? { fixerId: actor.id } : {}),
        ...(dto.status === 'CLOSED' ? { verifierId: actor.id } : {}),
      },
    });
    await this.auditService.log(actor.email, 'BUG_STATUS', bug.code, `Chuyển trạng thái sang ${dto.status}`);
    return updated;
  }

  async triageBug(actor: RequestUser, bugId: string, dto: TriageBugDto) {
    const fixer = dto.fixerEmail
      ? await this.prisma.user.findUnique({ where: { email: dto.fixerEmail.toLowerCase().trim() } })
      : null;
    const updated = await this.prisma.bugReport.update({
      where: { id: bugId },
      data: {
        severity: dto.severity,
        ...(fixer ? { fixerId: fixer.id } : {}),
      },
    });
    await this.auditService.log(actor.email, 'BUG_TRIAGE', updated.code, `Mức ${dto.severity}${fixer ? ` · Giao ${fixer.email}` : ''}`);
    return updated;
  }
}

@Controller('testing')
export class TestingController {
  constructor(private readonly testingService: TestingService) {}

  @RequirePerm('testing.run.execute', 'testing.bug.report', 'testing.bug.verify')
  @Get('overview')
  getAllOverview() {
    return this.testingService.getOverview();
  }

  @RequirePerm('testing.run.execute', 'testing.bug.report', 'testing.bug.verify')
  @Get('projects/:projectId/overview')
  getProjectOverview(@Param('projectId') projectId: string) {
    return this.testingService.getOverview(projectId);
  }

  @RequirePerm('testing.run.execute')
  @Patch('runs/:runId/results/:resultId')
  updateResult(
    @Param('runId') runId: string,
    @Param('resultId') resultId: string,
    @Body() dto: UpdateTestResultDto,
  ) {
    return this.testingService.updateTestRunResult(runId, resultId, dto);
  }

  @RequirePerm('testing.run.execute')
  @Post('runs/:runId/close')
  closeRun(@CurrentUser() user: RequestUser, @Param('runId') runId: string) {
    return this.testingService.closeTestRun(user, runId);
  }

  @RequirePerm('testing.bug.report')
  @Post('bugs')
  createBug(@CurrentUser() user: RequestUser, @Body() dto: CreateBugDto) {
    return this.testingService.createBug(user, dto);
  }

  @RequirePerm('testing.bug.report', 'testing.bug.verify')
  @Patch('bugs/:bugId/status')
  updateBugStatus(
    @CurrentUser() user: RequestUser,
    @Param('bugId') bugId: string,
    @Body() dto: UpdateBugStatusDto,
  ) {
    return this.testingService.updateBugStatus(user, bugId, dto);
  }

  @RequirePerm('project.create', 'testing.bug.verify')
  @Patch('bugs/:bugId/triage')
  triageBug(
    @CurrentUser() user: RequestUser,
    @Param('bugId') bugId: string,
    @Body() dto: TriageBugDto,
  ) {
    return this.testingService.triageBug(user, bugId, dto);
  }
}

@Module({
  controllers: [TestingController],
  providers: [TestingService],
  exports: [TestingService],
})
export class TestingModule {}
