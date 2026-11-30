import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentServiceCaller } from './service-caller.decorator';
import type { ServiceCaller } from './service-caller.interface';
import { ServiceAuthGuard } from './service-auth.guard';

/**
 * Example inbound endpoints that peer apps can call directly.
 * Protected by offline JWKS verification + deny-by-default ingress policy.
 */
@ApiTags('MCOM Service Mesh (Inbound)')
@ApiBearerAuth()
@Controller('mcom/service')
@UseGuards(ServiceAuthGuard)
export class McmoServiceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('whoami')
  @ApiOperation({
    summary: 'Return the verified calling app and delegation context',
  })
  whoami(@CurrentServiceCaller() caller: ServiceCaller) {
    return {
      success: true,
      caller: {
        callerAppId: caller.callerAppId,
        isDelegated: caller.isDelegated,
        userId: caller.userId ?? null,
        scopes: caller.scopes,
      },
    };
  }

  @Get('profile')
  @ApiOperation({
    summary: 'Return the delegated user profile (user-bound token only)',
  })
  async profile(@CurrentServiceCaller() caller: ServiceCaller) {
    if (!caller.isDelegated || !caller.userId) {
      return {
        success: false,
        message: 'This endpoint requires a user-delegated (act) token',
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: caller.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        firstName: true,
        lastName: true,
        companyName: true,
        membershipStatus: true,
      },
    });

    return { success: true, data: user };
  }
}
