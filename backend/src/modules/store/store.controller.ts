import {
  Body,
  Controller,
  Delete,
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
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrderStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateMenuItemDto,
  CreateOrderDto,
  MENU_CATEGORIES,
  UpdateMenuItemDto,
  UpdateOrderStatusDto,
} from './dto/store.dto';
import { StoreService } from './store.service';

@ApiTags('Store')
@Controller('store')
export class StoreController {
  constructor(private readonly storeService: StoreService) {}

  @Get('menu')
  @ApiOperation({
    summary: 'Меню бару з категоріями, позицією «Димочок» та статичною акцією',
  })
  @ApiQuery({ name: 'category', required: false, enum: MENU_CATEGORIES })
  @ApiQuery({ name: 'onlyAvailable', required: false, type: Boolean })
  getMenu(
    @Query('category') category?: string,
    @Query('onlyAvailable') onlyAvailable?: string,
  ) {
    return this.storeService.getMenuWithPromo({ category, onlyAvailable });
  }

  @Get('products')
  @ApiOperation({
    summary: 'Список позицій меню бару (плоский масив, сумісний аліас)',
  })
  @ApiQuery({ name: 'category', required: false, enum: MENU_CATEGORIES })
  @ApiQuery({ name: 'onlyAvailable', required: false, type: Boolean })
  getProducts(
    @Query('category') category?: string,
    @Query('onlyAvailable') onlyAvailable?: string,
  ) {
    return this.storeService.getMenuItems({ category, onlyAvailable });
  }

  @Post('menu')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Додати позицію в меню бару (Admin)' })
  @ApiResponse({ status: 201, description: 'Позицію меню створено' })
  createMenuItem(@Body() dto: CreateMenuItemDto) {
    return this.storeService.createMenuItem(dto);
  }

  @Post('products')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Додати позицію в меню бару (Admin, аліас)' })
  createProduct(@Body() dto: CreateMenuItemDto) {
    return this.storeService.createMenuItem(dto);
  }

  @Patch('menu/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Оновити позицію меню бару (Admin)' })
  @ApiParam({ name: 'id', description: 'ID позиції меню' })
  updateMenuItem(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    return this.storeService.updateMenuItem(id, dto);
  }

  @Patch('products/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Оновити позицію меню бару (Admin, аліас)' })
  updateProduct(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    return this.storeService.updateMenuItem(id, dto);
  }

  @Delete('menu/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Видалити позицію меню бару (Admin)' })
  @ApiParam({ name: 'id', description: 'ID позиції меню' })
  deleteMenuItem(@Param('id') id: string) {
    return this.storeService.deleteMenuItem(id);
  }

  @Delete('products/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Видалити позицію меню бару (Admin, аліас)' })
  deleteProduct(@Param('id') id: string) {
    return this.storeService.deleteMenuItem(id);
  }

  @Post('orders')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Оформлення замовлення під час активної сесії (місце і зал підставляються з сесії)',
  })
  @ApiResponse({ status: 201, description: 'Замовлення створено зі статусом new' })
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

  @Get('orders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Черга замовлень для бару/адміністратора (Admin)' })
  @ApiQuery({ name: 'status', required: false, enum: OrderStatus })
  @ApiQuery({ name: 'sessionId', required: false })
  getOrders(
    @Query('status') status?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.storeService.getOrders({ status, sessionId });
  }

  @Get('orders/my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Мої замовлення в барі та їх поточні статуси' })
  getMyOrders(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.storeService.getMyOrders(userId);
  }

  @Patch('orders/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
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
