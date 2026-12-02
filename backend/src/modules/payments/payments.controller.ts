import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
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
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AdminTopUpDto, TopUpDto, WebhookMockDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('top-up')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Навчальне поповнення балансу (клієнт)',
    description:
      'Поповнює баланс поточного клієнта без платіжного шлюзу (для навчального середовища) та записує операцію у єдиний balance_ledger.',
  })
  @ApiResponse({ status: 201, description: 'Баланс успішно поповнено' })
  topUp(@Body() dto: TopUpDto, @CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.paymentsService.clientTopUp(userId, dto);
  }

  @Post('webhook-mock')
  @ApiOperation({ summary: 'Mock Webhook підтвердження навчальної оплати' })
  webhookMock(@Body() dto: WebhookMockDto) {
    return this.paymentsService.webhookMock(dto);
  }

  @Post('admin-top-up')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Поповнення балансу гравця через касу клубу адміністратором',
    description:
      'Приймає готівку або позначку «картка» та записує поповнення у єдиний balance_ledger з isCashAdmin = true.',
  })
  @ApiResponse({ status: 201, description: 'Баланс клієнта поповнено через касу' })
  adminTopUp(@Body() dto: AdminTopUpDto) {
    return this.paymentsService.adminTopUp(dto);
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Повний журнал транзакцій клубу (balance_ledger)' })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'isCashAdmin', required: false, type: Boolean })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getTransactions(
    @Query('userId') userId?: string,
    @Query('isCashAdmin') isCashAdmin?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.paymentsService.getTransactions({
      userId,
      isCashAdmin,
      page,
      limit,
    });
  }

  @Get('transactions/my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Історія власних фінансових операцій клієнта' })
  getMyTransactions(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.paymentsService.getMyTransactions(userId);
  }

  @Get('receipt/:sessionId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Отримати чек за завершену сесію (JSON для друку з браузера)',
  })
  @ApiParam({ name: 'sessionId', description: 'ID завершеної сесії' })
  getReceipt(@Param('sessionId') sessionId: string, @CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.paymentsService.getReceipt(sessionId, {
      id: userId,
      role: user?.role || UserRole.CLIENT,
    });
  }

  @Get('receipt/:sessionId/csv')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Вивантажити чек за завершену сесію у форматі CSV',
  })
  @ApiParam({ name: 'sessionId', description: 'ID завершеної сесії' })
  async getReceiptCsv(
    @Param('sessionId') sessionId: string,
    @Res() res: Response,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    const { filename, content } = await this.paymentsService.getReceiptCsv(
      sessionId,
      {
        id: userId,
        role: user?.role || UserRole.CLIENT,
      },
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  }
}
