import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderStatus, PaymentMethod, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { BookingsService } from '../bookings/bookings.service';
import { ComputersService } from '../computers/computers.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { SessionsService } from '../sessions/sessions.service';
import { TariffsService } from '../tariffs/tariffs.service';
import { UsersService } from '../users/users.service';
import { ZonesService } from '../zones/zones.service';
import { MENU_CATEGORIES } from './dto/store.dto';
import { StoreService } from './store.service';

describe('StoreService Unit Tests (Week 6)', () => {
  let storeService: StoreService;
  let sessionsService: SessionsService;
  let usersService: UsersService;
  let paymentsService: PaymentsService;
  let notificationsService: NotificationsService;

  const adminId = 'admin-uuid-1111-2222-3333-444455556666';
  const player1Id = 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StoreService,
        SessionsService,
        PaymentsService,
        UsersService,
        ComputersService,
        TariffsService,
        ZonesService,
        BookingsService,
        NotificationsService,
        {
          provide: PrismaService,
          useValue: { isConnected: false },
        },
      ],
    }).compile();

    storeService = module.get<StoreService>(StoreService);
    sessionsService = module.get<SessionsService>(SessionsService);
    usersService = module.get<UsersService>(UsersService);
    paymentsService = module.get<PaymentsService>(PaymentsService);
    notificationsService = module.get<NotificationsService>(NotificationsService);
  });

  it('повинен містити всі 7 категорій ТЗ, позицію «Димочок» та статичний рядок акції', async () => {
    const menu = await storeService.getMenuWithPromo();
    expect(menu.promo).toBeTruthy();
    expect(menu.categories).toEqual([...MENU_CATEGORIES]);

    const categoriesInItems = new Set(menu.items.map((i) => i.category));
    for (const cat of MENU_CATEGORIES) {
      expect(categoriesInItems.has(cat)).toBe(true);
    }

    const dymochok = menu.items.find((i) => i.name === 'Димочок');
    expect(dymochok).toBeDefined();
    expect(dymochok?.isAvailable).toBe(true);
  });

  it('повинен підтримувати CRUD меню та деактивувати позицію замість видалення, якщо є замовлення', async () => {
    const created = await storeService.createMenuItem({
      name: 'Матча лате',
      category: 'Чай',
      price: 85,
    });
    expect(created.id).toBeDefined();
    expect(created.category).toBe('Чай');

    const updated = await storeService.updateMenuItem(created.id, {
      price: 90,
      isAvailable: true,
    });
    expect(updated.price).toBe(90);

    // Створюємо активну сесію та замовляємо нову позицію
    await sessionsService.startSession(
      { computerId: 'comp-1', tariffId: 'tariff-1', userId: player1Id },
      adminId,
    );
    await storeService.createOrder(
      {
        items: [{ menuItemId: created.id, quantity: 1 }],
        paymentType: PaymentMethod.CASH,
      },
      { id: player1Id, role: UserRole.CLIENT },
    );

    const softDelete = await storeService.deleteMenuItem(created.id);
    expect(softDelete.deactivated).toBe(true);
    expect(softDelete.isAvailable).toBe(false);

    // Позицію без замовлень видаляє повністю
    const temp = await storeService.createMenuItem({
      name: 'Тимчасовий десерт',
      category: 'Десерти',
      price: 55,
    });
    const hardDelete = await storeService.deleteMenuItem(temp.id);
    expect(hardDelete.deleted).toBe(true);
  });

  it('повинен забороняти замовлення поза активною сесією', async () => {
    await expect(
      storeService.createOrder(
        {
          items: [{ menuItemId: 'menu-dymochok', quantity: 1 }],
          paymentType: PaymentMethod.BALANCE,
        },
        { id: player1Id, role: UserRole.CLIENT },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('повинен автоматично підставляти місце/зал із активної сесії, списувати баланс і писати в balance_ledger', async () => {
    const session = await sessionsService.startSession(
      { computerId: 'comp-1', tariffId: 'tariff-1', userId: player1Id },
      adminId,
    );

    const userBefore = await usersService.findById(player1Id);
    const balanceBefore = Number(userBefore!.balance);

    const order = await storeService.createOrder(
      {
        items: [
          { menuItemId: 'menu-dymochok', quantity: 1 }, // 95 грн
          { menuItemId: 'menu-soda-1', quantity: 1 }, // 40 грн
        ],
        paymentType: PaymentMethod.BALANCE,
      },
      { id: player1Id, role: UserRole.CLIENT },
    );

    expect(order.sessionId).toBe(session.sessionId);
    expect(order.placeNumber).toBe(1);
    expect(order.placeName).toBe('PC-01');
    expect(order.zoneName).toBe('Standard Zone');
    expect(order.status).toBe(OrderStatus.new);
    expect(order.totalAmount).toBe(135);
    expect(order.newBalance).toBe(balanceBefore - 135);

    const ledger = await paymentsService.getMyTransactions(player1Id);
    expect(
      ledger.some(
        (tx) =>
          tx.amount === -135 &&
          tx.description.includes('Замовлення в барі') &&
          tx.description.includes('PC-01'),
      ),
    ).toBe(true);
  });

  it('повинен відхиляти замовлення з балансу, якщо коштів недостатньо', async () => {
    await sessionsService.startSession(
      { computerId: 'comp-1', tariffId: 'tariff-1', userId: player1Id },
      adminId,
    );

    await expect(
      storeService.createOrder(
        {
          items: [{ menuItemId: 'menu-fastfood-2', quantity: 10 }], // 1650 грн > 450 грн
          paymentType: PaymentMethod.BALANCE,
        },
        { id: player1Id, role: UserRole.CLIENT },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('повинен проводити замовлення по статусах new -> preparing -> issued та сповіщати клієнта', async () => {
    await sessionsService.startSession(
      { computerId: 'comp-1', tariffId: 'tariff-1', userId: player1Id },
      adminId,
    );

    const created = await storeService.createOrder(
      {
        items: [{ menuItemId: 'menu-coffee-1', quantity: 1 }],
        paymentType: PaymentMethod.CARD,
      },
      { id: player1Id, role: UserRole.CLIENT },
    );

    const prep = await storeService.updateOrderStatus(created.id, {
      status: OrderStatus.preparing,
    });
    expect(prep.status).toBe(OrderStatus.preparing);
    expect(prep.statusLabel).toBe('готується');

    await expect(
      storeService.updateOrderStatus(created.id, {
        status: OrderStatus.preparing,
      }),
    ).rejects.toThrow(ConflictException);

    const issued = await storeService.updateOrderStatus(created.id, {
      status: OrderStatus.issued,
    });
    expect(issued.status).toBe(OrderStatus.issued);
    expect(issued.statusLabel).toBe('видано');

    await expect(
      storeService.updateOrderStatus(created.id, {
        status: OrderStatus.new,
      }),
    ).rejects.toThrow(BadRequestException);

    const myOrders = await storeService.getMyOrders(player1Id);
    expect(myOrders[0].status).toBe(OrderStatus.issued);

    const clientNotifs = await notificationsService.getMyNotifications(player1Id);
    expect(
      clientNotifs.items.filter((n) => n.type === 'ORDER').length,
    ).toBeGreaterThanOrEqual(3);

    await expect(
      storeService.updateOrderStatus('non-existent', {
        status: OrderStatus.preparing,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
