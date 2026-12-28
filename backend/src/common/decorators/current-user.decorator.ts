import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from '../enums/role.enum';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  clinicId?: string | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
