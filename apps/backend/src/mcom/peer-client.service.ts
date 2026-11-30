import { Injectable, Logger } from '@nestjs/common';
import { getMcomConfig } from './mcom.config';

interface CachedToken {
  token: string;
  expiresAt: number;
}

export interface ServiceTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

export interface EcosystemService {
  clientId: string;
  name?: string;
  platformSlug?: string | null;
  serviceBaseUrl?: string | null;
  serviceScopes?: string[];
  allowedCallers?: string[];
}

/**
 * Outbound MCOM service-mesh client.
 *
 * Mints short-lived RS256 service tokens from MCOM Central and calls peer
 * applications DIRECTLY (requests never transit MCOM). Tokens are cached in
 * memory until ~60s before expiry.
 */
@Injectable()
export class PeerClientService {
  private readonly logger = new Logger(PeerClientService.name);
  private readonly tokenCache = new Map<string, CachedToken>();

  async getServiceToken(audience: string, scope?: string): Promise<string> {
    const config = getMcomConfig();
    if (!config.serviceEnabled) {
      throw new Error(
        'MCOM service mesh is disabled (MCOM_SERVICE_ENABLED=false)',
      );
    }

    const effectiveScope = scope ?? '';
    const cacheKey = `${audience}:${effectiveScope}`;
    const cached = this.tokenCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() + 60_000) {
      return cached.token;
    }

    const basicAuth = Buffer.from(
      `${config.clientId}:${config.clientSecret}`,
    ).toString('base64');

    const res = await fetch(`${config.baseUrl}/api/v1/auth/service-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        audience,
        ...(effectiveScope ? { scope: effectiveScope } : {}),
      }),
    });

    const data = (await res
      .json()
      .catch(() => ({}))) as ServiceTokenResponse & {
      message?: string;
    };
    if (!res.ok || !data.access_token) {
      throw new Error(
        `Failed to mint MCOM service token for "${audience}" (${res.status}): ${
          data.message ?? JSON.stringify(data)
        }`,
      );
    }

    const expiresAt = Date.now() + (data.expires_in || 300) * 1000;
    this.tokenCache.set(cacheKey, { token: data.access_token, expiresAt });
    return data.access_token;
  }

  /**
   * Call a peer app directly with a service token.
   *
   * @param peerBaseUrl Base URL of the peer (e.g. "http://localhost:3006/api/v1")
   * @param targetAudience Peer client id (e.g. "mcom-loyalty")
   * @param path Path on the peer (e.g. "/points/balance")
   */
  async callPeer<T = unknown>(
    peerBaseUrl: string,
    targetAudience: string,
    path: string,
    init: RequestInit & { scope?: string } = {},
  ): Promise<T> {
    const config = getMcomConfig();
    const { scope, ...requestInit } = init;
    const token = await this.getServiceToken(targetAudience, scope);

    const url = `${peerBaseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    const headers = new Headers(requestInit.headers);
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('X-Origin-App', config.clientId);
    if (requestInit.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(url, { ...requestInit, headers });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      throw new Error(
        `Peer call to "${targetAudience}" failed (${res.status}): ${text}`,
      );
    }
    return data as T;
  }

  /**
   * RFC 8693 token exchange: mint a delegated token bound to a user so a peer
   * knows which user an action is performed on behalf of.
   */
  async getDelegatedUserToken(
    userSsoAccessToken: string,
    targetAudience: string,
    scope?: string,
  ): Promise<string> {
    const config = getMcomConfig();
    const basicAuth = Buffer.from(
      `${config.clientId}:${config.clientSecret}`,
    ).toString('base64');

    const res = await fetch(
      `${config.baseUrl}/api/v1/auth/service-token/exchange`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basicAuth}`,
        },
        body: JSON.stringify({
          subject_token: userSsoAccessToken,
          audience: targetAudience,
          ...(scope ? { scope } : {}),
        }),
      },
    );

    const data = (await res
      .json()
      .catch(() => ({}))) as ServiceTokenResponse & {
      message?: string;
    };
    if (!res.ok || !data.access_token) {
      throw new Error(
        `Delegated token exchange failed for "${targetAudience}" (${res.status}): ${
          data.message ?? JSON.stringify(data)
        }`,
      );
    }
    return data.access_token;
  }

  async getEcosystemServices(): Promise<EcosystemService[]> {
    const config = getMcomConfig();
    const res = await fetch(`${config.baseUrl}/api/v1/ecosystem/services`);
    if (!res.ok) {
      throw new Error(`Failed to fetch ecosystem services (${res.status})`);
    }
    const data = await res.json();
    return Array.isArray(data) ? data : (data?.data ?? []);
  }
}
