import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AccountStatus, AchievementCategory, UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsEmail, IsEnum, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { AuditService, ROLE_ORDER } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi, formatDateVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

class WhitelistEntryDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsEmail()
  email!: string;

  @IsEnum(UserRole)
  role!: UserRole;
}

class AddWhitelistDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WhitelistEntryDto)
  entries!: WhitelistEntryDto[];
}

class UpdateUserStatusDto {
  @IsEnum(AccountStatus)
  status!: AccountStatus;
}

class GrantAchievementDto {
  @IsString()
  @MinLength(4)
  title!: string;

  @IsEnum(AchievementCategory)
  category!: AchievementCategory;

  @IsOptional()
  @IsString()
  projectCode?: string;

  @IsString()
  @MinLength(4)
  detail!: string;
}

class TogglePermDto {
  @IsEnum(UserRole)
  role!: UserRole;

  @IsString()
  nodeId!: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async addWhitelist(actor: RequestUser, dto: AddWhitelistDto) {
    const existingUsers = await this.prisma.user.findMany({ select: { email: true } });
    const existSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

    const createdEmails: string[] = [];
    const skipped: Array<{ email: string; reason: string }> = [];

    for (const item of dto.entries) {
      const email = item.email.toLowerCase().trim();
      if (!email.endsWith('@fpt.edu.vn')) {
        skipped.push({ email, reason: 'Sai định dạng @fpt.edu.vn' });
        continue;
      }
      if (existSet.has(email)) {
        skipped.push({ email, reason: 'Email đã tồn tại trong xưởng' });
        continue;
      }
      await this.prisma.user.create({
        data: {
          email,
          fullName: item.fullName.trim(),
          role: item.role,
          status: 'PENDING_ACTIVATION',
          positions: ['FRONTEND'],
          teamName: item.role === 'TRAINEE' ? 'Ban Đào tạo' : 'Ban Kỹ thuật',
        },
      });
      existSet.add(email);
      createdEmails.push(email);
    }

    if (createdEmails.length > 0) {
      await this.auditService.log(actor.email, 'WHITELIST_ADD', `${createdEmails.length} tài khoản`, createdEmails.join(', '));
    }

    return { addedCount: createdEmails.length, skipped };
  }

  async updateUserStatus(actor: RequestUser, userId: string, status: AccountStatus) {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException('Không tìm thấy tài khoản.');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        status,
        ...(status === 'LOCKED' ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    await this.auditService.log(actor.email, 'USER_STATUS', target.email, `Đổi trạng thái sang ${status}`);
    return { id: updated.id, status: updated.status };
  }

  async grantAchievement(actor: RequestUser, userId: string, dto: GrantAchievementDto) {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException('Không tìm thấy thành viên.');

    const ach = await this.prisma.achievement.create({
      data: {
        userId,
        title: dto.title.trim(),
        category: dto.category,
        projectCode: dto.projectCode?.trim() || null,
        detail: dto.detail.trim(),
        grantedById: actor.id,
      },
    });

    await this.auditService.log(actor.email, 'GRANT_ACHIEVEMENT', target.email, `Cấp thẻ thành tựu: ${ach.title}`);
    return {
      id: ach.id,
      title: ach.title,
      category: ach.category,
      projectCode: ach.projectCode || undefined,
      issuedDate: formatDateVi(ach.issuedDate),
      detail: ach.detail,
    };
  }

  async getPolyPerms() {
    const rows = await this.prisma.rolePermission.findMany();
    const matrix: Record<UserRole, string[]> = {
      TRAINEE: [],
      MEMBER: [],
      TEAM_LEAD: [],
      LAB_MANAGER: [],
      DEVELOPER: [],
    };
    for (const r of rows) {
      matrix[r.role].push(r.nodeId);
    }
    return matrix;
  }

  async togglePerm(actor: RequestUser, dto: TogglePermDto) {
    if (!ROLE_ORDER.includes(dto.role)) throw new BadRequestException('Vai trò không hợp lệ.');
    const existing = await this.prisma.rolePermission.findUnique({
      where: { role_nodeId: { role: dto.role, nodeId: dto.nodeId } },
    });
    if (existing) {
      await this.prisma.rolePermission.delete({
        where: { role_nodeId: { role: dto.role, nodeId: dto.nodeId } },
      });
    } else {
      await this.prisma.rolePermission.create({
        data: { role: dto.role, nodeId: dto.nodeId },
      });
    }
    await this.auditService.log(actor.email, 'POLYPERMS_UPDATE', dto.role, `Đổi nút quyền ${dto.nodeId}`);
    return this.getPolyPerms();
  }

  async getAuditLogs() {
    const logs = await this.prisma.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 100,
    });
    return logs.map((l) => ({
      id: l.id,
      timestamp: formatDateTimeVi(l.timestamp),
      actor: l.actorEmail,
      action: l.action,
      target: l.target,
      detail: l.detail,
    }));
  }

  async exportAttendanceCsv(): Promise<string> {
    const users = await this.prisma.user.findMany({
      include: { achievements: true },
      orderBy: { attendanceRate: 'desc' },
    });
    const header = 'Ho ten,Email,Vai tro,Trang thai,Chuyen can (%),Chuoi tuan,So the thanh tuu\n';
    const body = users
      .map(
        (u) =>
          `"${u.fullName}","${u.email}","${u.role}","${u.status}",${u.attendanceRate},${u.streakWeeks},${u.achievements.length}`,
      )
      .join('\n');
    return `\uFEFF${header}${body}`;
  }
}

@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @RequirePerm('member.create')
  @Post('whitelist')
  addWhitelist(@CurrentUser() user: RequestUser, @Body() dto: AddWhitelistDto) {
    return this.adminService.addWhitelist(user, dto);
  }

  @RequirePerm('member.status.manage')
  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminService.updateUserStatus(user, id, dto.status);
  }

  @RequirePerm('reward.grant')
  @Post('users/:id/achievements')
  grantAchievement(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: GrantAchievementDto,
  ) {
    return this.adminService.grantAchievement(user, id, dto);
  }

  @RequirePerm('system.config.manage', 'member.status.manage')
  @Get('polyperms')
  getPolyPerms() {
    return this.adminService.getPolyPerms();
  }

  @RequirePerm('system.config.manage')
  @Patch('polyperms/toggle')
  togglePerm(@CurrentUser() user: RequestUser, @Body() dto: TogglePermDto) {
    return this.adminService.togglePerm(user, dto);
  }

  @RequirePerm('member.status.manage', 'system.config.manage')
  @Get('audit-logs')
  getAuditLogs() {
    return this.adminService.getAuditLogs();
  }

  @RequirePerm('member.status.manage', 'member.create')
  @Get('reports/attendance.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="polyfactory-chuyen-can.csv"')
  exportCsv() {
    return this.adminService.exportAttendanceCsv();
  }
}

@Module({
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
