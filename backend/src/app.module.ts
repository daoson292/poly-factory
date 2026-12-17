import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { CommonModule } from './common/common.module';
import { Public } from './common/decorators/auth.decorators';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import {
  AlumniReadOnlyGuard,
  JwtAuthGuard,
  PolyPermsGuard,
} from './common/guards/auth-and-perms.guards';
import { PrismaModule } from './database/prisma.module';
import { MailModule } from './mail/mail.module';
import { AdminModule } from './modules/admin/admin.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { RoomsModule } from './modules/rooms/rooms.module';
import { ShiftsModule } from './modules/shifts/shifts.module';
import { StatsModule } from './modules/stats/stats.module';
import { TestingModule } from './modules/testing/testing.module';
import { TrainingModule } from './modules/training/training.module';
import { UsersModule } from './modules/users/users.module';
import { RealtimeModule } from './realtime/realtime.module';

@Controller('health')
class HealthController {
  @Public()
  @Get()
  check() {
    return { status: 'ok', service: 'PolyFactory Backend v2', timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') || 'dev_jwt_secret_polyfactory_2026',
      }),
    }),
    PrismaModule,
    CommonModule,
    MailModule,
    RealtimeModule,
    AuthModule,
    UsersModule,
    RoomsModule,
    AnnouncementsModule,
    ShiftsModule,
    AttendanceModule,
    TrainingModule,
    ProjectsModule,
    TestingModule,
    StatsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AlumniReadOnlyGuard },
    { provide: APP_GUARD, useClass: PolyPermsGuard },
  ],
})
export class AppModule {}
