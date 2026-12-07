import {
  Controller,
  Get,
  Logger,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { getMcomConfig } from './mcom.config';
import {
  McmoSsoService,
  type SsoTokenExchangeResult,
} from './mcom-sso.service';

const STATE_COOKIE = 'mcom_oauth_state';

interface AuthenticatedRequest extends Request {
  user: { userId: string };
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

@ApiTags('MCOM SSO')
@Controller('auth/sso')
export class McmoSsoController {
  private readonly logger = new Logger(McmoSsoController.name);

  constructor(
    private readonly sso: McmoSsoService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('login')
  @ApiOperation({ summary: 'Start MCOM SSO login (redirects to Central)' })
  login(@Query('redirect') redirect: string | undefined, @Res() res: Response) {
    const nonce = randomBytes(16).toString('hex');
    const state = this.sso.createState({ nonce, redirect });

    res.cookie(STATE_COOKIE, nonce, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 10 * 60 * 1000,
      path: '/',
    });

    return res.redirect(this.sso.buildAuthorizeUrl(state));
  }

  @Get('callback')
  @ApiOperation({
    summary: 'MCOM SSO callback — exchange code and provision user',
  })
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const config = getMcomConfig();
    const fail = (reason: string, redirect = '', actionUrl = '') => {
      const params = new URLSearchParams({ sso_error: reason });
      if (redirect) params.set('redirect', redirect);
      if (actionUrl) params.set('sso_action', actionUrl);
      return res.redirect(
        `${config.frontendUrl}/auth/callback?${params.toString()}`,
      );
    };

    if (error) return fail(error);
    if (!code || !state) return fail('missing_code_or_state');

    let parsedState: { nonce: string; redirect?: string };
    try {
      parsedState = this.sso.verifyState(state);
    } catch {
      return fail('invalid_state');
    }

    const cookieNonce = readCookie(req, STATE_COOKIE);
    if (!cookieNonce || cookieNonce !== parsedState.nonce) {
      return fail('state_mismatch', parsedState.redirect);
    }
    res.clearCookie(STATE_COOKIE, { path: '/' });

    let result: SsoTokenExchangeResult;
    try {
      result = await this.sso.exchangeCode(code);
    } catch (err) {
      this.logger.warn(`SSO exchange failed: ${String(err)}`);
      return fail('token_exchange_failed', parsedState.redirect);
    }

    const access = result.entitlement?.access;
    const upgradeUrl =
      typeof access?.upgradeUrl === 'string' ? access.upgradeUrl : '';
    const enforceEntitlement = process.env.MCOM_ENFORCE_ENTITLEMENT !== 'false';

    if (
      result.entitlement?.whitelabel?.enabled &&
      !result.entitlement.whitelabel.granted
    ) {
      return fail('whitelabel_access_denied', parsedState.redirect, upgradeUrl);
    }

    if (enforceEntitlement && !access?.hasAccess) {
      this.logger.warn(
        `Access denied for ${result.user?.email}: ${access?.reason ?? 'NO_ENTITLEMENT'}`,
      );
      return fail(
        access?.reason ?? 'no_entitlement',
        parsedState.redirect,
        upgradeUrl,
      );
    }

    let localUser;
    try {
      localUser = await this.sso.provisionUser(result.user);
    } catch (err) {
      this.logger.error(`User provisioning failed: ${String(err)}`);
      return fail('provisioning_failed', parsedState.redirect);
    }

    const token = this.sso.issueLocalToken(localUser);
    const redirect = parsedState.redirect || '';
    return res.redirect(
      `${config.frontendUrl}/auth/callback?token=${encodeURIComponent(token)}&redirect=${encodeURIComponent(redirect)}`,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiOperation({
    summary: 'Return the locally-provisioned user for the current token',
  })
  async me(@Req() req: AuthenticatedRequest) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
    });
    if (!user) throw new UnauthorizedException('User not found');

    const { password, businessProfile, roleProfile, ...safe } = user;
    void password;
    return {
      ...safe,
      businessProfile,
      roleProfile,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('entitlement')
  @ApiOperation({
    summary: 'Introspect live MCOM entitlement for the current user',
  })
  async entitlement(@Req() req: AuthenticatedRequest) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { id: true, mcomUserId: true },
    });
    if (!user) throw new UnauthorizedException('User not found');
    if (!user.mcomUserId) {
      return { success: false, message: 'User is not linked to MCOM Central' };
    }
    return this.sso.getEntitlement(user.mcomUserId);
  }
}
