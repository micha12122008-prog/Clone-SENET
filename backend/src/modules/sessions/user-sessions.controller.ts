import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UsersService } from '../users/users.service';
import { SessionsService } from './sessions.service';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UserSessionsController {
  constructor(
    private readonly usersService: UsersService,
    private readonly sessionsService: SessionsService,
  ) {}

  @Get(':id/sessions')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({
    summary: 'Історія сесій користувача (для картки клієнта адміна або самого клієнта)',
  })
  @ApiParam({ name: 'id', description: 'ID користувача' })
  async getUserSessions(@Param('id') id: string, @CurrentUser() user?: any) {
    const requesterId = user?.id || user?.userId;
    if (user?.role !== UserRole.ADMIN && requesterId !== id) {
      throw new ForbiddenException('Немає доступу до історії сесій іншого користувача');
    }
    const target = await this.usersService.findById(id);
    if (!target) {
      throw new NotFoundException('Користувача не знайдено');
    }
    return this.sessionsService.findAll(id);
  }
}
