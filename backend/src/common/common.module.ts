import { Global, Injectable, Module } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export const ROLE_ORDER: UserRole[] = ['TRAINEE', 'MEMBER', 'TEAM_LEAD', 'LAB_MANAGER', 'DEVELOPER'];

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(actorEmail: string, action: string, target: string, detail: string) {
    await this.prisma.auditLog.create({
      data: { actorEmail, action, target, detail },
    });
  }

  async getEffectivePermissions(role: UserRole): Promise<string[]> {
    const idx = ROLE_ORDER.indexOf(role);
    const allowedRoles = ROLE_ORDER.slice(0, idx + 1);
    const rows = await this.prisma.rolePermission.findMany({
      where: { role: { in: allowedRoles } },
      select: { nodeId: true },
    });
    return Array.from(new Set(rows.map((r) => r.nodeId)));
  }

  async hasPermission(role: UserRole, nodeId: string): Promise<boolean> {
    const perms = await this.getEffectivePermissions(role);
    return perms.includes(nodeId);
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class CommonModule {}
