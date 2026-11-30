import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ConfirmOrderDto {
  eventId: string;
  gateway: string;
  reference: string;
  amount?: number;
  tickets: Array<{
    tierId?: string;
    type?: string;
    quantity: number;
    price: number;
  }>;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async confirm(user: { userId: string }, dto: ConfirmOrderDto) {
    if (!dto.eventId || !dto.gateway || !dto.reference) {
      throw new BadRequestException(
        'eventId, gateway and reference are required',
      );
    }
    if (!Array.isArray(dto.tickets) || dto.tickets.length === 0) {
      throw new BadRequestException('At least one ticket is required');
    }

    const event = await this.prisma.event.findUnique({
      where: { id: dto.eventId },
    });
    if (!event) throw new NotFoundException('Event not found');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const createdTickets: string[] = [];

        for (const item of dto.tickets) {
          const quantity = Number(item.quantity);
          if (!Number.isFinite(quantity) || quantity < 1) {
            throw new BadRequestException('Invalid ticket quantity');
          }

          if (item.tierId) {
            const tier = await tx.ticketTier.findFirst({
              where: { id: item.tierId, eventId: dto.eventId },
            });
            if (!tier)
              throw new BadRequestException(
                'Ticket tier does not belong to this event',
              );
          }

          for (let index = 0; index < quantity; index += 1) {
            const ticket = await tx.ticket.create({
              data: {
                userId: user.userId,
                eventId: dto.eventId,
                tierId: item.tierId ?? null,
                type: item.type ?? 'GENERAL',
                price: new Prisma.Decimal(item.price ?? 0),
              },
            });
            createdTickets.push(ticket.id);
          }
        }

        const total =
          dto.amount ??
          dto.tickets.reduce(
            (sum, item) =>
              sum + Number(item.price ?? 0) * Number(item.quantity ?? 0),
            0,
          );

        const order = await tx.platformRecord.create({
          data: {
            kind: 'order',
            key: dto.reference,
            ownerId: user.userId,
            status: 'COMPLETED',
            data: {
              eventId: dto.eventId,
              eventName: event.name,
              gateway: dto.gateway,
              reference: dto.reference,
              total,
              ticketIds: createdTickets,
              items: dto.tickets,
            },
          },
        });

        return {
          orderId: order.id,
          reference: dto.reference,
          ticketIds: createdTickets,
          total,
          status: 'COMPLETED',
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This payment reference has already been processed',
        );
      }
      throw error;
    }
  }

  async myOrders(user: { userId: string }) {
    const orders = await this.prisma.platformRecord.findMany({
      where: { kind: 'order', ownerId: user.userId },
      orderBy: { createdAt: 'desc' },
    });
    return orders.map((order) => ({
      id: order.id,
      reference: order.key,
      status: order.status,
      createdAt: order.createdAt,
      ...(typeof order.data === 'object' &&
      order.data !== null &&
      !Array.isArray(order.data)
        ? order.data
        : {}),
    }));
  }

  async myTickets(user: { userId: string }) {
    return this.prisma.ticket.findMany({
      where: { userId: user.userId },
      include: { event: true, tier: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
