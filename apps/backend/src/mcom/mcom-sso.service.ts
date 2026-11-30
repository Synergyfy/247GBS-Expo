import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { getMcomConfig } from './mcom.config';

export interface McomSsoUser {
  id: string;
  sub?: string;
  email: string;
  role?: string;
  profileType?: string;
  isAffiliate?: boolean;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  name?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  address?: string | null;
  postcode?: string | null;
  country?: string | null;
  businessId?: string | null;
  businessName?: string | null;
  membershipLevel?: string | null;
  membershipTier?: string | null;
  membershipStatus?: string | null;
  membershipExpiresAt?: string | null;
  trialAccessExpiresAt?: string | null;
  businessProfile?: Record<string, unknown> | null;
  customerProfile?: Record<string, unknown> | null;
  agentProfile?: Record<string, unknown> | null;
  consultantProfile?: Record<string, unknown> | null;
  accountManagerProfile?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface SsoTokenExchangeResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  user: McomSsoUser;
  entitlement?: {
    access?: {
      hasAccess?: boolean;
      reason?: string;
      accessType?: string;
      upgradeUrl?: string;
    };
    whitelabel?: { enabled?: boolean; granted?: boolean };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface OAuthState {
  nonce: string;
  redirect?: string;
}

@Injectable()
export class McmoSsoService {
  private readonly logger = new Logger(McmoSsoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  buildAuthorizeUrl(state: string): string {
    const config = getMcomConfig();
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      scope: config.scopes,
      state,
    });
    return `${config.baseUrl}/api/v1/auth/sso/authorize?${params.toString()}`;
  }

  createState(payload: OAuthState): string {
    return this.jwt.sign(payload, { expiresIn: '10m' });
  }

  verifyState(state: string): OAuthState {
    try {
      return this.jwt.verify<OAuthState>(state);
    } catch {
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }
  }

  async exchangeCode(code: string): Promise<SsoTokenExchangeResult> {
    const config = getMcomConfig();
    const res = await fetch(`${config.baseUrl}/api/v1/auth/sso/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.redirectUri,
      }),
    });

    const data = (await res
      .json()
      .catch(() => ({}))) as SsoTokenExchangeResult & {
      message?: string;
    };
    if (!res.ok || !data.accessToken) {
      throw new UnauthorizedException(
        `SSO token exchange failed (${res.status}): ${
          data.message ?? 'unknown error'
        }`,
      );
    }
    return data;
  }

  /**
   * JIT-provision (or update) the local account from the canonical MCOM
   * identity returned by SSO. Keyed on the verified central email.
   */
  async provisionUser(user: McomSsoUser) {
    if (!user?.email) {
      throw new UnauthorizedException('SSO user has no email');
    }

    const profileType = (
      user.profileType ??
      user.role ??
      'CUSTOMER'
    ).toUpperCase();
    const role = this.mapRole(profileType);
    const businessProfile = user.businessProfile ?? null;
    const roleProfile = this.pickRoleProfile(user, profileType);
    const fullName =
      user.fullName ??
      this.composeName(user.firstName, user.lastName) ??
      user.name ??
      null;

    const shared = {
      name: user.name ?? fullName,
      role,
      mcomUserId: user.id,
      profileType,
      isAffiliate: Boolean(user.isAffiliate),
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      fullName,
      jobTitle: user.jobTitle ?? null,
      phone: user.phone ?? null,
      address: user.address ?? null,
      postcode: user.postcode ?? null,
      country: user.country ?? null,
      companyName:
        this.readString(businessProfile, 'businessName') ??
        user.businessName ??
        null,
      companyType: this.readString(businessProfile, 'businessType'),
      companyIndustry: this.readString(businessProfile, 'industry'),
      companyWebsite: this.readString(businessProfile, 'website'),
      companyLogo:
        user.avatarUrl ?? this.readString(businessProfile, 'logoUrl'),
      membershipLevel:
        user.membershipLevel ??
        this.readString(businessProfile, 'membershipLevel'),
      membershipTier:
        user.membershipTier ??
        this.readString(businessProfile, 'membershipTier'),
      membershipStatus:
        user.membershipStatus ??
        this.readString(businessProfile, 'membershipStatus'),
      membershipExpiresAt: this.toDate(user.membershipExpiresAt),
      trialAccessExpiresAt: this.toDate(user.trialAccessExpiresAt),
      mcomLastSyncedAt: new Date(),
      ...(businessProfile
        ? { businessProfile: businessProfile as Prisma.InputJsonValue }
        : {}),
      ...(roleProfile
        ? { roleProfile: roleProfile as Prisma.InputJsonValue }
        : {}),
    };

    const localUser = await this.prisma.user.upsert({
      where: { email: user.email },
      create: {
        email: user.email,
        password: null,
        ...shared,
      },
      update: shared,
    });

    if (role === Role.BUSINESS) {
      await this.prisma.booth.upsert({
        where: { ownerId: localUser.id },
        update: {},
        create: {
          ownerId: localUser.id,
          name: localUser.companyName ?? localUser.name ?? localUser.email,
          email: localUser.email,
          phoneNumber: localUser.phone,
          website: localUser.companyWebsite,
          location: localUser.address,
          category: localUser.companyIndustry,
          contactName: localUser.fullName ?? localUser.name,
        },
      });
    }

    return localUser;
  }

  issueLocalToken(user: {
    id: string;
    email: string;
    role: Role;
    name?: string | null;
  }) {
    return this.jwt.sign(
      { sub: user.id, email: user.email, role: user.role, name: user.name },
      { expiresIn: '1d' },
    );
  }

  async getEntitlement(mcomUserId: string): Promise<unknown> {
    const config = getMcomConfig();
    const params = new URLSearchParams({
      client_id: config.clientId,
      user_id: mcomUserId,
    });
    const headers: Record<string, string> = {};
    if (config.apiKey) headers['X-API-Key'] = config.apiKey;

    const res = await fetch(
      `${config.baseUrl}/api/v1/auth/sso/entitlement?${params.toString()}`,
      { headers },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      this.logger.warn(
        `Entitlement introspection failed (${res.status}): ${JSON.stringify(data)}`,
      );
    }
    return data;
  }

  private mapRole(profileType: string): Role {
    switch (profileType) {
      case 'ADMIN':
        return Role.ADMIN;
      case 'BUSINESS':
        return Role.BUSINESS;
      case 'AGENT':
        return Role.AGENT;
      case 'CONSULTANT':
        return Role.CONSULTANT;
      case 'ACCOUNT_MANAGER':
        return Role.ACCOUNT_MANAGER;
      case 'PARTNER':
        return Role.PARTNER;
      case 'CUSTOMER':
      default:
        return Role.CUSTOMER;
    }
  }

  private pickRoleProfile(
    user: McomSsoUser,
    profileType: string,
  ): Record<string, unknown> | null {
    const map: Record<string, Record<string, unknown> | null | undefined> = {
      BUSINESS: user.businessProfile,
      CUSTOMER: user.customerProfile,
      AGENT: user.agentProfile,
      CONSULTANT: user.consultantProfile,
      ACCOUNT_MANAGER: user.accountManagerProfile,
    };
    return map[profileType] ?? null;
  }

  private composeName(
    first?: string | null,
    last?: string | null,
  ): string | null {
    const name = [first, last].filter(Boolean).join(' ').trim();
    return name || null;
  }

  private readString(
    source: Record<string, unknown> | null,
    key: string,
  ): string | null {
    const value = source?.[key];
    return typeof value === 'string' && value.trim() ? value : null;
  }

  private toDate(value: unknown): Date | null {
    if (!value || typeof value !== 'string') return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
