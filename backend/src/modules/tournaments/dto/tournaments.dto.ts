import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';

export const TOURNAMENT_GAME_INPUTS = [
  'CS2',
  'Dota 2',
  'DOTA2',
  'Valorant',
  'VALORANT',
  'FIFA',
] as const;

export const TOURNAMENT_STATUS_INPUTS = [
  'REGISTRATION',
  'REGISTRATION_OPEN',
  'реєстрація',
  'LIVE',
  'live',
  'COMPLETED',
  'завершено',
] as const;

export class CreateTournamentDto {
  @ApiProperty({ example: 'Obsidian CS2 Autumn Masters 5v5', description: 'Назва турніру' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiProperty({
    enum: TOURNAMENT_GAME_INPUTS,
    example: 'CS2',
    description: 'Дисципліна: CS2, Dota 2, Valorant або FIFA',
  })
  @IsString()
  @IsIn(TOURNAMENT_GAME_INPUTS)
  game: string;

  @ApiProperty({
    example: '5×5 · Single Elimination',
    description: 'Формат турніру (текстове поле без генерації сітки: 1×1, 5×5, Single/Double Elimination, Round Robin)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  format: string;

  @ApiPropertyOptional({
    example: 'Single Elimination',
    description: 'Опціональний тип сітки (якщо передається окремо, додається до поля format)',
  })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  bracketType?: string;

  @ApiProperty({ example: 25000, description: 'Призовий фонд (грн)' })
  @IsNumber()
  @Min(0)
  prizePool: number;

  @ApiProperty({ example: 500, description: 'Вступний внесок (грн, 0 = безкоштовно)' })
  @IsNumber()
  @Min(0)
  entryFee: number;

  @ApiPropertyOptional({ example: 16, description: 'Максимальна кількість слотів (учасників / команд)' })
  @IsInt()
  @Min(2)
  @IsOptional()
  maxSlots?: number;

  @ApiPropertyOptional({ example: 16, description: 'Аліас для maxSlots' })
  @IsInt()
  @Min(2)
  @IsOptional()
  maxParticipants?: number;

  @ApiProperty({ example: '2026-12-20T16:00:00.000Z', description: 'Дата та час початку турніру (ISO 8601)' })
  @IsDateString()
  @IsNotEmpty()
  startTime: string;

  @ApiPropertyOptional({
    example: 'https://twitch.tv/obsidian_pc_club',
    description: 'Посилання на стрім (URL)',
  })
  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'streamUrl має бути валідним URL (http:// або https://)' })
  streamUrl?: string | null;
}

export class UpdateTournamentDto {
  @ApiPropertyOptional({ example: 'Obsidian CS2 Winter Cup' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ enum: TOURNAMENT_GAME_INPUTS })
  @IsString()
  @IsIn(TOURNAMENT_GAME_INPUTS)
  @IsOptional()
  game?: string;

  @ApiPropertyOptional({ example: '5×5 · Double Elimination' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  format?: string;

  @ApiPropertyOptional({
    enum: TOURNAMENT_STATUS_INPUTS,
    example: 'LIVE',
    description: 'Статус турніру: REGISTRATION / LIVE / COMPLETED',
  })
  @IsString()
  @IsIn(TOURNAMENT_STATUS_INPUTS)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ example: 30000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  prizePool?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  entryFee?: number;

  @ApiPropertyOptional({ example: 16 })
  @IsInt()
  @Min(2)
  @IsOptional()
  maxSlots?: number;

  @ApiPropertyOptional({ example: '2026-12-21T18:00:00.000Z' })
  @IsDateString()
  @IsOptional()
  startTime?: string;

  @ApiPropertyOptional({ example: 'https://twitch.tv/obsidian_pc_club', nullable: true })
  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'streamUrl має бути валідним URL (http:// або https://)' })
  streamUrl?: string | null;
}

export class RegisterTournamentDto {
  @ApiPropertyOptional({ example: 'Natus Vincere Academy', description: 'Назва команди (для командного формату)' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  teamName?: string;

  @ApiPropertyOptional({
    example: ['s1mple_pro', 'b1t_clutch', 'blade', 'jl', 'im'],
    description: 'Список нікнеймів учасників (для команди або соло)',
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  teamMembers?: string[];
}

export class CreateMatchDto {
  @ApiProperty({ example: 'Natus Vincere Academy', description: 'Учасник або команда 1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  participant1: string;

  @ApiProperty({ example: 'Monte Gen', description: 'Учасник або команда 2' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  participant2: string;

  @ApiPropertyOptional({ example: 1, description: 'Порядковий номер матчу в списку' })
  @IsInt()
  @Min(1)
  @IsOptional()
  orderIndex?: number;

  @ApiPropertyOptional({ example: 0, description: 'Початковий рахунок учасника 1' })
  @IsInt()
  @Min(0)
  @IsOptional()
  score1?: number;

  @ApiPropertyOptional({ example: 0, description: 'Початковий рахунок учасника 2' })
  @IsInt()
  @Min(0)
  @IsOptional()
  score2?: number;
}

export class UpdateMatchScoreDto {
  @ApiPropertyOptional({ example: 'Natus Vincere Academy' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  participant1?: string;

  @ApiPropertyOptional({ example: 'Monte Gen' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @IsOptional()
  participant2?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  orderIndex?: number;

  @ApiPropertyOptional({ example: 13, description: 'Рахунок учасника 1' })
  @IsInt()
  @Min(0)
  @IsOptional()
  score1?: number;

  @ApiPropertyOptional({ example: 9, description: 'Рахунок учасника 2' })
  @IsInt()
  @Min(0)
  @IsOptional()
  score2?: number;

  @ApiPropertyOptional({
    example: 'Natus Vincere Academy',
    description: 'Переможець матчу (вписується адміном)',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  winnerName?: string | null;

  @ApiPropertyOptional({
    example: 'Natus Vincere Academy',
    description: 'Аліас для winnerName',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  winnerId?: string | null;
}
