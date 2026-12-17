import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AccountStatus, PositionKey, UserRole } from '@prisma/client';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const REQUIRE_PERMS_KEY = 'requirePerms';
export const RequirePerm = (...nodes: string[]) => SetMetadata(REQUIRE_PERMS_KEY, nodes);

export interface RequestUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  positions: PositionKey[];
  teamName: string;
  githubUsername: string | null;
  trainingLevel: number;
  tokenVersion: number;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as RequestUser;
  },
);
