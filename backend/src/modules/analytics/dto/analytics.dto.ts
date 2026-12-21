import { ApiPropertyOptional } from '@nestjs/swagger';
import { DeviceType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export type RevenuePeriod = 'day' | 'week' | 'month' | 'year' | 'custom';
export type PopularPeriod = 'day' | 'week' | 'month' | 'year' | 'all';

export const REVENUE_PERIODS: readonly RevenuePeriod[] = [
  'day',
  'week',
  'month',
  'year',
  'custom',
] as const;

export const POPULAR_PERIODS: readonly PopularPeriod[] = [
  'day',
  'week',
  'month',
  'year',
  'all',
] as const;

export class RevenueQueryDto {
  @ApiPropertyOptional({
    enum: REVENUE_PERIODS,
    default: 'week',
    description: 'Період агрегації виручки',
  })
  @IsOptional()
  @IsEnum(REVENUE_PERIODS, {
    message: 'period має бути одним із: day, week, month, year, custom',
  })
  period?: RevenuePeriod = 'week';

  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Початкова дата для period=custom (ISO або YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-21',
    description: 'Кінцева дата для period=custom (ISO або YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  to?: string;
}

export class UtilizationQueryDto {
  @ApiPropertyOptional({
    enum: REVENUE_PERIODS,
    default: 'week',
    description: 'Період розрахунку завантаженості',
  })
  @IsOptional()
  @IsEnum(REVENUE_PERIODS, {
    message: 'period має бути одним із: day, week, month, year, custom',
  })
  period?: RevenuePeriod = 'week';

  @ApiPropertyOptional({
    example: '2026-12-21',
    description: 'Конкретна дата YYYY-MM-DD (для period=day)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date має бути у форматі YYYY-MM-DD',
  })
  date?: string;

  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Початкова дата для period=custom',
  })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-21',
    description: 'Кінцева дата для period=custom',
  })
  @IsOptional()
  @IsString()
  to?: string;
}

export class PopularQueryDto {
  @ApiPropertyOptional({
    enum: POPULAR_PERIODS,
    default: 'month',
    description: 'Період вибірки популярних тарифів і продажів бару',
  })
  @IsOptional()
  @IsEnum(POPULAR_PERIODS, {
    message: 'period має бути одним із: day, week, month, year, all',
  })
  period?: PopularPeriod = 'month';

  @ApiPropertyOptional({
    default: 5,
    minimum: 1,
    maximum: 20,
    description: 'Максимальна кількість позицій у ТОП',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number = 5;
}

export class ScheduleQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-21',
    description: 'Дата розкладу у форматі YYYY-MM-DD (за замовчуванням — сьогодні в Europe/Kyiv)',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date має бути у форматі YYYY-MM-DD',
  })
  date?: string;

  @ApiPropertyOptional({
    description: 'Фільтр за ідентифікатором зони',
  })
  @IsOptional()
  @IsString()
  zoneId?: string;

  @ApiPropertyOptional({
    enum: DeviceType,
    description: 'Фільтр за типом пристрою (PC, PS, VR)',
  })
  @IsOptional()
  @IsEnum(DeviceType)
  deviceType?: DeviceType;
}
