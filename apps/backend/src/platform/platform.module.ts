import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  PlatformController,
  PlatformPublicController,
} from './platform.controller';
import { PlatformService } from './platform.service';

@Module({
  imports: [PrismaModule],
  controllers: [PlatformPublicController, PlatformController],
  providers: [PlatformService],
  exports: [PlatformService],
})
export class PlatformModule {}
