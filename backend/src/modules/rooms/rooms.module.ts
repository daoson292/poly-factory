import { Body, Controller, Get, Injectable, Module, Patch } from '@nestjs/common';
import { RoomStatusType } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../mail/mail.module';
import { RealtimeGateway } from '../../realtime/realtime.module';

class UpdateRoomDto {
  @IsEnum(RoomStatusType)
  status!: RoomStatusType;

  @IsString()
  note!: string;

  @IsOptional()
  @IsString()
  temporaryRoom?: string;

  @IsOptional()
  @IsString()
  revertAt?: string;

  @IsOptional()
  @IsBoolean()
  autoBroadcast?: boolean;

  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;
}

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly realtime: RealtimeGateway,
    private readonly mailService: MailService,
  ) {}

  async getCurrentRoom() {
    const room = await this.prisma.roomState.findUnique({
      where: { roomCode: 'P407' },
      include: { updatedBy: true },
    });
    if (!room) {
      return {
        roomCode: 'P407',
        status: 'OPEN',
        note: 'Xưởng mở cửa trực bình thường.',
        updatedAt: 'Hôm nay',
        updatedBy: 'Hệ thống',
      };
    }
    return {
      roomCode: room.roomCode,
      status: room.status,
      note: room.note,
      temporaryRoom: room.temporaryRoom || undefined,
      revertAt: room.revertAt || undefined,
      updatedAt: formatDateTimeVi(room.updatedAt),
      updatedBy: room.updatedBy.fullName,
    };
  }

  async updateRoom(user: RequestUser, dto: UpdateRoomDto) {
    const cleanTemp =
      dto.status === 'MAINTENANCE' || (dto.status === 'OPEN' && dto.temporaryRoom?.trim())
        ? dto.temporaryRoom?.trim() || 'P409'
        : null;
    const cleanRevert = cleanTemp ? dto.revertAt?.trim() || 'Hết hôm nay' : null;

    const updated = await this.prisma.roomState.upsert({
      where: { roomCode: 'P407' },
      create: {
        roomCode: 'P407',
        status: dto.status,
        note: dto.note.trim() || 'Cập nhật trạng thái phòng xưởng.',
        temporaryRoom: cleanTemp,
        revertAt: cleanRevert,
        updatedById: user.id,
      },
      update: {
        status: dto.status,
        note: dto.note.trim() || undefined,
        temporaryRoom: cleanTemp,
        revertAt: cleanRevert,
        updatedById: user.id,
      },
      include: { updatedBy: true },
    });

    const formattedRoom = {
      roomCode: updated.roomCode,
      status: updated.status,
      note: updated.note,
      temporaryRoom: updated.temporaryRoom || undefined,
      revertAt: updated.revertAt || undefined,
      updatedAt: formatDateTimeVi(updated.updatedAt),
      updatedBy: updated.updatedBy.fullName,
    };

    this.realtime.emitToAll('room:updated', formattedRoom);
    await this.auditService.log(
      user.email,
      'ROOM_STATUS',
      `Phòng ${updated.roomCode}`,
      `Chuyển trạng thái sang ${updated.status}${cleanTemp ? ` (chuyển ${cleanTemp})` : ''}`,
    );

    const isAbnormal = dto.status !== 'OPEN' || Boolean(cleanTemp);
    if (isAbnormal && dto.autoBroadcast !== false) {
      const alertTitle =
        dto.status === 'CLOSED'
          ? `Xưởng ${updated.roomCode} ĐANG ĐÓNG CỬA`
          : dto.status === 'EMERGENCY'
          ? `KHẨN CẤP: Sự cố tại phòng ${updated.roomCode}`
          : cleanTemp
          ? `ĐỔI PHÒNG: ${updated.roomCode} → chuyển sang ${cleanTemp}`
          : `Bảo trì phòng ${updated.roomCode}`;
      const alertBody = `${updated.note}${cleanRevert ? ` · Dự kiến quay lại: ${cleanRevert}` : ''}`;

      const bc = await this.prisma.workshopBroadcast.create({
        data: {
          kind: 'ROOM_CHANGE',
          title: alertTitle,
          content: alertBody,
          audienceType: 'ALL',
          location: cleanTemp ? `Phòng ${cleanTemp}` : `Phòng ${updated.roomCode}`,
          eventTimeOrDue: cleanRevert || 'Hiệu lực ngay',
          sendEmail: Boolean(dto.sendEmail),
          requireAckModal: true,
          createdById: user.id,
          acks: { create: { userId: user.id } },
        },
        include: { createdBy: true, acks: true },
      });

      const activeUsers = await this.prisma.user.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, email: true, emailAlertEnabled: true },
      });

      if (activeUsers.length > 0) {
        await this.prisma.notification.createMany({
          data: activeUsers.map((u) => ({
            userId: u.id,
            broadcastId: bc.id,
            title: alertTitle,
            message: alertBody,
            type: 'URGENT',
            route: '/announcements',
            isRead: u.id === user.id,
          })),
        });
      }

      this.realtime.emitToAll('broadcast:new', {
        id: bc.id,
        kind: bc.kind,
        title: bc.title,
        content: bc.content,
        audienceType: bc.audienceType,
        location: bc.location || undefined,
        eventTimeOrDue: bc.eventTimeOrDue || undefined,
        channels: bc.sendEmail ? ['WEB_ZALO_APP', 'EMAIL_FPT'] : ['WEB_ZALO_APP'],
        sendEmail: bc.sendEmail,
        requireAckModal: true,
        createdAt: formatDateTimeVi(bc.createdAt),
        createdAtIso: bc.createdAt.toISOString(),
        createdBy: bc.createdBy.fullName,
        acknowledgedByIds: bc.acks.map((a) => a.userId),
        eligibleCount: activeUsers.length,
      });

      this.realtime.emitToAll('notification:new', {
        id: `n-live-${Date.now()}`,
        broadcastId: bc.id,
        title: alertTitle,
        message: alertBody,
        type: 'URGENT',
        createdAt: 'Vừa xong',
        isRead: false,
        route: '/announcements',
      });

      if (dto.sendEmail) {
        const recipients = activeUsers.filter((u) => u.emailAlertEnabled).map((u) => u.email);
        await this.mailService.sendSelectiveAlert(
          recipients,
          alertTitle,
          `<p>${alertBody}</p><p>Cập nhật bởi: <strong>${user.fullName}</strong>.</p>`,
        );
      }
    }

    return formattedRoom;
  }
}

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @RequirePerm('room.status.view')
  @Get('current')
  getCurrentRoom() {
    return this.roomsService.getCurrentRoom();
  }

  @RequirePerm('room.status.update')
  @Patch('current')
  updateRoom(@CurrentUser() user: RequestUser, @Body() dto: UpdateRoomDto) {
    return this.roomsService.updateRoom(user, dto);
  }
}

@Module({
  controllers: [RoomsController],
  providers: [RoomsService],
  exports: [RoomsService],
})
export class RoomsModule {}
