import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { BroadcastAudience, BroadcastKind } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../mail/mail.module';
import { RealtimeGateway } from '../../realtime/realtime.module';

export class CreateBroadcastDto {
  @IsEnum(BroadcastKind)
  kind!: BroadcastKind;

  @IsString()
  @MinLength(4)
  title!: string;

  @IsString()
  @MinLength(6)
  content!: string;

  @IsEnum(BroadcastAudience)
  audienceType!: BroadcastAudience;

  @IsOptional()
  @IsString()
  targetTeam?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetUserIds?: string[];

  @IsOptional()
  @IsString()
  eventTimeOrDue?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;

  @IsOptional()
  @IsBoolean()
  requireAckModal?: boolean;
}

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly realtime: RealtimeGateway,
    private readonly mailService: MailService,
  ) {}

  private computeAckStats(
    bc: {
      audienceType: BroadcastAudience;
      targetTeam: string | null;
      targetUserIds: string[];
      acks: { userId: string }[];
    },
    activeUsers: { id: string; fullName: string; teamName: string }[],
    includeUnackedNames: boolean,
  ) {
    const targetSet = bc.audienceType === 'USERS' ? new Set(bc.targetUserIds) : null;
    const eligibleUsers = activeUsers.filter((u) => {
      if (bc.audienceType === 'ALL') return true;
      if (bc.audienceType === 'TEAM') return u.teamName === bc.targetTeam;
      if (bc.audienceType === 'USERS') return targetSet?.has(u.id) ?? false;
      return false;
    });
    const ackSet = new Set(bc.acks.map((a) => a.userId));
    const eligibleCount = eligibleUsers.length;
    const unackedUserNames = includeUnackedNames
      ? eligibleUsers.filter((u) => !ackSet.has(u.id)).map((u) => u.fullName)
      : undefined;
    return { eligibleCount, unackedUserNames };
  }

  async listBroadcasts(user: RequestUser, query: { filter?: string; q?: string }) {
    const canViewAckStats =
      (await this.auditService.hasPermission(user.role, 'room.status.update')) ||
      (await this.auditService.hasPermission(user.role, 'schedule.assign'));

    const [items, activeUsers] = await Promise.all([
      this.prisma.workshopBroadcast.findMany({
        include: { createdBy: true, acks: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, fullName: true, teamName: true },
      }),
    ]);

    const activeUserNameById = new Map(activeUsers.map((u) => [u.id, u.fullName]));

    const formatted = items.map((bc) => {
      const { eligibleCount, unackedUserNames } = this.computeAckStats(
        bc,
        activeUsers,
        canViewAckStats,
      );
      const targetUserNames =
        bc.audienceType === 'USERS'
          ? bc.targetUserIds
              .map((uid) => activeUserNameById.get(uid))
              .filter((name): name is string => Boolean(name))
          : undefined;
      return {
        id: bc.id,
        kind: bc.kind,
        title: bc.title,
        content: bc.content,
        audienceType: bc.audienceType,
        targetTeam: bc.targetTeam || undefined,
        targetUserIds: bc.targetUserIds,
        ...(targetUserNames ? { targetUserNames } : {}),
        eventTimeOrDue: bc.eventTimeOrDue || undefined,
        location: bc.location || undefined,
        channels: bc.sendEmail ? ['WEB_ZALO_APP', 'EMAIL_FPT'] : ['WEB_ZALO_APP'],
        sendEmail: bc.sendEmail,
        requireAckModal: Boolean(bc.requireAckModal),
        createdAt: formatDateTimeVi(bc.createdAt),
        createdAtIso: bc.createdAt.toISOString(),
        createdBy: bc.createdBy.fullName,
        acknowledgedByIds: bc.acks.map((a) => a.userId),
        eligibleCount,
        ...(canViewAckStats ? { unackedUserNames } : {}),
      };
    });

    return formatted.filter((bc) => {
      if (query.filter === 'EVENT' && bc.kind !== 'EVENT' && bc.kind !== 'ROOM_CHANGE') return false;
      if (query.filter === 'TASK' && bc.kind !== 'TASK' && bc.kind !== 'REMINDER') return false;
      if (query.filter === 'UNACKED' && bc.acknowledgedByIds.includes(user.id)) return false;
      if (query.filter === 'MINE') {
        const isMine =
          bc.audienceType === 'ALL' ||
          (bc.audienceType === 'TEAM' && bc.targetTeam === user.teamName) ||
          (bc.audienceType === 'USERS' && bc.targetUserIds.includes(user.id));
        if (!isMine) return false;
      }
      if (query.q?.trim()) {
        const q = query.q.trim().toLowerCase();
        const hay = `${bc.title} ${bc.content} ${bc.createdBy} ${bc.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async createBroadcast(user: RequestUser, dto: CreateBroadcastDto) {
    const canRoom = await this.auditService.hasPermission(user.role, 'room.status.update');
    const canSchedule = await this.auditService.hasPermission(user.role, 'schedule.assign');
    if (!canRoom && !canSchedule) {
      throw new ForbiddenException('Chỉ Trưởng ca / Quản lý mới được tạo thông báo xưởng.');
    }

    if (dto.audienceType === 'USERS' && (!dto.targetUserIds || dto.targetUserIds.length === 0)) {
      throw new BadRequestException('Hãy chọn ít nhất 1 thành viên được giao.');
    }

    const requireAckModal = dto.requireAckModal ?? (dto.kind === 'ROOM_CHANGE');
    const cleanTargetTeam = dto.audienceType === 'TEAM' ? dto.targetTeam?.trim() || null : null;

    const bc = await this.prisma.workshopBroadcast.create({
      data: {
        kind: dto.kind,
        title: dto.title.trim(),
        content: dto.content.trim(),
        audienceType: dto.audienceType,
        targetTeam: cleanTargetTeam,
        targetUserIds: dto.audienceType === 'USERS' ? dto.targetUserIds || [] : [],
        eventTimeOrDue: dto.eventTimeOrDue?.trim() || null,
        location: dto.location?.trim() || null,
        sendEmail: Boolean(dto.sendEmail),
        requireAckModal,
        createdById: user.id,
        acks: { create: { userId: user.id } },
      },
      include: { createdBy: true, acks: true },
    });

    // Resolve recipient users
    let recipients = await this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, fullName: true, email: true, teamName: true, emailAlertEnabled: true },
    });
    if (dto.audienceType === 'TEAM') {
      recipients = recipients.filter((r) => r.teamName === cleanTargetTeam);
    } else if (dto.audienceType === 'USERS') {
      const targetSet = new Set(dto.targetUserIds || []);
      recipients = recipients.filter((r) => targetSet.has(r.id));
    }

    const notifType = dto.kind === 'ROOM_CHANGE' ? 'URGENT' : 'EVENT';
    if (recipients.length > 0) {
      await this.prisma.notification.createMany({
        data: recipients.map((r) => ({
          userId: r.id,
          broadcastId: bc.id,
          title: bc.title,
          message: bc.content,
          type: notifType,
          route: '/announcements',
          isRead: r.id === user.id,
        })),
      });
    }

    const ackSet = new Set(bc.acks.map((a) => a.userId));
    const eligibleCount = recipients.length;
    const unackedUserNames = recipients
      .filter((r) => !ackSet.has(r.id))
      .map((r) => r.fullName);
    const recipientNameById = new Map(recipients.map((r) => [r.id, r.fullName]));
    const targetUserNames =
      bc.audienceType === 'USERS'
        ? bc.targetUserIds
            .map((uid) => recipientNameById.get(uid))
            .filter((name): name is string => Boolean(name))
        : undefined;

    const wsPayload = {
      id: bc.id,
      kind: bc.kind,
      title: bc.title,
      content: bc.content,
      audienceType: bc.audienceType,
      targetTeam: bc.targetTeam || undefined,
      targetUserIds: bc.targetUserIds,
      ...(targetUserNames ? { targetUserNames } : {}),
      eventTimeOrDue: bc.eventTimeOrDue || undefined,
      location: bc.location || undefined,
      channels: bc.sendEmail ? ['WEB_ZALO_APP', 'EMAIL_FPT'] : ['WEB_ZALO_APP'],
      sendEmail: bc.sendEmail,
      requireAckModal: Boolean(bc.requireAckModal),
      createdAt: formatDateTimeVi(bc.createdAt),
      createdAtIso: bc.createdAt.toISOString(),
      createdBy: bc.createdBy.fullName,
      acknowledgedByIds: bc.acks.map((a) => a.userId),
      eligibleCount,
    };
    const payload = {
      ...wsPayload,
      unackedUserNames,
    };

    const targetIds = recipients.map((r) => r.id);
    this.realtime.emitToAll('broadcast:new', wsPayload);
    this.realtime.emitToUsers(targetIds, 'notification:new', {
      id: `n-bc-${bc.id}`,
      broadcastId: bc.id,
      title: bc.title,
      message: bc.content,
      type: notifType,
      createdAt: 'Vừa xong',
      isRead: false,
      route: '/announcements',
    });

    if (dto.sendEmail) {
      const mailTargets = recipients.filter((r) => r.emailAlertEnabled).map((r) => r.email);
      await this.mailService.sendSelectiveAlert(
        mailTargets,
        bc.title,
        `<p>${bc.content}</p>${bc.eventTimeOrDue ? `<p>Thời gian/Hạn: <strong>${bc.eventTimeOrDue}</strong></p>` : ''}${
          bc.location ? `<p>Địa điểm: <strong>${bc.location}</strong></p>` : ''
        }`,
      );
    }

    await this.auditService.log(
      user.email,
      'BROADCAST_SEND',
      bc.audienceType === 'ALL' ? 'Toàn xưởng' : bc.targetTeam || `${bc.targetUserIds.length} người`,
      `${bc.title}${bc.sendEmail ? ' [+Email SMTP]' : ''}`,
    );

    return payload;
  }

  async markBroadcastRead(user: RequestUser, broadcastId: string) {
    await this.prisma.broadcastAck.upsert({
      where: { broadcastId_userId: { broadcastId, userId: user.id } },
      create: { broadcastId, userId: user.id },
      update: {},
    });
    await this.prisma.notification.updateMany({
      where: { userId: user.id, broadcastId },
      data: { isRead: true },
    });
    this.realtime.emitToAll('broadcast:ack', { broadcastId, userId: user.id, acked: true });
    return { broadcastId, acked: true };
  }

  async markAllBroadcastsRead(user: RequestUser) {
    const nonMandatoryBroadcasts = await this.prisma.workshopBroadcast.findMany({
      where: { requireAckModal: false },
      select: { id: true },
    });
    const broadcastIds = nonMandatoryBroadcasts.map((b) => b.id);
    if (broadcastIds.length > 0) {
      await this.prisma.broadcastAck.createMany({
        data: broadcastIds.map((broadcastId) => ({ broadcastId, userId: user.id })),
        skipDuplicates: true,
      });
      await this.prisma.notification.updateMany({
        where: { userId: user.id, isRead: false, broadcastId: { in: broadcastIds } },
        data: { isRead: true },
      });
    }
    return { ok: true, count: broadcastIds.length };
  }

  async toggleAck(user: RequestUser, broadcastId: string) {
    const existing = await this.prisma.broadcastAck.findUnique({
      where: { broadcastId_userId: { broadcastId, userId: user.id } },
    });
    let acked = false;
    if (existing) {
      await this.prisma.broadcastAck.delete({ where: { id: existing.id } });
      acked = false;
    } else {
      await this.prisma.broadcastAck.create({ data: { broadcastId, userId: user.id } });
      await this.prisma.notification.updateMany({
        where: { userId: user.id, broadcastId },
        data: { isRead: true },
      });
      acked = true;
    }
    this.realtime.emitToAll('broadcast:ack', { broadcastId, userId: user.id, acked });
    return { broadcastId, acked };
  }

  async listNotifications(user: RequestUser) {
    const canProjects = await this.auditService.hasPermission(user.role, 'project.view.private');
    const canTesting =
      (await this.auditService.hasPermission(user.role, 'testing.run.execute')) ||
      (await this.auditService.hasPermission(user.role, 'testing.bug.report'));

    const rows = await this.prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    return rows
      .filter((n) => {
        if (n.route?.startsWith('/projects') && !canProjects) return false;
        if (n.route?.startsWith('/testing') && !canTesting) return false;
        return true;
      })
      .map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        createdAt: formatDateTimeVi(n.createdAt),
        isRead: n.isRead,
        route: n.route || undefined,
        broadcastId: n.broadcastId || undefined,
      }));
  }

  async markRead(user: RequestUser, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId: user.id },
      data: { isRead: true },
    });
    return { ok: true };
  }

  async markAllRead(user: RequestUser) {
    await this.prisma.notification.updateMany({
      where: { userId: user.id, isRead: false, broadcastId: null },
      data: { isRead: true },
    });
    return { ok: true };
  }
}

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query('filter') filter?: string, @Query('q') q?: string) {
    return this.service.listBroadcasts(user, { filter, q });
  }

  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateBroadcastDto) {
    return this.service.createBroadcast(user, dto);
  }

  @Post(':id/ack')
  toggleAck(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.toggleAck(user, id);
  }

  @Post(':id/read')
  markBroadcastRead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.markBroadcastRead(user, id);
  }

  @Post('read-all')
  markAllBroadcastsRead(@CurrentUser() user: RequestUser) {
    return this.service.markAllBroadcastsRead(user);
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: AnnouncementsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.service.listNotifications(user);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.markRead(user, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: RequestUser) {
    return this.service.markAllRead(user);
  }
}

@Module({
  controllers: [AnnouncementsController, NotificationsController],
  providers: [AnnouncementsService],
  exports: [AnnouncementsService],
})
export class AnnouncementsModule {}
