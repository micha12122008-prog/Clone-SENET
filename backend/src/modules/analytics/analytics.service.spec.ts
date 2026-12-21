import { BadRequestException } from '@nestjs/common';
import { DeviceType, OrderStatus, PaymentMethod, PlaceStatus } from '@prisma/client';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService (in-memory fallback)', () => {
  let service: AnalyticsService;
  let now: Date;
  let todayKyiv: string;

  const mockZones = new Map<string, any>();
  const mockPlaces = new Map<string, any>();
  const mockTariffs = new Map<string, any>();
  const mockBookings = new Map<string, any>();
  const mockSessions = new Map<string, any>();
  const mockOrders = new Map<string, any>();
  const mockRepairs = new Map<string, any>();
  const mockLedger = new Map<string, any>();
  const mockNotifications = new Map<string, any>();

  beforeEach(() => {
    now = new Date();
    todayKyiv = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Kyiv',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);

    mockZones.clear();
    mockPlaces.clear();
    mockTariffs.clear();
    mockBookings.clear();
    mockSessions.clear();
    mockOrders.clear();
    mockRepairs.clear();
    mockLedger.clear();
    mockNotifications.clear();

    mockZones.set('z-std', {
      id: 'z-std',
      name: 'Standard Zone',
      deviceType: DeviceType.PC,
      colorHex: '#3B82F6',
    });
    mockZones.set('z-vip', {
      id: 'z-vip',
      name: 'VIP Zone',
      deviceType: DeviceType.PC,
      colorHex: '#8B5CF6',
    });

    mockPlaces.set('p-1', {
      id: 'p-1',
      number: 1,
      name: 'PC-01',
      zoneId: 'z-std',
      status: 'вільно',
    });
    mockPlaces.set('p-2', {
      id: 'p-2',
      number: 2,
      name: 'PC-02',
      zoneId: 'z-std',
      status: 'зайнято',
    });
    mockPlaces.set('p-3', {
      id: 'p-3',
      number: 3,
      name: 'PC-03',
      zoneId: 'z-std',
      status: 'ремонт',
    });
    mockPlaces.set('p-4', {
      id: 'p-4',
      number: 4,
      name: 'VIP-01',
      zoneId: 'z-vip',
      status: 'бронь',
    });

    mockTariffs.set('t-std', {
      id: 't-std',
      name: '1 Година Standard',
      type: 'HOURLY',
      zoneId: 'z-std',
      price: 60,
      durationMinutes: 60,
    });
    mockTariffs.set('t-vip', {
      id: 't-vip',
      name: '1 Година VIP',
      type: 'HOURLY',
      zoneId: 'z-vip',
      price: 110,
      durationMinutes: 60,
    });

    const twoHoursAgo = new Date(now.getTime() - 2 * 3600 * 1000);
    const oneHourAgo = new Date(now.getTime() - 1 * 3600 * 1000);

    // Completed session today (120 UAH)
    mockSessions.set('s-done', {
      id: 's-done',
      userId: 'u-1',
      placeId: 'p-1',
      tariffId: 't-std',
      bookingId: null,
      startTime: twoHoursAgo,
      actualEndTime: oneHourAgo,
      plannedEndTime: oneHourAgo,
      isActive: false,
      isPaused: false,
      totalCost: 120,
    });

    // Active paused session
    mockSessions.set('s-active', {
      id: 's-active',
      userId: 'u-2',
      placeId: 'p-2',
      tariffId: 't-std',
      bookingId: null,
      startTime: new Date(now.getTime() - 30 * 60 * 1000),
      actualEndTime: null,
      plannedEndTime: new Date(now.getTime() + 60 * 60 * 1000),
      isActive: true,
      isPaused: true,
      totalCost: 0,
    });

    // Future booking today (or within day)
    mockBookings.set('b-1', {
      id: 'b-1',
      userId: 'u-1',
      placeId: 'p-4',
      tariffId: 't-vip',
      startTime: new Date(now.getTime() + 30 * 60 * 1000),
      endTime: new Date(now.getTime() + 150 * 60 * 1000),
      prepaidAmount: 110,
      status: 'CONFIRMED',
      createdAt: now,
    });

    // Bar order today (105 UAH)
    mockOrders.set('o-1', {
      id: 'o-1',
      totalAmount: 105,
      status: OrderStatus.issued,
      createdAt: now,
      items: [
        {
          menuItemId: 'm-1',
          name: 'Monster Energy',
          category: 'Енергетики',
          quantity: 1,
          unitPrice: 65,
          subtotal: 65,
        },
        {
          menuItemId: 'm-2',
          name: 'Coca-Cola',
          category: 'Газовані напої',
          quantity: 1,
          unitPrice: 40,
          subtotal: 40,
        },
      ],
    });

    // Top-up today (must NOT be double-counted into totalRevenue)
    mockLedger.set('l-1', {
      id: 'l-1',
      userId: 'u-1',
      type: 'TOP_UP',
      method: PaymentMethod.CASH,
      amount: 500,
      createdAt: now,
    });

    mockRepairs.set('r-1', {
      id: 'r-1',
      placeId: 'p-3',
      description: 'GPU repair',
      startedAt: new Date(now.getTime() - 24 * 3600 * 1000),
      finishedAt: null,
    });

    mockNotifications.set('n-1', {
      id: 'n-1',
      userId: 'u-1',
      type: 'INFO',
      title: 'Test',
      message: 'Unread message',
      isRead: false,
      createdAt: now,
    });

    service = new AnalyticsService(
      { isConnected: false } as any,
      { memoryZones: mockZones } as any,
      { memoryPlaces: mockPlaces, memoryRepairs: mockRepairs } as any,
      { memoryTariffs: mockTariffs } as any,
      { memoryBookings: mockBookings } as any,
      { memorySessions: mockSessions } as any,
      { memoryOrders: mockOrders } as any,
      { memoryLedger: mockLedger } as any,
      { memoryNotifications: mockNotifications } as any,
    );
  });

  it('computes dashboard-summary for current calendar day without double counting top-ups', async () => {
    const summary = await service.getDashboardSummary();

    expect(summary.shift.date).toBe(todayKyiv);
    expect(summary.shift.timezone).toBe('Europe/Kyiv');
    expect(summary.computers).toEqual({
      total: 4,
      free: 1,
      busy: 1,
      booked: 1,
      maintenance: 1,
      offline: 0,
    });
    expect(summary.activeSessions.count).toBe(1);
    expect(summary.activeSessions.pausedCount).toBe(1);
    // 2 occupied (busy + booked) out of 3 operational (total 4 - 1 maintenance) = 66.67%
    expect(summary.workload.operationalPlaces).toBe(3);
    expect(summary.workload.currentPercent).toBe(66.67);

    // Revenue = 120 (session) + 105 (bar) = 225, NOT + 500 (top-up) or + 110 (booking prepay)
    expect(summary.shiftRevenue.sessionsAmount).toBe(120);
    expect(summary.shiftRevenue.barAmount).toBe(105);
    expect(summary.shiftRevenue.amount).toBe(225);
    expect(summary.shiftRevenue.topUpsAmount).toBe(500);
    expect(summary.shiftRevenue.bookingsPrepaidAmount).toBe(110);
    expect(summary.notifications.unreadCount).toBe(1);
  });

  it('returns revenue buckets for day, week, month, year and custom', async () => {
    const day = await service.getRevenue({ period: 'day' });
    expect(day.groupBy).toBe('hour');
    expect(day.chartData).toHaveLength(24);
    expect(day.totalRevenue).toBe(225);

    const week = await service.getRevenue({ period: 'week' });
    expect(week.groupBy).toBe('day');
    expect(week.chartData).toHaveLength(7);

    const month = await service.getRevenue({ period: 'month' });
    expect(month.groupBy).toBe('day');
    expect(month.chartData).toHaveLength(30);

    const year = await service.getRevenue({ period: 'year' });
    expect(year.groupBy).toBe('month');
    expect(year.chartData).toHaveLength(12);

    const custom = await service.getRevenue({
      period: 'custom',
      from: todayKyiv,
      to: todayKyiv,
    });
    expect(custom.totalRevenue).toBe(225);
    expect(custom.status).toBe('ok');
  });

  it('rejects invalid custom revenue range', async () => {
    await expect(
      service.getRevenue({ period: 'custom' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.getRevenue({
        period: 'custom',
        from: '2026-12-20',
        to: '2026-12-10',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns utilization by zone and peak hours', async () => {
    const util = await service.getUtilization({ period: 'week' });

    expect(util.operationalPlaces).toBe(3);
    expect(util.byZone).toHaveLength(2);
    expect(util.hourlyBreakdown).toHaveLength(24);
    expect(util.peakHours.length).toBeGreaterThan(0);
    expect(util.status).toBe('ok');
  });

  it('returns popular tariffs and bar sales by category', async () => {
    const popular = await service.getPopular({ period: 'month', limit: 5 });

    expect(popular.topTariffs[0].tariffId).toBe('t-std');
    expect(popular.topTariffs[0].sessionsCount).toBe(2);
    expect(popular.topProducts).toHaveLength(2);
    expect(popular.barSalesByCategory).toHaveLength(2);
    expect(popular.totals.totalDrinksSold).toBe(2);
    expect(popular.totals.barRevenue).toBe(105);
  });

  it('builds hourly schedule with maintenance, busy, booked and free states', async () => {
    const schedule = await service.getSchedule({ date: todayKyiv });

    expect(schedule.hours).toHaveLength(24);
    expect(schedule.zones).toHaveLength(2);
    expect(schedule.devices).toHaveLength(4);

    const repairPlace = schedule.devices.find((d) => d.placeId === 'p-3')!;
    expect(repairPlace.hourly.every((h) => h.state === 'maintenance')).toBe(true);

    const filtered = await service.getSchedule({
      date: todayKyiv,
      zoneId: 'z-vip',
    });
    expect(filtered.zones).toHaveLength(1);
    expect(filtered.devices).toHaveLength(1);
    expect(filtered.devices[0].status).toBe(PlaceStatus.BOOKED);
  });
});
