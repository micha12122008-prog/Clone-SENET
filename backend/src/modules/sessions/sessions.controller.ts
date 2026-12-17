import {
  Body,
  Controller,
  Get,
  Param,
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
  ChangePcDto,
  CreateReviewDto,
  ExtendSessionDto,
  QrCheckInDto,
  StartSessionDto,
  StopSessionDto,
} from './dto/sessions.dto';
import { SessionsService } from './sessions.service';

@ApiTags('Sessions')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Журнал усіх сесій клубу (з опціональним фільтром за userId)' })
  @ApiQuery({ name: 'userId', required: false, description: 'Фільтр історії сесій конкретного клієнта' })
  getSessions(@Query('userId') userId?: string) {
    return this.sessionsService.findAll(userId);
  }

  @Get('my')
  @ApiOperation({ summary: 'Історія власних ігрових сесій поточного клієнта' })
  getMySessions(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.findMySessions(userId);
  }

  @Get('active')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Список усіх активних сесій просто зараз (для екрана зони та карти залу)',
  })
  getActiveSessions() {
    return this.sessionsService.findActive();
  }

  @Get('reviews')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Усі відгуки після сесій та форми зворотного зв’язку (Admin)',
  })
  getReviews() {
    return this.sessionsService.getAllReviewsAndFeedback();
  }

  @Get('my-active')
  @ApiOperation({
    summary:
      'Жива сесія поточного гравця (номер місця, зал, тариф, таймер та поточна вартість)',
  })
  getMyActiveSession(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.findMyActive(userId);
  }

  @Post('check-in')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Запуск сесії з броні (чек-ін за QR-кодом, bookingId або номером телефону)',
  })
  @ApiResponse({
    status: 201,
    description: 'Чек-ін виконано, сесію запущено, місце переведено в статус «зайнято»',
  })
  checkIn(@Body() dto: QrCheckInDto, @CurrentUser() user?: any) {
    const adminId = user?.id || user?.userId;
    return this.sessionsService.checkInFromBooking(dto, adminId);
  }

  @Post('start')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Ручний запуск нової ігрової сесії адміністратором (місце + тариф + клієнт)',
  })
  startSession(@Body() dto: StartSessionDto, @CurrentUser() user?: any) {
    const adminId = user?.id || user?.userId;
    return this.sessionsService.startSession(dto, adminId);
  }

  @Post(':id/pause')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Пауза сесії (заморожує залишок часу та нарахування вартості)',
  })
  @ApiParam({ name: 'id', description: 'ID активної сесії' })
  pauseSession(@Param('id') id: string) {
    return this.sessionsService.pauseSession(id);
  }

  @Post(':id/resume')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Зняття сесії з паузи (відновлює таймер та зсуває plannedEndTime)',
  })
  @ApiParam({ name: 'id', description: 'ID сесії на паузі' })
  resumeSession(@Param('id') id: string) {
    return this.sessionsService.resumeSession(id);
  }

  @Post(':id/stop')
  @ApiOperation({
    summary:
      'Штатне або дострокове завершення сесії (списує кошти, звільняє місце)',
  })
  @ApiParam({ name: 'id', description: 'ID активної сесії' })
  stopSession(
    @Param('id') id: string,
    @Body() dto: StopSessionDto,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.stopSession(id, dto || {}, {
      id: userId,
      role: user?.role || UserRole.CLIENT,
    });
  }

  @Post(':id/extend')
  @ApiOperation({
    summary: 'Продовження сесії (додавання часу клієнтом або адміністратором)',
  })
  @ApiParam({ name: 'id', description: 'ID активної сесії' })
  extendSession(
    @Param('id') id: string,
    @Body() dto: ExtendSessionDto,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.extendSession(id, dto, {
      id: userId,
      role: user?.role || UserRole.CLIENT,
    });
  }

  @Post(':id/relocate')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Функція «Пересадити»: перенесення сесії на інше вільне місце без втрати часу',
  })
  @ApiParam({ name: 'id', description: 'ID активної сесії' })
  relocate(@Param('id') id: string, @Body() dto: ChangePcDto) {
    return this.sessionsService.relocateSession(id, dto);
  }

  @Post(':id/review')
  @ApiOperation({
    summary: 'Оцінити візит після завершення сесії (1–5 зірок + відгук)',
  })
  @ApiParam({ name: 'id', description: 'ID завершеної сесії' })
  createReview(
    @Param('id') id: string,
    @Body() dto: CreateReviewDto,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.createReview(id, userId, dto);
  }
}
