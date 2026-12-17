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
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CreateMatchDto,
  CreateTournamentDto,
  RegisterTournamentDto,
  TOURNAMENT_GAME_INPUTS,
  TOURNAMENT_STATUS_INPUTS,
  UpdateMatchScoreDto,
  UpdateTournamentDto,
} from './dto/tournaments.dto';
import { TournamentsService } from './tournaments.service';

@ApiTags('Tournaments')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  @ApiOperation({ summary: 'Список турнірів клубу (фільтр за грою та статусом)' })
  @ApiQuery({ name: 'game', required: false, enum: TOURNAMENT_GAME_INPUTS })
  @ApiQuery({ name: 'status', required: false, enum: TOURNAMENT_STATUS_INPUTS })
  findAll(@Query('game') game?: string, @Query('status') status?: string) {
    return this.tournamentsService.findAll(game, status);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Мої турніри (турніри, на які поточний гравець подав заявку)' })
  @ApiResponse({ status: 200, description: 'Список турнірів гравця' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findMy(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.tournamentsService.findMyTournaments(userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Детальна картка турніру, упорядкований список матчів та заявки учасників',
  })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  findOne(@Param('id') id: string) {
    return this.tournamentsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Створення нового турніру (тільки для ADMIN)' })
  @ApiResponse({ status: 201, description: 'Турнір успішно створено' })
  create(@Body() dto: CreateTournamentDto) {
    return this.tournamentsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Оновлення турніру та його статусу (тільки для ADMIN)' })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  update(@Param('id') id: string, @Body() dto: UpdateTournamentDto) {
    return this.tournamentsService.update(id, dto);
  }

  @Post(':id/register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Подати заявку на турнір (соло або команда з ніками; платна списує баланс, безкоштовна — ні)',
  })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  register(
    @Param('id') id: string,
    @Body() dto: RegisterTournamentDto,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.tournamentsService.register(id, userId, dto);
  }

  @Post(':id/matches')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Додати матч до упорядкованого списку турніру (ADMIN; переможець спочатку порожній)',
  })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  createMatch(@Param('id') id: string, @Body() dto: CreateMatchDto) {
    return this.tournamentsService.createMatch(id, dto);
  }

  @Patch(':id/matches/:matchId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Оновлення рахунку та вписування переможця матчу адміністратором (ADMIN)',
  })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  @ApiParam({ name: 'matchId', description: 'ID матчу' })
  updateMatch(
    @Param('id') id: string,
    @Param('matchId') matchId: string,
    @Body() dto: UpdateMatchScoreDto,
  ) {
    return this.tournamentsService.updateMatch(id, matchId, dto);
  }

  @Delete(':id/matches/:matchId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Видалити матч зі списку турніру (ADMIN)' })
  @ApiParam({ name: 'id', description: 'ID турніру' })
  @ApiParam({ name: 'matchId', description: 'ID матчу' })
  deleteMatch(@Param('id') id: string, @Param('matchId') matchId: string) {
    return this.tournamentsService.deleteMatch(id, matchId);
  }
}
