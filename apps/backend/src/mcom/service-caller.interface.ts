import type { ServiceTokenPayload } from './jwks.service';

export interface ServiceCaller {
  callerAppId: string;
  isDelegated: boolean;
  userId?: string;
  scopes: string[];
  payload: ServiceTokenPayload;
}
