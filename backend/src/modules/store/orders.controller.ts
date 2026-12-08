import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { OrderStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/store.dto';
import { StoreService } from './store.service';

@ApiTags('Store')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly storeService: StoreService) {}

  @Post()
  @ApiOperation({
    summary: 'Оформлення замовлення під час активної сесії (аліас /api/orders)',
  })
  createOrder(@Body() dto: CreateOrderDto, @CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.storeService.createOrder(dto, {
      id: userId,
      role: user?.role || UserRole.CLIENT,
    });
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Черга замовлень для бару/адміністратора (Admin)' })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'sessionId', required: false })
  getOrders(
    @Query('status') status?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.storeService.getOrders({ status, sessionId });
  }

  @Get('my')
  @ApiOperation({ summary: 'Мої замовлення в барі та їх поточні статуси' })
  getMyOrders(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.storeService.getMyOrders(userId);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Зміна статусу замовлення адміністратором (new -> preparing -> issued)',
  })
  @ApiParam({ name: 'id', description: 'ID замовлення' })
  updateOrderStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.storeService.updateOrderStatus(id, dto);
  }
}
