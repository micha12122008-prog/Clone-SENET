import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { OrderStatus, PaymentMethod, UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DRINK_MENU_CATEGORIES } from '../achievements/achievements.constants';
import { AchievementsService } from '../achievements/achievements.service';
import { ComputersService } from '../computers/computers.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { SessionsService } from '../sessions/sessions.service';
import { UsersService } from '../users/users.service';
import { ZonesService } from '../zones/zones.service';
import {
  CreateMenuItemDto,
  CreateOrderDto,
  MENU_CATEGORIES,
  MenuCategory,
  UpdateMenuItemDto,
  UpdateOrderStatusDto,
} from './dto/store.dto';

export const STATIC_BAR_PROMO =
  'Акція тижня: Комбо «Нічна катка» — будь-який енергетик + клаб-сендвіч зі знижкою 15% під час активної сесії.';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.new]: 'нове',
  [OrderStatus.preparing]: 'готується',
  [OrderStatus.issued]: 'видано',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.BALANCE]: 'баланс',
  [PaymentMethod.CASH]: 'готівка',
  [PaymentMethod.CARD]: 'картка',
};

export interface InternalMenuItem {
  id: string;
  name: string;
  category: string;
  description: string | null;
  price: number;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalOrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface InternalOrder {
  id: string;
  userId: string | null;
  username: string | null;
  sessionId: string;
  placeId: string;
  placeNumber: number;
  placeName: string;
  zoneId: string | null;
  zoneName: string;
  status: OrderStatus;
  totalAmount: number;
  paymentType: PaymentMethod;
  items: InternalOrderItem[];
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class StoreService {
  private readonly logger = new Logger(StoreService.name);
  public readonly memoryMenu = new Map<string, InternalMenuItem>();
  public readonly memoryOrders = new Map<string, InternalOrder>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly sessionsService: SessionsService,
    private readonly computersService: ComputersService,
    private readonly zonesService: ZonesService,
    private readonly paymentsService: PaymentsService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => AchievementsService))
    private readonly achievementsService?: AchievementsService,
  ) {
    this.initDefaultMenu();
  }

  private initDefaultMenu() {
    const now = new Date('2026-10-24T12:00:00.000Z');
    const defaults: Array<{
      id: string;
      name: string;
      category: MenuCategory;
      description: string;
      price: number;
    }> = [
      {
        id: 'menu-coffee-1',
        name: 'Американо / Еспресо',
        category: 'Кава',
        description: 'Свіжозмелена арабіка 100%',
        price: 45,
      },
      {
        id: 'menu-coffee-2',
        name: 'Капучино Obsidian',
        category: 'Кава',
        description: 'Класичне капучино з подвійним еспресо',
        price: 60,
      },
      {
        id: 'menu-energy-1',
        name: 'Monster Energy Ultra White 0.5л',
        category: 'Енергетики',
        description: 'Охолоджений енергетичний напій без цукру',
        price: 65,
      },
      {
        id: 'menu-energy-2',
        name: 'Red Bull Energy Drink 0.25л',
        category: 'Енергетики',
        description: 'Класичний енергетик для нічних сесій',
        price: 70,
      },
      {
        id: 'menu-soda-1',
        name: 'Coca-Cola 0.5л',
        category: 'Газовані напої',
        description: 'Охолоджений газований напій',
        price: 40,
      },
      {
        id: 'menu-soda-2',
        name: 'Sprite 0.5л',
        category: 'Газовані напої',
        description: 'Освіжаючий лимонно-лаймовий напій',
        price: 40,
      },
      {
        id: 'menu-tea-1',
        name: 'Чай обліпиховий з медом',
        category: 'Чай',
        description: 'Натуральний авторський чай',
        price: 55,
      },
      {
        id: 'menu-tea-2',
        name: 'Зелений чай із жасмином',
        category: 'Чай',
        description: 'Листовий зелений чай',
        price: 45,
      },
      {
        id: 'menu-snacks-1',
        name: 'Чипси Lay’s Сметана та Зелень 120г',
        category: 'Снеки',
        description: 'Хрусткі картопляні чипси',
        price: 50,
      },
      {
        id: 'menu-dymochok',
        name: 'Димочок',
        category: 'Снеки',
        description: 'Окрема фірмова позиція бару Obsidian PC CLUB',
        price: 95,
      },
      {
        id: 'menu-fastfood-1',
        name: 'Клаб-сендвіч із куркою',
        category: 'Фастфуд',
        description: 'Гарячий тостовий сендвіч із курячим філе та соусом',
        price: 120,
      },
      {
        id: 'menu-fastfood-2',
        name: 'Бургер Obsidian Double Cheese',
        category: 'Фастфуд',
        description: 'Подвійна котлета з чедером та фірмовим соусом',
        price: 165,
      },
      {
        id: 'menu-dessert-1',
        name: 'Чизкейк Нью-Йорк',
        category: 'Десерти',
        description: 'Ніжний вершковий чизкейк',
        price: 95,
      },
      {
        id: 'menu-dessert-2',
        name: 'Шоколадний брауні',
        category: 'Десерти',
        description: 'Теплий шоколадний десерт',
        price: 85,
      },
    ];

    for (const item of defaults) {
      this.memoryMenu.set(item.id, {
        ...item,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // -------------------------------------------------------------
  // CRUD МЕНЮ БАРУ + СТАТИЧНА АКЦІЯ
  // -------------------------------------------------------------

  async getMenuItems(query?: { category?: string; onlyAvailable?: string | boolean }) {
    const onlyAvailable =
      query?.onlyAvailable === true || query?.onlyAvailable === 'true';
    const categoryFilter = query?.category?.trim();

    if (this.prisma.isConnected) {
      const where: any = {};
      if (categoryFilter) {
        where.category = categoryFilter;
      }
      if (onlyAvailable) {
        where.isAvailable = true;
      }

      const items = await this.prisma.menuItem.findMany({
        where,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      });

      return items.map((item) => this.formatMenuItem(item));
    }

    let items = Array.from(this.memoryMenu.values());
    if (categoryFilter) {
      items = items.filter(
        (i) => i.category.toLowerCase() === categoryFilter.toLowerCase(),
      );
    }
    if (onlyAvailable) {
      items = items.filter((i) => i.isAvailable);
    }

    items.sort((a, b) =>
      a.category.localeCompare(b.category, 'uk') ||
      a.name.localeCompare(b.name, 'uk'),
    );

    return items.map((item) => this.formatMenuItem(item));
  }

  async getMenuWithPromo(query?: {
    category?: string;
    onlyAvailable?: string | boolean;
  }) {
    const items = await this.getMenuItems(query);
    return {
      promo: STATIC_BAR_PROMO,
      categories: [...MENU_CATEGORIES],
      items,
    };
  }

  async createMenuItem(dto: CreateMenuItemDto) {
    const cleanName = dto.name.trim();
    const roundedPrice = Number(Number(dto.price).toFixed(2));

    if (this.prisma.isConnected) {
      const created = await this.prisma.menuItem.create({
        data: {
          name: cleanName,
          category: dto.category,
          description: dto.description?.trim() || null,
          price: roundedPrice,
          isAvailable: dto.isAvailable !== undefined ? dto.isAvailable : true,
        },
      });
      return this.formatMenuItem(created);
    }

    const now = new Date();
    const id = `menu-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const item: InternalMenuItem = {
      id,
      name: cleanName,
      category: dto.category,
      description: dto.description?.trim() || null,
      price: roundedPrice,
      isAvailable: dto.isAvailable !== undefined ? dto.isAvailable : true,
      createdAt: now,
      updatedAt: now,
    };
    this.memoryMenu.set(id, item);
    return this.formatMenuItem(item);
  }

  async updateMenuItem(id: string, dto: UpdateMenuItemDto) {
    if (this.prisma.isConnected) {
      const existing = await this.prisma.menuItem.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`Позицію меню ${id} не знайдено`);
      }

      const data: Record<string, any> = {};
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.category !== undefined) data.category = dto.category;
      if (dto.description !== undefined) {
        data.description = dto.description.trim() || null;
      }
      if (dto.price !== undefined) {
        data.price = Number(Number(dto.price).toFixed(2));
      }
      if (dto.isAvailable !== undefined) data.isAvailable = dto.isAvailable;

      const updated = await this.prisma.menuItem.update({
        where: { id },
        data,
      });
      return this.formatMenuItem(updated);
    }

    const item = this.memoryMenu.get(id);
    if (!item) {
      throw new NotFoundException(`Позицію меню ${id} не знайдено`);
    }

    if (dto.name !== undefined) item.name = dto.name.trim();
    if (dto.category !== undefined) item.category = dto.category;
    if (dto.description !== undefined) {
      item.description = dto.description.trim() || null;
    }
    if (dto.price !== undefined) {
      item.price = Number(Number(dto.price).toFixed(2));
    }
    if (dto.isAvailable !== undefined) item.isAvailable = dto.isAvailable;
    item.updatedAt = new Date();

    return this.formatMenuItem(item);
  }

  async deleteMenuItem(id: string) {
    if (this.prisma.isConnected) {
      const existing = await this.prisma.menuItem.findUnique({
        where: { id },
        include: { _count: { select: { orderItems: true } } },
      });
      if (!existing) {
        throw new NotFoundException(`Позицію меню ${id} не знайдено`);
      }

      if (existing._count.orderItems > 0) {
        const deactivated = await this.prisma.menuItem.update({
          where: { id },
          data: { isAvailable: false },
        });
        return {
          id: deactivated.id,
          deleted: false,
          deactivated: true,
          isAvailable: false,
          message:
            'Позицію приховано з меню (isAvailable = false), оскільки вона вже використовується в історії замовлень.',
        };
      }

      await this.prisma.menuItem.delete({ where: { id } });
      return {
        id,
        deleted: true,
        message: 'Позицію меню успішно видалено',
      };
    }

    const item = this.memoryMenu.get(id);
    if (!item) {
      throw new NotFoundException(`Позицію меню ${id} не знайдено`);
    }

    const usedInOrder = Array.from(this.memoryOrders.values()).some((order) =>
      order.items.some((oi) => oi.menuItemId === id),
    );
    if (usedInOrder) {
      item.isAvailable = false;
      item.updatedAt = new Date();
      return {
        id,
        deleted: false,
        deactivated: true,
        isAvailable: false,
        message:
          'Позицію приховано з меню (isAvailable = false), оскільки вона вже використовується в історії замовлень.',
      };
    }

    this.memoryMenu.delete(id);
    return {
      id,
      deleted: true,
      message: 'Позицію меню успішно видалено',
    };
  }

  // -------------------------------------------------------------
  // ЗАМОВЛЕННЯ ПІД ЧАС АКТИВНОЇ СЕСІЇ
  // -------------------------------------------------------------

  async createOrder(
    dto: CreateOrderDto,
    currentUser: { id: string; role: UserRole },
  ) {
    const requestedItems = this.normalizeRequestedItems(dto.items);
    const paymentType =
      dto.paymentType || dto.paymentMethod || PaymentMethod.BALANCE;

    if (this.prisma.isConnected) {
      const created = await this.prisma.$transaction(async (tx) => {
        // 1. Знаходимо активну сесію; місце та зал підставляються виключно із сесії
        let session: any = null;
        if (currentUser.role === UserRole.ADMIN && dto.sessionId) {
          session = await tx.session.findUnique({
            where: { id: dto.sessionId },
            include: {
              user: { select: { id: true, username: true, phone: true } },
              place: { include: { zone: true } },
            },
          });
        } else {
          session = await tx.session.findFirst({
            where: { userId: currentUser.id, isActive: true },
            include: {
              user: { select: { id: true, username: true, phone: true } },
              place: { include: { zone: true } },
            },
            orderBy: { startTime: 'desc' },
          });
        }

        if (!session || !session.isActive) {
          throw new BadRequestException(
            'Замовлення з меню можливе лише під час активної ігрової сесії',
          );
        }

        // 2. Перевіряємо позиції меню та рахуємо суму
        const menuIds = requestedItems.map((i) => i.menuItemId);
        const menuRows = await tx.menuItem.findMany({
          where: { id: { in: menuIds } },
        });
        const menuMap = new Map(menuRows.map((m) => [m.id, m]));

        let totalAmount = 0;
        const orderItemsData = requestedItems.map((reqItem) => {
          const menuItem = menuMap.get(reqItem.menuItemId);
          if (!menuItem) {
            throw new NotFoundException(
              `Позицію меню ${reqItem.menuItemId} не знайдено`,
            );
          }
          if (!menuItem.isAvailable) {
            throw new BadRequestException(
              `Позиція «${menuItem.name}» зараз недоступна для замовлення`,
            );
          }

          const unitPrice = Number(menuItem.price);
          const subtotal = Number((unitPrice * reqItem.quantity).toFixed(2));
          totalAmount = Number((totalAmount + subtotal).toFixed(2));

          return {
            menuItemId: menuItem.id,
            quantity: reqItem.quantity,
            unitPrice,
            subtotal,
          };
        });

        const orderUserId = session.userId || currentUser.id;
        let newBalance: number | null = null;

        // 3. Оплата: BALANCE (списуємо з балансу + balance_ledger) або на місці (CASH / CARD)
        if (paymentType === PaymentMethod.BALANCE) {
          if (!session.userId) {
            throw new BadRequestException(
              'Оплата з балансу недоступна для гостьової сесії — оберіть оплату на місці (CASH або CARD)',
            );
          }

          const lockedUsers = await tx.$queryRaw<
            Array<{ id: string; balance: unknown; total_spent: unknown }>
          >`SELECT id, balance, total_spent FROM users WHERE id = ${orderUserId} FOR UPDATE`;

          if (!lockedUsers || lockedUsers.length === 0) {
            throw new NotFoundException('Користувача для оплати не знайдено');
          }

          const balanceBefore = Number(lockedUsers[0].balance);
          if (balanceBefore < totalAmount) {
            throw new BadRequestException(
              `Недостатньо коштів на балансі: доступно ${balanceBefore.toFixed(2)} грн, потрібно ${totalAmount.toFixed(2)} грн`,
            );
          }

          const balanceAfter = Number((balanceBefore - totalAmount).toFixed(2));
          newBalance = balanceAfter;

          await tx.user.update({
            where: { id: orderUserId },
            data: {
              balance: balanceAfter,
              totalSpent: Number(
                (Number(lockedUsers[0].total_spent) + totalAmount).toFixed(2),
              ),
            },
          });

          await tx.payment.create({
            data: {
              userId: orderUserId,
              amount: totalAmount,
              method: PaymentMethod.BALANCE,
            },
          });

          await tx.balanceLedger.create({
            data: {
              userId: orderUserId,
              amount: -totalAmount,
              balanceBefore,
              balanceAfter,
              description: `Замовлення в барі (${session.place.name}, ${session.place.zone.name})`,
              isCashAdmin: false,
            },
          });
        } else if (session.userId) {
          await tx.payment.create({
            data: {
              userId: session.userId,
              amount: totalAmount,
              method: paymentType,
            },
          });
          await tx.user.update({
            where: { id: session.userId },
            data: {
              totalSpent: { increment: totalAmount },
            },
          });
        }

        // 4. Створюємо замовлення зі статусом OrderStatus.new та даними місця/залу із сесії
        const order = await tx.order.create({
          data: {
            userId: session.userId,
            sessionId: session.id,
            placeNumber: session.place.number,
            status: OrderStatus.new,
            totalAmount,
            paymentType,
            items: {
              create: orderItemsData,
            },
          },
          include: {
            user: { select: { id: true, username: true, phone: true } },
            session: {
              include: { place: { include: { zone: true } } },
            },
            items: { include: { menuItem: true } },
          },
        });

        return {
          formatted: this.formatPrismaOrder(order),
          newBalance,
        };
      });

      await this.notificationsService?.notifyOrderEvent({
        userId: created.formatted.userId,
        orderId: created.formatted.id,
        status: OrderStatus.new,
        placeName: created.formatted.placeName,
        zoneName: created.formatted.zoneName,
        totalAmount: created.formatted.totalAmount,
      });

      if (created.formatted.userId && created.formatted.sessionId) {
        const sessionOrders = await this.prisma.order.findMany({
          where: { sessionId: created.formatted.sessionId },
          include: { items: { include: { menuItem: true } } },
        });
        const totalDrinks = sessionOrders.reduce((acc, ord) => {
          const ordDrinks = ord.items.reduce((sum, item) => {
            if (DRINK_MENU_CATEGORIES.has(item.menuItem?.category || '')) {
              return sum + item.quantity;
            }
            return sum;
          }, 0);
          return acc + ordDrinks;
        }, 0);
        await this.achievementsService?.evaluateSessionDrinksAchievement(
          created.formatted.userId,
          totalDrinks,
        );
      }

      return {
        ...created.formatted,
        ...(created.newBalance !== null ? { newBalance: created.newBalance } : {}),
        message: 'Замовлення прийнято та передано в бар зі статусом «нове».',
      };
    }

    // In-memory режим
    const session = this.findActiveMemorySession(currentUser, dto.sessionId);
    if (!session) {
      throw new BadRequestException(
        'Замовлення з меню можливе лише під час активної ігрової сесії',
      );
    }

    const place = this.computersService.memoryPlaces.get(session.placeId);
    if (!place) {
      throw new NotFoundException('Місце активної сесії не знайдено');
    }
    const zone = await this.zonesService.findById(place.zoneId);
    const zoneName = zone?.name || 'Standard Zone';

    let totalAmount = 0;
    const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const items: InternalOrderItem[] = requestedItems.map((reqItem, idx) => {
      const menuItem = this.memoryMenu.get(reqItem.menuItemId);
      if (!menuItem) {
        throw new NotFoundException(
          `Позицію меню ${reqItem.menuItemId} не знайдено`,
        );
      }
      if (!menuItem.isAvailable) {
        throw new BadRequestException(
          `Позиція «${menuItem.name}» зараз недоступна для замовлення`,
        );
      }

      const unitPrice = Number(menuItem.price);
      const subtotal = Number((unitPrice * reqItem.quantity).toFixed(2));
      totalAmount = Number((totalAmount + subtotal).toFixed(2));

      return {
        id: `oi-${Date.now()}-${idx}`,
        orderId,
        menuItemId: menuItem.id,
        name: menuItem.name,
        category: menuItem.category,
        quantity: reqItem.quantity,
        unitPrice,
        subtotal,
      };
    });

    let newBalance: number | null = null;
    let username: string | null = null;
    const ownerUserId = session.userId;

    if (paymentType === PaymentMethod.BALANCE) {
      if (!ownerUserId) {
        throw new BadRequestException(
          'Оплата з балансу недоступна для гостьової сесії — оберіть оплату на місці (CASH або CARD)',
        );
      }
      const user = await this.usersService.findById(ownerUserId);
      if (!user) {
        throw new NotFoundException('Користувача для оплати не знайдено');
      }
      username = user.username;

      const balanceBefore = Number(user.balance);
      if (balanceBefore < totalAmount) {
        throw new BadRequestException(
          `Недостатньо коштів на балансі: доступно ${balanceBefore.toFixed(2)} грн, потрібно ${totalAmount.toFixed(2)} грн`,
        );
      }

      const balanceAfter = Number((balanceBefore - totalAmount).toFixed(2));
      user.balance = balanceAfter;
      user.totalSpent = Number((Number(user.totalSpent || 0) + totalAmount).toFixed(2));
      user.updatedAt = new Date();
      newBalance = balanceAfter;

      this.paymentsService.recordInMemoryOrderPayment({
        userId: ownerUserId,
        username: user.username,
        amount: totalAmount,
        balanceBefore,
        balanceAfter,
        method: PaymentMethod.BALANCE,
        description: `Замовлення в барі (${place.name}, ${zoneName})`,
        sessionId: session.id,
      });
    } else if (ownerUserId) {
      const user = await this.usersService.findById(ownerUserId);
      if (user) {
        username = user.username;
        user.totalSpent = Number((Number(user.totalSpent || 0) + totalAmount).toFixed(2));
        user.updatedAt = new Date();
        this.paymentsService.recordInMemoryOrderPayment({
          userId: ownerUserId,
          username: user.username,
          amount: totalAmount,
          balanceBefore: Number(user.balance),
          balanceAfter: Number(user.balance),
          method: paymentType,
          description: `Замовлення в барі (${place.name}, ${zoneName})`,
          sessionId: session.id,
        });
      }
    }

    const now = new Date();
    const order: InternalOrder = {
      id: orderId,
      userId: ownerUserId,
      username,
      sessionId: session.id,
      placeId: place.id,
      placeNumber: place.number,
      placeName: place.name,
      zoneId: place.zoneId,
      zoneName,
      status: OrderStatus.new,
      totalAmount,
      paymentType,
      items,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryOrders.set(orderId, order);

    await this.notificationsService?.notifyOrderEvent({
      userId: order.userId,
      orderId: order.id,
      status: OrderStatus.new,
      placeName: order.placeName,
      zoneName: order.zoneName,
      totalAmount: order.totalAmount,
    });

    if (order.userId && order.sessionId) {
      const totalDrinks = Array.from(this.memoryOrders.values())
        .filter((o) => o.sessionId === order.sessionId)
        .reduce((acc, ord) => {
          const ordDrinks = ord.items.reduce((sum, item) => {
            if (DRINK_MENU_CATEGORIES.has(item.category)) {
              return sum + item.quantity;
            }
            return sum;
          }, 0);
          return acc + ordDrinks;
        }, 0);
      await this.achievementsService?.evaluateSessionDrinksAchievement(
        order.userId,
        totalDrinks,
      );
    }

    return {
      ...this.formatMemoryOrder(order),
      ...(newBalance !== null ? { newBalance } : {}),
      message: 'Замовлення прийнято та передано в бар зі статусом «нове».',
    };
  }

  /**
   * Черга замовлень бару для адміністратора
   */
  async getOrders(query?: { status?: string; sessionId?: string }) {
    const statusFilter = query?.status?.trim() as OrderStatus | undefined;
    if (
      statusFilter &&
      !Object.values(OrderStatus).includes(statusFilter)
    ) {
      throw new BadRequestException(
        `Некоректний статус замовлення. Допустимі: ${Object.values(OrderStatus).join(', ')}`,
      );
    }

    if (this.prisma.isConnected) {
      const where: any = {};
      if (statusFilter) where.status = statusFilter;
      if (query?.sessionId) where.sessionId = query.sessionId;

      const orders = await this.prisma.order.findMany({
        where,
        include: {
          user: { select: { id: true, username: true, phone: true } },
          session: {
            include: { place: { include: { zone: true } } },
          },
          items: { include: { menuItem: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return orders.map((order) => this.formatPrismaOrder(order));
    }

    let orders = Array.from(this.memoryOrders.values());
    if (statusFilter) {
      orders = orders.filter((o) => o.status === statusFilter);
    }
    if (query?.sessionId) {
      orders = orders.filter((o) => o.sessionId === query.sessionId);
    }

    return orders
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((o) => this.formatMemoryOrder(o));
  }

  /**
   * Замовлення поточного клієнта (один і той самий enum статусу: new / preparing / issued)
   */
  async getMyOrders(userId: string) {
    if (this.prisma.isConnected) {
      const orders = await this.prisma.order.findMany({
        where: { userId },
        include: {
          user: { select: { id: true, username: true, phone: true } },
          session: {
            include: { place: { include: { zone: true } } },
          },
          items: { include: { menuItem: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return orders.map((order) => this.formatPrismaOrder(order));
    }

    return Array.from(this.memoryOrders.values())
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((o) => this.formatMemoryOrder(o));
  }

  /**
   * Зміна статусу замовлення адміном: new -> preparing -> issued
   */
  async updateOrderStatus(id: string, dto: UpdateOrderStatusDto) {
    const nextStatus = dto.status;

    if (this.prisma.isConnected) {
      const existing = await this.prisma.order.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, username: true, phone: true } },
          session: {
            include: { place: { include: { zone: true } } },
          },
          items: { include: { menuItem: true } },
        },
      });
      if (!existing) {
        throw new NotFoundException(`Замовлення ${id} не знайдено`);
      }

      this.assertValidOrderTransition(existing.status, nextStatus);

      const updated = await this.prisma.order.update({
        where: { id },
        data: { status: nextStatus },
        include: {
          user: { select: { id: true, username: true, phone: true } },
          session: {
            include: { place: { include: { zone: true } } },
          },
          items: { include: { menuItem: true } },
        },
      });

      const formatted = this.formatPrismaOrder(updated);

      await this.notificationsService?.notifyOrderEvent({
        userId: formatted.userId,
        orderId: formatted.id,
        status: nextStatus,
        placeName: formatted.placeName,
        zoneName: formatted.zoneName,
      });

      return {
        ...formatted,
        message: `Статус замовлення змінено на «${ORDER_STATUS_LABELS[nextStatus]}».`,
      };
    }

    const order = this.memoryOrders.get(id);
    if (!order) {
      throw new NotFoundException(`Замовлення ${id} не знайдено`);
    }

    this.assertValidOrderTransition(order.status, nextStatus);
    order.status = nextStatus;
    order.updatedAt = new Date();

    const formatted = this.formatMemoryOrder(order);
    await this.notificationsService?.notifyOrderEvent({
      userId: order.userId,
      orderId: order.id,
      status: nextStatus,
      placeName: order.placeName,
      zoneName: order.zoneName,
    });

    return {
      ...formatted,
      message: `Статус замовлення змінено на «${ORDER_STATUS_LABELS[nextStatus]}».`,
    };
  }

  // -------------------------------------------------------------
  // ДОПОМІЖНІ МЕТОДИ
  // -------------------------------------------------------------

  private assertValidOrderTransition(current: OrderStatus, next: OrderStatus) {
    if (current === next) {
      throw new ConflictException(
        `Замовлення вже перебуває в статусі «${ORDER_STATUS_LABELS[current]}»`,
      );
    }

    const allowed: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.new]: [OrderStatus.preparing, OrderStatus.issued],
      [OrderStatus.preparing]: [OrderStatus.issued],
      [OrderStatus.issued]: [],
    };

    if (!allowed[current].includes(next)) {
      throw new BadRequestException(
        `Неможливо перевести замовлення зі статусу «${ORDER_STATUS_LABELS[current]}» у «${ORDER_STATUS_LABELS[next]}»`,
      );
    }
  }

  private normalizeRequestedItems(
    items: Array<{ menuItemId?: string; productId?: string; quantity: number }>,
  ) {
    const merged = new Map<string, number>();

    for (const item of items) {
      const resolvedId = (item.menuItemId || item.productId || '').trim();
      if (!resolvedId) {
        throw new BadRequestException(
          'Кожна позиція замовлення повинна містити menuItemId або productId',
        );
      }
      merged.set(resolvedId, (merged.get(resolvedId) || 0) + item.quantity);
    }

    return Array.from(merged.entries()).map(([menuItemId, quantity]) => ({
      menuItemId,
      quantity,
    }));
  }

  private findActiveMemorySession(
    currentUser: { id: string; role: UserRole },
    requestedSessionId?: string,
  ) {
    if (currentUser.role === UserRole.ADMIN && requestedSessionId) {
      const target = this.sessionsService.memorySessions.get(requestedSessionId);
      return target && target.isActive ? target : null;
    }

    const sessions = Array.from(this.sessionsService.memorySessions.values())
      .filter((s) => s.isActive && s.userId === currentUser.id)
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return sessions[0] || null;
  }

  private formatMenuItem(item: any) {
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      description: item.description ?? null,
      price: Number(item.price),
      isAvailable: Boolean(item.isAvailable),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }

  private formatPrismaOrder(order: any) {
    const place = order.session?.place;
    const zone = place?.zone;
    const placeNumber = order.placeNumber ?? place?.number ?? null;
    const placeName = place?.name || (placeNumber ? `Місце #${placeNumber}` : null);
    const zoneName = zone?.name || null;

    return {
      id: order.id,
      orderId: order.id,
      userId: order.userId,
      username: order.user?.username || 'Гість',
      sessionId: order.sessionId,
      placeId: place?.id || null,
      placeNumber,
      placeName,
      computerName: placeName,
      zoneId: zone?.id || null,
      zoneName,
      status: order.status as OrderStatus,
      statusLabel: ORDER_STATUS_LABELS[order.status as OrderStatus],
      paymentType: order.paymentType as PaymentMethod,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[order.paymentType as PaymentMethod],
      totalAmount: Number(order.totalAmount),
      items: (order.items || []).map((item: any) => ({
        id: item.id,
        menuItemId: item.menuItemId,
        name: item.menuItem?.name || 'Позиція меню',
        category: item.menuItem?.category || null,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        subtotal: Number(item.subtotal),
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  private formatMemoryOrder(order: InternalOrder) {
    return {
      id: order.id,
      orderId: order.id,
      userId: order.userId,
      username: order.username || 'Гість',
      sessionId: order.sessionId,
      placeId: order.placeId,
      placeNumber: order.placeNumber,
      placeName: order.placeName,
      computerName: order.placeName,
      zoneId: order.zoneId,
      zoneName: order.zoneName,
      status: order.status,
      statusLabel: ORDER_STATUS_LABELS[order.status],
      paymentType: order.paymentType,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[order.paymentType],
      totalAmount: order.totalAmount,
      items: order.items,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
