import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { PaymentMethod, PlaceStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AchievementsService } from '../achievements/achievements.service';
import { BookingsService } from '../bookings/bookings.service';
import { ComputersService } from '../computers/computers.service';
import { normalizeToUkrainianStatus } from '../computers/enums/place-status.enum';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { TariffsService } from '../tariffs/tariffs.service';
import { UsersService } from '../users/users.service';
import { ZonesService } from '../zones/zones.service';
import {
  ChangePcDto,
  CreateFeedbackDto,
  CreateReviewDto,
  ExtendSessionDto,
  QrCheckInDto,
  StartSessionDto,
  StopSessionDto,
} from './dto/sessions.dto';

export interface InternalSession {
  id: string;
  userId: string | null;
  placeId: string;
  tariffId: string;
  bookingId: string | null;
  startedByAdminId: string | null;
  startTime: Date;
  pausedAt: Date | null;
  pausedDurationSec: number;
  plannedEndTime: Date | null;
  actualEndTime: Date | null;
  isActive: boolean;
  isPaused: boolean;
  totalCost: number;
  prepaidAmount: number;
  amountCharged: number;
  paymentMethod: PaymentMethod;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalReview {
  id: string;
  userId: string;
  sessionId: string | null;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface SessionReceiptSource {
  id: string;
  userId: string | null;
  clientUsername: string | null;
  stationName: string;
  zoneName: string;
  tariffName: string;
  startTime: Date;
  actualEndTime: Date | null;
  isActive: boolean;
  activeDurationMinutes: number;
  pausedDurationMinutes: number;
  prepaidAmount: number;
  totalCost: number;
  amountCharged: number;
  paymentMethod: PaymentMethod;
}

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);
  public readonly memorySessions = new Map<string, InternalSession>();
  public readonly memoryReviews = new Map<string, InternalReview>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly computersService: ComputersService,
    private readonly tariffsService: TariffsService,
    private readonly zonesService: ZonesService,
    private readonly bookingsService: BookingsService,
    @Inject(forwardRef(() => PaymentsService))
    private readonly paymentsService: PaymentsService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => AchievementsService))
    private readonly achievementsService?: AchievementsService,
  ) {}

  /**
   * Обчислює живі метрики сесії (таймер, пауза, поточна вартість).
   * Під час паузи ефективний час фіксується на pausedAt, тому таймер і вартість не ростуть.
   */
  private computeLiveMetrics(params: {
    startTime: Date;
    plannedEndTime: Date | null;
    actualEndTime: Date | null;
    isActive: boolean;
    isPaused: boolean;
    pausedAt: Date | null;
    pausedDurationSec: number;
    tariffPrice: number;
    tariffDurationMinutes: number;
    storedTotalCost: number;
  }) {
    const now = new Date();
    const referenceEnd = !params.isActive
      ? params.actualEndTime || now
      : params.isPaused && params.pausedAt
        ? params.pausedAt
        : now;

    const totalWallSec = Math.max(
      0,
      Math.floor((referenceEnd.getTime() - params.startTime.getTime()) / 1000),
    );
    const activeSeconds = Math.max(0, totalWallSec - params.pausedDurationSec);
    const activeMinutes =
      activeSeconds === 0 ? 0 : Math.max(1, Math.ceil(activeSeconds / 60));

    let remainingSeconds = 0;
    if (params.isActive && params.plannedEndTime) {
      const targetTime = params.isPaused && params.pausedAt ? params.pausedAt : now;
      remainingSeconds = Math.max(
        0,
        Math.floor((params.plannedEndTime.getTime() - targetTime.getTime()) / 1000),
      );
    }

    const ratePerMinute =
      params.tariffDurationMinutes > 0
        ? params.tariffPrice / params.tariffDurationMinutes
        : 0;
    const calculatedCost = Number((activeMinutes * ratePerMinute).toFixed(2));
    const currentCost = params.isActive ? calculatedCost : params.storedTotalCost;

    return {
      elapsedSeconds: activeSeconds,
      remainingSeconds,
      remainingMinutes: Math.ceil(remainingSeconds / 60),
      activeDurationMinutes: activeMinutes,
      pausedDurationSec: params.pausedDurationSec,
      currentCost,
    };
  }

  /**
   * Журнал усіх сесій клубу (або історія конкретного клієнта при передачі userId)
   */
  async findAll(userId?: string) {
    if (this.prisma.isConnected) {
      const sessions = await this.prisma.session.findMany({
        where: userId ? { userId } : undefined,
        include: {
          place: { include: { zone: true } },
          user: { select: { id: true, username: true, phone: true } },
          tariff: true,
        },
        orderBy: { startTime: 'desc' },
      });

      return sessions.map((s) => {
        const metrics = this.computeLiveMetrics({
          startTime: s.startTime,
          plannedEndTime: s.plannedEndTime,
          actualEndTime: s.actualEndTime,
          isActive: s.isActive,
          isPaused: s.isPaused,
          pausedAt: s.pausedAt,
          pausedDurationSec: s.pausedDurationSec,
          tariffPrice: Number(s.tariff.price),
          tariffDurationMinutes: s.tariff.durationMinutes,
          storedTotalCost: Number(s.totalCost),
        });

        return {
          id: s.id,
          userId: s.userId,
          username: s.user?.username || 'Гість',
          computerId: s.placeId,
          computerNumber: s.place.number,
          computerName: s.place.name,
          zoneName: s.place.zone.name,
          tariffId: s.tariffId,
          tariffName: s.tariff.name,
          bookingId: s.bookingId,
          status: !s.isActive ? 'FINISHED' : s.isPaused ? 'PAUSED' : 'ACTIVE',
          isActive: s.isActive,
          isPaused: s.isPaused,
          startTime: s.startTime,
          plannedEndTime: s.plannedEndTime,
          actualEndTime: s.actualEndTime,
          totalCost: Number(s.totalCost),
          ...metrics,
        };
      });
    }

    const results = [];
    for (const s of this.memorySessions.values()) {
      if (!userId || s.userId === userId) {
        results.push(await this.formatMemorySession(s));
      }
    }
    return results.sort(
      (a, b) => b.startTime.getTime() - a.startTime.getTime(),
    );
  }

  /**
   * Історія власних сесій клієнта
   */
  async findMySessions(userId: string) {
    return this.findAll(userId);
  }

  /**
   * Активні сесії клубу (для екрана зони та карти)
   */
  async findActive() {
    if (this.prisma.isConnected) {
      const sessions = await this.prisma.session.findMany({
        where: { isActive: true },
        include: {
          place: { include: { zone: true } },
          user: { select: { id: true, username: true, phone: true } },
          tariff: true,
        },
        orderBy: { startTime: 'asc' },
      });

      return sessions.map((s) => {
        const metrics = this.computeLiveMetrics({
          startTime: s.startTime,
          plannedEndTime: s.plannedEndTime,
          actualEndTime: s.actualEndTime,
          isActive: s.isActive,
          isPaused: s.isPaused,
          pausedAt: s.pausedAt,
          pausedDurationSec: s.pausedDurationSec,
          tariffPrice: Number(s.tariff.price),
          tariffDurationMinutes: s.tariff.durationMinutes,
          storedTotalCost: Number(s.totalCost),
        });

        return {
          id: s.id,
          userId: s.userId,
          username: s.user?.username || 'Гість',
          computerId: s.placeId,
          computerNumber: s.place.number,
          computerName: s.place.name,
          zoneId: s.place.zoneId,
          zoneName: s.place.zone.name,
          tariffId: s.tariffId,
          tariffName: s.tariff.name,
          status: s.isPaused ? 'PAUSED' : 'ACTIVE',
          isActive: s.isActive,
          isPaused: s.isPaused,
          startTime: s.startTime,
          plannedEndTime: s.plannedEndTime,
          ...metrics,
        };
      });
    }

    const active = Array.from(this.memorySessions.values()).filter(
      (s) => s.isActive,
    );
    return Promise.all(active.map((s) => this.formatMemorySession(s)));
  }

  /**
   * Активна сесія поточного гравця (для живого таймера клієнта)
   */
  async findMyActive(userId: string) {
    if (this.prisma.isConnected) {
      const s = await this.prisma.session.findFirst({
        where: { userId, isActive: true },
        include: {
          place: { include: { zone: true } },
          tariff: true,
        },
        orderBy: { startTime: 'desc' },
      });

      if (!s) {
        return null;
      }

      const metrics = this.computeLiveMetrics({
        startTime: s.startTime,
        plannedEndTime: s.plannedEndTime,
        actualEndTime: s.actualEndTime,
        isActive: s.isActive,
        isPaused: s.isPaused,
        pausedAt: s.pausedAt,
        pausedDurationSec: s.pausedDurationSec,
        tariffPrice: Number(s.tariff.price),
        tariffDurationMinutes: s.tariff.durationMinutes,
        storedTotalCost: Number(s.totalCost),
      });

      return {
        id: s.id,
        computerId: s.placeId,
        computerNumber: s.place.number,
        computerName: s.place.name,
        zoneName: s.place.zone.name,
        tariffId: s.tariffId,
        tariffName: s.tariff.name,
        status: s.isPaused ? 'PAUSED' : 'ACTIVE',
        isActive: s.isActive,
        isPaused: s.isPaused,
        startTime: s.startTime,
        plannedEndTime: s.plannedEndTime,
        ...metrics,
      };
    }

    const session = Array.from(this.memorySessions.values()).find(
      (s) => s.userId === userId && s.isActive,
    );
    if (!session) {
      return null;
    }
    return this.formatMemorySession(session);
  }

  /**
   * Запуск сесії з броні (чек-ін за QR-кодом, bookingId або телефоном)
   */
  async checkInFromBooking(dto: QrCheckInDto, adminId: string) {
    if (!dto.bookingId && !dto.qrCode && !dto.phone) {
      throw new BadRequestException(
        'Вкажіть bookingId, qrCode або phone для запуску сесії з броні',
      );
    }

    if (this.prisma.isConnected) {
      return this.prisma.$transaction(async (tx) => {
        let booking: any = null;
        if (dto.bookingId) {
          booking = await tx.booking.findUnique({
            where: { id: dto.bookingId },
            include: { user: true, place: { include: { zone: true } }, tariff: true, session: true },
          });
        } else if (dto.qrCode) {
          booking = await tx.booking.findUnique({
            where: { qrCode: dto.qrCode },
            include: { user: true, place: { include: { zone: true } }, tariff: true, session: true },
          });
        } else if (dto.phone) {
          const user = await tx.user.findUnique({ where: { phone: dto.phone } });
          if (user) {
            booking = await tx.booking.findFirst({
              where: { userId: user.id, session: null },
              include: { user: true, place: { include: { zone: true } }, tariff: true, session: true },
              orderBy: { startTime: 'asc' },
            });
          }
        }

        if (!booking) {
          throw new NotFoundException('Бронювання не знайдено');
        }
        if (booking.session) {
          throw new ConflictException('Для цього бронювання сесію вже запущено');
        }

        const lockedPlaces = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status::text FROM places WHERE id = ${booking.placeId} FOR UPDATE
        `;
        if (!lockedPlaces || lockedPlaces.length === 0) {
          throw new NotFoundException('Місце бронювання не знайдено');
        }

        const placeStatus = lockedPlaces[0].status;
        if (placeStatus === 'зайнято' || placeStatus === 'BUSY') {
          throw new ConflictException('Місце вже зайняте іншою активною сесією');
        }
        if (placeStatus === 'ремонт' || placeStatus === 'MAINTENANCE') {
          throw new ConflictException('Місце перебуває на ремонті');
        }

        const now = new Date();
        const durationMs = Math.max(
          booking.tariff.durationMinutes * 60 * 1000,
          booking.endTime.getTime() - booking.startTime.getTime(),
        );
        const plannedEndTime = new Date(now.getTime() + durationMs);

        await tx.place.update({
          where: { id: booking.placeId },
          data: { status: PlaceStatus.BUSY },
        });

        const session = await tx.session.create({
          data: {
            userId: booking.userId,
            placeId: booking.placeId,
            tariffId: booking.tariffId,
            bookingId: booking.id,
            startedByAdminId: adminId,
            startTime: now,
            plannedEndTime,
            isActive: true,
            isPaused: false,
          },
        });

        return {
          success: true,
          sessionId: session.id,
          status: 'ACTIVE',
          startTime: session.startTime,
          plannedEndTime: session.plannedEndTime,
          client: {
            id: booking.user.id,
            username: booking.user.username,
            phone: booking.user.phone,
            balance: Number(booking.user.balance),
          },
          booking: {
            id: booking.id,
            stationName: booking.place.name,
            zone: booking.place.zone.name,
            tariff: booking.tariff.name,
            prepaidAmount: Number(booking.prepaidAmount),
            isPaidOnline: booking.isPaidOnline,
          },
          message: 'Бронювання підтверджено. Сесію запущено, місце переведено в статус «зайнято».',
        };
      }).then(async (res) => {
        if (res?.client?.id) {
          await this.achievementsService?.evaluateSessionStartAchievement(
            res.client.id,
            res.startTime,
          );
        }
        return res;
      });
    }

    // In-memory режим
    let booking = dto.bookingId
      ? this.bookingsService.memoryBookings.get(dto.bookingId)
      : undefined;

    if (!booking && dto.qrCode) {
      booking = Array.from(this.bookingsService.memoryBookings.values()).find(
        (b) => b.qrCode === dto.qrCode,
      );
    }

    if (!booking && dto.phone) {
      const user = await this.usersService.findByIdentifier(dto.phone);
      if (user) {
        booking = Array.from(this.bookingsService.memoryBookings.values()).find(
          (b) => b.userId === user.id && b.status !== 'CANCELLED',
        );
      }
    }

    if (!booking) {
      throw new NotFoundException('Бронювання не знайдено');
    }
    if (booking.status === 'CANCELLED') {
      throw new BadRequestException('Бронювання було скасовано');
    }

    const existingForBooking = Array.from(this.memorySessions.values()).find(
      (s) => s.bookingId === booking!.id,
    );
    if (existingForBooking) {
      throw new ConflictException('Для цього бронювання сесію вже запущено');
    }

    const place = this.computersService.memoryPlaces.get(booking.placeId);
    if (!place) {
      throw new NotFoundException('Місце бронювання не знайдено');
    }
    if (place.status === 'зайнято') {
      throw new ConflictException('Місце вже зайняте іншою активною сесією');
    }
    if (place.status === 'ремонт') {
      throw new ConflictException('Місце перебуває на ремонті');
    }

    const tariff = await this.tariffsService.findById(booking.tariffId);
    const user = await this.usersService.findById(booking.userId);
    const zone = await this.zonesService.findById(place.zoneId);

    const now = new Date();
    const durationMs = Math.max(
      tariff.durationMinutes * 60 * 1000,
      booking.endTime.getTime() - booking.startTime.getTime(),
    );

    place.status = 'зайнято';
    place.updatedAt = now;
    booking.status = 'COMPLETED';
    booking.updatedAt = now;

    const sessionId = `sess-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const session: InternalSession = {
      id: sessionId,
      userId: booking.userId,
      placeId: place.id,
      tariffId: tariff.id,
      bookingId: booking.id,
      startedByAdminId: adminId,
      startTime: now,
      pausedAt: null,
      pausedDurationSec: 0,
      plannedEndTime: new Date(now.getTime() + durationMs),
      actualEndTime: null,
      isActive: true,
      isPaused: false,
      totalCost: 0,
      prepaidAmount: Number(booking.prepaidAmount || 0),
      amountCharged: 0,
      paymentMethod: PaymentMethod.BALANCE,
      createdAt: now,
      updatedAt: now,
    };
    this.memorySessions.set(sessionId, session);

    if (booking.userId) {
      await this.achievementsService?.evaluateSessionStartAchievement(
        booking.userId,
        now,
      );
    }

    return {
      success: true,
      sessionId: session.id,
      status: 'ACTIVE',
      startTime: session.startTime,
      plannedEndTime: session.plannedEndTime,
      client: user
        ? {
            id: user.id,
            username: user.username,
            phone: user.phone,
            balance: Number(user.balance),
          }
        : null,
      booking: {
        id: booking.id,
        stationName: place.name,
        zone: zone?.name || 'Standard Zone',
        tariff: tariff.name,
        prepaidAmount: booking.prepaidAmount,
        isPaidOnline: booking.isPaidOnline,
      },
      message: 'Бронювання підтверджено. Сесію запущено, місце переведено в статус «зайнято».',
    };
  }

  /**
   * Ручний старт сесії адміністратором
   */
  async startSession(dto: StartSessionDto, adminId: string) {
    const placeId = dto.placeId || dto.computerId;
    if (!placeId) {
      throw new BadRequestException('Вкажіть computerId або placeId');
    }

    if (this.prisma.isConnected) {
      return this.prisma.$transaction(async (tx) => {
        const tariff = await tx.tariff.findUnique({ where: { id: dto.tariffId } });
        if (!tariff) {
          throw new NotFoundException(`Тариф ${dto.tariffId} не знайдено`);
        }

        if (dto.userId) {
          const user = await tx.user.findUnique({ where: { id: dto.userId } });
          if (!user) {
            throw new NotFoundException(`Користувача ${dto.userId} не знайдено`);
          }
        }

        const lockedPlaces = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT id, status::text FROM places WHERE id = ${placeId} FOR UPDATE
        `;
        if (!lockedPlaces || lockedPlaces.length === 0) {
          throw new NotFoundException(`Місце ${placeId} не знайдено`);
        }

        const placeStatus = lockedPlaces[0].status;
        if (placeStatus === 'зайнято' || placeStatus === 'BUSY') {
          throw new ConflictException('Місце вже зайняте активною сесією');
        }
        if (placeStatus === 'ремонт' || placeStatus === 'MAINTENANCE') {
          throw new ConflictException('Місце перебуває на ремонті');
        }

        const now = new Date();
        const durationMin = dto.customDurationMinutes || tariff.durationMinutes;
        const plannedEndTime = new Date(now.getTime() + durationMin * 60 * 1000);

        await tx.place.update({
          where: { id: placeId },
          data: { status: PlaceStatus.BUSY },
        });

        const session = await tx.session.create({
          data: {
            userId: dto.userId || null,
            placeId,
            tariffId: dto.tariffId,
            startedByAdminId: adminId,
            startTime: now,
            plannedEndTime,
            isActive: true,
            isPaused: false,
          },
        });

        return {
          sessionId: session.id,
          computerId: placeId,
          tariffId: dto.tariffId,
          userId: session.userId,
          status: 'ACTIVE',
          startTime: session.startTime,
          plannedEndTime: session.plannedEndTime,
          message: 'Сесію успішно розпочато. Місце зайнято.',
        };
      }).then(async (res) => {
        if (res?.userId) {
          await this.achievementsService?.evaluateSessionStartAchievement(
            res.userId,
            res.startTime,
          );
        }
        return res;
      });
    }

    const tariff = await this.tariffsService.findById(dto.tariffId);
    if (dto.userId) {
      const user = await this.usersService.findById(dto.userId);
      if (!user) {
        throw new NotFoundException(`Користувача ${dto.userId} не знайдено`);
      }
    }

    const place = this.computersService.memoryPlaces.get(placeId);
    if (!place) {
      throw new NotFoundException(`Місце ${placeId} не знайдено`);
    }
    if (place.status === 'зайнято') {
      throw new ConflictException('Місце вже зайняте активною сесією');
    }
    if (place.status === 'ремонт') {
      throw new ConflictException('Місце перебуває на ремонті');
    }

    const now = new Date();
    const durationMin = dto.customDurationMinutes || tariff.durationMinutes;
    place.status = 'зайнято';
    place.updatedAt = now;

    const sessionId = `sess-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const session: InternalSession = {
      id: sessionId,
      userId: dto.userId || null,
      placeId,
      tariffId: dto.tariffId,
      bookingId: null,
      startedByAdminId: adminId,
      startTime: now,
      pausedAt: null,
      pausedDurationSec: 0,
      plannedEndTime: new Date(now.getTime() + durationMin * 60 * 1000),
      actualEndTime: null,
      isActive: true,
      isPaused: false,
      totalCost: 0,
      prepaidAmount: 0,
      amountCharged: 0,
      paymentMethod: PaymentMethod.BALANCE,
      createdAt: now,
      updatedAt: now,
    };
    this.memorySessions.set(sessionId, session);

    if (session.userId) {
      await this.achievementsService?.evaluateSessionStartAchievement(
        session.userId,
        now,
      );
    }

    return {
      sessionId: session.id,
      computerId: placeId,
      tariffId: dto.tariffId,
      userId: session.userId,
      status: 'ACTIVE',
      startTime: session.startTime,
      plannedEndTime: session.plannedEndTime,
      message: 'Сесію успішно розпочато. Місце зайнято.',
    };
  }

  /**
   * Пауза сесії: заморожує залишок часу та нарахування вартості
   */
  async pauseSession(sessionId: string) {
    const now = new Date();

    if (this.prisma.isConnected) {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: { tariff: true },
      });
      if (!session) {
        throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
      }
      if (!session.isActive) {
        throw new BadRequestException('Неможливо поставити на паузу завершену сесію');
      }
      if (session.isPaused) {
        throw new ConflictException('Сесія вже перебуває на паузі');
      }

      const updated = await this.prisma.session.update({
        where: { id: sessionId },
        data: { isPaused: true, pausedAt: now },
      });

      const metrics = this.computeLiveMetrics({
        startTime: updated.startTime,
        plannedEndTime: updated.plannedEndTime,
        actualEndTime: null,
        isActive: true,
        isPaused: true,
        pausedAt: updated.pausedAt,
        pausedDurationSec: updated.pausedDurationSec,
        tariffPrice: Number(session.tariff.price),
        tariffDurationMinutes: session.tariff.durationMinutes,
        storedTotalCost: Number(updated.totalCost),
      });

      return {
        sessionId: updated.id,
        status: 'PAUSED',
        isPaused: true,
        pausedAt: updated.pausedAt,
        ...metrics,
        message: 'Сесію поставлено на паузу. Нарахування та таймер заморожено.',
      };
    }

    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (!session.isActive) {
      throw new BadRequestException('Неможливо поставити на паузу завершену сесію');
    }
    if (session.isPaused) {
      throw new ConflictException('Сесія вже перебуває на паузі');
    }

    session.isPaused = true;
    session.pausedAt = now;
    session.updatedAt = now;

    const tariff = await this.tariffsService.findById(session.tariffId);
    const metrics = this.computeLiveMetrics({
      startTime: session.startTime,
      plannedEndTime: session.plannedEndTime,
      actualEndTime: null,
      isActive: true,
      isPaused: true,
      pausedAt: session.pausedAt,
      pausedDurationSec: session.pausedDurationSec,
      tariffPrice: tariff.price,
      tariffDurationMinutes: tariff.durationMinutes,
      storedTotalCost: session.totalCost,
    });

    return {
      sessionId: session.id,
      status: 'PAUSED',
      isPaused: true,
      pausedAt: session.pausedAt,
      ...metrics,
      message: 'Сесію поставлено на паузу. Нарахування та таймер заморожено.',
    };
  }

  /**
   * Зняття сесії з паузи
   */
  async resumeSession(sessionId: string) {
    const now = new Date();

    if (this.prisma.isConnected) {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
      });
      if (!session) {
        throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
      }
      if (!session.isActive) {
        throw new BadRequestException('Сесія вже завершена');
      }
      if (!session.isPaused || !session.pausedAt) {
        throw new ConflictException('Сесія не перебуває на паузі');
      }

      const pauseDeltaSec = Math.max(
        0,
        Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
      );
      const newPausedDurationSec = session.pausedDurationSec + pauseDeltaSec;
      const newPlannedEndTime = session.plannedEndTime
        ? new Date(session.plannedEndTime.getTime() + pauseDeltaSec * 1000)
        : null;

      const updated = await this.prisma.session.update({
        where: { id: sessionId },
        data: {
          isPaused: false,
          pausedAt: null,
          pausedDurationSec: newPausedDurationSec,
          plannedEndTime: newPlannedEndTime,
        },
      });

      return {
        sessionId: updated.id,
        status: 'ACTIVE',
        isPaused: false,
        pausedDurationSec: updated.pausedDurationSec,
        plannedEndTime: updated.plannedEndTime,
        message: 'Сесію відновлено.',
      };
    }

    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (!session.isActive) {
      throw new BadRequestException('Сесія вже завершена');
    }
    if (!session.isPaused || !session.pausedAt) {
      throw new ConflictException('Сесія не перебуває на паузі');
    }

    const pauseDeltaSec = Math.max(
      0,
      Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
    );
    session.pausedDurationSec += pauseDeltaSec;
    if (session.plannedEndTime) {
      session.plannedEndTime = new Date(
        session.plannedEndTime.getTime() + pauseDeltaSec * 1000,
      );
    }
    session.isPaused = false;
    session.pausedAt = null;
    session.updatedAt = now;

    return {
      sessionId: session.id,
      status: 'ACTIVE',
      isPaused: false,
      pausedDurationSec: session.pausedDurationSec,
      plannedEndTime: session.plannedEndTime,
      message: 'Сесію відновлено.',
    };
  }

  /**
   * Продовження сесії (додати час)
   */
  async extendSession(
    sessionId: string,
    dto: ExtendSessionDto,
    currentUser: { id: string; role: UserRole },
  ) {
    if (this.prisma.isConnected) {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
      });
      if (!session) {
        throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
      }
      if (
        currentUser.role !== UserRole.ADMIN &&
        session.userId !== currentUser.id
      ) {
        throw new ForbiddenException('Немає доступу до чужої сесії');
      }
      if (!session.isActive) {
        throw new BadRequestException('Неможливо продовжити завершену сесію');
      }

      const baseEnd = session.plannedEndTime || new Date();
      const newPlannedEndTime = new Date(
        baseEnd.getTime() + dto.additionalMinutes * 60 * 1000,
      );

      const updated = await this.prisma.session.update({
        where: { id: sessionId },
        data: { plannedEndTime: newPlannedEndTime },
      });

      return {
        sessionId: updated.id,
        addedMinutes: dto.additionalMinutes,
        plannedEndTime: updated.plannedEndTime,
        message: `Сесію продовжено на ${dto.additionalMinutes} хв`,
      };
    }

    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (
      currentUser.role !== UserRole.ADMIN &&
      session.userId !== currentUser.id
    ) {
      throw new ForbiddenException('Немає доступу до чужої сесії');
    }
    if (!session.isActive) {
      throw new BadRequestException('Неможливо продовжити завершену сесію');
    }

    const baseEnd = session.plannedEndTime || new Date();
    session.plannedEndTime = new Date(
      baseEnd.getTime() + dto.additionalMinutes * 60 * 1000,
    );
    session.updatedAt = new Date();

    return {
      sessionId: session.id,
      addedMinutes: dto.additionalMinutes,
      plannedEndTime: session.plannedEndTime,
      message: `Сесію продовжено на ${dto.additionalMinutes} хв`,
    };
  }

  /**
   * Функція «Пересадити»: перенесення активної сесії на інше вільне місце без втрати часу
   */
  async relocateSession(sessionId: string, dto: ChangePcDto) {
    if (this.prisma.isConnected) {
      return this.prisma.$transaction(async (tx) => {
        const session = await tx.session.findUnique({
          where: { id: sessionId },
          include: { place: true },
        });
        if (!session) {
          throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
        }
        if (!session.isActive) {
          throw new BadRequestException('Неможливо пересадити завершену сесію');
        }
        if (session.placeId === dto.newComputerId) {
          throw new BadRequestException('Клієнт уже сидить за цим місцем');
        }

        // Блокуємо обидва місця у фіксованому порядку для запобігання deadlock
        const idsToLock = [session.placeId, dto.newComputerId].sort();
        const lockedPlaces = await tx.$queryRaw<
          Array<{ id: string; name: string; status: string }>
        >`
          SELECT id, name, status::text FROM places WHERE id = ANY(${idsToLock}::text[]) ORDER BY id FOR UPDATE
        `;

        const newPlace = lockedPlaces.find((p) => p.id === dto.newComputerId);
        if (!newPlace) {
          throw new NotFoundException(`Нове місце ${dto.newComputerId} не знайдено`);
        }
        if (newPlace.status !== 'вільно' && newPlace.status !== 'FREE') {
          throw new ConflictException(
            `Місце ${newPlace.name} недоступне (статус: ${normalizeToUkrainianStatus(newPlace.status)})`,
          );
        }

        await tx.place.update({
          where: { id: session.placeId },
          data: { status: PlaceStatus.FREE },
        });
        await tx.place.update({
          where: { id: dto.newComputerId },
          data: { status: PlaceStatus.BUSY },
        });
        await tx.session.update({
          where: { id: sessionId },
          data: { placeId: dto.newComputerId },
        });

        return {
          sessionId,
          oldComputerId: session.placeId,
          oldComputerName: session.place.name,
          newComputerId: dto.newComputerId,
          newComputerName: newPlace.name,
          message: `Гравця успішно пересаджено на ${newPlace.name}. Попереднє місце звільнено.`,
        };
      });
    }

    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (!session.isActive) {
      throw new BadRequestException('Неможливо пересадити завершену сесію');
    }
    if (session.placeId === dto.newComputerId) {
      throw new BadRequestException('Клієнт уже сидить за цим місцем');
    }

    const oldPlace = this.computersService.memoryPlaces.get(session.placeId);
    const newPlace = this.computersService.memoryPlaces.get(dto.newComputerId);
    if (!newPlace) {
      throw new NotFoundException(`Нове місце ${dto.newComputerId} не знайдено`);
    }
    if (newPlace.status !== 'вільно') {
      throw new ConflictException(
        `Місце ${newPlace.name} недоступне (статус: ${newPlace.status})`,
      );
    }

    const now = new Date();
    if (oldPlace) {
      oldPlace.status = 'вільно';
      oldPlace.updatedAt = now;
    }
    newPlace.status = 'зайнято';
    newPlace.updatedAt = now;
    session.placeId = newPlace.id;
    session.updatedAt = now;

    return {
      sessionId,
      oldComputerId: oldPlace?.id || null,
      oldComputerName: oldPlace?.name || null,
      newComputerId: newPlace.id,
      newComputerName: newPlace.name,
      message: `Гравця успішно пересаджено на ${newPlace.name}. Попереднє місце звільнено.`,
    };
  }

  /**
   * Завершення сесії (штатне або дострокове):
   * - фіксує вартість (без урахування часу пауз)
   * - списує кошти з урахуванням передоплати броні
   * - пише в balance_ledger та payments
   * - звільняє місце (status = FREE)
   */
  async stopSession(
    sessionId: string,
    dto: StopSessionDto,
    currentUser: { id: string; role: UserRole },
  ) {
    const now = new Date();
    const requestedMethod = dto?.paymentMethod
      ? (dto.paymentMethod as PaymentMethod)
      : PaymentMethod.BALANCE;

    if (this.prisma.isConnected) {
      let sessionUserIdForNotice: string | null = null;
      let updatedPlayTimeMinutes = 0;
      let sessionStartTimeForAchievement: Date | null = null;
      return this.prisma.$transaction(async (tx) => {
        const session = await tx.session.findUnique({
          where: { id: sessionId },
          include: {
            place: true,
            tariff: true,
            booking: true,
          },
        });
        if (!session) {
          throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
        }
        sessionUserIdForNotice = session.userId;
        sessionStartTimeForAchievement = session.startTime;
        if (
          currentUser.role !== UserRole.ADMIN &&
          session.userId !== currentUser.id
        ) {
          throw new ForbiddenException('Немає доступу для завершення чужої сесії');
        }
        if (!session.isActive) {
          throw new BadRequestException('Сесія вже завершена');
        }

        // Якщо стоп викликано під час паузи — фінальна пауза не враховується в активний час
        let finalPausedDurationSec = session.pausedDurationSec;
        let effectiveEnd = now;
        if (session.isPaused && session.pausedAt) {
          const finalPauseDelta = Math.max(
            0,
            Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
          );
          finalPausedDurationSec += finalPauseDelta;
          effectiveEnd = session.pausedAt;
        }

        const totalWallSec = Math.max(
          0,
          Math.floor((effectiveEnd.getTime() - session.startTime.getTime()) / 1000),
        );
        const activeSeconds = Math.max(
          0,
          totalWallSec - session.pausedDurationSec,
        );
        const activeMinutes =
          activeSeconds === 0 ? 1 : Math.max(1, Math.ceil(activeSeconds / 60));

        const ratePerMinute =
          session.tariff.durationMinutes > 0
            ? Number(session.tariff.price) / session.tariff.durationMinutes
            : 0;
        const totalCost = Number((activeMinutes * ratePerMinute).toFixed(2));
        const prepaidAmount = session.booking
          ? Number(session.booking.prepaidAmount)
          : 0;
        const amountDue = Math.max(0, Number((totalCost - prepaidAmount).toFixed(2)));

        const effectiveMethod = session.userId
          ? requestedMethod
          : requestedMethod === PaymentMethod.BALANCE
            ? PaymentMethod.CASH
            : requestedMethod;

        let amountCharged = amountDue;
        let balanceBefore = 0;
        let balanceAfter = 0;

        if (session.userId) {
          const lockedUsers = await tx.$queryRaw<
            Array<{ id: string; balance: unknown; total_spent: unknown; total_play_time_minutes: number }>
          >`SELECT id, balance, total_spent, total_play_time_minutes FROM users WHERE id = ${session.userId} FOR UPDATE`;

          if (lockedUsers && lockedUsers.length > 0) {
            const u = lockedUsers[0];
            balanceBefore = Number(u.balance);

            if (effectiveMethod === PaymentMethod.BALANCE && amountDue > 0) {
              amountCharged = Math.min(balanceBefore, amountDue);
              balanceAfter = Number((balanceBefore - amountCharged).toFixed(2));
            } else {
              balanceAfter = balanceBefore;
            }

            updatedPlayTimeMinutes = u.total_play_time_minutes + activeMinutes;
            await tx.user.update({
              where: { id: session.userId },
              data: {
                balance: balanceAfter,
                totalPlayTimeMinutes: updatedPlayTimeMinutes,
                totalSpent: Number((Number(u.total_spent) + totalCost).toFixed(2)),
              },
            });

            if (amountCharged > 0) {
              await tx.payment.create({
                data: {
                  userId: session.userId,
                  amount: amountCharged,
                  method: effectiveMethod,
                },
              });

              await tx.balanceLedger.create({
                data: {
                  userId: session.userId,
                  amount:
                    effectiveMethod === PaymentMethod.BALANCE
                      ? -amountCharged
                      : amountCharged,
                  balanceBefore,
                  balanceAfter,
                  description: `Оплата сесії на ${session.place.name} (${activeMinutes} хв)`,
                  isCashAdmin: effectiveMethod !== PaymentMethod.BALANCE,
                },
              });
            }
          }
        }

        await tx.place.update({
          where: { id: session.placeId },
          data: { status: PlaceStatus.FREE },
        });

        await tx.session.update({
          where: { id: sessionId },
          data: {
            isActive: false,
            isPaused: false,
            pausedAt: null,
            pausedDurationSec: finalPausedDurationSec,
            actualEndTime: now,
            totalCost,
          },
        });

        return {
          sessionId,
          status: 'FINISHED',
          computerId: session.placeId,
          computerName: session.place.name,
          durationMinutes: activeMinutes,
          pausedDurationSec: finalPausedDurationSec,
          prepaidAmount,
          totalCost,
          amountCharged,
          paymentMethod: effectiveMethod,
          newBalance: session.userId ? balanceAfter : null,
          actualEndTime: now.toISOString(),
          reviewPrompt: Boolean(session.userId),
          message: 'Сесію завершено. Місце звільнено. Оплату зафіксовано.',
        };
      }).then(async (res) => {
        if (res && sessionUserIdForNotice) {
          await this.notificationsService?.notifyNextVisit(
            sessionUserIdForNotice,
            res.computerName,
          );
          await this.achievementsService?.evaluatePlaytimeAchievements(
            sessionUserIdForNotice,
            updatedPlayTimeMinutes,
          );
          if (sessionStartTimeForAchievement) {
            await this.achievementsService?.evaluateSessionStartAchievement(
              sessionUserIdForNotice,
              sessionStartTimeForAchievement,
            );
          }
        }
        return res;
      });
    }

    // In-memory режим
    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (
      currentUser.role !== UserRole.ADMIN &&
      session.userId !== currentUser.id
    ) {
      throw new ForbiddenException('Немає доступу для завершення чужої сесії');
    }
    if (!session.isActive) {
      throw new BadRequestException('Сесія вже завершена');
    }

    let finalPausedDurationSec = session.pausedDurationSec;
    let effectiveEnd = now;
    if (session.isPaused && session.pausedAt) {
      const finalPauseDelta = Math.max(
        0,
        Math.floor((now.getTime() - session.pausedAt.getTime()) / 1000),
      );
      finalPausedDurationSec += finalPauseDelta;
      effectiveEnd = session.pausedAt;
    }

    const totalWallSec = Math.max(
      0,
      Math.floor((effectiveEnd.getTime() - session.startTime.getTime()) / 1000),
    );
    const activeSeconds = Math.max(0, totalWallSec - session.pausedDurationSec);
    const activeMinutes =
      activeSeconds === 0 ? 1 : Math.max(1, Math.ceil(activeSeconds / 60));

    const tariff = await this.tariffsService.findById(session.tariffId);
    const ratePerMinute =
      tariff.durationMinutes > 0 ? tariff.price / tariff.durationMinutes : 0;
    const totalCost = Number((activeMinutes * ratePerMinute).toFixed(2));
    const amountDue = Math.max(
      0,
      Number((totalCost - session.prepaidAmount).toFixed(2)),
    );

    const effectiveMethod = session.userId
      ? requestedMethod
      : requestedMethod === PaymentMethod.BALANCE
        ? PaymentMethod.CASH
        : requestedMethod;

    let amountCharged = amountDue;
    let balanceBefore = 0;
    let balanceAfter = 0;
    let username: string | undefined;

    if (session.userId) {
      const user = await this.usersService.findById(session.userId);
      if (user) {
        username = user.username;
        balanceBefore = Number(user.balance);
        if (effectiveMethod === PaymentMethod.BALANCE && amountDue > 0) {
          amountCharged = Math.min(balanceBefore, amountDue);
          balanceAfter = Number((balanceBefore - amountCharged).toFixed(2));
          user.balance = balanceAfter;
        } else {
          balanceAfter = balanceBefore;
        }
        user.totalPlayTimeMinutes = (user.totalPlayTimeMinutes || 0) + activeMinutes;
        user.totalSpent = Number(
          (Number(user.totalSpent || 0) + totalCost).toFixed(2),
        );
        user.updatedAt = now;
      }
    }

    const place = this.computersService.memoryPlaces.get(session.placeId);
    if (place) {
      place.status = 'вільно';
      place.updatedAt = now;
    }

    session.isActive = false;
    session.isPaused = false;
    session.pausedAt = null;
    session.pausedDurationSec = finalPausedDurationSec;
    session.actualEndTime = now;
    session.totalCost = totalCost;
    session.amountCharged = amountCharged;
    session.paymentMethod = effectiveMethod;
    session.updatedAt = now;

    if (session.userId && amountCharged > 0) {
      this.paymentsService.recordInMemorySessionPayment({
        userId: session.userId,
        username,
        amountCharged,
        balanceBefore,
        balanceAfter,
        method: effectiveMethod,
        description: `Оплата сесії на ${place?.name || session.placeId} (${activeMinutes} хв)`,
        sessionId: session.id,
      });
    }

    if (session.userId) {
      await this.notificationsService?.notifyNextVisit(
        session.userId,
        place?.name || session.placeId,
      );
      const user = await this.usersService.findById(session.userId);
      if (user) {
        await this.achievementsService?.evaluatePlaytimeAchievements(
          session.userId,
          user.totalPlayTimeMinutes || 0,
        );
      }
      await this.achievementsService?.evaluateSessionStartAchievement(
        session.userId,
        session.startTime,
      );
    }

    return {
      sessionId: session.id,
      status: 'FINISHED',
      computerId: session.placeId,
      computerName: place?.name || session.placeId,
      durationMinutes: activeMinutes,
      pausedDurationSec: finalPausedDurationSec,
      prepaidAmount: session.prepaidAmount,
      totalCost,
      amountCharged,
      paymentMethod: effectiveMethod,
      newBalance: session.userId ? balanceAfter : null,
      actualEndTime: now.toISOString(),
      reviewPrompt: Boolean(session.userId),
      message: 'Сесію завершено. Місце звільнено. Оплату зафіксовано.',
    };
  }

  /**
   * Оцінка візиту після завершення сесії
   */
  async createReview(sessionId: string, userId: string, dto: CreateReviewDto) {
    if (this.prisma.isConnected) {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: { review: true },
      });
      if (!session) {
        throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
      }
      if (session.userId !== userId) {
        throw new ForbiddenException('Ви можете оцінювати лише власну сесію');
      }
      if (session.isActive) {
        throw new BadRequestException('Оцінку можна залишити лише після завершення сесії');
      }
      if (session.review) {
        throw new ConflictException('Відгук для цієї сесії вже залишено');
      }

      const review = await this.prisma.review.create({
        data: {
          userId,
          sessionId,
          rating: dto.rating,
          comment: dto.comment?.trim() || null,
        },
      });

      return {
        reviewId: review.id,
        sessionId,
        rating: review.rating,
        comment: review.comment,
        message: 'Дякуємо за ваш відгук!',
      };
    }

    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }
    if (session.userId !== userId) {
      throw new ForbiddenException('Ви можете оцінювати лише власну сесію');
    }
    if (session.isActive) {
      throw new BadRequestException('Оцінку можна залишити лише після завершення сесії');
    }

    const existing = Array.from(this.memoryReviews.values()).find(
      (r) => r.sessionId === sessionId,
    );
    if (existing) {
      throw new ConflictException('Відгук для цієї сесії вже залишено');
    }

    const reviewId = `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const review: InternalReview = {
      id: reviewId,
      userId,
      sessionId,
      rating: dto.rating,
      comment: dto.comment?.trim() || null,
      createdAt: new Date(),
    };
    this.memoryReviews.set(reviewId, review);

    return {
      reviewId: review.id,
      sessionId,
      rating: review.rating,
      comment: review.comment,
      message: 'Дякуємо за ваш відгук!',
    };
  }

  /**
   * Проста форма зворотного зв’язку (без тікет-системи)
   */
  async createFeedback(userId: string, dto: CreateFeedbackDto) {
    const cleanMessage = dto.message.trim();
    const rating = dto.rating ?? 5;

    if (this.prisma.isConnected) {
      const review = await this.prisma.review.create({
        data: {
          userId,
          sessionId: null,
          rating,
          comment: cleanMessage,
        },
        include: {
          user: { select: { id: true, username: true } },
        },
      });

      await this.notificationsService?.notifyAdmins({
        type: 'FEEDBACK',
        title: 'Новий зворотний зв’язок від клієнта',
        message: `${review.user?.username || 'Клієнт'}: ${cleanMessage}`,
      });

      return {
        id: review.id,
        userId: review.userId,
        rating: review.rating,
        message: review.comment,
        createdAt: review.createdAt,
        confirmation: 'Дякуємо за зворотний зв’язок!',
      };
    }

    const user = await this.usersService.findById(userId);
    const id = `fb-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date();
    const review: InternalReview = {
      id,
      userId,
      sessionId: null,
      rating,
      comment: cleanMessage,
      createdAt: now,
    };
    this.memoryReviews.set(id, review);

    await this.notificationsService?.notifyAdmins({
      type: 'FEEDBACK',
      title: 'Новий зворотний зв’язок від клієнта',
      message: `${user?.username || 'Клієнт'}: ${cleanMessage}`,
    });

    return {
      id: review.id,
      userId: review.userId,
      rating: review.rating,
      message: review.comment,
      createdAt: review.createdAt,
      confirmation: 'Дякуємо за зворотний зв’язок!',
    };
  }

  /**
   * Перегляд усіх відгуків та зворотного зв’язку (для адміністратора)
   */
  async getAllReviewsAndFeedback() {
    if (this.prisma.isConnected) {
      const rows = await this.prisma.review.findMany({
        include: {
          user: { select: { id: true, username: true, phone: true } },
          session: { select: { id: true, placeId: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        username: r.user?.username || 'Клієнт',
        sessionId: r.sessionId,
        type: r.sessionId ? 'SESSION_REVIEW' : 'FEEDBACK',
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      }));
    }

    const items = Array.from(this.memoryReviews.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );

    return Promise.all(
      items.map(async (r) => {
        const user = await this.usersService.findById(r.userId);
        return {
          id: r.id,
          userId: r.userId,
          username: user?.username || 'Клієнт',
          sessionId: r.sessionId,
          type: r.sessionId ? 'SESSION_REVIEW' : 'FEEDBACK',
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt,
        };
      }),
    );
  }

  /**
   * Дані сесії для формування чека у PaymentsService
   */
  async getSessionForReceipt(sessionId: string): Promise<SessionReceiptSource> {
    if (this.prisma.isConnected) {
      const s = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: {
          user: { select: { id: true, username: true } },
          place: { include: { zone: true } },
          tariff: true,
          booking: true,
        },
      });
      if (!s) {
        throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
      }

      const endRef = s.actualEndTime || new Date();
      const totalWallSec = Math.max(
        0,
        Math.floor((endRef.getTime() - s.startTime.getTime()) / 1000),
      );
      const activeSeconds = Math.max(0, totalWallSec - s.pausedDurationSec);
      const activeDurationMinutes =
        activeSeconds === 0 ? 1 : Math.max(1, Math.ceil(activeSeconds / 60));
      const prepaidAmount = s.booking ? Number(s.booking.prepaidAmount) : 0;
      const totalCost = Number(s.totalCost);
      const amountCharged = Math.max(
        0,
        Number((totalCost - prepaidAmount).toFixed(2)),
      );

      let paymentMethod: PaymentMethod = PaymentMethod.BALANCE;
      if (s.userId) {
        const lastPayment = await this.prisma.payment.findFirst({
          where: { userId: s.userId },
          orderBy: { createdAt: 'desc' },
        });
        if (lastPayment) {
          paymentMethod = lastPayment.method;
        }
      } else {
        paymentMethod = PaymentMethod.CASH;
      }

      return {
        id: s.id,
        userId: s.userId,
        clientUsername: s.user?.username || null,
        stationName: s.place.name,
        zoneName: s.place.zone.name,
        tariffName: s.tariff.name,
        startTime: s.startTime,
        actualEndTime: s.actualEndTime,
        isActive: s.isActive,
        activeDurationMinutes,
        pausedDurationMinutes: Math.floor(s.pausedDurationSec / 60),
        prepaidAmount,
        totalCost,
        amountCharged,
        paymentMethod,
      };
    }

    const s = this.memorySessions.get(sessionId);
    if (!s) {
      throw new NotFoundException(`Сесію ${sessionId} не знайдено`);
    }

    const place = this.computersService.memoryPlaces.get(s.placeId);
    const zone = place ? await this.zonesService.findById(place.zoneId) : null;
    const tariff = await this.tariffsService.findById(s.tariffId);
    const user = s.userId ? await this.usersService.findById(s.userId) : null;

    const endRef = s.actualEndTime || new Date();
    const totalWallSec = Math.max(
      0,
      Math.floor((endRef.getTime() - s.startTime.getTime()) / 1000),
    );
    const activeSeconds = Math.max(0, totalWallSec - s.pausedDurationSec);
    const activeDurationMinutes =
      activeSeconds === 0 ? 1 : Math.max(1, Math.ceil(activeSeconds / 60));

    return {
      id: s.id,
      userId: s.userId,
      clientUsername: user?.username || null,
      stationName: place?.name || s.placeId,
      zoneName: zone?.name || 'Standard Zone',
      tariffName: tariff.name,
      startTime: s.startTime,
      actualEndTime: s.actualEndTime,
      isActive: s.isActive,
      activeDurationMinutes,
      pausedDurationMinutes: Math.floor(s.pausedDurationSec / 60),
      prepaidAmount: s.prepaidAmount,
      totalCost: s.totalCost,
      amountCharged: s.amountCharged,
      paymentMethod: s.paymentMethod,
    };
  }

  private async formatMemorySession(s: InternalSession) {
    const place = this.computersService.memoryPlaces.get(s.placeId);
    const zone = place ? await this.zonesService.findById(place.zoneId) : null;
    const tariff = await this.tariffsService.findById(s.tariffId);
    const user = s.userId ? await this.usersService.findById(s.userId) : null;

    const metrics = this.computeLiveMetrics({
      startTime: s.startTime,
      plannedEndTime: s.plannedEndTime,
      actualEndTime: s.actualEndTime,
      isActive: s.isActive,
      isPaused: s.isPaused,
      pausedAt: s.pausedAt,
      pausedDurationSec: s.pausedDurationSec,
      tariffPrice: tariff.price,
      tariffDurationMinutes: tariff.durationMinutes,
      storedTotalCost: s.totalCost,
    });

    return {
      id: s.id,
      userId: s.userId,
      username: user?.username || 'Гість',
      computerId: s.placeId,
      computerNumber: place?.number || null,
      computerName: place?.name || s.placeId,
      zoneId: place?.zoneId || null,
      zoneName: zone?.name || 'Standard Zone',
      tariffId: s.tariffId,
      tariffName: tariff.name,
      bookingId: s.bookingId,
      status: !s.isActive ? 'FINISHED' : s.isPaused ? 'PAUSED' : 'ACTIVE',
      isActive: s.isActive,
      isPaused: s.isPaused,
      startTime: s.startTime,
      plannedEndTime: s.plannedEndTime,
      actualEndTime: s.actualEndTime,
      totalCost: s.totalCost,
      ...metrics,
    };
  }
}
