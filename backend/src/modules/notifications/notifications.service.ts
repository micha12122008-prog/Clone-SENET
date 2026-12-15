import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { OrderStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { BroadcastNotificationDto } from './dto/notifications.dto';

export type NotificationType =
  | 'BOOKING'
  | 'ORDER'
  | 'OTP'
  | 'NEXT_VISIT'
  | 'BROADCAST'
  | 'FEEDBACK'
  | 'INFO';

export interface InternalNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
}

const ORDER_STATUS_LABELS_UA: Record<OrderStatus, string> = {
  [OrderStatus.new]: 'нове',
  [OrderStatus.preparing]: 'готується',
  [OrderStatus.issued]: 'видано',
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  public readonly memoryNotifications = new Map<string, InternalNotification>();
  private readonly typeById = new Map<string, NotificationType>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => UsersService))
    private readonly usersService?: UsersService,
  ) {
    this.initDefaultNotifications();
  }

  private initDefaultNotifications() {
    const seed: InternalNotification = {
      id: 'notif-seed-1',
      userId: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
      type: 'INFO',
      title: 'Ласкаво просимо до Obsidian!',
      message: 'Вам нараховано 80 бонусних балів на перший візит.',
      isRead: false,
      createdAt: new Date('2026-10-24T18:00:00.000Z'),
    };
    this.memoryNotifications.set(seed.id, seed);
    this.typeById.set(seed.id, seed.type);
  }

  private resolveNotificationType(id: string, title: string): NotificationType {
    const cached = this.typeById.get(id);
    if (cached) {
      return cached;
    }

    const lower = title.toLowerCase();
    if (lower.includes('бронюван') || lower.includes('бронь')) return 'BOOKING';
    if (lower.includes('замовлен')) return 'ORDER';
    if (lower.includes('otp') || lower.includes('код підтвердження')) return 'OTP';
    if (lower.includes('наступний візит')) return 'NEXT_VISIT';
    if (lower.includes('відгук') || lower.includes('зворотн')) return 'FEEDBACK';
    if (lower.includes('оголошен') || lower.includes('акція')) return 'BROADCAST';
    return 'INFO';
  }

  /**
   * Створення внутрішнього сповіщення для користувача (лише всередині застосунку)
   */
  async createNotification(params: {
    userId: string;
    type?: NotificationType;
    title: string;
    message: string;
  }): Promise<InternalNotification> {
    const type: NotificationType = params.type || 'INFO';

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.notification.create({
          data: {
            userId: params.userId,
            title: params.title,
            message: params.message,
            isRead: false,
          },
        });
        this.typeById.set(created.id, type);
        return {
          id: created.id,
          userId: created.userId,
          type,
          title: created.title,
          message: created.message,
          isRead: created.isRead,
          createdAt: created.createdAt,
        };
      } catch (err: any) {
        this.logger.warn(
          `Не вдалося зберегти сповіщення в БД для ${params.userId}: ${err?.message || err}`,
        );
      }
    }

    const id = `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const record: InternalNotification = {
      id,
      userId: params.userId,
      type,
      title: params.title,
      message: params.message,
      isRead: false,
      createdAt: new Date(),
    };
    this.memoryNotifications.set(id, record);
    this.typeById.set(id, type);
    return record;
  }

  /**
   * Сповіщення всіх адміністраторів клубу (наприклад, про нове замовлення в барі або відгук)
   */
  async notifyAdmins(params: {
    type?: NotificationType;
    title: string;
    message: string;
  }): Promise<void> {
    if (this.prisma.isConnected) {
      const admins = await this.prisma.user.findMany({
        where: { role: UserRole.ADMIN },
        select: { id: true },
      });
      await Promise.all(
        admins.map((admin) =>
          this.createNotification({
            userId: admin.id,
            type: params.type,
            title: params.title,
            message: params.message,
          }),
        ),
      );
      return;
    }

    if (this.usersService) {
      const adminList = await this.usersService.findAll({
        role: UserRole.ADMIN,
        limit: 100,
      });
      await Promise.all(
        adminList.items.map((admin) =>
          this.createNotification({
            userId: admin.id,
            type: params.type,
            title: params.title,
            message: params.message,
          }),
        ),
      );
    }
  }

  /**
   * Список сповіщень поточного користувача
   */
  async getMyNotifications(userId: string) {
    if (this.prisma.isConnected) {
      const rows = await this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      const items = rows.map((row) => ({
        id: row.id,
        type: this.resolveNotificationType(row.id, row.title),
        title: row.title,
        message: row.message,
        isRead: row.isRead,
        createdAt: row.createdAt.toISOString(),
      }));

      return {
        unreadCount: items.filter((i) => !i.isRead).length,
        items,
      };
    }

    const items = Array.from(this.memoryNotifications.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }));

    return {
      unreadCount: items.filter((i) => !i.isRead).length,
      items,
    };
  }

  /**
   * Позначити конкретне сповіщення прочитаним
   */
  async markAsRead(id: string, userId: string) {
    if (this.prisma.isConnected) {
      const existing = await this.prisma.notification.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`Сповіщення ${id} не знайдено`);
      }
      if (existing.userId !== userId) {
        throw new ForbiddenException('Немає доступу до чужого сповіщення');
      }

      const updated = await this.prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });

      return {
        id: updated.id,
        type: this.resolveNotificationType(updated.id, updated.title),
        title: updated.title,
        message: updated.message,
        isRead: updated.isRead,
        createdAt: updated.createdAt.toISOString(),
      };
    }

    const mem = this.memoryNotifications.get(id);
    if (!mem) {
      throw new NotFoundException(`Сповіщення ${id} не знайдено`);
    }
    if (mem.userId !== userId) {
      throw new ForbiddenException('Немає доступу до чужого сповіщення');
    }

    mem.isRead = true;
    return {
      id: mem.id,
      type: mem.type,
      title: mem.title,
      message: mem.message,
      isRead: mem.isRead,
      createdAt: mem.createdAt.toISOString(),
    };
  }

  /**
   * Позначити всі сповіщення користувача прочитаними
   */
  async readAll(userId: string) {
    if (this.prisma.isConnected) {
      const result = await this.prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
      return {
        success: true,
        updatedCount: result.count,
        message: 'Усі сповіщення позначено прочитаними',
      };
    }

    let updatedCount = 0;
    for (const n of this.memoryNotifications.values()) {
      if (n.userId === userId && !n.isRead) {
        n.isRead = true;
        updatedCount += 1;
      }
    }

    return {
      success: true,
      updatedCount,
      message: 'Усі сповіщення позначено прочитаними',
    };
  }

  /**
   * Масове внутрішнє сповіщення всім клієнтам клубу (Admin)
   */
  async broadcast(dto: BroadcastNotificationDto) {
    const type: NotificationType =
      (dto.type as NotificationType) || 'BROADCAST';

    if (this.prisma.isConnected) {
      const clients = await this.prisma.user.findMany({
        where: { role: UserRole.CLIENT },
        select: { id: true },
      });

      if (clients.length > 0) {
        await this.prisma.notification.createMany({
          data: clients.map((c) => ({
            userId: c.id,
            title: dto.title.trim(),
            message: dto.message.trim(),
            isRead: false,
          })),
        });
      }

      return {
        broadcastId: `bc-${Date.now()}`,
        sentToUsersCount: clients.length,
        type,
        title: dto.title.trim(),
        message: 'Повідомлення успішно надіслано всім клієнтам у застосунку',
      };
    }

    let sentCount = 0;
    if (this.usersService) {
      const clients = await this.usersService.findAll({
        role: UserRole.CLIENT,
        limit: 1000,
      });
      for (const client of clients.items) {
        await this.createNotification({
          userId: client.id,
          type,
          title: dto.title.trim(),
          message: dto.message.trim(),
        });
        sentCount += 1;
      }
    }

    return {
      broadcastId: `bc-${Date.now()}`,
      sentToUsersCount: sentCount,
      type,
      title: dto.title.trim(),
      message: 'Повідомлення успішно надіслано всім клієнтам у застосунку',
    };
  }

  // -------------------------------------------------------------
  // ДОМЕННІ ПОДІЇ ТИЖНЯ 6 (Бронь, Замовлення, OTP, Наступний візит)
  // -------------------------------------------------------------

  async notifyBookingEvent(
    userId: string,
    event: 'CREATED' | 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED',
    details: { placeName?: string; startTime?: Date | string },
  ) {
    if (!userId) return;

    const place = details.placeName || 'ігрове місце';
    const timeStr = details.startTime
      ? new Date(details.startTime).toLocaleString('uk-UA')
      : '';

    const copyByEvent = {
      CREATED: {
        title: 'Бронювання створено',
        message: `Заброньовано ${place}${timeStr ? ` на ${timeStr}` : ''}.`,
      },
      CONFIRMED: {
        title: 'Бронювання підтверджено',
        message: `Вашу бронь на ${place}${timeStr ? ` (${timeStr})` : ''} підтверджено.`,
      },
      RESCHEDULED: {
        title: 'Бронювання перенесено',
        message: `Час броні на ${place} оновлено${timeStr ? ` на ${timeStr}` : ''}.`,
      },
      CANCELLED: {
        title: 'Бронювання скасовано',
        message: `Бронь на ${place} успішно скасовано.`,
      },
    }[event];

    await this.createNotification({
      userId,
      type: 'BOOKING',
      title: copyByEvent.title,
      message: copyByEvent.message,
    });
  }

  async notifyOrderEvent(params: {
    userId?: string | null;
    orderId: string;
    status: OrderStatus;
    placeName?: string;
    zoneName?: string;
    totalAmount?: number;
  }) {
    const statusLabel = ORDER_STATUS_LABELS_UA[params.status];
    const location = [params.placeName, params.zoneName].filter(Boolean).join(' • ');
    const shortId = params.orderId.slice(0, 8).toUpperCase();

    if (params.userId) {
      const message =
        params.status === OrderStatus.new
          ? `Замовлення #${shortId}${location ? ` (${location})` : ''} прийнято зі статусом «${statusLabel}»${params.totalAmount ? ` на суму ${params.totalAmount.toFixed(2)} грн` : ''}.`
          : `Статус вашого замовлення #${shortId}${location ? ` (${location})` : ''} змінено на «${statusLabel}».`;

      await this.createNotification({
        userId: params.userId,
        type: 'ORDER',
        title: `Замовлення бару: ${statusLabel}`,
        message,
      });
    }

    if (params.status === OrderStatus.new) {
      await this.notifyAdmins({
        type: 'ORDER',
        title: 'Нове замовлення в барі',
        message: `Надійшло замовлення #${shortId}${location ? ` для ${location}` : ''} (статус: ${statusLabel}).`,
      });
    }
  }

  async notifyOtpCode(target: string, code: string, purpose: string) {
    if (!this.usersService || !target) return;
    try {
      const user = await this.usersService.findByIdentifier(target);
      if (!user) return;

      await this.createNotification({
        userId: user.id,
        type: 'OTP',
        title: 'Код підтвердження (OTP)',
        message: `Ваш одноразовий код підтвердження (${purpose}): ${code}. Дійсний 5 хвилин.`,
      });
    } catch (err: any) {
      this.logger.warn(`Помилка створення OTP-сповіщення: ${err?.message || err}`);
    }
  }

  async notifyNextVisit(userId: string, placeName?: string) {
    if (!userId) return;
    await this.createNotification({
      userId,
      type: 'NEXT_VISIT',
      title: 'Наступний візит до Obsidian PC CLUB',
      message: `Дякуємо за гру${placeName ? ` на ${placeName}` : ''}! Чекаємо на ваш наступний візит — обирайте улюблене місце та бронюйте заздалегідь.`,
    });
  }
}
