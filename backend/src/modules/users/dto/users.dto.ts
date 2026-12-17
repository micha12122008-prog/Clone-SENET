import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class UpdateUserStatusDto {
  @ApiProperty({ example: 'BLOCKED', enum: ['ACTIVE', 'BLOCKED'], description: 'Новий статус гравця' })
  @IsEnum(['ACTIVE', 'BLOCKED'])
  status: 'ACTIVE' | 'BLOCKED';

  @ApiProperty({ example: 'Порушення правил клубу (токсичність)', required: false })
  @IsString()
  @IsOptional()
  reason?: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Олександр' })
  @IsString()
  @IsOptional()
  @MaxLength(60)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Костилєв' })
  @IsString()
  @IsOptional()
  @MaxLength(60)
  lastName?: string;

  @ApiPropertyOptional({ example: '+380993334455' })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 's1mple_pro', description: 'Нікнейм гравця' })
  @IsString()
  @IsOptional()
  @MinLength(2)
  @MaxLength(40)
  username?: string;

  @ApiPropertyOptional({ example: '1997-10-02', description: 'Дата народження (ISO)' })
  @IsDateString()
  @IsOptional()
  birthDate?: string | null;

  @ApiPropertyOptional({
    example: 'https://api.dicebear.com/9.x/avataaars/svg?seed=ObsidianPro',
    description: 'URL власного фото або картинки з бібліотеки',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  avatarUrl?: string | null;

  @ApiPropertyOptional({
    example: 'https://images.unsplash.com/photo-1542751371-adc38448a05e',
    description: 'URL банера профілю',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  bannerUrl?: string | null;

  @ApiPropertyOptional({
    example: 'frame_10_hours',
    description: 'Код рамки профілю',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  avatarFrame?: string | null;

  @ApiPropertyOptional({
    example: 'Готовий до катки в CS2!',
    description: 'Статус гравця у профілі',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(160)
  profileStatus?: string | null;

  @ApiPropertyOptional({
    example: 'Готовий до катки в CS2!',
    description: 'Аліас для profileStatus',
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(160)
  status?: string | null;
}

export class NotificationSettingsDto {
  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  email?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  push?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  tournaments?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  promos?: boolean;
}

export class PrivacySettingsDto {
  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  showProfilePublicly?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  showPlaytime?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  showAchievements?: boolean;
}

export class UpdateUserSettingsDto {
  @ApiPropertyOptional({ type: NotificationSettingsDto })
  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  @IsOptional()
  notifications?: NotificationSettingsDto;

  @ApiPropertyOptional({ type: PrivacySettingsDto })
  @ValidateNested()
  @Type(() => PrivacySettingsDto)
  @IsOptional()
  privacy?: PrivacySettingsDto;
}
