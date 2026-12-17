import { BadRequestException, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { CurrentUser, RequestUser, RequirePerm } from '../../common/decorators/auth.decorators';
import { formatDateTimeVi } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ShiftsService {
  constructor(private readonly prisma: PrismaService) {}

  async listShifts(user: RequestUser, weekStart = '2026-11-02') {
    const slots = await this.prisma.shiftSlot.findMany({
      where: { weekStartDate: weekStart },
      include: {
        lead: true,
        registrations: { include: { user: true } },
      },
      orderBy: [{ dayKey: 'asc' }, { shiftNumber: 'asc' }],
    });

    const dayOrder = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    slots.sort((a, b) => dayOrder.indexOf(a.dayKey) - dayOrder.indexOf(b.dayKey) || a.shiftNumber - b.shiftNumber);

    return slots.map((s) => {
      const myReg = s.registrations.find((r) => r.userId === user.id);
      const dayIdx = dayOrder.indexOf(s.dayKey);
      const hoursUntilStart = Math.max(0, (dayIdx - 4) * 24 + s.shiftNumber * 2);

      return {
        id: s.id,
        dayKey: s.dayKey,
        dateStr: s.dateStr,
        shiftNumber: s.shiftNumber,
        startTime: s.startTime,
        endTime: s.endTime,
        leadName: s.lead.fullName,
        maxSlot: s.maxSlot,
        registeredCount: s.registrations.length,
        isRegistered: Boolean(myReg),
        isAssigned: Boolean(myReg?.isAssigned),
        isClosed: s.isClosed,
        hoursUntilStart,
        roster: s.registrations.map((r) => ({
          id: r.user.id,
          fullName: r.user.fullName,
          email: r.user.email,
          status: r.status === 'CHECKED_IN' ? 'CHECKED_IN' : r.status === 'EXCUSED' ? 'EXCUSED' : 'PENDING',
          checkInTime: r.checkInTime ? formatDateTimeVi(r.checkInTime).split(' ')[1] : undefined,
          distanceMeters: r.distanceMeters ?? undefined,
        })),
      };
    });
  }

  async toggleRegister(user: RequestUser, shiftId: string) {
    const slot = await this.prisma.shiftSlot.findUnique({
      where: { id: shiftId },
      include: { registrations: true },
    });
    if (!slot) throw new NotFoundException('Không tìm thấy ca trực.');
    if (slot.isClosed) throw new BadRequestException('Ca trực này đã được đóng.');

    const existing = slot.registrations.find((r) => r.userId === user.id);
    if (existing) {
      if (existing.isAssigned) {
        throw new BadRequestException('Ca triệu tập bắt buộc không thể tự hủy, vui lòng gửi đơn xin nghỉ.');
      }
      await this.prisma.shiftRegistration.delete({ where: { id: existing.id } });
      return { shiftId, isRegistered: false };
    }

    if (slot.registrations.length >= slot.maxSlot) {
      throw new BadRequestException('Ca trực đã đủ sĩ số.');
    }

    await this.prisma.shiftRegistration.create({
      data: { shiftId, userId: user.id, isAssigned: false, status: 'PENDING' },
    });
    return { shiftId, isRegistered: true };
  }

  async copyLastWeek(user: RequestUser) {
    const candidateShifts = await this.prisma.shiftSlot.findMany({
      where: { dayKey: { in: ['T2', 'T4'] }, shiftNumber: { in: [1, 4] } },
      include: { registrations: true },
    });
    let added = 0;
    for (const s of candidateShifts) {
      const already = s.registrations.some((r) => r.userId === user.id);
      if (!already && s.registrations.length < s.maxSlot) {
        await this.prisma.shiftRegistration.create({
          data: { shiftId: s.id, userId: user.id, isAssigned: false, status: 'PENDING' },
        });
        added += 1;
      }
    }
    return { added };
  }

  async closeShift(shiftId: string) {
    const slot = await this.prisma.shiftSlot.update({
      where: { id: shiftId },
      data: { isClosed: true },
    });
    return { id: slot.id, isClosed: slot.isClosed };
  }
}

@Controller('shifts')
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @RequirePerm('schedule.view')
  @Get()
  list(@CurrentUser() user: RequestUser, @Query('weekStart') weekStart?: string) {
    return this.shiftsService.listShifts(user, weekStart);
  }

  @RequirePerm('schedule.register')
  @Post(':id/toggle-register')
  toggle(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.shiftsService.toggleRegister(user, id);
  }

  @RequirePerm('schedule.register')
  @Post('copy-last-week')
  copyLastWeek(@CurrentUser() user: RequestUser) {
    return this.shiftsService.copyLastWeek(user);
  }

  @RequirePerm('schedule.assign')
  @Post(':id/close')
  closeShift(@Param('id') id: string) {
    return this.shiftsService.closeShift(id);
  }
}

@Module({
  controllers: [ShiftsController],
  providers: [ShiftsService],
  exports: [ShiftsService],
})
export class ShiftsModule {}
