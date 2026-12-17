import {
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AchievementsService } from './achievements.service';
import { EquipFrameDto } from './dto/achievements.dto';

@ApiTags('Achievements')
@Controller('achievements')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @ApiOperation({
    summary: 'Список усіх досягнень клубу (рівно 4 досягнення за правилами ТЗ)',
  })
  @ApiResponse({ status: 200, description: 'Список із 4 досягнень' })
  findAll() {
    return this.achievementsService.findAll();
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Список досягнень поточного гравця (розблоковані + заблоковані)',
  })
  @ApiResponse({ status: 200, description: 'Персональний прогрес досягнень' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findMy(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.achievementsService.findMyAchievements(userId);
  }

  @Post('equip-frame')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Екіпірувати або зняти рамку аватара в профілі' })
  @ApiResponse({ status: 200, description: 'Рамку оновлено' })
  @ApiResponse({ status: 403, description: 'Рамка ще не розблокована' })
  equipFrame(@Body() dto: EquipFrameDto, @CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.achievementsService.equipFrame(userId, dto);
  }
}
