import {
  Body,
  Controller,
  Get,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateFeedbackDto } from './dto/sessions.dto';
import { SessionsService } from './sessions.service';

@ApiTags('Sessions')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @ApiOperation({
    summary: 'Проста форма зворотного зв’язку від клієнта (без тікет-системи)',
  })
  @ApiResponse({ status: 201, description: 'Зворотний зв’язок збережено' })
  createFeedback(
    @Body() dto: CreateFeedbackDto,
    @CurrentUser() user?: any,
  ) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.sessionsService.createFeedback(userId, dto);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Список відгуків та повідомлень зворотного зв’язку (Admin)',
  })
  getAllFeedback() {
    return this.sessionsService.getAllReviewsAndFeedback();
  }
}
