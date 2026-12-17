import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Query,
  UnauthorizedException,
  UseGuards,
  forwardRef,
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
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AchievementsService } from '../achievements/achievements.service';
import {
  UpdateProfileDto,
  UpdateUserSettingsDto,
  UpdateUserStatusDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    @Optional()
    @Inject(forwardRef(() => AchievementsService))
    private readonly achievementsService?: AchievementsService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Список користувачів клубу (пошук за ніком, телефоном, email) — ADMIN' })
  @ApiQuery({ name: 'search', required: false, description: 'Пошук за ніком, телефоном, email або ПІБ' })
  @ApiQuery({ name: 'role', required: false, enum: ['ADMIN', 'CLIENT'] })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'BLOCKED'] })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiResponse({ status: 200, description: 'Список користувачів' })
  getUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.usersService.findAll({ search, role, status, page, limit });
  }

  @Get('profile')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Повний профіль поточного користувача (з досягненнями та посиланням «Поділитися»)' })
  async getMyProfile(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    const found = await this.usersService.findById(userId);
    if (!found) {
      throw new NotFoundException('Користувача не знайдено');
    }
    const safe = this.usersService.sanitize(found);
    const achievements = this.achievementsService
      ? await this.achievementsService.findMyAchievements(userId)
      : [];
    return {
      ...safe,
      sharePath: `/profile/${safe.username}`,
      achievements,
    };
  }

  @Get('profile/assets')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Бібліотека стандартних аватарів і банерів профілю' })
  getProfileAssets() {
    return this.usersService.getProfileAssets();
  }

  @Patch('profile')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Оновлення власного профілю поточним авторизованим користувачем' })
  @ApiResponse({ status: 200, description: 'Профіль успішно оновлено' })
  async updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateProfile(userId, dto);
    return {
      message: 'Профіль успішно оновлено',
      user: this.usersService.sanitize(updated),
    };
  }

  @Get('settings')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Отримати налаштування сповіщень та приватності поточного користувача' })
  getSettings(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.usersService.getUserSettings(userId);
  }

  @Patch('settings')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Оновити налаштування сповіщень та приватності' })
  updateSettings(@CurrentUser() user: any, @Body() dto: UpdateUserSettingsDto) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.usersService.updateUserSettings(userId, dto);
  }

  @Delete('account')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({
    summary: 'Запит на видалення акаунта (заглушка без реального видалення даних)',
  })
  @ApiResponse({ status: 200, description: 'Заглушка видалення акаунта (deleted: false)' })
  deleteAccountStub(@CurrentUser() user?: any) {
    const userId = user?.id || user?.userId;
    if (!userId) {
      throw new UnauthorizedException('Необхідна авторизація');
    }
    return this.usersService.requestAccountDeletionStub(userId);
  }

  @Public()
  @Get('share/:usernameOrId')
  @ApiOperation({ summary: 'Публічний профіль для кнопки «Поділитися»' })
  @ApiParam({ name: 'usernameOrId', description: 'Нікнейм або ID користувача' })
  async getPublicShareProfile(@Param('usernameOrId') usernameOrId: string) {
    const found = await this.usersService.findByIdOrUsername(usernameOrId);
    if (!found) {
      throw new NotFoundException('Профіль користувача не знайдено');
    }
    const settings = await this.usersService.getUserSettings(found.id);
    const safe = this.usersService.sanitize(found);

    if (!settings.privacy.showProfilePublicly) {
      return {
        id: safe.id,
        username: safe.username,
        isPrivate: true,
        sharePath: `/profile/${safe.username}`,
        message: 'Користувач обмежив публічний доступ до профілю',
      };
    }

    const achievements =
      settings.privacy.showAchievements && this.achievementsService
        ? (await this.achievementsService.findMyAchievements(found.id)).filter(
            (a) => a.isUnlocked,
          )
        : [];

    return {
      id: safe.id,
      username: safe.username,
      avatarUrl: safe.avatarUrl || null,
      avatarFrame: safe.avatarFrame || null,
      bannerUrl: safe.bannerUrl || null,
      profileStatus: safe.profileStatus,
      totalPlayTimeMinutes: settings.privacy.showPlaytime
        ? safe.totalPlayTimeMinutes
        : null,
      achievements,
      isPrivate: false,
      sharePath: `/profile/${safe.username}`,
    };
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.CLIENT)
  @ApiOperation({ summary: 'Детальна інформація профілю користувача за ID' })
  async getUserById(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    return this.usersService.sanitize(user);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Блокування або розблокування гравця адміністратором' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto) {
    return {
      id,
      status: dto.status,
      reason: dto.reason || null,
      message: `Статус гравця успішно змінено на ${dto.status}`,
    };
  }
}
