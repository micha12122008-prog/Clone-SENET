import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethod, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BookingsService } from '../bookings/bookings.service';
import { ComputersService } from '../computers/computers.service';
import { SessionsService } from '../sessions/sessions.service';
import { TariffsService } from '../tariffs/tariffs.service';
import { UsersService } from '../users/users.service';
import { ZonesService } from '../zones/zones.service';
import { PaymentsService } from './payments.service';

describe('PaymentsService Unit Tests (Week 5)', () => {
  let paymentsService: PaymentsService;
  let sessionsService: SessionsService;
  let usersService: UsersService;

  const player1Id = 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f';
  const player2Id = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        SessionsService,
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

    paymentsService = module.get<PaymentsService>(PaymentsService);
    sessionsService = module.get<SessionsService>(SessionsService);
    usersService = module.get<UsersService>(UsersService);
  });

  it('повинен успішно ініціалізуватися', () => {
    expect(paymentsService).toBeDefined();
    expect(paymentsService.memoryLedger.size).toBeGreaterThanOrEqual(1);
  });

  describe('1. Єдиний balance_ledger для клієнтського та адмінського поповнення', () => {
    it('повинен зараховувати навчальне поповнення клієнта (isCashAdmin = false) та поповнення адміна (isCashAdmin = true) в один журнал', async () => {
      const userBefore = await usersService.findById(player1Id);
      const startBalance = Number(userBefore!.balance);

      const clientRes = await paymentsService.clientTopUp(player1Id, {
        amount: 100,
        method: 'CARD',
      });
      expect(clientRes.newBalance).toBe(startBalance + 100);
      expect(clientRes.isCashAdmin).toBe(false);
      expect(clientRes.methodLabel).toBe('картка');

      const adminRes = await paymentsService.adminTopUp({
        userId: player1Id,
        amount: 250,
        method: 'CASH',
      });
      expect(adminRes.newBalance).toBe(startBalance + 350);
      expect(adminRes.isCashAdmin).toBe(true);
      expect(adminRes.methodLabel).toBe('готівка');

      const allTx = await paymentsService.getTransactions({ userId: player1Id });
      expect(allTx.items.some((t) => t.id === clientRes.ledgerId && t.isCashAdmin === false)).toBe(true);
      expect(allTx.items.some((t) => t.id === adminRes.ledgerId && t.isCashAdmin === true)).toBe(true);

      const myTx = await paymentsService.getMyTransactions(player1Id);
      expect(myTx.some((t) => t.id === clientRes.ledgerId)).toBe(true);
      expect(myTx.some((t) => t.id === adminRes.ledgerId)).toBe(true);
    });

    it('повинен кидати NotFoundException для неіснуючого користувача', async () => {
      await expect(
        paymentsService.adminTopUp({
          userId: 'non-existent-user',
          amount: 100,
          method: 'CASH',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('2. Чек (JSON та CSV)', () => {
    it('повинен формувати чек JSON і CSV після завершення сесії з українською позначкою способу оплати', async () => {
      const started = await sessionsService.startSession(
        {
          computerId: 'comp-1',
          tariffId: 'tariff-1',
          userId: player1Id,
          customDurationMinutes: 60,
        },
        'admin-uuid-1111-2222-3333-444455556666',
      );

      // Поки сесія активна — чек ще не формується
      await expect(
        paymentsService.getReceipt(started.sessionId, {
          id: player1Id,
          role: UserRole.CLIENT,
        }),
      ).rejects.toThrow(BadRequestException);

      await sessionsService.stopSession(
        started.sessionId,
        { paymentMethod: 'CARD' },
        { id: player1Id, role: UserRole.CLIENT },
      );

      const receipt = await paymentsService.getReceipt(started.sessionId, {
        id: player1Id,
        role: UserRole.CLIENT,
      });

      expect(receipt.sessionId).toBe(started.sessionId);
      expect(receipt.paymentMethod).toBe(PaymentMethod.CARD);
      expect(receipt.paymentMethodLabel).toBe('картка');
      expect(receipt.receiptNumber).toMatch(/^CHK-/);

      const csv = await paymentsService.getReceiptCsv(started.sessionId, {
        id: player1Id,
        role: UserRole.CLIENT,
      });
      expect(csv.filename).toContain('.csv');
      expect(csv.content.startsWith('\uFEFF')).toBe(true);
      expect(csv.content).toContain('Номер чеку;Клуб');
      expect(csv.content).toContain('картка');
    });

    it('повинен забороняти іншому клієнту перегляд чужого чека', async () => {
      const started = await sessionsService.startSession(
        {
          computerId: 'comp-1',
          tariffId: 'tariff-1',
          userId: player1Id,
        },
        'admin-uuid-1111-2222-3333-444455556666',
      );
      await sessionsService.stopSession(
        started.sessionId,
        { paymentMethod: 'BALANCE' },
        { id: player1Id, role: UserRole.CLIENT },
      );

      await expect(
        paymentsService.getReceipt(started.sessionId, {
          id: player2Id,
          role: UserRole.CLIENT,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
