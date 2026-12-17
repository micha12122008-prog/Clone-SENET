import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { PaymentMethod, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { SessionsService } from '../sessions/sessions.service';
import { AdminTopUpDto, TopUpDto, WebhookMockDto } from './dto/payments.dto';

export interface InternalLedgerEntry {
  id: string;
  userId: string;
  username?: string;
  type: 'TOP_UP' | 'SESSION_CHARGE' | 'BOOKING_PREPAY' | 'STORE_PURCHASE' | 'TOURNAMENT_FEE';
  method: PaymentMethod;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  isCashAdmin: boolean;
  sessionId?: string | null;
  createdAt: Date;
}

export interface InternalPayment {
  id: string;
  userId: string;
  amount: number;
  method: PaymentMethod;
  sessionId?: string | null;
  createdAt: Date;
}

export interface ReceiptData {
  receiptNumber: string;
  clubName: string;
  clubAddress: string;
  sessionId: string;
  stationName: string;
  zoneName: string;
  tariffName: string;
  clientUsername: string;
  startTime: string;
  actualEndTime: string;
  activeDurationMinutes: number;
  pausedDurationMinutes: number;
  paymentMethod: PaymentMethod;
  paymentMethodLabel: string;
  prepaidAmount: number;
  totalCost: number;
  amountCharged: number;
  issuedAt: string;
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.CASH]: 'готівка',
  [PaymentMethod.CARD]: 'картка',
  [PaymentMethod.BALANCE]: 'баланс',
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  public readonly memoryLedger = new Map<string, InternalLedgerEntry>();
  public readonly memoryPayments = new Map<string, InternalPayment>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => SessionsService))
    private readonly sessionsService: SessionsService,
  ) {
    this.initDefaultLedger();
  }

  private initDefaultLedger() {
    const seedEntry: InternalLedgerEntry = {
      id: 'tx-seed-1',
      userId: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
      username: 's1mple_pro',
      type: 'TOP_UP',
      method: PaymentMethod.CASH,
      amount: 450.0,
      balanceBefore: 0.0,
      balanceAfter: 450.0,
      description: 'Початкове поповнення балансу через касу',
      isCashAdmin: true,
      createdAt: new Date('2026-10-24T18:00:00.000Z'),
    };
    this.memoryLedger.set(seedEntry.id, seedEntry);
  }

  /**
   * Навчальне поповнення балансу клієнтом (без реального платіжного шлюзу).
   * Записує операцію у payments та balance_ledger (isCashAdmin = false).
   */
  async clientTopUp(userId: string, dto: TopUpDto) {
    const method = dto.method === 'CASH' ? PaymentMethod.CASH : PaymentMethod.CARD;
    const description =
      dto.description?.trim() ||
      `Навчальне поповнення балансу (${PAYMENT_METHOD_LABELS[method]})`;

    const result = await this.applyTopUp({
      userId,
      amount: dto.amount,
      method,
      isCashAdmin: false,
      description,
    });

    return {
      paymentId: result.paymentId,
      ledgerId: result.ledgerId,
      userId,
      amount: dto.amount,
      balanceBefore: result.balanceBefore,
      balanceAfter: result.balanceAfter,
      newBalance: result.balanceAfter,
      method,
      methodLabel: PAYMENT_METHOD_LABELS[method],
      isCashAdmin: false,
      status: 'COMPLETED',
      message: `Баланс успішно поповнено на ${dto.amount} грн`,
    };
  }

  /**
   * Сумісний mock-ендпоінт для підтвердження навчального поповнення
   */
  async webhookMock(dto: WebhookMockDto) {
    const isSuccess = dto.status === 'SUCCESS';
    return {
      paymentId: dto.paymentId,
      status: isSuccess ? 'OK' : 'FAILED',
      processed: isSuccess,
      message: isSuccess
        ? 'Навчальне поповнення підтверджено'
        : 'Навчальне поповнення відхилено',
    };
  }

  /**
   * Поповнення балансу клієнта адміністратором через касу клубу (готівка або позначка «картка»).
   * Пише в той самий balance_ledger з isCashAdmin = true.
   */
  async adminTopUp(dto: AdminTopUpDto) {
    const method = dto.method === 'CARD' ? PaymentMethod.CARD : PaymentMethod.CASH;
    const description =
      dto.description?.trim() ||
      `Поповнення через касу клубу (${PAYMENT_METHOD_LABELS[method]})`;

    const result = await this.applyTopUp({
      userId: dto.userId,
      amount: dto.amount,
      method,
      isCashAdmin: true,
      description,
    });

    return {
      paymentId: result.paymentId,
      ledgerId: result.ledgerId,
      userId: dto.userId,
      addedAmount: dto.amount,
      balanceBefore: result.balanceBefore,
      balanceAfter: result.balanceAfter,
      newBalance: result.balanceAfter,
      method,
      methodLabel: PAYMENT_METHOD_LABELS[method],
      isCashAdmin: true,
      message: `Баланс успішно поповнено на ${dto.amount} грн через касу клубу (${PAYMENT_METHOD_LABELS[method]})`,
    };
  }

  /**
   * Повний журнал фінансових операцій (balance_ledger) для адміністратора
   */
  async getTransactions(query?: {
    userId?: string;
    isCashAdmin?: string | boolean;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 50));

    let filterCashAdmin: boolean | undefined;
    if (query?.isCashAdmin === true || query?.isCashAdmin === 'true') {
      filterCashAdmin = true;
    } else if (query?.isCashAdmin === false || query?.isCashAdmin === 'false') {
      filterCashAdmin = false;
    }

    if (this.prisma.isConnected) {
      const where: any = {};
      if (query?.userId) where.userId = query.userId;
      if (filterCashAdmin !== undefined) where.isCashAdmin = filterCashAdmin;

      const [items, total] = await Promise.all([
        this.prisma.balanceLedger.findMany({
          where,
          include: {
            user: {
              select: { id: true, username: true, email: true, phone: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.balanceLedger.count({ where }),
      ]);

      return {
        items: items.map((entry) => ({
          id: entry.id,
          userId: entry.userId,
          username: entry.user?.username || null,
          type:
            Number(entry.amount) >= 0
              ? 'TOP_UP'
              : entry.description.toLowerCase().includes('бар') ||
                  entry.description.toLowerCase().includes('замовлен')
                ? 'STORE_PURCHASE'
                : entry.description.toLowerCase().includes('турнір')
                  ? 'TOURNAMENT_FEE'
                  : 'SESSION_CHARGE',
          amount: Number(entry.amount),
          balanceBefore: Number(entry.balanceBefore),
          balanceAfter: Number(entry.balanceAfter),
          description: entry.description,
          isCashAdmin: entry.isCashAdmin,
          createdAt: entry.createdAt,
        })),
        total,
        page,
        limit,
      };
    }

    let items = Array.from(this.memoryLedger.values());
    if (query?.userId) {
      items = items.filter((i) => i.userId === query.userId);
    }
    if (filterCashAdmin !== undefined) {
      items = items.filter((i) => i.isCashAdmin === filterCashAdmin);
    }

    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const total = items.length;
    const paginated = items.slice((page - 1) * limit, page * limit);

    return {
      items: paginated,
      total,
      page,
      limit,
    };
  }

  /**
   * Власна історія транзакцій клієнта з balance_ledger
   */
  async getMyTransactions(userId: string) {
    if (this.prisma.isConnected) {
      const entries = await this.prisma.balanceLedger.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      return entries.map((entry) => ({
        id: entry.id,
        type:
          Number(entry.amount) >= 0
            ? 'TOP_UP'
            : entry.description.toLowerCase().includes('бар') ||
                entry.description.toLowerCase().includes('замовлен')
              ? 'STORE_PURCHASE'
              : entry.description.toLowerCase().includes('турнір')
                ? 'TOURNAMENT_FEE'
                : 'SESSION_CHARGE',
        amount: Number(entry.amount),
        balanceBefore: Number(entry.balanceBefore),
        balanceAfter: Number(entry.balanceAfter),
        description: entry.description,
        isCashAdmin: entry.isCashAdmin,
        createdAt: entry.createdAt,
      }));
    }

    return Array.from(this.memoryLedger.values())
      .filter((i) => i.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Запис списання в in-memory сховище (викликається із SessionsService лише коли !prisma.isConnected)
   */
  recordInMemorySessionPayment(params: {
    userId: string | null;
    username?: string;
    amountCharged: number;
    balanceBefore: number;
    balanceAfter: number;
    method: PaymentMethod;
    description: string;
    sessionId: string;
  }) {
    if (this.prisma.isConnected) {
      return;
    }

    const now = new Date();
    const paymentId = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    if (params.userId && params.amountCharged > 0) {
      this.memoryPayments.set(paymentId, {
        id: paymentId,
        userId: params.userId,
        amount: params.amountCharged,
        method: params.method,
        sessionId: params.sessionId,
        createdAt: now,
      });

      const ledgerId = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      this.memoryLedger.set(ledgerId, {
        id: ledgerId,
        userId: params.userId,
        username: params.username,
        type: 'SESSION_CHARGE',
        method: params.method,
        amount: -Math.abs(params.amountCharged),
        balanceBefore: params.balanceBefore,
        balanceAfter: params.balanceAfter,
        description: params.description,
        isCashAdmin: params.method !== PaymentMethod.BALANCE,
        sessionId: params.sessionId,
        createdAt: now,
      });
    }
  }

  /**
   * Запис списання за замовлення в барі у in-memory сховище (коли !prisma.isConnected)
   */
  recordInMemoryOrderPayment(params: {
    userId: string;
    username?: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    method: PaymentMethod;
    description: string;
    sessionId?: string | null;
  }) {
    if (this.prisma.isConnected || params.amount <= 0) {
      return;
    }

    const now = new Date();
    const paymentId = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.memoryPayments.set(paymentId, {
      id: paymentId,
      userId: params.userId,
      amount: params.amount,
      method: params.method,
      sessionId: params.sessionId || null,
      createdAt: now,
    });

    if (params.method === PaymentMethod.BALANCE) {
      const ledgerId = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      this.memoryLedger.set(ledgerId, {
        id: ledgerId,
        userId: params.userId,
        username: params.username,
        type: 'STORE_PURCHASE',
        method: params.method,
        amount: -Math.abs(params.amount),
        balanceBefore: params.balanceBefore,
        balanceAfter: params.balanceAfter,
        description: params.description,
        isCashAdmin: false,
        sessionId: params.sessionId || null,
        createdAt: now,
      });
    }
  }

  /**
   * Запис списання вступного внеску за турнір у in-memory сховище (коли !prisma.isConnected)
   */
  recordInMemoryTournamentFee(params: {
    userId: string;
    username?: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    description: string;
  }) {
    if (this.prisma.isConnected || params.amount <= 0) {
      return;
    }

    const now = new Date();
    const paymentId = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.memoryPayments.set(paymentId, {
      id: paymentId,
      userId: params.userId,
      amount: params.amount,
      method: PaymentMethod.BALANCE,
      createdAt: now,
    });

    const ledgerId = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.memoryLedger.set(ledgerId, {
      id: ledgerId,
      userId: params.userId,
      username: params.username,
      type: 'TOURNAMENT_FEE',
      method: PaymentMethod.BALANCE,
      amount: -Math.abs(params.amount),
      balanceBefore: params.balanceBefore,
      balanceAfter: params.balanceAfter,
      description: params.description,
      isCashAdmin: false,
      createdAt: now,
    });
  }

  /**
   * Формування даних чека (JSON для друку з браузера)
   */
  async getReceipt(
    sessionId: string,
    currentUser: { id: string; role: UserRole },
  ): Promise<ReceiptData> {
    const sessionDetails = await this.sessionsService.getSessionForReceipt(sessionId);

    if (
      currentUser.role !== UserRole.ADMIN &&
      sessionDetails.userId !== currentUser.id
    ) {
      throw new ForbiddenException('Немає доступу до чека іншого користувача');
    }

    if (sessionDetails.isActive) {
      throw new BadRequestException('Чек формується після завершення сесії');
    }

    let clubName = 'Obsidian PC CLUB';
    let clubAddress = 'м. Київ, вул. Вадима Гетьмана, 1-Б';

    if (this.prisma.isConnected) {
      const settings = await this.prisma.clubSettings.findFirst();
      if (settings) {
        clubName = settings.clubName;
        clubAddress = settings.address;
      }
    }

    const paymentMethod = sessionDetails.paymentMethod || PaymentMethod.BALANCE;

    return {
      receiptNumber: `CHK-${sessionDetails.id.slice(0, 8).toUpperCase()}`,
      clubName,
      clubAddress,
      sessionId: sessionDetails.id,
      stationName: sessionDetails.stationName,
      zoneName: sessionDetails.zoneName,
      tariffName: sessionDetails.tariffName,
      clientUsername: sessionDetails.clientUsername || 'Гість',
      startTime: sessionDetails.startTime.toISOString(),
      actualEndTime: (sessionDetails.actualEndTime || new Date()).toISOString(),
      activeDurationMinutes: sessionDetails.activeDurationMinutes,
      pausedDurationMinutes: sessionDetails.pausedDurationMinutes,
      paymentMethod,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[paymentMethod],
      prepaidAmount: sessionDetails.prepaidAmount,
      totalCost: sessionDetails.totalCost,
      amountCharged: sessionDetails.amountCharged,
      issuedAt: (sessionDetails.actualEndTime || new Date()).toISOString(),
    };
  }

  /**
   * Формування чека у форматі CSV (UTF-8 з BOM для коректного відкриття в Excel)
   */
  async getReceiptCsv(
    sessionId: string,
    currentUser: { id: string; role: UserRole },
  ): Promise<{ filename: string; content: string }> {
    const receipt = await this.getReceipt(sessionId, currentUser);

    const escapeCsv = (val: string | number): string => {
      const str = String(val ?? '');
      if (str.includes(';') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Номер чеку',
      'Клуб',
      'Адреса',
      'Станція',
      'Зона',
      'Тариф',
      'Клієнт',
      'Початок',
      'Завершення',
      'Активний час (хв)',
      'Пауза (хв)',
      'Спосіб оплати',
      'Передоплата (грн)',
      'Загальна вартість (грн)',
      'Списано (грн)',
    ];

    const row = [
      receipt.receiptNumber,
      receipt.clubName,
      receipt.clubAddress,
      receipt.stationName,
      receipt.zoneName,
      receipt.tariffName,
      receipt.clientUsername,
      receipt.startTime,
      receipt.actualEndTime,
      receipt.activeDurationMinutes,
      receipt.pausedDurationMinutes,
      receipt.paymentMethodLabel,
      receipt.prepaidAmount.toFixed(2),
      receipt.totalCost.toFixed(2),
      receipt.amountCharged.toFixed(2),
    ];

    const csvBody = [
      headers.map(escapeCsv).join(';'),
      row.map(escapeCsv).join(';'),
    ].join('\r\n');

    return {
      filename: `receipt-${receipt.receiptNumber}.csv`,
      content: `\uFEFF${csvBody}`,
    };
  }

  private async applyTopUp(params: {
    userId: string;
    amount: number;
    method: PaymentMethod;
    isCashAdmin: boolean;
    description: string;
  }) {
    const roundedAmount = Number(Number(params.amount).toFixed(2));
    if (roundedAmount <= 0 || Number.isNaN(roundedAmount)) {
      throw new BadRequestException('Сума поповнення повинна бути більшою за 0');
    }

    if (this.prisma.isConnected) {
      return this.prisma.$transaction(async (tx) => {
        const lockedUsers = await tx.$queryRaw<
          Array<{ id: string; balance: unknown; username: string }>
        >`SELECT id, balance, username FROM users WHERE id = ${params.userId} FOR UPDATE`;

        if (!lockedUsers || lockedUsers.length === 0) {
          throw new NotFoundException(`Користувача ${params.userId} не знайдено`);
        }

        const balanceBefore = Number(lockedUsers[0].balance);
        const balanceAfter = Number((balanceBefore + roundedAmount).toFixed(2));

        await tx.user.update({
          where: { id: params.userId },
          data: { balance: balanceAfter },
        });

        const payment = await tx.payment.create({
          data: {
            userId: params.userId,
            amount: roundedAmount,
            method: params.method,
          },
        });

        const ledger = await tx.balanceLedger.create({
          data: {
            userId: params.userId,
            amount: roundedAmount,
            balanceBefore,
            balanceAfter,
            description: params.description,
            isCashAdmin: params.isCashAdmin,
          },
        });

        return {
          paymentId: payment.id,
          ledgerId: ledger.id,
          balanceBefore,
          balanceAfter,
        };
      });
    }

    const user = await this.usersService.findById(params.userId);
    if (!user) {
      throw new NotFoundException(`Користувача ${params.userId} не знайдено`);
    }

    const balanceBefore = Number(user.balance);
    const balanceAfter = Number((balanceBefore + roundedAmount).toFixed(2));
    user.balance = balanceAfter;
    user.updatedAt = new Date();

    const now = new Date();
    const paymentId = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.memoryPayments.set(paymentId, {
      id: paymentId,
      userId: params.userId,
      amount: roundedAmount,
      method: params.method,
      createdAt: now,
    });

    const ledgerId = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.memoryLedger.set(ledgerId, {
      id: ledgerId,
      userId: params.userId,
      username: user.username,
      type: 'TOP_UP',
      method: params.method,
      amount: roundedAmount,
      balanceBefore,
      balanceAfter,
      description: params.description,
      isCashAdmin: params.isCashAdmin,
      createdAt: now,
    });

    return {
      paymentId,
      ledgerId,
      balanceBefore,
      balanceAfter,
    };
  }
}
