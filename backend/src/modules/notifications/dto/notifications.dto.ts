import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class BroadcastNotificationDto {
  @ApiProperty({
    example: 'Нічний турнір та бонуси!',
    description: 'Заголовок масового сповіщення у застосунку',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @ApiProperty({
    example: 'Сьогодні після 22:00 діє знижка на пакети 3+1 у Standard Zone.',
    description: 'Текст повідомлення',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message: string;

  @ApiPropertyOptional({
    example: 'BROADCAST',
    description: 'Тип сповіщення для клієнтського центру сповіщень',
  })
  @IsString()
  @IsOptional()
  type?: string;
}
