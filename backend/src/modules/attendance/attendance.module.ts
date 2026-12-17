import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApprovalStatus, LeaveTicketType } from '@prisma/client';
import { IsEmail, IsEnum, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import * as crypto from 'crypto';
import { AuditService } from '../../common/common.module';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.module';

class CheckInDto {
  @IsString()
  shiftId!: string;

  @IsString()
  code!: string;

  @IsOptional()
  @IsNumber()
  lat?: number;

  @IsOptional()
  @IsNumber()
  lng?: number;

  @IsOptional()
  @IsNumber()
  distanceMeters?: number;
}

class ManualOverrideDto {
  @IsString()
  shiftId!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(3)
  reason!: string;
}

class CreateTicketDto {
  @IsOptional()
  @IsString()
  shiftId?: string;

  @IsString()
  shiftLabel!: string;

  @IsEnum(LeaveTicketType)
  type!: LeaveTicketType;

  @IsString()
  @MinLength(5)
  reason!: string;
}

class ReviewTicketDto {
  @IsEnum(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  reviewNote?: string;
}

function generate15sCode(secret: string, stepOffset = 0): { code: string; expiresInSec: number } {
  const stepSec = 15;
  const nowSec = Math.floor(Date.now() / 1000);
  const currentStep = Math.floor(nowSec / stepSec) + stepOffset;
  const expiresInSec = stepSec - (nowSec % stepSec);
  const hmac = crypto.createHmac('sha1', secret).update(String(currentStep)).digest();
  const num = hmac.readUInt32BE(0) % 1000000;
  return { code: String(num).padStart(6, '0'), expiresInSec };
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

@Injectable()
export class AttendanceService implements OnModuleInit, OnModuleDestroy {
  private readonly activeStations = new Set<string>();
  private qrTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly auditService: AuditService,
    private readonly realtime: RealtimeGateway,
  ) {}

  onModuleInit() {
    let lastBucket = Math.floor(Date.now() / 15000);
    this.qrTimer = setInterval(async () => {
      try {
        const bucket = Math.floor(Date.now() / 15000);
        if (bucket === lastBucket || this.activeStations.size === 0) return;
        lastBucket = bucket;

        for (const shiftId of this.activeStations) {
          const slot = await this.prisma.shiftSlot.findUnique({ where: { id: shiftId } });
          if (slot) {
            const { code, expiresInSec } = generate15sCode(slot.totpSecret);
            this.realtime.emitQrRotated(shiftId, { shiftId, code, expiresInSec });
          }
        }
      } catch {
        // Prevent transient DB errors from crashing the QR ticker
      }
    }, 1000);
  }

  onModuleDestroy() {
    if (this.qrTimer) clearInterval(this.qrTimer);
  }

  async getStationQr(shiftId: string) {
    const slot = await this.prisma.shiftSlot.findUnique({ where: { id: shiftId } });
    if (!slot) throw new NotFoundException('Không tìm thấy ca trực.');
    this.activeStations.add(shiftId);
    const { code, expiresInSec } = generate15sCode(slot.totpSecret);
    return { shiftId, code, expiresInSec };
  }

  async checkIn(user: RequestUser, dto: CheckInDto) {
    const slot = await this.prisma.shiftSlot.findUnique({ where: { id: dto.shiftId } });
    if (!slot) throw new NotFoundException('Không tìm thấy ca trực để điểm danh.');
    if (slot.isClosed) throw new BadRequestException('Ca trực đã đóng.');

    const cleanCode = dto.code.replace(/\s+/g, '');
    const curr = generate15sCode(slot.totpSecret, 0).code;
    const prev = generate15sCode(slot.totpSecret, -1).code; // 1-step grace window
    if (cleanCode !== curr && cleanCode !== prev) {
      throw new BadRequestException('Mã điểm danh 6 số không đúng hoặc đã hết hạn 15 giây.');
    }

    const room = await this.prisma.roomState.findUnique({ where: { roomCode: 'P407' } });
    const isTempRoom = Boolean(room?.temporaryRoom);
    const labLat = Number(this.config.get<string>('LAB_LAT') || 21.038133);
    const labLng = Number(this.config.get<string>('LAB_LNG') || 105.746903);
    const maxRadius = Number(this.config.get<string>('LAB_RADIUS_METERS') || 50);

    let distance = dto.distanceMeters ?? 14;
    if (typeof dto.lat === 'number' && typeof dto.lng === 'number') {
      distance = haversineMeters(labLat, labLng, dto.lat, dto.lng);
    }

    if (distance > maxRadius && !isTempRoom) {
      throw new BadRequestException(
        `Vị trí GPS của bạn cách phòng ${room?.roomCode || 'P407'} ~${distance}m (vượt quá giới hạn ${maxRadius}m).`,
      );
    }

    const locationFlag = distance <= maxRadius ? 'VALID' : 'TEMP_ROOM_RELAXED';
    const locationStatus = isTempRoom
      ? `Đổi phòng tạm ${room?.temporaryRoom} (GPS cách P407 ~${distance}m)`
      : `Hợp lệ (cách ${distance}m)`;

    await this.prisma.shiftRegistration.upsert({
      where: { shiftId_userId: { shiftId: slot.id, userId: user.id } },
      create: {
        shiftId: slot.id,
        userId: user.id,
        status: 'CHECKED_IN',
        checkInTime: new Date(),
        distanceMeters: distance,
        locationFlag,
      },
      update: {
        status: 'CHECKED_IN',
        checkInTime: new Date(),
        distanceMeters: distance,
        locationFlag,
      },
    });

    const log = await this.prisma.attendanceLog.create({
      data: {
        userId: user.id,
        shiftId: slot.id,
        shiftLabel: `Ca ${slot.shiftNumber} · Phòng ${room?.temporaryRoom || 'P407'} (${slot.startTime} – ${slot.endTime})`,
        locationStatus,
        onTime: true,
      },
    });

    return {
      id: log.id,
      timestamp: formatDateTimeVi(log.timestamp),
      shiftLabel: log.shiftLabel,
      locationStatus: log.locationStatus,
      onTime: log.onTime,
    };
  }

  async manualOverride(actor: RequestUser, dto: ManualOverrideDto) {
    const slot = await this.prisma.shiftSlot.findUnique({ where: { id: dto.shiftId } });
    if (!slot) throw new NotFoundException('Không tìm thấy ca trực.');
    const target = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase().trim() } });
    if (!target) throw new NotFoundException(`Không tìm thấy sinh viên với email ${dto.email}.`);

    await this.prisma.shiftRegistration.upsert({
      where: { shiftId_userId: { shiftId: slot.id, userId: target.id } },
      create: {
        shiftId: slot.id,
        userId: target.id,
        status: 'CHECKED_IN',
        checkInTime: new Date(),
        locationFlag: 'MANUAL_OVERRIDE',
        overrideReason: dto.reason.trim(),
        overrideById: actor.id,
      },
      update: {
        status: 'CHECKED_IN',
        checkInTime: new Date(),
        locationFlag: 'MANUAL_OVERRIDE',
        overrideReason: dto.reason.trim(),
        overrideById: actor.id,
      },
    });

    await this.prisma.attendanceLog.create({
      data: {
        userId: target.id,
        shiftId: slot.id,
        shiftLabel: `Ca ${slot.shiftNumber} · ${slot.startTime} – ${slot.endTime}`,
        locationStatus: `Điểm danh tay (${dto.reason.trim()})`,
        onTime: true,
      },
    });

    await this.auditService.log(actor.email, 'MANUAL_CHECKIN', target.email, `Ca ${slot.shiftNumber}: ${dto.reason.trim()}`);
    return { ok: true, targetEmail: target.email };
  }

  async getMyLogs(user: RequestUser) {
    const rows = await this.prisma.attendanceLog.findMany({
      where: { userId: user.id },
      orderBy: { timestamp: 'desc' },
      take: 30,
    });
    return rows.map((r) => ({
      id: r.id,
      timestamp: formatDateTimeVi(r.timestamp),
      shiftLabel: r.shiftLabel,
      locationStatus: r.locationStatus,
      onTime: r.onTime,
    }));
  }

  async listTickets(user: RequestUser) {
    const canReview = await this.auditService.hasPermission(user.role, 'ticket.review');
    const rows = await this.prisma.leaveTicket.findMany({
      where: canReview ? undefined : { userId: user.id },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((t) => ({
      id: t.id,
      studentName: t.user.fullName,
      studentEmail: t.user.email,
      shiftLabel: t.shiftLabel,
      type: t.type,
      reason: t.reason,
      status: t.status,
      createdAt: formatDateTimeVi(t.createdAt),
      reviewNote: t.reviewNote || undefined,
    }));
  }

  async createTicket(user: RequestUser, dto: CreateTicketDto) {
    const tk = await this.prisma.leaveTicket.create({
      data: {
        userId: user.id,
        shiftId: dto.shiftId || null,
        shiftLabel: dto.shiftLabel.trim(),
        type: dto.type,
        reason: dto.reason.trim(),
      },
      include: { user: true },
    });

    const formatted = {
      id: tk.id,
      studentName: tk.user.fullName,
      studentEmail: tk.user.email,
      shiftLabel: tk.shiftLabel,
      type: tk.type,
      reason: tk.reason,
      status: tk.status,
      createdAt: formatDateTimeVi(tk.createdAt),
    };
    this.realtime.emitToAll('ticket:updated', formatted);
    return formatted;
  }

  async reviewTicket(actor: RequestUser, ticketId: string, dto: ReviewTicketDto) {
    const tk = await this.prisma.leaveTicket.update({
      where: { id: ticketId },
      data: {
        status: dto.decision as ApprovalStatus,
        reviewedById: actor.id,
        reviewNote: dto.reviewNote?.trim() || null,
        reviewedAt: new Date(),
      },
      include: { user: true },
    });

    const formatted = {
      id: tk.id,
      studentName: tk.user.fullName,
      studentEmail: tk.user.email,
      shiftLabel: tk.shiftLabel,
      type: tk.type,
      reason: tk.reason,
      status: tk.status,
      createdAt: formatDateTimeVi(tk.createdAt),
      reviewNote: tk.reviewNote || undefined,
    };

    this.realtime.emitToAll('ticket:updated', formatted);
    await this.auditService.log(
      actor.email,
      'TICKET_REVIEW',
      tk.user.email,
      `${dto.decision} ${tk.shiftLabel}`,
    );
    return formatted;
  }
}

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @RequirePerm('attendance.qr.create')
  @Get('station/:shiftId/qr')
  getStationQr(@Param('shiftId') shiftId: string) {
    return this.attendanceService.getStationQr(shiftId);
  }

  @RequirePerm('attendance.qr.scan')
  @Post('check-in')
  checkIn(@CurrentUser() user: RequestUser, @Body() dto: CheckInDto) {
    return this.attendanceService.checkIn(user, dto);
  }

  @RequirePerm('attendance.manual.override')
  @Post('manual-override')
  manualOverride(@CurrentUser() user: RequestUser, @Body() dto: ManualOverrideDto) {
    return this.attendanceService.manualOverride(user, dto);
  }

  @Get('my-logs')
  myLogs(@CurrentUser() user: RequestUser) {
    return this.attendanceService.getMyLogs(user);
  }
}

@Controller('tickets')
export class TicketsController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.attendanceService.listTickets(user);
  }

  @RequirePerm('ticket.create')
  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateTicketDto) {
    return this.attendanceService.createTicket(user, dto);
  }

  @RequirePerm('ticket.review')
  @Patch(':id/review')
  review(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ReviewTicketDto) {
    return this.attendanceService.reviewTicket(user, id, dto);
  }
}

@Module({
  controllers: [AttendanceController, TicketsController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}
