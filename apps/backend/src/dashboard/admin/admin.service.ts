import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    try {
      const [totalUsers, totalBusinesses, activeEvents, totalTickets] =
        await Promise.all([
          this.prisma.user.count(),
          this.prisma.user.count({ where: { role: 'BUSINESS' } }),
          this.prisma.event.count({ where: { status: 'PUBLISHED' } }),
          this.prisma.ticket.count(),
        ]);

      return {
        success: true,
        data: { totalUsers, totalBusinesses, activeEvents, totalTickets },
      };
    } catch (error) {
      this.logger.error('Failed to get dashboard stats', error);
      throw error;
    }
  }

  async getPendingApprovals() {
    const records = await this.prisma.platformRecord.findMany({
      where: { kind: 'approval', status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
    return {
      success: true,
      data: records.map((record) => this.flatten(record)),
    };
  }

  async approveItem(id: string) {
    return this.setApprovalStatus(id, 'APPROVED');
  }

  async rejectItem(id: string) {
    return this.setApprovalStatus(id, 'REJECTED');
  }

  private async setApprovalStatus(id: string, status: string) {
    const record = await this.prisma.platformRecord.findUnique({
      where: { id },
    });
    if (!record || record.kind !== 'approval') {
      throw new NotFoundException('Approval request not found');
    }

    const updated = await this.prisma.platformRecord.update({
      where: { id },
      data: { status },
    });

    return {
      success: true,
      message: `Approval ${status.toLowerCase()}`,
      data: this.flatten(updated),
    };
  }

  async getAllBusinesses() {
    const businesses = await this.prisma.user.findMany({
      where: { role: 'BUSINESS' },
      include: { booth: true },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: businesses };
  }

  async getAllUsers() {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: users };
  }

  async getRevenueStats() {
    const [orders, transactionAggregate] = await Promise.all([
      this.prisma.order.aggregate({
        _sum: { totalAmount: true },
        _count: true,
      }),
      this.prisma.transaction.aggregate({ _sum: { amount: true } }),
    ]);

    return {
      success: true,
      data: {
        totalRevenue: Number(orders._sum.totalAmount ?? 0),
        totalTransactions: orders._count,
        walletTurnover: Number(transactionAggregate._sum.amount ?? 0),
      },
    };
  }

  async getPassPlans() {
    return this.listRecords('pass_plan');
  }

  getSystemHealth() {
    return {
      success: true,
      data: {
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
    };
  }

  async getNews() {
    return this.listRecords('news');
  }

  async getTickerItems() {
    return this.listRecords('ticker');
  }

  async getConfiguration() {
    const record = await this.prisma.platformRecord.findFirst({
      where: { kind: 'admin_config', key: 'default' },
    });
    return {
      success: true,
      data: record ? this.flatten(record) : {},
    };
  }

  async getAuditLogs() {
    return this.listRecords('audit_log');
  }

  async getReports() {
    return this.listRecords('report');
  }

  async getDisputes() {
    return this.listRecords('dispute');
  }

  private async listRecords(kind: string) {
    const records = await this.prisma.platformRecord.findMany({
      where: { kind },
      orderBy: { createdAt: 'desc' },
    });
    return {
      success: true,
      data: records.map((record) => this.flatten(record)),
    };
  }

  private flatten(record: {
    id: string;
    kind: string;
    key: string | null;
    ownerId: string | null;
    status: string;
    data: Prisma.JsonValue;
    createdAt: Date;
    updatedAt: Date;
  }) {
    const data =
      typeof record.data === 'object' &&
      record.data !== null &&
      !Array.isArray(record.data)
        ? record.data
        : {};

    return {
      id: record.id,
      kind: record.kind,
      key: record.key,
      ownerId: record.ownerId,
      status: record.status,
      ...data,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
