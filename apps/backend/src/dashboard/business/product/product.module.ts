import { Module } from '@nestjs/common';
import { ProductService } from './product.service';
import { ProductController, PublicProductController } from './product.controller';
import { PrismaModule } from '../../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [ProductService],
  controllers: [ProductController, PublicProductController]
})
export class ProductModule { }
