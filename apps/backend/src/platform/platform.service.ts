import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PlatformUser {
  userId: string;
  email?: string;
  role: string;
}

export interface PlatformRecordInput {
  key?: string;
  ownerId?: string;
  status?: string;
  data: Prisma.InputJsonValue;
}

const PUBLIC_KINDS = new Set([
  'news',
  'ticker',
  'pass_plan',
  'event_type',
  'ticket_template',
  'partnership_tier',
  'sales_invite_link',
]);

const ADMIN_KINDS = new Set([
  'news',
  'ticker',
  'pass_plan',
  'event_type',
  'ticket_template',
  'partnership_tier',
  'sales_invite_link',
  'admin_config',
  'audit_log',
  'report',
  'approval',
]);

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(kind: string) {
    if (!PUBLIC_KINDS.has(kind)) {
      throw new ForbiddenException(`Public access to ${kind} is not allowed`);
    }

    const records = await this.prisma.platformRecord.findMany({
      where: { kind, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => this.toResponse(record));
  }

  async list(kind: string, user: PlatformUser, owner?: string) {
    const where: Prisma.PlatformRecordWhereInput = { kind };

    if (!this.isAdmin(user) && !PUBLIC_KINDS.has(kind)) {
      where.ownerId = user.userId;
    } else if (owner) {
      where.ownerId = owner;
    }

    const records = await this.prisma.platformRecord.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => this.toResponse(record));
  }

  async findOne(id: string, user: PlatformUser) {
    const record = await this.prisma.platformRecord.findUnique({
      where: { id },
    });
    if (!record) throw new NotFoundException('Record not found');
    this.assertCanAccess(record, user);
    return this.toResponse(record);
  }

  async create(kind: string, input: PlatformRecordInput, user: PlatformUser) {
    this.assertCanMutate(kind, user);

    const ownerId = this.isAdmin(user) ? (input.ownerId ?? null) : user.userId;

    try {
      const record = await this.prisma.platformRecord.create({
        data: {
          kind,
          key: input.key ?? null,
          ownerId,
          status: input.status ?? 'ACTIVE',
          data: input.data,
        },
      });
      return this.toResponse(record);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A record with this key already exists');
      }
      throw error;
    }
  }

  async update(id: string, input: PlatformRecordInput, user: PlatformUser) {
    const existing = await this.prisma.platformRecord.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Record not found');
    this.assertCanMutate(existing.kind, user);
    this.assertCanAccess(existing, user);

    const record = await this.prisma.platformRecord.update({
      where: { id },
      data: {
        key: input.key ?? existing.key,
        ownerId: input.ownerId ?? existing.ownerId,
        status: input.status ?? existing.status,
        data: input.data,
      },
    });

    return this.toResponse(record);
  }

  async remove(id: string, user: PlatformUser) {
    const existing = await this.prisma.platformRecord.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Record not found');
    this.assertCanMutate(existing.kind, user);
    this.assertCanAccess(existing, user);
    await this.prisma.platformRecord.delete({ where: { id } });
    return { success: true };
  }

  private isAdmin(user: PlatformUser) {
    return user.role === 'ADMIN';
  }

  private assertCanAccess(
    record: { kind: string; ownerId: string | null },
    user: PlatformUser,
  ) {
    if (this.isAdmin(user) || PUBLIC_KINDS.has(record.kind)) return;
    if (record.ownerId !== user.userId) {
      throw new ForbiddenException('You do not have access to this record');
    }
  }

  private assertCanMutate(kind: string, user: PlatformUser) {
    if (ADMIN_KINDS.has(kind) && !this.isAdmin(user)) {
      throw new ForbiddenException('Admin access required');
    }
  }

  private toResponse(record: {
    id: string;
    kind: string;
    key: string | null;
    ownerId: string | null;
    status: string;
    data: Prisma.JsonValue;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: record.id,
      kind: record.kind,
      key: record.key,
      ownerId: record.ownerId,
      status: record.status,
      ...(typeof record.data === 'object' &&
      record.data !== null &&
      !Array.isArray(record.data)
        ? record.data
        : { value: record.data }),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
