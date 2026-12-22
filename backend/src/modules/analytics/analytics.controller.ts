import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DeviceType, UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AnalyticsService } from './analytics.service';
import {
  POPULAR_PERIODS,
  PopularQueryDto,
  REVENUE_PERIODS,
  RevenueQueryDto,
  ScheduleQueryDto,
  UtilizationQueryDto,
} from './dto/analytics.dto';

@ApiTags('Analytics')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard-summary')
  @ApiOperation({
    summary:
      'Живе зведення для дашборда адміна («Зміна» = поточна календарна доба у Europe/Kyiv)',
  })
  @ApiResponse({ status: 200, description: 'Агрегати віджетів дашборда' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (потрібна роль ADMIN)' })
  getDashboardSummary() {
    return this.analyticsService.getDashboardSummary();
  }

  @Get('revenue')
  @ApiOperation({
    summary: 'Графік виручки за обраний період (сесії + бар, без подвійного підрахунку)',
  })
  @ApiQuery({ name: 'period', required: false, enum: REVENUE_PERIODS })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Дані виручки по бакетах' })
  @ApiResponse({ status: 400, description: 'Невалідний період або дати custom' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  getRevenue(@Query() query: RevenueQueryDto) {
    return this.analyticsService.getRevenue(query);
  }

  @Get('utilization')
  @ApiOperation({
    summary: 'Коефіцієнт завантаженості зон (%) та теплова карта пікових годин',
  })
  @ApiQuery({ name: 'period', required: false, enum: REVENUE_PERIODS })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiResponse({ status: 200, description: 'Дані завантаженості зон і пікових годин' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  getUtilization(@Query() query: UtilizationQueryDto) {
    return this.analyticsService.getUtilization(query);
  }

  @Get('popular')
  @ApiOperation({
    summary: 'ТОП найпопулярніших тарифів та продажі бару (товари і категорії)',
  })
  @ApiQuery({ name: 'period', required: false, enum: POPULAR_PERIODS })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Популярні тарифи та продажі бару' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  getPopular(@Query() query: PopularQueryDto) {
    return this.analyticsService.getPopular(query);
  }

  @Get('schedule')
  @ApiOperation({
    summary: 'Погодинний розклад зон і пристроїв (0–23 год) на вибрану дату',
  })
  @ApiQuery({ name: 'date', required: false, type: String })
  @ApiQuery({ name: 'zoneId', required: false, type: String })
  @ApiQuery({ name: 'deviceType', required: false, enum: DeviceType })
  @ApiResponse({ status: 200, description: 'Погодинна сітка зон та пристроїв' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  getSchedule(@Query() query: ScheduleQueryDto) {
    return this.analyticsService.getSchedule(query);
  }
}
