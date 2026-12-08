import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class StartSessionDto {
  @ApiPropertyOptional({ example: 'comp-1', description: 'ID комп’ютера / місця' })
  @IsString()
  @IsOptional()
  computerId?: string;

  @ApiPropertyOptional({ example: 'comp-1', description: 'ID місця (синонім computerId)' })
  @IsString()
  @IsOptional()
  placeId?: string;

  @ApiProperty({ example: 'tariff-1', description: 'ID тарифу' })
  @IsString()
  @IsNotEmpty()
  tariffId: string;

  @ApiPropertyOptional({
    example: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
    description: 'ID клієнта (якщо не вказано — гостьова сесія)',
  })
  @IsString()
  @IsOptional()
  userId?: string;

  @ApiPropertyOptional({ example: 60, description: 'Тривалість у хвилинах', minimum: 1 })
  @IsNumber()
  @Min(1)
  @IsOptional()
  customDurationMinutes?: number;
}

export class StopSessionDto {
  @ApiPropertyOptional({
    example: 'BALANCE',
    enum: ['BALANCE', 'CASH', 'CARD'],
    description: 'Спосіб оплати при завершенні сесії (баланс, готівка, позначка картка)',
  })
  @IsOptional()
  @IsString()
  @IsIn(['BALANCE', 'CASH', 'CARD'])
  paymentMethod?: 'BALANCE' | 'CASH' | 'CARD';
}

export class ExtendSessionDto {
  @ApiProperty({ example: 60, description: 'Додатковий час у хвилинах', minimum: 1 })
  @IsNumber()
  @Min(1)
  additionalMinutes: number;
}

export class ChangePcDto {
  @ApiProperty({ example: 'comp-2', description: 'ID нового вільного комп’ютера' })
  @IsString()
  @IsNotEmpty()
  newComputerId: string;
}

export class QrCheckInDto {
  @ApiPropertyOptional({ example: 'book-seed-1', description: 'ID бронювання' })
  @IsString()
  @IsOptional()
  bookingId?: string;

  @ApiPropertyOptional({
    example: 'QR_BOOK_OBSIDIAN_VIP_01_TEST',
    description: 'QR-код броні',
  })
  @IsString()
  @IsOptional()
  qrCode?: string;

  @ApiPropertyOptional({
    example: '+380993334455',
    description: 'Номер телефону клієнта для пошуку броні',
  })
  @IsString()
  @IsOptional()
  phone?: string;
}

export class CreateReviewDto {
  @ApiProperty({ example: 5, description: 'Оцінка сесії (від 1 до 5 зірочок)', minimum: 1, maximum: 5 })
  @IsNumber()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({
    example: 'Топовий ПК, монітор 240Hz просто космос!',
    description: 'Текстовий відгук',
  })
  @IsString()
  @IsOptional()
  comment?: string;
}

export class CreateFeedbackDto {
  @ApiProperty({
    example: 'У VIP залі дуже комфортні крісла, хотілося б ще какао в меню!',
    description: 'Повідомлення з простої форми зворотного зв’язку',
  })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiPropertyOptional({
    example: 5,
    description: 'Опціональна оцінка клубу (від 1 до 5)',
    minimum: 1,
    maximum: 5,
  })
  @IsNumber()
  @Min(1)
  @Max(5)
  @IsOptional()
  rating?: number;
}
