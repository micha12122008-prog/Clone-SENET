import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_FRAME_MAP,
  AchievementCode,
  CLUB_TIMEZONE,
  PRESET_AVATAR_FRAMES,
} from './achievements.constants';
import { EquipFrameDto } from './dto/achievements.dto';

export interface InternalAchievement {
  id: string;
  code: AchievementCode;
  title: string;
  description: string;
  frameCode: string;
  createdAt: Date;
}

export interface InternalUserAchievement {
  id: string;
  userId: string;
  achievementId: string;
  code: AchievementCode;
  unlockedAt: Date;
}

@Injectable()
export class AchievementsService {
  private readonly logger = new Logger(AchievementsService.name);
  public readonly memoryAchievements = new Map<AchievementCode, InternalAchievement>();
  public readonly memoryUserAchievements = new Map<string, InternalUserAchievement>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.initDefaultCatalog();
  }

  private initDefaultCatalog() {
    const baseDate = new Date('2026-10-01T10:00:00.000Z');
    ACHIEVEMENT_CATALOG.forEach((item, index) => {
      this.memoryAchievements.set(item.code, {
        id: `ach-seed-${index + 1}`,
        code: item.code,
        title: item.title,
        description: item.description,
        frameCode: item.frameCode,
        createdAt: baseDate,
      });
    });

    // player1 (s1mple_pro) у seed має 1240 хв (>= 10 год)
    const hours10 = this.memoryAchievements.get('HOURS_10');
    if (hours10) {
      const key = this.userAchKey('player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f', hours10.code);
      this.memoryUserAchievements.set(key, {
        id: 'ua-seed-1',
        userId: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
        achievementId: hours10.id,
        code: hours10.code,
        unlockedAt: baseDate,
      });
    }
  }

  private userAchKey(userId: string, code: AchievementCode): string {
    return `${userId}:${code}`;
  }

  private getFrameForCode(code: string): string | null {
    return ACHIEVEMENT_CATALOG.find((c) => c.code === code)?.frameCode || null;
  }

  /**
   * Гарантує наявність рівно 4 досягнень з ТЗ у PostgreSQL.
   */
  async ensureCatalogInPrisma() {
    if (!this.prisma.isConnected) {
      return [];
    }

    const catalogCodes = ACHIEVEMENT_CATALOG.map((item) => item.code);
    const existing = await this.prisma.achievement.findMany({
      where: { code: { in: catalogCodes } },
    });
    const byCode = new Map(existing.map((a) => [a.code, a]));

    for (const item of ACHIEVEMENT_CATALOG) {
      if (!byCode.has(item.code)) {
        const created = await this.prisma.achievement.upsert({
          where: { code: item.code },
          update: { title: item.title, description: item.description },
          create: {
            code: item.code,
            title: item.title,
            description: item.description,
          },
        });
        byCode.set(item.code, created);
      }
    }

    return ACHIEVEMENT_CATALOG.map((item) => {
      const row = byCode.get(item.code)!;
      return {
        id: row.id,
        code: row.code,
        title: row.title,
        description: row.description,
        frameCode: item.frameCode,
        createdAt: row.createdAt,
      };
    });
  }

  async findAll() {
    if (this.prisma.isConnected) {
      return this.ensureCatalogInPrisma();
    }

    return ACHIEVEMENT_CATALOG.map((item) => this.memoryAchievements.get(item.code)!);
  }

  async findMyAchievements(userId: string) {
    const user = await this.usersService.findById(userId);
    if (user && typeof user.totalPlayTimeMinutes === 'number') {
      await this.evaluatePlaytimeAchievements(userId, user.totalPlayTimeMinutes);
    }

    const catalog = await this.findAll();

    if (this.prisma.isConnected) {
      const userAchievements = await this.prisma.userAchievement.findMany({
        where: {
          userId,
          achievement: {
            code: { in: ACHIEVEMENT_CATALOG.map((c) => c.code) },
          },
        },
        include: { achievement: true },
      });

      const unlockedMap = new Map(
        userAchievements.map((ua) => [ua.achievement.code, ua]),
      );

      return catalog.map((ach) => {
        const unlocked = unlockedMap.get(ach.code);
        return {
          ...ach,
          isUnlocked: Boolean(unlocked),
          unlockedAt: unlocked?.unlockedAt || null,
        };
      });
    }

    return catalog.map((ach) => {
      const unlocked = this.memoryUserAchievements.get(
        this.userAchKey(userId, ach.code as AchievementCode),
      );
      return {
        ...ach,
        isUnlocked: Boolean(unlocked),
        unlockedAt: unlocked?.unlockedAt || null,
      };
    });
  }

  /**
   * Ідемпотентна видача одного з 4 досягнень із надсиланням внутрішнього сповіщення.
   */
  async unlockAchievement(
    userId: string,
    code: AchievementCode,
  ): Promise<{ unlocked: boolean; code: AchievementCode; title: string }> {
    const meta = ACHIEVEMENT_CATALOG.find((c) => c.code === code);
    if (!meta) {
      throw new BadRequestException(`Невідомий код досягнення: ${code}`);
    }

    if (this.prisma.isConnected) {
      const catalog = await this.ensureCatalogInPrisma();
      const target = catalog.find((c) => c.code === code);
      if (!target) {
        return { unlocked: false, code, title: meta.title };
      }

      const existing = await this.prisma.userAchievement.findUnique({
        where: {
          userId_achievementId: {
            userId,
            achievementId: target.id,
          },
        },
      });

      if (existing) {
        return { unlocked: false, code, title: target.title };
      }

      try {
        await this.prisma.userAchievement.create({
          data: {
            userId,
            achievementId: target.id,
          },
        });
      } catch (err: any) {
        // P2002 (concurrent insert) — вважаємо вже виданим без дублювання
        if (err?.code === 'P2002') {
          return { unlocked: false, code, title: target.title };
        }
        throw err;
      }

      await this.notifyUnlocked(userId, target.title, target.description);
      return { unlocked: true, code, title: target.title };
    }

    const key = this.userAchKey(userId, code);
    if (this.memoryUserAchievements.has(key)) {
      return { unlocked: false, code, title: meta.title };
    }

    const ach = this.memoryAchievements.get(code)!;
    this.memoryUserAchievements.set(key, {
      id: `ua-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId,
      achievementId: ach.id,
      code,
      unlockedAt: new Date(),
    });

    await this.notifyUnlocked(userId, ach.title, ach.description);
    return { unlocked: true, code, title: ach.title };
  }

  private async notifyUnlocked(userId: string, title: string, description: string) {
    try {
      await this.notificationsService?.createNotification({
        userId,
        type: 'INFO',
        title: `Досягнення розблоковано: ${title}`,
        message: `Вітаємо! Ви отримали досягнення «${title}» (${description}).`,
      });
    } catch (err: any) {
      this.logger.warn(
        `Не вдалося створити сповіщення про досягнення для ${userId}: ${err?.message || err}`,
      );
    }
  }

  /**
   * Правила 1 і 2: 10 годин (600 хв) та 50 годин (3000 хв) у клубі.
   */
  async evaluatePlaytimeAchievements(
    userId: string | null | undefined,
    totalPlayTimeMinutes: number,
  ): Promise<AchievementCode[]> {
    if (!userId) return [];

    const newlyUnlocked: AchievementCode[] = [];
    if (totalPlayTimeMinutes >= 600) {
      const res = await this.unlockAchievement(userId, 'HOURS_10');
      if (res.unlocked) newlyUnlocked.push('HOURS_10');
    }
    if (totalPlayTimeMinutes >= 3000) {
      const res = await this.unlockAchievement(userId, 'HOURS_50');
      if (res.unlocked) newlyUnlocked.push('HOURS_50');
    }
    return newlyUnlocked;
  }

  /**
   * Правило 3: сесія почалася до 08:00 (у часовому поясі клубу Europe/Kyiv).
   */
  async evaluateSessionStartAchievement(
    userId: string | null | undefined,
    startTime: Date,
  ): Promise<AchievementCode[]> {
    if (!userId) return [];

    const hour = this.getClubHour(startTime);
    if (hour < 8) {
      const res = await this.unlockAchievement(userId, 'EARLY_SESSION');
      if (res.unlocked) return ['EARLY_SESSION'];
    }
    return [];
  }

  /**
   * Правило 4: 10 напоїв за одну сесію.
   */
  async evaluateSessionDrinksAchievement(
    userId: string | null | undefined,
    drinkQuantityInSession: number,
  ): Promise<AchievementCode[]> {
    if (!userId) return [];

    if (drinkQuantityInSession >= 10) {
      const res = await this.unlockAchievement(userId, 'DRINKS_10_SESSION');
      if (res.unlocked) return ['DRINKS_10_SESSION'];
    }
    return [];
  }

  getClubHour(date: Date): number {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: CLUB_TIMEZONE,
      hour: 'numeric',
      hour12: false,
    });
    const rawHour = Number(formatter.format(date));
    return Number.isNaN(rawHour) ? date.getHours() : rawHour % 24;
  }

  async equipFrame(userId: string, dto: EquipFrameDto) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }

    const rawFrame = dto.frameCode?.trim();
    const nextFrame = !rawFrame || rawFrame.toLowerCase() === 'none' ? null : rawFrame;

    if (nextFrame) {
      const requiredAchievementCode = ACHIEVEMENT_FRAME_MAP[nextFrame];
      const isPreset = (PRESET_AVATAR_FRAMES as readonly string[]).includes(nextFrame);

      if (!requiredAchievementCode && !isPreset) {
        throw new BadRequestException(`Невідомий код рамки: ${nextFrame}`);
      }

      if (requiredAchievementCode) {
        const myAchievements = await this.findMyAchievements(userId);
        const match = myAchievements.find((a) => a.code === requiredAchievementCode);
        if (!match || !match.isUnlocked) {
          throw new ForbiddenException(
            'Ця рамка стане доступною після розблокування відповідного досягнення',
          );
        }
      }
    }

    const updated = await this.usersService.updateAvatarFrame(userId, nextFrame);
    return {
      id: updated.id,
      username: updated.username,
      avatarFrame: updated.avatarFrame || null,
      frameCode: this.getFrameForCode(updated.avatarFrame || '') || updated.avatarFrame || null,
      message: nextFrame
        ? 'Рамку профілю успішно екіпіровано'
        : 'Рамку профілю знято',
    };
  }
}
