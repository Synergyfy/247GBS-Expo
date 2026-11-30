import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { ServiceCaller } from './service-caller.interface';
import type { ServiceAuthenticatedRequest } from './service-auth.guard';

export const CurrentServiceCaller = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ServiceCaller | undefined => {
    const req = ctx.switchToHttp().getRequest<ServiceAuthenticatedRequest>();
    return req.serviceCaller;
  },
);
