import { Body, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, Patch, Query } from '@nestjs/common';
import { PositionKey, UserRole } from '@prisma/client';
import { ArrayMinSize, IsArray, IsBoolean, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { buildUsersResponse, formatDateVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

class UpdateProfileDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^[a-zA-Z0-9-]+$/, {
    message: 'GitHub Username chỉ được chứa chữ cái, chữ số và dấu gạch ngang (-).',
  })
  githubUsername?: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(PositionKey, { each: true })
  positions!: PositionKey[];

  @IsBoolean()
  isAvailable!: boolean;
}

class UpdateNotificationPrefsDto {
  @IsBoolean()
  emailAlertEnabled!: boolean;
}

const HIGH_ROLES: ReadonlySet<UserRole> = new Set<UserRole>(['TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER']);

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listUsers(viewer: RequestUser, query: { skill?: string; team?: string; available?: string; q?: string }) {
    if (!HIGH_ROLES.has(viewer.role)) {
      throw new ForbiddenException('Chỉ Trưởng nhóm / Chủ nhiệm xưởng mới có quyền xem danh sách nhân sự toàn xưởng.');
    }

    const users = await this.prisma.user.findMany({
      include: { achievements: true },
      orderBy: [{ attendanceRate: 'desc' }, { fullName: 'asc' }],
    });
    const formatted = await buildUsersResponse(this.prisma, users, viewer);

    return formatted.filter((u) => {
      if (query.available === 'true' && !u.isAvailable) return false;
      if (query.team && query.team !== 'ALL' && u.teamName !== query.team) return false;
      if (query.skill && query.skill !== 'ALL') {
        if (query.skill === 'DEV_ALL') {
          const isDev = u.positions.some((p) => p !== 'QA_QC');
          if (!isDev) return false;
        } else if (!u.positions.includes(query.skill as PositionKey)) {
          return false;
        }
      }
      if (query.q?.trim()) {
        const needle = query.q.trim().toLowerCase();
        const hay = `${u.fullName} ${u.email} ${u.teamName} ${u.achievements.map((a) => `${a.title} ${a.projectCode || ''}`).join(' ')}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }

  async updateOwnProfile(user: RequestUser, dto: UpdateProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: dto.fullName.trim(),
        githubUsername: dto.githubUsername?.trim() || null,
        positions: Array.from(new Set(dto.positions)),
        isAvailable: dto.isAvailable,
      },
      include: { achievements: true },
    });
    await this.auditService.log(user.email, 'PROFILE_UPDATE', user.email, 'Cập nhật thông tin & thẻ chuyên môn');
    const [res] = await buildUsersResponse(this.prisma, [updated], user);
    return res;
  }

  async updateNotificationPrefs(user: RequestUser, dto: UpdateNotificationPrefsDto) {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { emailAlertEnabled: dto.emailAlertEnabled },
      include: { achievements: true },
    });
    const [res] = await buildUsersResponse(this.prisma, [updated], user);
    return res;
  }

  async getMemberAchievements(viewer: RequestUser, id: string) {
    if (viewer.id !== id && !HIGH_ROLES.has(viewer.role)) {
      if (viewer.role !== 'MEMBER') {
        throw new ForbiddenException('Bạn chỉ có thể xem thông tin thành viên trong cùng dự án.');
      }
      const sharedMembership = await this.prisma.projectMember.findFirst({
        where: {
          userId: id,
          project: { members: { some: { userId: viewer.id } } },
        },
        select: { id: true },
      });
      if (!sharedMembership) {
        throw new ForbiddenException('Bạn chỉ có thể xem thông tin thành viên trong cùng dự án.');
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        achievements: true,
        certificates: { include: { project: true } },
      },
    });
    if (!user) throw new NotFoundException('Không tìm thấy thành viên.');
    const [formatted] = await buildUsersResponse(this.prisma, [user], viewer);
    return {
      ...formatted,
      certificates: user.certificates.map((c) => ({
        code: c.code,
        recipientName: user.fullName,
        recipientEmail: user.email,
        projectName: c.project.name,
        projectCode: c.project.code,
        position: c.position,
        issuedDate: formatDateVi(c.issuedDate),
        approvedBy: c.approvedBy,
        summary: c.summary,
      })),
    };
  }
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @RequirePerm('member.view')
  @Get()
  listUsers(
    @CurrentUser() user: RequestUser,
    @Query('skill') skill?: string,
    @Query('team') team?: string,
    @Query('available') available?: string,
    @Query('q') q?: string,
  ) {
    return this.usersService.listUsers(user, { skill, team, available, q });
  }

  @Patch('me/profile')
  updateOwnProfile(@CurrentUser() user: RequestUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateOwnProfile(user, dto);
  }

  @Patch('me/notification-prefs')
  updateNotificationPrefs(@CurrentUser() user: RequestUser, @Body() dto: UpdateNotificationPrefsDto) {
    return this.usersService.updateNotificationPrefs(user, dto);
  }

  @RequirePerm('member.view')
  @Get(':id/achievements')
  getMemberAchievements(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.usersService.getMemberAchievements(user, id);
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
