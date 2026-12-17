import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class EquipFrameDto {
  @ApiProperty({
    example: 'frame_10_hours',
    description: 'Код рамки профілю (або null / "none" для зняття рамки)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  frameCode?: string | null;
}
