import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, PaymentMethod } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const MENU_CATEGORIES = [
  'Кава',
  'Енергетики',
  'Газовані напої',
  'Чай',
  'Снеки',
  'Фастфуд',
  'Десерти',
] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export class CreateMenuItemDto {
  @ApiProperty({ example: 'Димочок', description: 'Назва позиції меню' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({
    example: 'Енергетики',
    enum: MENU_CATEGORIES,
    description: 'Категорія меню згідно з ТЗ',
  })
  @IsString()
  @IsIn(MENU_CATEGORIES)
  category: MenuCategory;

  @ApiPropertyOptional({
    example: 'Охолоджений енергетичний напій 0.5л',
    description: 'Опис позиції',
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 65.0, description: 'Ціна в грн' })
  @IsNumber()
  @Min(0.01)
  price: number;

  @ApiPropertyOptional({ example: true, description: 'Чи доступна позиція до замовлення' })
  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;
}

export class UpdateMenuItemDto {
  @ApiPropertyOptional({ example: 'Капучино XL', description: 'Назва позиції меню' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({
    example: 'Кава',
    enum: MENU_CATEGORIES,
    description: 'Категорія меню',
  })
  @IsString()
  @IsIn(MENU_CATEGORIES)
  @IsOptional()
  category?: MenuCategory;

  @ApiPropertyOptional({ example: 'Оновлений опис', description: 'Опис позиції' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ example: 75.0, description: 'Ціна в грн' })
  @IsNumber()
  @Min(0.01)
  @IsOptional()
  price?: number;

  @ApiPropertyOptional({ example: false, description: 'Чи доступна позиція' })
  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;
}

export class OrderItemDto {
  @ApiPropertyOptional({ example: 'menu-energy-1', description: 'ID позиції меню' })
  @IsString()
  @IsOptional()
  menuItemId?: string;

  @ApiPropertyOptional({
    example: 'menu-energy-1',
    description: 'Аліас для menuItemId для сумісності',
  })
  @IsString()
  @IsOptional()
  productId?: string;

  @ApiProperty({ example: 2, description: 'Кількість одиниць', minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateOrderDto {
  @ApiPropertyOptional({
    example: 'sess-123',
    description: 'ID активної сесії (опціонально для ADMIN; клієнту підставляється автоматично)',
  })
  @IsString()
  @IsOptional()
  sessionId?: string;

  @ApiPropertyOptional({
    example: 'BALANCE',
    enum: ['BALANCE', 'CASH', 'CARD'],
    description: 'Спосіб оплати: BALANCE (з балансу) або CASH/CARD (на місці)',
  })
  @IsEnum(PaymentMethod)
  @IsOptional()
  paymentType?: PaymentMethod;

  @ApiPropertyOptional({
    example: 'BALANCE',
    enum: ['BALANCE', 'CASH', 'CARD'],
    description: 'Аліас для paymentType',
  })
  @IsEnum(PaymentMethod)
  @IsOptional()
  paymentMethod?: PaymentMethod;

  @ApiProperty({ type: [OrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}

export class UpdateOrderStatusDto {
  @ApiProperty({
    example: OrderStatus.preparing,
    enum: OrderStatus,
    description: 'Єдиний статус замовлення: new, preparing, issued',
  })
  @IsEnum(OrderStatus)
  status: OrderStatus;
}
