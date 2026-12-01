import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class TopUpDto {
  @ApiProperty({ example: 200.0, description: 'Сума поповнення (грн)', minimum: 10 })
  @IsNumber()
  @Min(10)
  amount: number;

  @ApiPropertyOptional({
    example: 'CARD',
    enum: ['CARD', 'CASH'],
    description: 'Позначка способу навчального поповнення (картка або готівка, без шлюзу)',
  })
  @IsOptional()
  @IsString()
  @IsIn(['CARD', 'CASH'])
  method?: 'CARD' | 'CASH';

  @ApiPropertyOptional({ example: 'Навчальне поповнення балансу клієнтом' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class AdminTopUpDto {
  @ApiProperty({ example: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f', description: 'ID користувача' })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ example: 500.0, description: 'Сума поповнення (грн)', minimum: 1 })
  @IsNumber()
  @Min(1)
  amount: number;

  @ApiProperty({ example: 'CASH', enum: ['CASH', 'CARD'], description: 'Спосіб оплати на касі (готівка або позначка картка)' })
  @IsString()
  @IsIn(['CASH', 'CARD'])
  method: 'CASH' | 'CARD';

  @ApiPropertyOptional({ example: 'Поповнення через касу клубу адміністратором' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class WebhookMockDto {
  @ApiProperty({ example: 'pay-tx-123456', description: 'ID транзакції навчального поповнення' })
  @IsString()
  @IsNotEmpty()
  paymentId: string;

  @ApiProperty({ example: 'SUCCESS', enum: ['SUCCESS', 'FAIL'] })
  @IsString()
  @IsIn(['SUCCESS', 'FAIL'])
  status: 'SUCCESS' | 'FAIL';
}
