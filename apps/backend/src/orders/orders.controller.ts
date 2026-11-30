import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { GetUser } from '../auth/get-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrdersService } from './orders.service';
import type { ConfirmOrderDto } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('confirm')
  confirm(@GetUser() user: { userId: string }, @Body() body: ConfirmOrderDto) {
    return this.ordersService.confirm(user, body);
  }

  @Get('my')
  myOrders(@GetUser() user: { userId: string }) {
    return this.ordersService.myOrders(user);
  }

  @Get('tickets')
  myTickets(@GetUser() user: { userId: string }) {
    return this.ordersService.myTickets(user);
  }
}
