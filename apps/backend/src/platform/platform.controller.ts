import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GetUser } from '../auth/get-user.decorator';
import { PlatformService } from './platform.service';
import type { PlatformRecordInput, PlatformUser } from './platform.service';

@Controller('platform/public')
export class PlatformPublicController {
  constructor(private readonly platformService: PlatformService) {}

  @Get(':kind')
  list(@Param('kind') kind: string) {
    return this.platformService.listPublic(kind);
  }
}

@Controller('platform')
@UseGuards(JwtAuthGuard)
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get(':kind')
  list(
    @Param('kind') kind: string,
    @GetUser() user: PlatformUser,
    @Query('owner') owner?: string,
  ) {
    return this.platformService.list(kind, user, owner);
  }

  @Get(':kind/:id')
  findOne(@Param('id') id: string, @GetUser() user: PlatformUser) {
    return this.platformService.findOne(id, user);
  }

  @Post(':kind')
  create(
    @Param('kind') kind: string,
    @Body() body: PlatformRecordInput,
    @GetUser() user: PlatformUser,
  ) {
    return this.platformService.create(kind, body, user);
  }

  @Patch(':kind/:id')
  update(
    @Param('id') id: string,
    @Body() body: PlatformRecordInput,
    @GetUser() user: PlatformUser,
  ) {
    return this.platformService.update(id, body, user);
  }

  @Delete(':kind/:id')
  remove(@Param('id') id: string, @GetUser() user: PlatformUser) {
    return this.platformService.remove(id, user);
  }
}
