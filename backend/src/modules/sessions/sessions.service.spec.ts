import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BookingsService } from '../bookings/bookings.service';
import { ComputersService } from '../computers/computers.service';
import { PaymentsService } from '../payments/payments.service';
import { TariffsService } from '../tariffs/tariffs.service';
import { UsersService } from '../users/users.service';
import { ZonesService } from '../zones/zones.service';
import { SessionsService } from './sessions.service';

describe('SessionsService Unit Tests (Week 5)', () => {
  let sessionsService: SessionsService;
  let bookingsService: BookingsService;
  let computersService: ComputersService;
  let usersService: UsersService;
  let paymentsService: PaymentsService;

  const adminId = 'admin-uuid-1111-2222-3333-444455556666';
  const player1Id = 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f';
  const player2Id = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsService,
        PaymentsService,
        UsersService,
        ComputersService,
        TariffsService,
        ZonesService,
        BookingsService,
        {
          provide: PrismaService,
          useValue: { isConnected: false },
        },
      ],
    }).compile();

    sessionsService = module.get<SessionsService>(SessionsService);
    bookingsService = module.get<BookingsService>(BookingsService);
    computersService = module.get<ComputersService>(ComputersService);
    usersService = module.get<UsersService>(UsersService);
    paymentsService = module.get<PaymentsService>(PaymentsService);
  });

  it('повинен запускати сесію з броні (check-in) і переводити місце в «зайнято»', async () => {
    const startTime = new Date(Date.now() + 3600 * 1000 * 4).toISOString();
    const booking = await bookingsService.create(
      {
        placeId: 'comp-1',
        tariffId: 'tariff-1',
        startTime,
        durationHours: 2,
      },
      player1Id,
    );

    const checkInRes = await sessionsService.checkInFromBooking(
      { qrCode: booking.qrCode! },
      adminId,
    );

    expect(checkInRes.success).toBe(true);
    expect(checkInRes.sessionId).toBeDefined();
    expect(checkInRes.status).toBe('ACTIVE');

    const place = computersService.memoryPlaces.get('comp-1');
    expect(place?.status).toBe('зайнято');

    // Повторний чек-ін для тієї самої броні заборонений
    await expect(
      sessionsService.checkInFromBooking({ bookingId: booking.id }, adminId),
    ).rejects.toThrow(ConflictException);
  });

  it('повинен заморожувати вартість та час під час паузи і зсувати plannedEndTime при відновленні', async () => {
    const started = await sessionsService.startSession(
      {
        computerId: 'comp-1',
        tariffId: 'tariff-1',
        userId: player1Id,
        customDurationMinutes: 60,
      },
      adminId,
    );

    // Імітуємо, що сесія вже триває 10 хвилин
    const memSession = sessionsService.memorySessions.get(started.sessionId)!;
    const oldStart = new Date(Date.now() - 10 * 60 * 1000);
    const oldPlannedEnd = new Date(oldStart.getTime() + 60 * 60 * 1000);
    memSession.startTime = oldStart;
    memSession.plannedEndTime = oldPlannedEnd;

    const paused = await sessionsService.pauseSession(started.sessionId);
    expect(paused.isPaused).toBe(true);
    expect(paused.status).toBe('PAUSED');
    const costAtPause = paused.currentCost;
    const remainingAtPause = paused.remainingSeconds;

    // Під час паузи вартість та таймер не змінюються
    const myActiveWhilePaused = await sessionsService.findMyActive(player1Id);
    expect(myActiveWhilePaused?.isPaused).toBe(true);
    expect(myActiveWhilePaused?.currentCost).toBe(costAtPause);
    expect(myActiveWhilePaused?.remainingSeconds).toBe(remainingAtPause);

    // Імітуємо 120 секунд паузи
    memSession.pausedAt = new Date(Date.now() - 120 * 1000);
    const resumed = await sessionsService.resumeSession(started.sessionId);
    expect(resumed.isPaused).toBe(false);
    expect(resumed.pausedDurationSec).toBeGreaterThanOrEqual(120);
    expect(resumed.plannedEndTime!.getTime()).toBeGreaterThan(
      oldPlannedEnd.getTime(),
    );
  });

  it('повинен пересаджувати гравця на інше вільне місце без втрати часу', async () => {
    const started = await sessionsService.startSession(
      {
        computerId: 'comp-1',
        tariffId: 'tariff-1',
        userId: player1Id,
      },
      adminId,
    );

    const freeTarget = Array.from(computersService.memoryPlaces.values()).find(
      (p) => p.status === 'вільно' && p.id !== 'comp-1',
    )!;

    const relocated = await sessionsService.relocateSession(started.sessionId, {
      newComputerId: freeTarget.id,
    });

    expect(relocated.oldComputerId).toBe('comp-1');
    expect(relocated.newComputerId).toBe(freeTarget.id);
    expect(computersService.memoryPlaces.get('comp-1')?.status).toBe('вільно');
    expect(computersService.memoryPlaces.get(freeTarget.id)?.status).toBe('зайнято');

    // Спроба пересадити на місце на ремонті (comp-3) повинна дати 409 Conflict
    await expect(
      sessionsService.relocateSession(started.sessionId, {
        newComputerId: 'comp-3',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('повинен продовжувати сесію (extend) та коректно завершувати її достроково зі списанням у balance_ledger', async () => {
    const userBefore = await usersService.findById(player1Id);
    const initialBalance = Number(userBefore!.balance);

    const started = await sessionsService.startSession(
      {
        computerId: 'comp-1',
        tariffId: 'tariff-1', // 60 грн/год = 1 грн/хв
        userId: player1Id,
        customDurationMinutes: 60,
      },
      adminId,
    );

    const memSession = sessionsService.memorySessions.get(started.sessionId)!;
    const prevEnd = memSession.plannedEndTime!.getTime();

    const extended = await sessionsService.extendSession(
      started.sessionId,
      { additionalMinutes: 30 },
      { id: player1Id, role: UserRole.CLIENT },
    );
    expect(extended.plannedEndTime!.getTime()).toBe(prevEnd + 30 * 60 * 1000);

    // Імітуємо 15 хв гри
    memSession.startTime = new Date(Date.now() - 15 * 60 * 1000);

    const stopped = await sessionsService.stopSession(
      started.sessionId,
      { paymentMethod: 'BALANCE' },
      { id: player1Id, role: UserRole.CLIENT },
    );

    expect(stopped.status).toBe('FINISHED');
    expect(stopped.reviewPrompt).toBe(true);
    expect(stopped.totalCost).toBeGreaterThanOrEqual(15);
    expect(computersService.memoryPlaces.get('comp-1')?.status).toBe('вільно');

    const userAfter = await usersService.findById(player1Id);
    expect(Number(userAfter!.balance)).toBeLessThan(initialBalance);

    const ledger = await paymentsService.getMyTransactions(player1Id);
    expect(ledger.some((tx) => tx.type === 'SESSION_CHARGE')).toBe(true);
  });

  it('повинен дозволяти оцінку лише власнику завершеної сесії та блокувати дублікати', async () => {
    const started = await sessionsService.startSession(
      {
        computerId: 'comp-1',
        tariffId: 'tariff-1',
        userId: player1Id,
      },
      adminId,
    );

    // Активну сесію оцінити не можна
    await expect(
      sessionsService.createReview(started.sessionId, player1Id, {
        rating: 5,
      }),
    ).rejects.toThrow(BadRequestException);

    await sessionsService.stopSession(
      started.sessionId,
      { paymentMethod: 'BALANCE' },
      { id: player1Id, role: UserRole.CLIENT },
    );

    // Чужий гравець оцінити не може
    await expect(
      sessionsService.createReview(started.sessionId, player2Id, {
        rating: 4,
      }),
    ).rejects.toThrow(ForbiddenException);

    const review = await sessionsService.createReview(
      started.sessionId,
      player1Id,
      { rating: 5, comment: 'Топ клуб!' },
    );
    expect(review.rating).toBe(5);

    // Повторний відгук заборонений
    await expect(
      sessionsService.createReview(started.sessionId, player1Id, {
        rating: 5,
      }),
    ).rejects.toThrow(ConflictException);
  });
});
