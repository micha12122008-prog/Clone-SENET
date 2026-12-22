import { BadRequestException, Injectable } from '@nestjs/common';
import { DeviceType, PlaceStatus, TariffType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  CLUB_TIMEZONE,
  DRINK_MENU_CATEGORIES,
} from '../achievements/achievements.constants';
import { BookingsService } from '../bookings/bookings.service';
import { ComputersService } from '../computers/computers.service';
import { normalizeToPrismaStatus } from '../computers/enums/place-status.enum';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { SessionsService } from '../sessions/sessions.service';
import { StoreService } from '../store/store.service';
import { TariffsService } from '../tariffs/tariffs.service';
import { ZonesService } from '../zones/zones.service';
import {
  PopularPeriod,
  PopularQueryDto,
  RevenuePeriod,
  RevenueQueryDto,
  ScheduleQueryDto,
  UtilizationQueryDto,
} from './dto/analytics.dto';

interface ZoneSnapshot {
  id: string;
  name: string;
  deviceType: DeviceType;
  colorHex: string;
}

interface PlaceSnapshot {
  id: string;
  number: number;
  name: string;
  zoneId: string;
  status: PlaceStatus;
}

interface TariffSnapshot {
  id: string;
  name: string;
  type: TariffType;
  zoneId: string | null;
  price: number;
  durationMinutes: number;
}

interface SessionSnapshot {
  id: string;
  userId: string | null;
  username: string | null;
  placeId: string;
  tariffId: string;
  startTime: Date;
  actualEndTime: Date | null;
  plannedEndTime: Date | null;
  isActive: boolean;
  isPaused: boolean;
  totalCost: number;
}

interface BookingSnapshot {
  id: string;
  userId: string;
  username: string | null;
  placeId: string;
  startTime: Date;
  endTime: Date;
  prepaidAmount: number;
  createdAt: Date;
  isCancelled: boolean;
}

interface OrderItemSnapshot {
  menuItemId: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface OrderSnapshot {
  id: string;
  totalAmount: number;
  createdAt: Date;
  items: OrderItemSnapshot[];
}

interface RepairSnapshot {
  id: string;
  placeId: string;
  startedAt: Date;
  finishedAt: Date | null;
}

interface TopUpSnapshot {
  amount: number;
  createdAt: Date;
}

interface NotificationSnapshot {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
}

interface AnalyticsDataset {
  zones: ZoneSnapshot[];
  places: PlaceSnapshot[];
  tariffs: TariffSnapshot[];
  sessions: SessionSnapshot[];
  bookings: BookingSnapshot[];
  orders: OrderSnapshot[];
  repairs: RepairSnapshot[];
  topUps: TopUpSnapshot[];
  notifications: NotificationSnapshot[];
}

interface DateRange {
  start: Date;
  end: Date;
  fromKey: string;
  toKey: string;
}

type RevenueGroupBy = 'hour' | 'day' | 'month';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getKyivDateParts(date: Date) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: CLUB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

function getKyivDateKey(date: Date): string {
  const p = getKyivDateParts(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

function getKyivMonthKey(date: Date): string {
  const p = getKyivDateParts(date);
  return `${p.year}-${pad2(p.month)}`;
}

function getKyivOffsetMs(utcDate: Date): number {
  const p = getKyivDateParts(utcDate);
  const asUtcMs = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  return asUtcMs - utcDate.getTime();
}

function kyivLocalToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0,
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  const offset1 = getKyivOffsetMs(guess);
  const adjusted = new Date(guess.getTime() - offset1);
  const offset2 = getKyivOffsetMs(adjusted);
  return new Date(guess.getTime() - offset2);
}

function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new BadRequestException(`Невалідний формат дати: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new BadRequestException(`Неіснуюча дата: ${dateKey}`);
  }
  return { year, month, day };
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const d = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function addMonthsToMonthKey(monthKey: string, months: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1, 12, 0, 0));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

function getDayRangeUtc(dateKey: string): { start: Date; end: Date } {
  const { year, month, day } = parseDateKey(dateKey);
  return {
    start: kyivLocalToUtc(year, month, day, 0, 0, 0, 0),
    end: kyivLocalToUtc(year, month, day, 23, 59, 59, 999),
  };
}

function overlapMinutes(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number,
): number {
  const start = Math.max(aStartMs, bStartMs);
  const end = Math.min(aEndMs, bEndMs);
  if (end <= start) return 0;
  return (end - start) / 60000;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zonesService: ZonesService,
    private readonly computersService: ComputersService,
    private readonly tariffsService: TariffsService,
    private readonly bookingsService: BookingsService,
    private readonly sessionsService: SessionsService,
    private readonly storeService: StoreService,
    private readonly paymentsService: PaymentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async loadDataset(): Promise<AnalyticsDataset> {
    if (this.prisma.isConnected) {
      const [
        zones,
        places,
        tariffs,
        sessions,
        bookings,
        orders,
        repairs,
        ledgers,
        notifications,
      ] = await Promise.all([
        this.prisma.zone.findMany({ orderBy: { name: 'asc' } }),
        this.prisma.place.findMany({ orderBy: { number: 'asc' } }),
        this.prisma.tariff.findMany({ orderBy: { price: 'asc' } }),
        this.prisma.session.findMany({
          include: {
            user: { select: { username: true } },
          },
          orderBy: { startTime: 'asc' },
        }),
        this.prisma.booking.findMany({
          include: {
            user: { select: { username: true } },
          },
          orderBy: { startTime: 'asc' },
        }),
        this.prisma.order.findMany({
          include: {
            items: {
              include: {
                menuItem: {
                  select: { name: true, category: true },
                },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        }),
        this.prisma.repair.findMany({ orderBy: { startedAt: 'asc' } }),
        this.prisma.balanceLedger.findMany({
          where: { amount: { gt: 0 } },
          select: { amount: true, description: true, createdAt: true },
        }),
        this.prisma.notification.findMany({
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        zones: zones.map((z) => ({
          id: z.id,
          name: z.name,
          deviceType: z.deviceType,
          colorHex: z.colorHex,
        })),
        places: places.map((p) => ({
          id: p.id,
          number: p.number,
          name: p.name,
          zoneId: p.zoneId,
          status: p.status,
        })),
        tariffs: tariffs.map((t) => ({
          id: t.id,
          name: t.name,
          type: t.type,
          zoneId: t.zoneId,
          price: Number(t.price),
          durationMinutes: t.durationMinutes,
        })),
        sessions: sessions.map((s) => ({
          id: s.id,
          userId: s.userId,
          username: s.user?.username ?? null,
          placeId: s.placeId,
          tariffId: s.tariffId,
          startTime: s.startTime,
          actualEndTime: s.actualEndTime,
          plannedEndTime: s.plannedEndTime,
          isActive: s.isActive,
          isPaused: s.isPaused,
          totalCost: Number(s.totalCost),
        })),
        bookings: bookings.map((b) => ({
          id: b.id,
          userId: b.userId,
          username: b.user?.username ?? null,
          placeId: b.placeId,
          startTime: b.startTime,
          endTime: b.endTime,
          prepaidAmount: Number(b.prepaidAmount),
          createdAt: b.createdAt,
          isCancelled: false,
        })),
        orders: orders.map((o) => ({
          id: o.id,
          totalAmount: Number(o.totalAmount),
          createdAt: o.createdAt,
          items: o.items.map((item) => ({
            menuItemId: item.menuItemId,
            name: item.menuItem?.name ?? 'Товар',
            category: item.menuItem?.category ?? 'Інше',
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            subtotal: Number(item.subtotal),
          })),
        })),
        repairs: repairs.map((r) => ({
          id: r.id,
          placeId: r.placeId,
          startedAt: r.startedAt,
          finishedAt: r.finishedAt,
        })),
        topUps: ledgers
          .filter((l) => {
            const desc = l.description.toLowerCase();
            return (
              !desc.includes('повернення') &&
              !desc.includes('готівка за сесію') &&
              !desc.includes('картка за сесію') &&
              !desc.includes('оплата сесії')
            );
          })
          .map((l) => ({
            amount: Number(l.amount),
            createdAt: l.createdAt,
          })),
        notifications: notifications.map((n) => ({
          id: n.id,
          userId: n.userId,
          title: n.title,
          message: n.message,
          isRead: n.isRead,
          createdAt: n.createdAt,
        })),
      };
    }

    // In-memory fallback
    const zones: ZoneSnapshot[] = Array.from(
      this.zonesService.memoryZones.values(),
    ).map((z) => ({
      id: z.id,
      name: z.name,
      deviceType: z.deviceType,
      colorHex: z.colorHex,
    }));

    const places: PlaceSnapshot[] = Array.from(
      this.computersService.memoryPlaces.values(),
    ).map((p) => ({
      id: p.id,
      number: p.number,
      name: p.name,
      zoneId: p.zoneId,
      status: normalizeToPrismaStatus(p.status),
    }));

    const tariffs: TariffSnapshot[] = Array.from(
      this.tariffsService.memoryTariffs.values(),
    ).map((t) => ({
      id: t.id,
      name: t.name,
      type: t.type,
      zoneId: t.zoneId,
      price: Number(t.price),
      durationMinutes: t.durationMinutes,
    }));

    const sessions: SessionSnapshot[] = Array.from(
      this.sessionsService.memorySessions.values(),
    ).map((s) => ({
      id: s.id,
      userId: s.userId,
      username: null,
      placeId: s.placeId,
      tariffId: s.tariffId,
      startTime: s.startTime,
      actualEndTime: s.actualEndTime,
      plannedEndTime: s.plannedEndTime,
      isActive: s.isActive,
      isPaused: s.isPaused,
      totalCost: Number(s.totalCost),
    }));

    const bookings: BookingSnapshot[] = Array.from(
      this.bookingsService.memoryBookings.values(),
    ).map((b) => ({
      id: b.id,
      userId: b.userId,
      username: null,
      placeId: b.placeId,
      startTime: b.startTime,
      endTime: b.endTime,
      prepaidAmount: Number(b.prepaidAmount),
      createdAt: b.createdAt,
      isCancelled: b.status === 'CANCELLED',
    }));

    const orders: OrderSnapshot[] = Array.from(
      this.storeService.memoryOrders.values(),
    ).map((o) => ({
      id: o.id,
      totalAmount: Number(o.totalAmount),
      createdAt: o.createdAt,
      items: o.items.map((item) => ({
        menuItemId: item.menuItemId,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        subtotal: Number(item.subtotal),
      })),
    }));

    const repairs: RepairSnapshot[] = Array.from(
      this.computersService.memoryRepairs.values(),
    ).map((r) => ({
      id: r.id,
      placeId: r.placeId,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
    }));

    const topUps: TopUpSnapshot[] = Array.from(
      this.paymentsService.memoryLedger.values(),
    )
      .filter((l) => l.type === 'TOP_UP' && Number(l.amount) > 0)
      .map((l) => ({
        amount: Number(l.amount),
        createdAt: l.createdAt,
      }));

    const notifications: NotificationSnapshot[] = Array.from(
      this.notificationsService.memoryNotifications.values(),
    )
      .map((n) => ({
        id: n.id,
        userId: n.userId,
        title: n.title,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt,
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      zones,
      places,
      tariffs,
      sessions,
      bookings,
      orders,
      repairs,
      topUps,
      notifications,
    };
  }

  private resolvePeriodRange(
    period: RevenuePeriod,
    fromRaw?: string,
    toRaw?: string,
    dayDateKey?: string,
  ): DateRange {
    const todayKey = getKyivDateKey(new Date());

    if (period === 'day') {
      const targetKey = dayDateKey || todayKey;
      const { start, end } = getDayRangeUtc(targetKey);
      return { start, end, fromKey: targetKey, toKey: targetKey };
    }

    if (period === 'week') {
      const fromKey = addDaysToDateKey(todayKey, -6);
      return {
        start: getDayRangeUtc(fromKey).start,
        end: getDayRangeUtc(todayKey).end,
        fromKey,
        toKey: todayKey,
      };
    }

    if (period === 'month') {
      const fromKey = addDaysToDateKey(todayKey, -29);
      return {
        start: getDayRangeUtc(fromKey).start,
        end: getDayRangeUtc(todayKey).end,
        fromKey,
        toKey: todayKey,
      };
    }

    if (period === 'year') {
      const currentMonthKey = getKyivMonthKey(new Date());
      const startMonthKey = addMonthsToMonthKey(currentMonthKey, -11);
      const fromKey = `${startMonthKey}-01`;
      return {
        start: getDayRangeUtc(fromKey).start,
        end: getDayRangeUtc(todayKey).end,
        fromKey,
        toKey: todayKey,
      };
    }

    // custom
    if (!fromRaw || !toRaw) {
      throw new BadRequestException(
        'Для period=custom потрібно передати обидва параметри: from та to',
      );
    }

    const fromKey = /^\d{4}-\d{2}-\d{2}$/.test(fromRaw)
      ? fromRaw
      : this.parseAnyDateToKey(fromRaw, 'from');
    const toKey = /^\d{4}-\d{2}-\d{2}$/.test(toRaw)
      ? toRaw
      : this.parseAnyDateToKey(toRaw, 'to');

    const start = /^\d{4}-\d{2}-\d{2}$/.test(fromRaw)
      ? getDayRangeUtc(fromKey).start
      : new Date(fromRaw);
    const end = /^\d{4}-\d{2}-\d{2}$/.test(toRaw)
      ? getDayRangeUtc(toKey).end
      : new Date(toRaw);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new BadRequestException('Невалідні дати у параметрах from / to');
    }

    if (start.getTime() > end.getTime()) {
      throw new BadRequestException('Дата from не може бути пізнішою за дату to');
    }

    return { start, end, fromKey, toKey };
  }

  private parseAnyDateToKey(raw: string, fieldName: string): string {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`Невалідне значення параметра ${fieldName}: ${raw}`);
    }
    return getKyivDateKey(parsed);
  }

  private resolvePopularRange(period: PopularPeriod): DateRange | null {
    if (period === 'all') {
      return null;
    }
    return this.resolvePeriodRange(period);
  }

  private formatRevenueStatus(totalRevenue: number, txCount: number): string {
    return totalRevenue > 0 || txCount > 0 ? 'ok' : 'немає даних';
  }

  /**
   * 1. GET /api/analytics/dashboard-summary
   * «Зміна» = поточна календарна доба у Europe/Kyiv.
   */
  async getDashboardSummary() {
    const data = await this.loadDataset();
    const todayKey = getKyivDateKey(new Date());
    const shiftRange = getDayRangeUtc(todayKey);

    const total = data.places.length;
    let free = 0;
    let busy = 0;
    let booked = 0;
    let maintenance = 0;

    for (const place of data.places) {
      switch (place.status) {
        case PlaceStatus.FREE:
          free += 1;
          break;
        case PlaceStatus.BUSY:
          busy += 1;
          break;
        case PlaceStatus.BOOKED:
          booked += 1;
          break;
        case PlaceStatus.MAINTENANCE:
          maintenance += 1;
          break;
      }
    }

    const activeSessionsList = data.sessions.filter((s) => s.isActive);
    const pausedCount = activeSessionsList.filter((s) => s.isPaused).length;
    const operationalPlaces = Math.max(0, total - maintenance);
    const occupiedPlaces = busy + booked;
    const currentPercent =
      operationalPlaces > 0
        ? round2((occupiedPlaces / operationalPlaces) * 100)
        : 0;

    // Виручка за поточну календарну добу (без подвійного підрахунку)
    const startMs = shiftRange.start.getTime();
    const endMs = shiftRange.end.getTime();

    const sessionsAmount = round2(
      data.sessions
        .filter((s) => {
          if (s.isActive) return false;
          const ts = (s.actualEndTime ?? s.startTime).getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, s) => sum + s.totalCost, 0),
    );

    const barAmount = round2(
      data.orders
        .filter((o) => {
          const ts = o.createdAt.getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, o) => sum + o.totalAmount, 0),
    );

    const shiftRevenueAmount = round2(sessionsAmount + barAmount);

    const bookingsPrepaidAmount = round2(
      data.bookings
        .filter((b) => {
          if (b.isCancelled) return false;
          const ts = b.createdAt.getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, b) => sum + b.prepaidAmount, 0),
    );

    const topUpsAmount = round2(
      data.topUps
        .filter((t) => {
          const ts = t.createdAt.getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, t) => sum + t.amount, 0),
    );

    const unreadNotifications = data.notifications.filter((n) => !n.isRead);
    const latestUnread = unreadNotifications.slice(0, 5).map((n) => ({
      id: n.id,
      userId: n.userId,
      title: n.title,
      message: n.message,
      isRead: n.isRead,
      createdAt: n.createdAt,
    }));

    return {
      shift: {
        label: 'Поточна календарна доба',
        date: todayKey,
        timezone: CLUB_TIMEZONE,
        startAt: shiftRange.start.toISOString(),
        endAt: shiftRange.end.toISOString(),
      },
      workload: {
        currentPercent,
        operationalPlaces,
        occupiedPlaces,
        text:
          total > 0
            ? `${currentPercent}% (${occupiedPlaces} із ${operationalPlaces} робочих місць)`
            : 'немає даних',
      },
      activeSessions: {
        count: activeSessionsList.length,
        pausedCount,
        text:
          activeSessionsList.length > 0
            ? `Активних сесій: ${activeSessionsList.length}${pausedCount > 0 ? ` (на паузі: ${pausedCount})` : ''}`
            : 'немає даних',
      },
      shiftRevenue: {
        amount: shiftRevenueAmount,
        sessionsAmount,
        barAmount,
        bookingsPrepaidAmount,
        topUpsAmount,
        currency: 'UAH',
        label: 'Виручка за поточну добу (зміна)',
        text:
          shiftRevenueAmount > 0
            ? `${shiftRevenueAmount.toFixed(2)} грн`
            : 'немає даних',
      },
      notifications: {
        unreadCount: unreadNotifications.length,
        items: latestUnread,
        text:
          unreadNotifications.length > 0
            ? `Непрочитаних сповіщень: ${unreadNotifications.length}`
            : 'немає даних',
      },
      computers: {
        total,
        free,
        busy,
        booked,
        maintenance,
        offline: 0,
      },
    };
  }

  /**
   * 2. GET /api/analytics/revenue
   * Періоди: day, week, month, year, custom.
   */
  async getRevenue(query: RevenueQueryDto) {
    const period: RevenuePeriod = query.period || 'week';
    const range = this.resolvePeriodRange(period, query.from, query.to);
    const data = await this.loadDataset();

    const rangeDays =
      Math.floor((range.end.getTime() - range.start.getTime()) / (24 * 3600 * 1000)) + 1;

    let groupBy: RevenueGroupBy = 'day';
    if (period === 'day' || (period === 'custom' && rangeDays <= 2)) {
      groupBy = 'hour';
    } else if (period === 'year' || (period === 'custom' && rangeDays > 90)) {
      groupBy = 'month';
    }

    interface Bucket {
      key: string;
      label: string;
      date: string;
      sessionsRevenue: number;
      barRevenue: number;
      revenue: number;
      transactionsCount: number;
    }

    const bucketMap = new Map<string, Bucket>();
    const orderedBuckets: Bucket[] = [];

    if (groupBy === 'hour') {
      if (range.fromKey === range.toKey) {
        for (let h = 0; h < 24; h++) {
          const key = `${range.fromKey}T${pad2(h)}`;
          const bucket: Bucket = {
            key,
            label: `${pad2(h)}:00`,
            date: range.fromKey,
            sessionsRevenue: 0,
            barRevenue: 0,
            revenue: 0,
            transactionsCount: 0,
          };
          bucketMap.set(key, bucket);
          orderedBuckets.push(bucket);
        }
      } else {
        let cursor = range.fromKey;
        while (cursor <= range.toKey) {
          for (let h = 0; h < 24; h++) {
            const key = `${cursor}T${pad2(h)}`;
            const bucket: Bucket = {
              key,
              label: `${cursor.slice(5)} ${pad2(h)}:00`,
              date: cursor,
              sessionsRevenue: 0,
              barRevenue: 0,
              revenue: 0,
              transactionsCount: 0,
            };
            bucketMap.set(key, bucket);
            orderedBuckets.push(bucket);
          }
          cursor = addDaysToDateKey(cursor, 1);
        }
      }
    } else if (groupBy === 'day') {
      let cursor = range.fromKey;
      while (cursor <= range.toKey) {
        const bucket: Bucket = {
          key: cursor,
          label: cursor.slice(5),
          date: cursor,
          sessionsRevenue: 0,
          barRevenue: 0,
          revenue: 0,
          transactionsCount: 0,
        };
        bucketMap.set(cursor, bucket);
        orderedBuckets.push(bucket);
        cursor = addDaysToDateKey(cursor, 1);
      }
    } else {
      const startMonth = range.fromKey.slice(0, 7);
      const endMonth = range.toKey.slice(0, 7);
      let cursor = startMonth;
      while (cursor <= endMonth) {
        const bucket: Bucket = {
          key: cursor,
          label: cursor,
          date: `${cursor}-01`,
          sessionsRevenue: 0,
          barRevenue: 0,
          revenue: 0,
          transactionsCount: 0,
        };
        bucketMap.set(cursor, bucket);
        orderedBuckets.push(bucket);
        cursor = addMonthsToMonthKey(cursor, 1);
      }
    }

    const toBucketKey = (date: Date): string => {
      if (groupBy === 'hour') {
        const p = getKyivDateParts(date);
        return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}`;
      }
      if (groupBy === 'day') {
        return getKyivDateKey(date);
      }
      return getKyivMonthKey(date);
    };

    const startMs = range.start.getTime();
    const endMs = range.end.getTime();
    let sessionsRevenue = 0;
    let barRevenue = 0;
    let transactionsCount = 0;

    for (const s of data.sessions) {
      if (s.isActive) continue;
      const dt = s.actualEndTime ?? s.startTime;
      const ts = dt.getTime();
      if (ts < startMs || ts > endMs) continue;

      const bucket = bucketMap.get(toBucketKey(dt));
      if (bucket) {
        bucket.sessionsRevenue = round2(bucket.sessionsRevenue + s.totalCost);
        bucket.transactionsCount += 1;
      }
      sessionsRevenue += s.totalCost;
      transactionsCount += 1;
    }

    for (const o of data.orders) {
      const ts = o.createdAt.getTime();
      if (ts < startMs || ts > endMs) continue;

      const bucket = bucketMap.get(toBucketKey(o.createdAt));
      if (bucket) {
        bucket.barRevenue = round2(bucket.barRevenue + o.totalAmount);
        bucket.transactionsCount += 1;
      }
      barRevenue += o.totalAmount;
      transactionsCount += 1;
    }

    const bookingsPrepaidAmount = round2(
      data.bookings
        .filter((b) => {
          if (b.isCancelled) return false;
          const ts = b.createdAt.getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, b) => sum + b.prepaidAmount, 0),
    );

    const topUpsAmount = round2(
      data.topUps
        .filter((t) => {
          const ts = t.createdAt.getTime();
          return ts >= startMs && ts <= endMs;
        })
        .reduce((sum, t) => sum + t.amount, 0),
    );

    for (const b of orderedBuckets) {
      b.revenue = round2(b.sessionsRevenue + b.barRevenue);
    }

    const roundedSessions = round2(sessionsRevenue);
    const roundedBar = round2(barRevenue);
    const totalRevenue = round2(roundedSessions + roundedBar);

    return {
      period,
      groupBy,
      timezone: CLUB_TIMEZONE,
      range: {
        from: range.fromKey,
        to: range.toKey,
        startAt: range.start.toISOString(),
        endAt: range.end.toISOString(),
      },
      currency: 'UAH',
      totalRevenue,
      sessionsRevenue: roundedSessions,
      barRevenue: roundedBar,
      bookingsPrepaidAmount,
      topUpsAmount,
      chartData: orderedBuckets.map(({ key: _key, ...rest }) => rest),
      status: this.formatRevenueStatus(totalRevenue, transactionsCount),
    };
  }

  /**
   * 3. GET /api/analytics/utilization
   * Завантаженість зон і теплова карта пікових годин (0..23).
   */
  async getUtilization(query: UtilizationQueryDto) {
    const period: RevenuePeriod = query.period || 'week';
    const range = this.resolvePeriodRange(period, query.from, query.to, query.date);
    const data = await this.loadDataset();
    const now = new Date();

    const startMs = range.start.getTime();
    const endMs = Math.min(range.end.getTime(), now.getTime());
    const effectiveEndMs = Math.max(endMs, startMs + 60000);
    const totalRangeMinutes = Math.max(1, (effectiveEndMs - startMs) / 60000);

    const placesById = new Map(data.places.map((p) => [p.id, p]));
    const operationalPlaces = data.places.filter(
      (p) => p.status !== PlaceStatus.MAINTENANCE,
    );
    const operationalCount = operationalPlaces.length;

    const zoneMinutes = new Map<string, number>();
    const zoneSessionsCount = new Map<string, number>();
    const hourlyMinutes = new Array<number>(24).fill(0);
    const hourlySessionsCount = new Array<number>(24).fill(0);

    // Кількість календарних днів у діапазоні (для знаменника погодинної завантаженості)
    let daysCount = 0;
    let cursor = range.fromKey;
    while (cursor <= range.toKey && daysCount < 400) {
      daysCount += 1;
      cursor = addDaysToDateKey(cursor, 1);
    }
    daysCount = Math.max(1, daysCount);

    let totalOccupiedMinutes = 0;

    for (const s of data.sessions) {
      const sStartMs = s.startTime.getTime();
      const sEndMs = s.isActive
        ? now.getTime()
        : (s.actualEndTime ?? s.startTime).getTime();

      const ov = overlapMinutes(sStartMs, sEndMs, startMs, effectiveEndMs);
      if (ov <= 0) continue;

      totalOccupiedMinutes += ov;

      const place = placesById.get(s.placeId);
      if (place) {
        zoneMinutes.set(place.zoneId, (zoneMinutes.get(place.zoneId) || 0) + ov);
        zoneSessionsCount.set(
          place.zoneId,
          (zoneSessionsCount.get(place.zoneId) || 0) + 1,
        );
      }

      // Розподіляємо перетин по годинах (0..23) у Europe/Kyiv
      let dayCursor = getKyivDateKey(new Date(Math.max(sStartMs, startMs)));
      const lastDay = getKyivDateKey(new Date(Math.min(sEndMs, effectiveEndMs)));
      let guard = 0;
      while (dayCursor <= lastDay && guard < 400) {
        const { year, month, day } = parseDateKey(dayCursor);
        for (let h = 0; h < 24; h++) {
          const hStart = kyivLocalToUtc(year, month, day, h, 0, 0, 0).getTime();
          const hEnd = kyivLocalToUtc(year, month, day, h, 59, 59, 999).getTime();
          const hov = overlapMinutes(sStartMs, sEndMs, hStart, hEnd);
          if (hov > 0) {
            hourlyMinutes[h] += hov;
            hourlySessionsCount[h] += 1;
          }
        }
        dayCursor = addDaysToDateKey(dayCursor, 1);
        guard += 1;
      }
    }

    const averageUtilizationPercent =
      operationalCount > 0
        ? Math.min(
            100,
            round2((totalOccupiedMinutes / (operationalCount * totalRangeMinutes)) * 100),
          )
        : 0;

    const byZone = data.zones.map((z) => {
      const zPlaces = data.places.filter((p) => p.zoneId === z.id);
      const zOperational = zPlaces.filter(
        (p) => p.status !== PlaceStatus.MAINTENANCE,
      ).length;
      const busyMinutes = round2(zoneMinutes.get(z.id) || 0);
      const utilizationPercent =
        zOperational > 0
          ? Math.min(
              100,
              round2((busyMinutes / (zOperational * totalRangeMinutes)) * 100),
            )
          : 0;

      return {
        zoneId: z.id,
        zoneName: z.name,
        deviceType: z.deviceType,
        colorHex: z.colorHex,
        totalPlaces: zPlaces.length,
        operationalPlaces: zOperational,
        sessionsCount: zoneSessionsCount.get(z.id) || 0,
        occupiedMinutes: busyMinutes,
        utilizationPercent,
      };
    });

    const hourCapacityMinutes = Math.max(1, operationalCount * daysCount * 60);
    const hourlyBreakdown = hourlyMinutes.map((mins, hour) => ({
      hour,
      label: `${pad2(hour)}:00`,
      occupiedMinutes: round2(mins),
      sessionsCount: hourlySessionsCount[hour],
      utilizationPercent:
        operationalCount > 0
          ? Math.min(100, round2((mins / hourCapacityMinutes) * 100))
          : 0,
    }));

    const peakHours = [...hourlyBreakdown]
      .filter((h) => h.occupiedMinutes > 0)
      .sort((a, b) => b.occupiedMinutes - a.occupiedMinutes)
      .slice(0, 5);

    return {
      period,
      timezone: CLUB_TIMEZONE,
      range: {
        from: range.fromKey,
        to: range.toKey,
        startAt: range.start.toISOString(),
        endAt: range.end.toISOString(),
      },
      averageUtilizationPercent,
      totalPlaces: data.places.length,
      operationalPlaces: operationalCount,
      peakHours,
      byZone,
      hourlyBreakdown,
      status: totalOccupiedMinutes > 0 ? 'ok' : 'немає даних',
    };
  }

  /**
   * 4. GET /api/analytics/popular
   * ТОП тарифів та продажі бару (позиції + категорії).
   */
  async getPopular(query: PopularQueryDto) {
    const period: PopularPeriod = query.period || 'month';
    const limit = Math.min(20, Math.max(1, Number(query.limit) || 5));
    const range = this.resolvePopularRange(period);
    const data = await this.loadDataset();

    const startMs = range ? range.start.getTime() : -Infinity;
    const endMs = range ? range.end.getTime() : Infinity;

    const zonesById = new Map(data.zones.map((z) => [z.id, z]));
    const tariffsById = new Map(data.tariffs.map((t) => [t.id, t]));

    const tariffAgg = new Map<
      string,
      {
        tariffId: string;
        name: string;
        type: TariffType;
        zoneName: string;
        price: number;
        sessionsCount: number;
        totalMinutes: number;
        revenue: number;
      }
    >();

    let totalSessions = 0;

    for (const s of data.sessions) {
      const ts = s.startTime.getTime();
      if (ts < startMs || ts > endMs) continue;

      const tariff = tariffsById.get(s.tariffId);
      if (!tariff) continue;

      totalSessions += 1;
      const durationMin = s.actualEndTime
        ? Math.max(0, Math.round((s.actualEndTime.getTime() - s.startTime.getTime()) / 60000))
        : Math.max(0, Math.round((Date.now() - s.startTime.getTime()) / 60000));

      const existing = tariffAgg.get(tariff.id) || {
        tariffId: tariff.id,
        name: tariff.name,
        type: tariff.type,
        zoneName: (tariff.zoneId && zonesById.get(tariff.zoneId)?.name) || 'Усі зони',
        price: tariff.price,
        sessionsCount: 0,
        totalMinutes: 0,
        revenue: 0,
      };
      existing.sessionsCount += 1;
      existing.totalMinutes += durationMin;
      existing.revenue = round2(existing.revenue + (s.isActive ? 0 : s.totalCost));
      tariffAgg.set(tariff.id, existing);
    }

    const topTariffs = Array.from(tariffAgg.values())
      .sort((a, b) => b.sessionsCount - a.sessionsCount || b.revenue - a.revenue)
      .slice(0, limit);

    const productAgg = new Map<
      string,
      {
        menuItemId: string;
        name: string;
        category: string;
        unitPrice: number;
        quantitySold: number;
        orderIds: Set<string>;
        revenue: number;
      }
    >();

    const categoryAgg = new Map<
      string,
      { category: string; quantitySold: number; revenue: number }
    >();

    let barRevenue = 0;
    let totalItemsSold = 0;
    let totalDrinksSold = 0;

    for (const o of data.orders) {
      const ts = o.createdAt.getTime();
      if (ts < startMs || ts > endMs) continue;

      barRevenue += o.totalAmount;

      for (const item of o.items) {
        totalItemsSold += item.quantity;
        if (DRINK_MENU_CATEGORIES.has(item.category)) {
          totalDrinksSold += item.quantity;
        }

        const pEntry = productAgg.get(item.menuItemId) || {
          menuItemId: item.menuItemId,
          name: item.name,
          category: item.category,
          unitPrice: item.unitPrice,
          quantitySold: 0,
          orderIds: new Set<string>(),
          revenue: 0,
        };
        pEntry.quantitySold += item.quantity;
        pEntry.orderIds.add(o.id);
        pEntry.revenue = round2(pEntry.revenue + item.subtotal);
        productAgg.set(item.menuItemId, pEntry);

        const cEntry = categoryAgg.get(item.category) || {
          category: item.category,
          quantitySold: 0,
          revenue: 0,
        };
        cEntry.quantitySold += item.quantity;
        cEntry.revenue = round2(cEntry.revenue + item.subtotal);
        categoryAgg.set(item.category, cEntry);
      }
    }

    const roundedBarRevenue = round2(barRevenue);

    const topProducts = Array.from(productAgg.values())
      .map(({ orderIds, ...rest }) => ({
        ...rest,
        ordersCount: orderIds.size,
      }))
      .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)
      .slice(0, limit);

    const barSalesByCategory = Array.from(categoryAgg.values())
      .map((c) => ({
        ...c,
        sharePercent:
          roundedBarRevenue > 0 ? round2((c.revenue / roundedBarRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      period,
      timezone: CLUB_TIMEZONE,
      range: range
        ? {
            from: range.fromKey,
            to: range.toKey,
            startAt: range.start.toISOString(),
            endAt: range.end.toISOString(),
          }
        : null,
      topTariffs,
      topProducts,
      barSalesByCategory,
      totals: {
        barRevenue: roundedBarRevenue,
        totalDrinksSold,
        totalItemsSold,
        totalSessions,
      },
      status:
        topTariffs.length > 0 || topProducts.length > 0 ? 'ok' : 'немає даних',
    };
  }

  /**
   * 5. GET /api/analytics/schedule
   * Погодинний розклад зон і пристроїв (0..23) на вибрану дату.
   */
  async getSchedule(query: ScheduleQueryDto) {
    const targetDate = query.date || getKyivDateKey(new Date());
    const { year, month, day } = parseDateKey(targetDate);
    const data = await this.loadDataset();
    const now = new Date();
    const todayKey = getKyivDateKey(now);

    let filteredZones = data.zones;
    if (query.zoneId) {
      filteredZones = filteredZones.filter((z) => z.id === query.zoneId);
    }
    if (query.deviceType) {
      filteredZones = filteredZones.filter((z) => z.deviceType === query.deviceType);
    }

    const allowedZoneIds = new Set(filteredZones.map((z) => z.id));
    const zonesById = new Map(filteredZones.map((z) => [z.id, z]));
    const filteredPlaces = data.places.filter((p) => allowedZoneIds.has(p.zoneId));

    const hours = Array.from({ length: 24 }, (_, h) => h);
    const hourRanges = hours.map((h) => ({
      hour: h,
      label: `${pad2(h)}:00`,
      startMs: kyivLocalToUtc(year, month, day, h, 0, 0, 0).getTime(),
      endMs: kyivLocalToUtc(year, month, day, h, 59, 59, 999).getTime(),
    }));

    const devices = filteredPlaces.map((place) => {
      const zone = zonesById.get(place.zoneId);
      const placeSessions = data.sessions.filter((s) => s.placeId === place.id);
      const placeBookings = data.bookings.filter(
        (b) => b.placeId === place.id && !b.isCancelled,
      );
      const placeRepairs = data.repairs.filter((r) => r.placeId === place.id);

      const hourly = hourRanges.map((hr) => {
        // 1. Перевірка ремонту
        const repair = placeRepairs.find((r) => {
          const rStart = r.startedAt.getTime();
          const rEnd = r.finishedAt ? r.finishedAt.getTime() : Infinity;
          return rStart <= hr.endMs && rEnd >= hr.startMs;
        });

        if (
          repair ||
          (place.status === PlaceStatus.MAINTENANCE && targetDate === todayKey)
        ) {
          return {
            hour: hr.hour,
            label: hr.label,
            state: 'maintenance' as const,
            sessionId: null,
            bookingId: null,
            userLabel: null,
          };
        }

        // 2. Перевірка сесії (пріоритет вище за бронь)
        const session = placeSessions.find((s) => {
          const sStart = s.startTime.getTime();
          const sEnd = s.isActive
            ? (s.plannedEndTime ? Math.max(s.plannedEndTime.getTime(), now.getTime()) : now.getTime())
            : (s.actualEndTime ?? s.startTime).getTime();
          return sStart <= hr.endMs && sEnd >= hr.startMs;
        });

        if (session) {
          return {
            hour: hr.hour,
            label: hr.label,
            state: 'busy' as const,
            sessionId: session.id,
            bookingId: null,
            userLabel: session.username || session.userId || null,
          };
        }

        // 3. Перевірка броні
        const booking = placeBookings.find((b) => {
          return b.startTime.getTime() <= hr.endMs && b.endTime.getTime() >= hr.startMs;
        });

        if (booking) {
          return {
            hour: hr.hour,
            label: hr.label,
            state: 'booked' as const,
            sessionId: null,
            bookingId: booking.id,
            userLabel: booking.username || booking.userId || null,
          };
        }

        return {
          hour: hr.hour,
          label: hr.label,
          state: 'free' as const,
          sessionId: null,
          bookingId: null,
          userLabel: null,
        };
      });

      return {
        placeId: place.id,
        number: place.number,
        name: place.name,
        zoneId: place.zoneId,
        zoneName: zone?.name || '',
        deviceType: zone?.deviceType || DeviceType.PC,
        status: place.status,
        hourly,
      };
    });

    const zones = filteredZones.map((zone) => {
      const zoneDevices = devices.filter((d) => d.zoneId === zone.id);
      const totalPlaces = zoneDevices.length;

      const hourly = hourRanges.map((hr, idx) => {
        let busyPlaces = 0;
        let bookedPlaces = 0;
        let maintenancePlaces = 0;
        let freePlaces = 0;

        for (const dev of zoneDevices) {
          const st = dev.hourly[idx].state;
          if (st === 'busy') busyPlaces += 1;
          else if (st === 'booked') bookedPlaces += 1;
          else if (st === 'maintenance') maintenancePlaces += 1;
          else freePlaces += 1;
        }

        const operational = Math.max(0, totalPlaces - maintenancePlaces);
        const utilizationPercent =
          operational > 0
            ? round2(((busyPlaces + bookedPlaces) / operational) * 100)
            : 0;

        return {
          hour: hr.hour,
          label: hr.label,
          busyPlaces,
          bookedPlaces,
          freePlaces,
          maintenancePlaces,
          utilizationPercent,
        };
      });

      return {
        zoneId: zone.id,
        zoneName: zone.name,
        deviceType: zone.deviceType,
        colorHex: zone.colorHex,
        totalPlaces,
        hourly,
      };
    });

    return {
      date: targetDate,
      timezone: CLUB_TIMEZONE,
      hours,
      zones,
      devices,
    };
  }
}
