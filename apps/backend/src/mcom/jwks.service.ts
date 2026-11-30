import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import {
  createPublicKey,
  KeyObject,
  verify as cryptoVerify,
} from 'node:crypto';
import { getMcomConfig } from './mcom.config';

interface Jwk {
  kid?: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
  [key: string]: unknown;
}

export interface ServiceTokenPayload {
  iss?: string;
  sub?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
  iat?: number;
  typ?: string;
  scope?: string;
  act?: { sub?: string };
  email?: string;
  role?: string;
  businessId?: string | null;
  [key: string]: unknown;
}

interface CachedJwks {
  keys: Map<string, KeyObject>;
  expiresAt: number;
}

const JWKS_TTL_MS = 10 * 60 * 1000;

/**
 * Verifies RS256 service tokens OFFLINE against MCOM's published JWKS.
 * MCOM Central is never in the request data path — only its public keys are
 * fetched (and cached) to validate signatures.
 */
@Injectable()
export class JwksService {
  private readonly logger = new Logger(JwksService.name);
  private cache: CachedJwks | null = null;
  private inflight: Promise<CachedJwks> | null = null;

  private decodeSegment<T>(segment: string): T {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  }

  private async fetchJwks(): Promise<CachedJwks> {
    if (this.inflight) return this.inflight;

    const config = getMcomConfig();
    this.inflight = (async () => {
      const res = await fetch(`${config.baseUrl}/.well-known/jwks.json`);
      if (!res.ok) {
        throw new UnauthorizedException(
          `Unable to fetch MCOM JWKS (${res.status})`,
        );
      }
      const body = (await res.json()) as { keys?: Jwk[] };
      const keys = new Map<string, KeyObject>();
      for (const jwk of body.keys ?? []) {
        if (!jwk.kid || jwk.kty !== 'RSA') continue;
        try {
          keys.set(
            jwk.kid,
            createPublicKey({ key: jwk as never, format: 'jwk' }),
          );
        } catch (err) {
          this.logger.warn(
            `Skipping unusable JWKS key "${jwk.kid}": ${String(err)}`,
          );
        }
      }
      return { keys, expiresAt: Date.now() + JWKS_TTL_MS };
    })();

    try {
      const result = await this.inflight;
      this.cache = result;
      return result;
    } finally {
      this.inflight = null;
    }
  }

  private async getKeys(forceRefresh = false): Promise<Map<string, KeyObject>> {
    if (!forceRefresh && this.cache && this.cache.expiresAt > Date.now()) {
      return this.cache.keys;
    }
    const fresh = await this.fetchJwks();
    return fresh.keys;
  }

  async verifyServiceToken(
    token: string,
    expectedAudience: string,
  ): Promise<ServiceTokenPayload> {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Malformed service token');
    }

    const [headerSegment, payloadSegment, signatureSegment] = parts;
    let header: { alg?: string; kid?: string };
    try {
      header = this.decodeSegment(headerSegment);
    } catch {
      throw new UnauthorizedException('Malformed service token header');
    }

    if (header.alg !== 'RS256') {
      throw new UnauthorizedException('Unsupported service token algorithm');
    }

    const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`);
    const signature = Buffer.from(signatureSegment, 'base64url');

    let keys = await this.getKeys();
    let key = header.kid ? keys.get(header.kid) : undefined;
    if (!key) {
      keys = await this.getKeys(true);
      key = header.kid ? keys.get(header.kid) : undefined;
    }
    if (!key) {
      throw new UnauthorizedException('Unknown service token signing key');
    }

    const valid = cryptoVerify('RSA-SHA256', signingInput, key, signature);
    if (!valid) {
      throw new UnauthorizedException('Invalid service token signature');
    }

    const payload = this.decodeSegment<ServiceTokenPayload>(payloadSegment);
    const config = getMcomConfig();
    const now = Math.floor(Date.now() / 1000);

    if (payload.exp !== undefined && payload.exp <= now) {
      throw new UnauthorizedException('Service token has expired');
    }
    if (payload.nbf !== undefined && payload.nbf > now + 30) {
      throw new UnauthorizedException('Service token is not yet valid');
    }
    if (payload.iss && payload.iss !== config.issuer) {
      throw new UnauthorizedException('Service token issuer mismatch');
    }

    const audiences = Array.isArray(payload.aud)
      ? payload.aud
      : payload.aud
        ? [payload.aud]
        : [];
    if (!audiences.includes(expectedAudience)) {
      throw new UnauthorizedException(
        `Service token audience does not match "${expectedAudience}"`,
      );
    }

    return payload;
  }
}
