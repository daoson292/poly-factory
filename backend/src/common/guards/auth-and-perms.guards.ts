import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../common.module';
import { IS_PUBLIC_KEY, REQUIRE_PERMS_KEY, RequestUser } from '../decorators/auth.decorators';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader = req.headers?.authorization as string | undefined;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      throw new UnauthorizedException('Phiên đăng nhập chưa được cung cấp hoặc đã hết hạn.');
    }

    let payload: { sub: string; tokenVersion: number };
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: this.config.get<string>('JWT_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException('Tài khoản không tồn tại trong hệ thống.');
    }
    if (user.status === 'LOCKED') {
      throw new ForbiddenException('Tài khoản của bạn đã bị khóa bởi quản trị viên.');
    }
    if (user.tokenVersion !== payload.tokenVersion) {
      throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.');
    }

    const reqUser: RequestUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      positions: user.positions,
      teamName: user.teamName,
      githubUsername: user.githubUsername,
      trainingLevel: user.trainingLevel,
      tokenVersion: user.tokenVersion,
    };
    req.user = reqUser;
    return true;
  }
}

@Injectable()
export class AlumniReadOnlyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user as RequestUser | undefined;
    if (!user) return true;

    const method = (req.method || 'GET').toUpperCase();
    const isLogout = req.url?.includes('/auth/logout');
    if (user.status === 'ALUMNI' && method !== 'GET' && !isLogout) {
      throw new ForbiddenException('Tài khoản Cựu thành viên chỉ có quyền xem dữ liệu và chứng chỉ.');
    }
    return true;
  }
}

@Injectable()
export class PolyPermsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required = this.reflector.getAllAndOverride<string[]>(REQUIRE_PERMS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest();
    const user = req.user as RequestUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Chưa xác thực người dùng.');
    }

    const effective = await this.auditService.getEffectivePermissions(user.role);
    // Any listed node matches OR requirement; use multiple decorators or service check for strict ALL
    const ok = required.some((node) => effective.includes(node));
    if (!ok) {
      throw new ForbiddenException(
        `Vai trò hiện tại không có quyền thực hiện thao tác này (${required.join(' hoặc ')}).`,
      );
    }
    return true;
  }
}
