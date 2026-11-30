/**
 * Centralised MCOM ecosystem configuration, sourced from environment
 * variables (loaded by `dotenv/config` in main.ts). All values have local
 * development defaults so the app boots without a complete .env.
 */
export interface McomConfig {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  apiKey: string;
  platformSlug: string;
  redirectUri: string;
  frontendUrl: string;
  scopes: string;
  issuer: string;
  serviceEnabled: boolean;
  serviceBaseUrl: string;
  allowedCallers: string[];
}

function env(name: string, fallback = ''): string {
  return (process.env[name] ?? fallback).trim();
}

export function getMcomConfig(): McomConfig {
  return {
    baseUrl: env('MCOM_SOLUTIONS_URL', 'http://localhost:3010').replace(
      /\/+$/,
      '',
    ),
    clientId: env('MCOM_CLIENT_ID', '247gbs-expo'),
    clientSecret: env('MCOM_CLIENT_SECRET'),
    apiKey: env('MCOM_API_KEY'),
    platformSlug: env('MCOM_PLATFORM_SLUG', '247gbs'),
    redirectUri: env(
      'MCOM_REDIRECT_URI',
      'http://localhost:4000/auth/sso/callback',
    ),
    frontendUrl: env('FRONTEND_URL', 'http://localhost:3000').replace(
      /\/+$/,
      '',
    ),
    scopes: env('MCOM_SCOPES', 'profile email business membership'),
    issuer: env('MCOM_ISSUER', 'mcom-solutions'),
    serviceEnabled: env('MCOM_SERVICE_ENABLED', 'true') !== 'false',
    serviceBaseUrl: env(
      'MCOM_SERVICE_BASE_URL',
      'http://localhost:4000',
    ).replace(/\/+$/, ''),
    allowedCallers: env('MCOM_ALLOWED_CALLERS')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  };
}
