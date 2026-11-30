import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwksService } from './jwks.service';
import { getMcomConfig } from './mcom.config';
import type { ServiceCaller } from './service-caller.interface';

export interface ServiceAuthenticatedRequest extends Request {
  serviceCaller?: ServiceCaller;
}

/**
 * Inbound service-mesh guard for endpoints that peer apps call directly.
 *
 * 1. Verifies the RS256 Bearer token OFFLINE via cached JWKS.
 * 2. Requires the token audience to be THIS app's clientId.
 * 3. Enforces deny-by-default ingress: the caller's clientId must be in
 *    MCOM_ALLOWED_CALLERS (or "*").
 */
@Injectable()
export class ServiceAuthGuard implements CanActivate {
  private readonly logger = new Logger(ServiceAuthGuard.name);

  constructor(private readonly jwks: JwksService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<ServiceAuthenticatedRequest>();
    const config = getMcomConfig();

    const authHeader = req.headers.authorization;
    const token = authHeader?.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      throw new UnauthorizedException('Missing Bearer service token');
    }

    const payload = await this.jwks.verifyServiceToken(token, config.clientId);

    const isDelegated = payload.typ === 'delegated';
    const callerAppId = (payload.act?.sub as string) || (payload.sub as string);
    if (!callerAppId) {
      throw new UnauthorizedException('Service token has no caller identity');
    }

    const allowed = config.allowedCallers;
    const isPermitted = allowed.includes('*') || allowed.includes(callerAppId);
    if (!isPermitted) {
      this.logger.warn(
        `Ingress blocked: caller "${callerAppId}" is not in MCOM_ALLOWED_CALLERS for ${config.clientId}`,
      );
      throw new ForbiddenException(
        `Caller "${callerAppId}" is not permitted to call this service`,
      );
    }

    req.serviceCaller = {
      callerAppId,
      isDelegated,
      userId: isDelegated ? payload.sub : undefined,
      scopes:
        typeof payload.scope === 'string'
          ? payload.scope.split(' ').filter(Boolean)
          : [],
      payload,
    };

    return true;
  }
}
