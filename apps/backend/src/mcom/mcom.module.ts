import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwksService } from './jwks.service';
import { McmoServiceController } from './mcom-service.controller';
import { McmoSsoController } from './mcom-sso.controller';
import { McmoSsoService } from './mcom-sso.service';
import { PeerClientService } from './peer-client.service';
import { ServiceAuthGuard } from './service-auth.guard';

/**
 * MCOM ecosystem integration: SSO, unified entitlement, and the service mesh
 * (outbound peer calls + inbound token verification).
 */
@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'secret',
      signOptions: { expiresIn: '1d' },
    }),
  ],
  providers: [PeerClientService, JwksService, McmoSsoService, ServiceAuthGuard],
  controllers: [McmoSsoController, McmoServiceController],
  exports: [PeerClientService, JwksService, McmoSsoService],
})
export class McmoModule {}
