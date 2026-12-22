import {
  PrismaClient,
  UserRole,
  PlaceStatus,
  PaymentMethod,
  OrderStatus,
  TournamentStatus,
  DeviceType,
  TariffType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for Obsidian PC CLUB...');

  // 1. Очищення даних у безпечному порядку
  await prisma.review.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.userAchievement.deleteMany();
  await prisma.achievement.deleteMany();
  await prisma.match.deleteMany();
  await prisma.tournamentApplication.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.balanceLedger.deleteMany();
  await prisma.session.deleteMany();
  await prisma.bookingExtra.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.repair.deleteMany();
  await prisma.place.deleteMany();
  await prisma.tariff.deleteMany();
  await prisma.zone.deleteMany();
  await prisma.user.deleteMany();
  await prisma.clubSettings.deleteMany();

  console.log('🧹 Cleaned existing database records.');

  // 2. Налаштування клубу
  await prisma.clubSettings.create({
    data: {
      clubName: 'Obsidian PC CLUB Kyiv',
      address: 'м. Київ, вул. Вадима Гетьмана, 1-Б',
      workingHours: '24/7',
    },
  });

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

  // 3. Користувачі (UserRole: ADMIN, CLIENT)
  const admin = await prisma.user.create({
    data: {
      email: 'admin@obsidianclub.ua',
      phone: '+380992223344',
      username: 'admin_alex',
      passwordHash: defaultPasswordHash,
      firstName: 'Олексій',
      lastName: 'Адмін',
      role: UserRole.ADMIN,
      balance: 500.0,
      avatarFrame: 'frame_cyber_admin',
    },
  });

  const player1 = await prisma.user.create({
    data: {
      email: 'player1@gmail.com',
      phone: '+380993334455',
      username: 's1mple_pro',
      passwordHash: defaultPasswordHash,
      firstName: 'Олександр',
      lastName: 'Костилєв',
      birthDate: new Date('1997-10-02'),
      role: UserRole.CLIENT,
      balance: 450.0,
      bonusBalance: 80.0,
      avatarFrame: 'frame_pro_sniper',
      totalPlayTimeMinutes: 3240,
      totalSpent: 3980.0,
    },
  });

  const player2 = await prisma.user.create({
    data: {
      email: 'player2@gmail.com',
      phone: '+380994445566',
      username: 'b1t_clutch',
      passwordHash: defaultPasswordHash,
      firstName: 'Валерій',
      lastName: 'Ваховський',
      birthDate: new Date('2003-01-05'),
      role: UserRole.CLIENT,
      balance: 180.0,
      bonusBalance: 20.0,
      avatarFrame: 'frame_headshot_king',
      totalPlayTimeMinutes: 520,
      totalSpent: 450.0,
    },
  });
  console.log('✅ Created Users: Admin & 2 Players');

  // 4. Зони
  const zoneStandard = await prisma.zone.create({
    data: {
      name: 'Standard Zone',
      description: 'Збалансовані ігрові ПК для рейтингового геймінгу в CS2, Dota 2, Valorant',
      deviceType: DeviceType.PC,
      baseHourlyRate: 60.0,
      colorHex: '#3B82F6',
    },
  });

  const zoneVip = await prisma.zone.create({
    data: {
      name: 'VIP OLED 240Hz',
      description: 'RTX 4090, 240Hz OLED дисплеї, анатомічні крісла, шумоізоляція',
      deviceType: DeviceType.PC,
      baseHourlyRate: 110.0,
      colorHex: '#8B5CF6',
    },
  });

  const zoneBootcamp = await prisma.zone.create({
    data: {
      name: 'Bootcamp 5x5',
      description: 'Ізольована звукоізольована кімната для турнірних команд',
      deviceType: DeviceType.PC,
      baseHourlyRate: 75.0,
      colorHex: '#10B981',
    },
  });

  const zonePs = await prisma.zone.create({
    data: {
      name: 'PlayStation 5 Lounge',
      description: 'Sony PlayStation 5, 4K TV 65", дивани, DualSense геймпади, FIFA 24 / UFC',
      deviceType: DeviceType.PS,
      baseHourlyRate: 80.0,
      colorHex: '#F59E0B',
    },
  });

  const zoneVr = await prisma.zone.create({
    data: {
      name: 'VR / SIM Racing PRO',
      description: 'VR-шоломи Meta Quest 3, кермо Fanatec, динамічні платформи',
      deviceType: DeviceType.VR,
      baseHourlyRate: 120.0,
      colorHex: '#EC4899',
    },
  });
  console.log('✅ Created 5 Zones');

  // 5. Місця
  const place1 = await prisma.place.create({
    data: {
      number: 1,
      name: 'PC-01',
      zoneId: zoneStandard.id,
      status: PlaceStatus.FREE,
      coordinateX: 100,
      coordinateY: 100,
      row: 1,
      col: 1,
      specs: { cpu: 'i5-13400F', gpu: 'RTX 4060 Ti', ram: '16GB' },
    },
  });

  const place2 = await prisma.place.create({
    data: {
      number: 2,
      name: 'PC-02',
      zoneId: zoneStandard.id,
      status: PlaceStatus.FREE,
      coordinateX: 180,
      coordinateY: 100,
      row: 1,
      col: 2,
      specs: { cpu: 'i5-13400F', gpu: 'RTX 4060 Ti', ram: '16GB' },
    },
  });

  const place3 = await prisma.place.create({
    data: {
      number: 3,
      name: 'PC-03',
      zoneId: zoneStandard.id,
      status: PlaceStatus.MAINTENANCE,
      coordinateX: 260,
      coordinateY: 100,
      row: 1,
      col: 3,
      specs: { cpu: 'i5-13400F', gpu: 'RTX 4060 Ti', ram: '16GB' },
    },
  });

  const place4 = await prisma.place.create({
    data: {
      number: 4,
      name: 'PC-04',
      zoneId: zoneStandard.id,
      status: PlaceStatus.BUSY,
      coordinateX: 340,
      coordinateY: 100,
      row: 1,
      col: 4,
      specs: { cpu: 'i5-13400F', gpu: 'RTX 4060 Ti', ram: '16GB' },
    },
  });

  const place5 = await prisma.place.create({
    data: {
      number: 5,
      name: 'VIP-01',
      zoneId: zoneVip.id,
      status: PlaceStatus.FREE,
      coordinateX: 420,
      coordinateY: 100,
      row: 1,
      col: 1,
      specs: { cpu: 'i9-14900KF', gpu: 'RTX 4090 24GB', ram: '32GB' },
    },
  });

  const place6 = await prisma.place.create({
    data: {
      number: 6,
      name: 'VIP-02',
      zoneId: zoneVip.id,
      status: PlaceStatus.FREE,
      coordinateX: 500,
      coordinateY: 100,
      row: 1,
      col: 2,
      specs: { cpu: 'i9-14900KF', gpu: 'RTX 4090 24GB', ram: '32GB' },
    },
  });

  const place7 = await prisma.place.create({
    data: {
      number: 7,
      name: 'BC-01',
      zoneId: zoneBootcamp.id,
      status: PlaceStatus.FREE,
      coordinateX: 580,
      coordinateY: 100,
      row: 1,
      col: 1,
      specs: { cpu: 'i7-14700K', gpu: 'RTX 4070 Ti', ram: '32GB' },
    },
  });

  const place8 = await prisma.place.create({
    data: {
      number: 8,
      name: 'PS-01',
      zoneId: zonePs.id,
      status: PlaceStatus.FREE,
      coordinateX: 660,
      coordinateY: 100,
      row: 1,
      col: 1,
      specs: { console: 'PlayStation 5', display: '4K OLED 65"' },
    },
  });

  const place9 = await prisma.place.create({
    data: {
      number: 9,
      name: 'VR-01',
      zoneId: zoneVr.id,
      status: PlaceStatus.FREE,
      coordinateX: 740,
      coordinateY: 100,
      row: 1,
      col: 1,
      specs: { headset: 'Meta Quest 3', rig: 'Fanatec Sim Racing' },
    },
  });
  console.log('✅ Created 9 Places (across all 5 Zones)');

  // 6. Ремонти
  await prisma.repair.create({
    data: {
      placeId: place3.id,
      description: 'Заміна клавіатури Logitech G Pro',
      startedAt: new Date(),
    },
  });

  // 7. Тарифи
  const tariffStandard = await prisma.tariff.create({
    data: {
      name: '1 Година Standard',
      type: TariffType.HOURLY,
      zoneId: zoneStandard.id,
      price: 60.0,
      durationMinutes: 60,
      description: 'Погодинний тариф Standard',
    },
  });

  const tariffVip = await prisma.tariff.create({
    data: {
      name: '1 Година VIP',
      type: TariffType.HOURLY,
      zoneId: zoneVip.id,
      price: 110.0,
      durationMinutes: 60,
      description: 'Преміальний ігровий досвід',
    },
  });

  const tariff3Plus1 = await prisma.tariff.create({
    data: {
      name: 'Пакет 3+1 (4 години)',
      type: TariffType.PACKAGE_3_PLUS_1,
      zoneId: zoneStandard.id,
      price: 180.0,
      durationMinutes: 240,
      description: 'Купуй 3 години, 4-та в подарунок',
    },
  });

  const tariffBootcamp = await prisma.tariff.create({
    data: {
      name: '1 Година Bootcamp',
      type: TariffType.HOURLY,
      zoneId: zoneBootcamp.id,
      price: 75.0,
      durationMinutes: 60,
      description: 'Турнірний тариф Bootcamp',
    },
  });

  const tariffPs = await prisma.tariff.create({
    data: {
      name: '1 Година PlayStation 5',
      type: TariffType.HOURLY,
      zoneId: zonePs.id,
      price: 80.0,
      durationMinutes: 60,
      description: 'Тариф для PlayStation 5 Lounge',
    },
  });

  const tariffVr = await prisma.tariff.create({
    data: {
      name: '1 Година VR Arena',
      type: TariffType.HOURLY,
      zoneId: zoneVr.id,
      price: 120.0,
      durationMinutes: 60,
      description: 'Тариф для VR / SIM Racing PRO',
    },
  });
  console.log('✅ Created Tariffs');

  // 8. Бронювання та допи
  const booking = await prisma.booking.create({
    data: {
      userId: player1.id,
      placeId: place5.id,
      tariffId: tariffVip.id,
      startTime: new Date(Date.now() + 3600 * 1000 * 2),
      endTime: new Date(Date.now() + 3600 * 1000 * 5),
      prepaidAmount: 220.0,
      isPaidOnline: true,
      qrCode: 'OBS-VIP01-2026-8412',
    },
  });

  await prisma.bookingExtra.create({
    data: {
      bookingId: booking.id,
      name: 'Оренда бездротових навушників HyperX Cloud Alpha',
      price: 50.0,
      quantity: 1,
    },
  });
  console.log('✅ Created Booking with Extras');

  // 9. Меню (7 категорій з ТЗ + окрема позиція «Димочок»)
  const menuAmericano = await prisma.menuItem.create({
    data: {
      name: 'Американо / Еспресо',
      category: 'Кава',
      description: 'Свіжозмелена арабіка 100%',
      price: 45.0,
      isAvailable: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: 'Капучино Obsidian',
      category: 'Кава',
      description: 'Класичне капучино з подвійним еспресо',
      price: 60.0,
      isAvailable: true,
    },
  });

  const menuMonster = await prisma.menuItem.create({
    data: {
      name: 'Monster Energy Ultra White 0.5л',
      category: 'Енергетики',
      description: 'Охолоджений енергетичний напій без цукру',
      price: 65.0,
      isAvailable: true,
    },
  });

  const menuRedBull = await prisma.menuItem.create({
    data: {
      name: 'Red Bull Energy Drink 0.25л',
      category: 'Енергетики',
      description: 'Класичний енергетик для нічних сесій',
      price: 70.0,
      isAvailable: true,
    },
  });

  const menuCola = await prisma.menuItem.create({
    data: {
      name: 'Coca-Cola 0.5л',
      category: 'Газовані напої',
      description: 'Охолоджений газований напій',
      price: 40.0,
      isAvailable: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: 'Sprite 0.5л',
      category: 'Газовані напої',
      description: 'Освіжаючий лимонно-лаймовий напій',
      price: 40.0,
      isAvailable: true,
    },
  });

  const menuTea = await prisma.menuItem.create({
    data: {
      name: 'Чай обліпиховий з медом',
      category: 'Чай',
      description: 'Натуральний авторський чай',
      price: 55.0,
      isAvailable: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: 'Зелений чай із жасмином',
      category: 'Чай',
      description: 'Листовий зелений чай',
      price: 45.0,
      isAvailable: true,
    },
  });

  const menuChips = await prisma.menuItem.create({
    data: {
      name: 'Чипси Lay’s Сметана та Зелень 120г',
      category: 'Снеки',
      description: 'Хрусткі картопляні чипси',
      price: 50.0,
      isAvailable: true,
    },
  });

  const menuDymochok = await prisma.menuItem.create({
    data: {
      name: 'Димочок',
      category: 'Снеки',
      description: 'Окрема фірмова позиція бару Obsidian PC CLUB',
      price: 95.0,
      isAvailable: true,
    },
  });

  const menuBurger = await prisma.menuItem.create({
    data: {
      name: 'Клаб-сендвіч із куркою',
      category: 'Фастфуд',
      description: 'Гарячий тостовий сендвіч із курячим філе та соусом',
      price: 120.0,
      isAvailable: true,
    },
  });

  const menuDoubleBurger = await prisma.menuItem.create({
    data: {
      name: 'Бургер Obsidian Double Cheese',
      category: 'Фастфуд',
      description: 'Подвійна котлета з чедером та фірмовим соусом',
      price: 165.0,
      isAvailable: true,
    },
  });

  const menuCheesecake = await prisma.menuItem.create({
    data: {
      name: 'Чизкейк Нью-Йорк',
      category: 'Десерти',
      description: 'Ніжний вершковий чизкейк',
      price: 95.0,
      isAvailable: true,
    },
  });

  await prisma.menuItem.create({
    data: {
      name: 'Шоколадний брауні',
      category: 'Десерти',
      description: 'Теплий шоколадний десерт',
      price: 85.0,
      isAvailable: true,
    },
  });

  // 9.5 Демо-сесії для аналітики (день / тиждень / місяць / рік + ранній старт до 08:00)
  const CLUB_TZ = 'Europe/Kyiv';
  const kyivParts = (d: Date) => {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: CLUB_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const map: Record<string, string> = {};
    for (const part of fmt.formatToParts(d)) {
      if (part.type !== 'literal') map[part.type] = part.value;
    }
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
      hour: Number(map.hour) % 24,
      minute: Number(map.minute),
    };
  };
  const kyivToUtc = (
    year: number,
    month: number,
    day: number,
    hour: number,
    minute = 0,
  ) => {
    const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
    const p1 = kyivParts(guess);
    const off1 =
      Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, 0, 0) -
      guess.getTime();
    const adj = new Date(guess.getTime() - off1);
    const p2 = kyivParts(adj);
    const off2 =
      Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, 0, 0) -
      adj.getTime();
    return new Date(guess.getTime() - off2);
  };
  const daysAgoKyivAt = (daysAgo: number, hour: number, minute = 0) => {
    const p = kyivParts(new Date());
    const ref = new Date(Date.UTC(p.year, p.month - 1, p.day - daysAgo, 12, 0, 0));
    return kyivToUtc(
      ref.getUTCFullYear(),
      ref.getUTCMonth() + 1,
      ref.getUTCDate(),
      hour,
      minute,
    );
  };

  const nowDate = new Date();
  const nowKyiv = kyivParts(nowDate);
  const earlyDayOffset = nowKyiv.hour >= 8 ? 0 : 1;

  // Ранкова сесія до 08:00 для player1 (підтверджує досягнення EARLY_SESSION)
  const sessionEarly = await prisma.session.create({
    data: {
      userId: player1.id,
      placeId: place1.id,
      tariffId: tariffStandard.id,
      startedByAdminId: admin.id,
      startTime: daysAgoKyivAt(earlyDayOffset, 5, 30),
      actualEndTime: daysAgoKyivAt(earlyDayOffset, 7, 30),
      plannedEndTime: daysAgoKyivAt(earlyDayOffset, 7, 30),
      isActive: false,
      isPaused: false,
      totalCost: 120.0,
    },
  });

  // 1 активна демо-сесія на PC-04 (player1) для живого дашборда (player2 лишається вільним для тестів)
  const activeStart = new Date(nowDate.getTime() - 45 * 60 * 1000);
  const activeSession = await prisma.session.create({
    data: {
      userId: player1.id,
      placeId: place4.id,
      tariffId: tariffStandard.id,
      startedByAdminId: admin.id,
      startTime: activeStart,
      plannedEndTime: new Date(activeStart.getTime() + 120 * 60 * 1000),
      isActive: true,
      isPaused: false,
      totalCost: 0.0,
    },
  });

  // Денна / тижнева / місячна / річна історія завершених сесій
  const sessionTodayVip = await prisma.session.create({
    data: {
      userId: player1.id,
      placeId: place6.id,
      tariffId: tariffVip.id,
      startedByAdminId: admin.id,
      startTime: new Date(nowDate.getTime() - 3 * 3600 * 1000),
      actualEndTime: new Date(nowDate.getTime() - 1 * 3600 * 1000),
      plannedEndTime: new Date(nowDate.getTime() - 1 * 3600 * 1000),
      isActive: false,
      isPaused: false,
      totalCost: 220.0,
    },
  });

  const historicalSessionsData = [
    // Тиждень
    { userId: player1.id, placeId: place2.id, tariffId: tariff3Plus1.id, daysAgo: 1, startH: 18, endH: 22, cost: 180.0 },
    { userId: player2.id, placeId: place7.id, tariffId: tariffBootcamp.id, daysAgo: 2, startH: 19, endH: 21, cost: 150.0 },
    { userId: player1.id, placeId: place8.id, tariffId: tariffPs.id, daysAgo: 3, startH: 17, endH: 20, cost: 240.0 },
    { userId: player2.id, placeId: place9.id, tariffId: tariffVr.id, daysAgo: 4, startH: 16, endH: 18, cost: 240.0 },
    { userId: player1.id, placeId: place5.id, tariffId: tariffVip.id, daysAgo: 5, startH: 20, endH: 23, cost: 330.0 },
    // Місяць
    { userId: player1.id, placeId: place1.id, tariffId: tariffStandard.id, daysAgo: 10, startH: 18, endH: 21, cost: 180.0 },
    { userId: player2.id, placeId: place6.id, tariffId: tariffVip.id, daysAgo: 14, startH: 19, endH: 22, cost: 330.0 },
    { userId: player1.id, placeId: place7.id, tariffId: tariffBootcamp.id, daysAgo: 18, startH: 15, endH: 19, cost: 300.0 },
    { userId: player2.id, placeId: place8.id, tariffId: tariffPs.id, daysAgo: 24, startH: 18, endH: 20, cost: 160.0 },
    // Рік (попередні місяці)
    { userId: player1.id, placeId: place1.id, tariffId: tariff3Plus1.id, daysAgo: 45, startH: 14, endH: 18, cost: 180.0 },
    { userId: player1.id, placeId: place5.id, tariffId: tariffVip.id, daysAgo: 75, startH: 19, endH: 22, cost: 330.0 },
    { userId: player2.id, placeId: place9.id, tariffId: tariffVr.id, daysAgo: 110, startH: 17, endH: 19, cost: 240.0 },
    { userId: player1.id, placeId: place2.id, tariffId: tariffStandard.id, daysAgo: 150, startH: 18, endH: 21, cost: 180.0 },
    { userId: player1.id, placeId: place7.id, tariffId: tariffBootcamp.id, daysAgo: 200, startH: 16, endH: 20, cost: 300.0 },
    { userId: player2.id, placeId: place8.id, tariffId: tariffPs.id, daysAgo: 260, startH: 19, endH: 21, cost: 160.0 },
  ];

  const createdHistoricalSessions = [];
  for (const hs of historicalSessionsData) {
    const startTime = daysAgoKyivAt(hs.daysAgo, hs.startH, 0);
    const endTime = daysAgoKyivAt(hs.daysAgo, hs.endH, 0);
    const row = await prisma.session.create({
      data: {
        userId: hs.userId,
        placeId: hs.placeId,
        tariffId: hs.tariffId,
        startedByAdminId: admin.id,
        startTime,
        actualEndTime: endTime,
        plannedEndTime: endTime,
        isActive: false,
        isPaused: false,
        totalCost: hs.cost,
      },
    });
    createdHistoricalSessions.push(row);
  }
  console.log(`✅ Created ${2 + 1 + createdHistoricalSessions.length} Demo Sessions (1 active, rest historical)`);

  // 10. Замовлення та позиції (різні категорії, БЕЗ 10+ напоїв в одній сесії)
  const order = await prisma.order.create({
    data: {
      userId: player1.id,
      sessionId: sessionTodayVip.id,
      placeNumber: 6,
      status: OrderStatus.new,
      totalAmount: 160.0,
      paymentType: PaymentMethod.BALANCE,
    },
  });

  await prisma.orderItem.create({
    data: {
      orderId: order.id,
      menuItemId: menuCola.id,
      quantity: 1,
      unitPrice: 40.0,
      subtotal: 40.0,
    },
  });

  await prisma.orderItem.create({
    data: {
      orderId: order.id,
      menuItemId: menuBurger.id,
      quantity: 1,
      unitPrice: 120.0,
      subtotal: 120.0,
    },
  });

  const orderEarlyCoffee = await prisma.order.create({
    data: {
      userId: player1.id,
      sessionId: sessionEarly.id,
      placeNumber: 1,
      status: OrderStatus.issued,
      totalAmount: 45.0,
      paymentType: PaymentMethod.BALANCE,
      createdAt: daysAgoKyivAt(earlyDayOffset, 6, 0),
    },
  });
  await prisma.orderItem.create({
    data: {
      orderId: orderEarlyCoffee.id,
      menuItemId: menuAmericano.id,
      quantity: 1,
      unitPrice: 45.0,
      subtotal: 45.0,
    },
  });

  const orderActive = await prisma.order.create({
    data: {
      userId: player1.id,
      sessionId: activeSession.id,
      placeNumber: 4,
      status: OrderStatus.preparing,
      totalAmount: 115.0,
      paymentType: PaymentMethod.BALANCE,
      createdAt: new Date(nowDate.getTime() - 25 * 60 * 1000),
    },
  });
  await prisma.orderItem.create({
    data: {
      orderId: orderActive.id,
      menuItemId: menuMonster.id,
      quantity: 1,
      unitPrice: 65.0,
      subtotal: 65.0,
    },
  });
  await prisma.orderItem.create({
    data: {
      orderId: orderActive.id,
      menuItemId: menuChips.id,
      quantity: 1,
      unitPrice: 50.0,
      subtotal: 50.0,
    },
  });

  const historicalOrders = [
    { userId: player1.id, placeNumber: 2, daysAgo: 1, hour: 19, items: [{ item: menuMonster, qty: 2 }, { item: menuDoubleBurger, qty: 1 }] },
    { userId: player2.id, placeNumber: 7, daysAgo: 2, hour: 20, items: [{ item: menuRedBull, qty: 2 }, { item: menuCola, qty: 1 }] },
    { userId: player1.id, placeNumber: 8, daysAgo: 4, hour: 17, items: [{ item: menuTea, qty: 1 }, { item: menuCheesecake, qty: 1 }, { item: menuChips, qty: 1 }] },
    { userId: player1.id, placeNumber: 5, daysAgo: 12, hour: 21, items: [{ item: menuAmericano, qty: 2 }, { item: menuDymochok, qty: 1 }] },
    { userId: player2.id, placeNumber: 6, daysAgo: 48, hour: 19, items: [{ item: menuRedBull, qty: 1 }, { item: menuBurger, qty: 1 }] },
  ];

  for (const ho of historicalOrders) {
    const totalAmount = ho.items.reduce((s, i) => s + Number(i.item.price) * i.qty, 0);
    const created = await prisma.order.create({
      data: {
        userId: ho.userId,
        placeNumber: ho.placeNumber,
        status: OrderStatus.issued,
        totalAmount,
        paymentType: PaymentMethod.BALANCE,
        createdAt: daysAgoKyivAt(ho.daysAgo, ho.hour, 15),
      },
    });
    for (const line of ho.items) {
      await prisma.orderItem.create({
        data: {
          orderId: created.id,
          menuItemId: line.item.id,
          quantity: line.qty,
          unitPrice: line.item.price,
          subtotal: Number(line.item.price) * line.qty,
        },
      });
    }
  }
  console.log('✅ Created Menu & Historical Orders with Items');

  // 11. Журнал балансу та платежі (реалістична історія поповнень і списань)
  await prisma.balanceLedger.createMany({
    data: [
      {
        userId: player1.id,
        amount: 1000.0,
        balanceBefore: 0.0,
        balanceAfter: 1000.0,
        description: 'Поповнення балансу через касу клубу (готівка)',
        isCashAdmin: true,
        createdAt: daysAgoKyivAt(5, 19, 40),
      },
      {
        userId: player1.id,
        amount: -330.0,
        balanceBefore: 1000.0,
        balanceAfter: 670.0,
        description: 'Оплата ігрової сесії (VIP OLED 240Hz, 3 год)',
        isCashAdmin: false,
        createdAt: daysAgoKyivAt(5, 23, 0),
      },
      {
        userId: player2.id,
        amount: 600.0,
        balanceBefore: 0.0,
        balanceAfter: 600.0,
        description: 'Поповнення балансу карткою',
        isCashAdmin: false,
        createdAt: daysAgoKyivAt(4, 15, 50),
      },
      {
        userId: player2.id,
        amount: -240.0,
        balanceBefore: 600.0,
        balanceAfter: 360.0,
        description: 'Оплата ігрової сесії (VR / SIM Racing PRO, 2 год)',
        isCashAdmin: false,
        createdAt: daysAgoKyivAt(4, 18, 0),
      },
      {
        userId: player2.id,
        amount: -180.0,
        balanceBefore: 360.0,
        balanceAfter: 180.0,
        description: 'Оплата замовлення у барі (Red Bull x2, Coca-Cola)',
        isCashAdmin: false,
        createdAt: daysAgoKyivAt(2, 20, 15),
      },
      {
        userId: player1.id,
        amount: 500.0,
        balanceBefore: 290.0,
        balanceAfter: 790.0,
        description: 'Поповнення балансу через касу клубу (готівка)',
        isCashAdmin: true,
        createdAt: daysAgoKyivAt(1, 17, 45),
      },
      {
        userId: player1.id,
        amount: -220.0,
        balanceBefore: 790.0,
        balanceAfter: 570.0,
        description: 'Оплата ігрової сесії (VIP OLED 240Hz, 2 год)',
        isCashAdmin: false,
        createdAt: new Date(nowDate.getTime() - 1 * 3600 * 1000),
      },
      {
        userId: player1.id,
        amount: -120.0,
        balanceBefore: 570.0,
        balanceAfter: 450.0,
        description: 'Оплата ранкової сесії (Standard Zone, 2 год)',
        isCashAdmin: false,
        createdAt: daysAgoKyivAt(earlyDayOffset, 7, 30),
      },
    ],
  });

  await prisma.payment.createMany({
    data: [
      { userId: player1.id, amount: 1000.0, method: PaymentMethod.CASH, createdAt: daysAgoKyivAt(5, 19, 40) },
      { userId: player2.id, amount: 600.0, method: PaymentMethod.CARD, createdAt: daysAgoKyivAt(4, 15, 50) },
      { userId: player1.id, amount: 500.0, method: PaymentMethod.CASH, createdAt: daysAgoKyivAt(1, 17, 45) },
    ],
  });

  // 11.5 Відгуки клієнтів після завершених сесій
  await prisma.review.createMany({
    data: [
      {
        userId: player1.id,
        sessionId: sessionTodayVip.id,
        rating: 5,
        comment: 'Топові OLED 240Hz монітори, тихо і комфортно. Сервіс бару дуже швидкий!',
        createdAt: new Date(nowDate.getTime() - 50 * 60 * 1000),
      },
      {
        userId: player1.id,
        sessionId: sessionEarly.id,
        rating: 5,
        comment: 'Зручно тренуватися зранку — зал чистий, американо супер.',
        createdAt: daysAgoKyivAt(earlyDayOffset, 7, 40),
      },
      {
        userId: player2.id,
        sessionId: createdHistoricalSessions[1].id,
        rating: 4,
        comment: 'Класна кімната Bootcamp для командних ігор, FPS стабільний.',
        createdAt: daysAgoKyivAt(2, 21, 15),
      },
    ],
  });
  console.log('✅ Created Balance Ledger, Payments & 3 Reviews');

  // 12. Турніри, матчі та заявки
  const tournament = await prisma.tournament.create({
    data: {
      title: 'Obsidian CS2 Winter Masters 5v5',
      game: 'CS2',
      format: 'TEAM_5X5',
      status: TournamentStatus.REGISTRATION,
      prizePool: 25000.0,
      entryFee: 500.0,
      maxSlots: 16,
      startTime: new Date(Date.now() + 3600 * 1000 * 48),
      streamUrl: 'https://twitch.tv/obsidian_pc_club',
    },
  });

  await prisma.tournamentApplication.create({
    data: {
      tournamentId: tournament.id,
      userId: player1.id,
      teamName: 'Natus Vincere Academy',
      teamMembers: ['s1mple_pro', 'b1t_clutch', 'blade', 'jl', 'im'],
    },
  });

  await prisma.match.create({
    data: {
      tournamentId: tournament.id,
      orderIndex: 1,
      participant1: 'Natus Vincere Academy',
      participant2: 'Monte Gen',
      score1: 0,
      score2: 0,
    },
  });
  console.log('✅ Created Tournament, Application and Match');

  // 13. Досягнення (рівно 4 відповідно до ТЗ Тижня 7)
  // За ТЗ Тижня 8: сид заздалегідь закриває 3 досягнення (HOURS_10, HOURS_50, EARLY_SESSION)
  // для player1. DRINKS_10_SESSION НЕ зашивається в сид (показується живою дією на захисті).
  const achHours10 = await prisma.achievement.create({
    data: {
      code: 'HOURS_10',
      title: '10 годин у клубі',
      description: 'Провести 10 годин в ігрових сесіях клубу',
    },
  });

  const achHours50 = await prisma.achievement.create({
    data: {
      code: 'HOURS_50',
      title: '50 годин у клубі',
      description: 'Провести 50 годин в ігрових сесіях клубу',
    },
  });

  const achEarly = await prisma.achievement.create({
    data: {
      code: 'EARLY_SESSION',
      title: 'Ранній старт (до 08:00)',
      description: 'Сесія почалася до 08:00',
    },
  });

  await prisma.achievement.create({
    data: {
      code: 'DRINKS_10_SESSION',
      title: '10 напоїв за одну сесію',
      description: 'Замовити 10 напоїв за одну сесію',
    },
  });

  await prisma.userAchievement.createMany({
    data: [
      { userId: player1.id, achievementId: achHours10.id },
      { userId: player1.id, achievementId: achHours50.id },
      { userId: player1.id, achievementId: achEarly.id },
    ],
  });
  console.log('✅ Created 4 Achievements & pre-unlocked HOURS_10, HOURS_50, EARLY_SESSION for player1 (DRINKS_10_SESSION NOT seeded)');

  // 14. Сповіщення
  await prisma.notification.createMany({
    data: [
      {
        userId: player1.id,
        title: 'Ласкаво просимо до Obsidian!',
        message: 'Вам нараховано 80 бонусних балів на перший візит.',
        isRead: false,
        createdAt: daysAgoKyivAt(5, 19, 30),
      },
      {
        userId: player1.id,
        title: 'Досягнення розблоковано: 50 годин у клубі',
        message: 'Вітаємо! Ви отримали нову рамку профілю frame_50_hours.',
        isRead: false,
        createdAt: daysAgoKyivAt(1, 22, 5),
      },
      {
        userId: player2.id,
        title: 'Турнір Obsidian CS2 Winter Masters 5v5',
        message: 'Реєстрація команд відкрита! Призовий фонд — 25 000 грн.',
        isRead: false,
        createdAt: new Date(nowDate.getTime() - 2 * 3600 * 1000),
      },
      {
        userId: admin.id,
        title: 'Нагадування по ремонту PC-03',
        message: 'Запланована заміна клавіатури Logitech G Pro на місці PC-03 (Standard Zone).',
        isRead: false,
        createdAt: new Date(nowDate.getTime() - 3 * 3600 * 1000),
      },
    ],
  });
  console.log('✅ Created 4 Notifications');

  console.log('\n🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
