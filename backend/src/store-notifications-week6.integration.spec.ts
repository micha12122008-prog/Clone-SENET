import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderStatus } from '@prisma/client';
import * as request from 'supertest';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

describe('Store, Notifications & Feedback API Week 6 Integration E2E', () => {
  jest.setTimeout(35000);
  let app: INestApplication;
  let adminToken: string;
  let clientToken: string;
  let clientId: string;
  let clientPhone: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformInterceptor());

    await app.init();

    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        login: 'admin@obsidianclub.ua',
        password: 'Password123!',
      });
    adminToken = adminLoginRes.body.data.accessToken;

    const clientLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        login: 'player2@gmail.com',
        password: 'Password123!',
      });
    clientToken = clientLoginRes.body.data.accessToken;
    clientId = clientLoginRes.body.data.user.id;
    clientPhone = clientLoginRes.body.data.user.phone;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Захист JWT та RBAC', () => {
    it('повинен повертати 401 без токена для захищених роутів Тижня 6', async () => {
      await request(app.getHttpServer()).get('/api/notifications').expect(401);
      await request(app.getHttpServer()).get('/api/store/orders/my').expect(401);
      await request(app.getHttpServer()).post('/api/orders').send({ items: [] }).expect(401);
      await request(app.getHttpServer()).post('/api/feedback').send({ message: 'hi' }).expect(401);
    });

    it('повинен повертати 403 коли CLIENT викликає ADMIN-ендпоінти меню, замовлень, розсилки та відгуків', async () => {
      await request(app.getHttpServer())
        .post('/api/store/menu')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ name: 'Test', category: 'Кава', price: 50 })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/store/orders')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/notifications/broadcast')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ title: 'Spam', message: 'Test' })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/feedback')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(403);
    });
  });

  describe('2. Меню бару (7 категорій, «Димочок», статична акція, CRUD)', () => {
    it('повинен віддавати всі 7 категорій, позицію «Димочок» та статичний рядок акції', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/store/menu')
        .expect(200);

      const data = res.body.data;
      expect(typeof data.promo).toBe('string');
      expect(data.categories).toEqual(
        expect.arrayContaining([
          'Кава',
          'Енергетики',
          'Газовані напої',
          'Чай',
          'Снеки',
          'Фастфуд',
          'Десерти',
        ]),
      );
      expect(data.items.some((i: any) => i.name === 'Димочок')).toBe(true);
    });

    it('повинен дозволяти ADMIN створювати, оновлювати та видаляти позицію меню', async () => {
      const created = await request(app.getHttpServer())
        .post('/api/store/menu')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Флет Вайт',
          category: 'Кава',
          description: 'Подвійний шот еспресо з молоком',
          price: 75,
        })
        .expect(201);

      const itemId = created.body.data.id;
      expect(created.body.data.name).toBe('Флет Вайт');

      const updated = await request(app.getHttpServer())
        .patch(`/api/store/menu/${itemId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ price: 80, isAvailable: false })
        .expect(200);
      expect(updated.body.data.price).toBe(80);
      expect(updated.body.data.isAvailable).toBe(false);

      const deleted = await request(app.getHttpServer())
        .delete(`/api/store/menu/${itemId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(deleted.body.data.deleted).toBe(true);
    });
  });

  describe('3. Повний сценарій Тижня 6: Сесія -> Замовлення -> Баланс -> Статуси -> Сповіщення -> Відгук/Фідбек', () => {
    it('повинен забороняти замовлення без активної сесії, а під час сесії проводити весь цикл', async () => {
      // Переконуємося, що у клієнта немає незавершеної сесії з попередніх запусків
      const existingActive = await request(app.getHttpServer())
        .get('/api/sessions/my-active')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      if (existingActive.body.data?.id) {
        await request(app.getHttpServer())
          .post(`/api/sessions/${existingActive.body.data.id}/stop`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ paymentMethod: 'CASH' });
      }

      // Отримуємо ID «Димочок» з меню
      const menuRes = await request(app.getHttpServer())
        .get('/api/store/products')
        .expect(200);
      const dymochok = menuRes.body.data.find((m: any) => m.name === 'Димочок');
      expect(dymochok).toBeDefined();

      // Без активної сесії замовлення відхиляється (400)
      await request(app.getHttpServer())
        .post('/api/store/orders')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          items: [{ menuItemId: dymochok.id, quantity: 1 }],
          paymentType: 'BALANCE',
        })
        .expect(400);

      // Поповнюємо баланс клієнта, щоб тест не залежав від попередніх запусків
      await request(app.getHttpServer())
        .post('/api/payments/top-up')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ amount: 300, method: 'CARD' })
        .expect(201);

      // Знаходимо вільне місце з кінця списку (щоб не перетинатися з паралельними тестами) та тариф
      const placesRes = await request(app.getHttpServer())
        .get('/api/computers')
        .expect(200);
      const freePlace = [...placesRes.body.data]
        .reverse()
        .find((p: any) => p.status === 'вільно');
      expect(freePlace).toBeDefined();

      const tariffsRes = await request(app.getHttpServer())
        .get('/api/tariffs')
        .expect(200);
      const tariff = tariffsRes.body.data[0];

      // 1) Старт активної сесії адміном
      const startRes = await request(app.getHttpServer())
        .post('/api/sessions/start')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          computerId: freePlace.id,
          tariffId: tariff.id,
          userId: clientId,
        })
        .expect(201);
      const sessionId = startRes.body.data.sessionId;

      // 3) Клієнт створює замовлення під час сесії з оплатою з балансу
      const orderRes = await request(app.getHttpServer())
        .post('/api/store/orders')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          items: [{ menuItemId: dymochok.id, quantity: 1 }],
          paymentType: 'BALANCE',
        })
        .expect(201);

      const orderId = orderRes.body.data.id;
      expect(orderRes.body.data.sessionId).toBe(sessionId);
      expect(orderRes.body.data.placeNumber).toBe(freePlace.number);
      expect(orderRes.body.data.placeName).toBe(freePlace.name);
      expect(orderRes.body.data.zoneName).toBeTruthy();
      expect(orderRes.body.data.status).toBe(OrderStatus.new);

      // Списання замовлення видно в balance_ledger
      const ledgerRes = await request(app.getHttpServer())
        .get('/api/payments/transactions/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(
        ledgerRes.body.data.some(
          (tx: any) =>
            tx.amount === -dymochok.price &&
            tx.description.includes('Замовлення в барі'),
        ),
      ).toBe(true);

      // 4) Друге замовлення через аліас /api/orders з оплатою на місці (CASH)
      const cashOrderRes = await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          items: [{ productId: dymochok.id, quantity: 1 }],
          paymentType: 'CASH',
        })
        .expect(201);
      expect(cashOrderRes.body.data.paymentType).toBe('CASH');

      // 5) Адмін бачить чергу і змінює статус: new -> preparing -> issued
      const queueRes = await request(app.getHttpServer())
        .get('/api/store/orders?status=new')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(queueRes.body.data.some((o: any) => o.id === orderId)).toBe(true);

      await request(app.getHttpServer())
        .patch(`/api/store/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: OrderStatus.preparing })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: OrderStatus.issued })
        .expect(200);

      // Клієнт бачить той самий статус issued
      const myOrdersRes = await request(app.getHttpServer())
        .get('/api/store/orders/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      const updatedOrder = myOrdersRes.body.data.find((o: any) => o.id === orderId);
      expect(updatedOrder.status).toBe(OrderStatus.issued);
      expect(updatedOrder.statusLabel).toBe('видано');

      // 6) Тригери сповіщень: OTP + Бронь + Завершення сесії («Наступний візит»)
      await request(app.getHttpServer())
        .post('/api/auth/otp/send')
        .send({ target: clientPhone, type: 'PASSWORD_RESET' })
        .expect(200);

      const futureStart = new Date(Date.now() + 3600 * 1000 * 120).toISOString();
      const bookingRes = await request(app.getHttpServer())
        .post('/api/bookings')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          placeId: freePlace.id,
          tariffId: tariff.id,
          startTime: futureStart,
          durationHours: 1,
        })
        .expect(201);

      // Прибираємо тестову бронь (правило 2 годин дозволяє, бо до старту 120 год)
      await request(app.getHttpServer())
        .post(`/api/bookings/${bookingRes.body.data.id}/cancel`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ reason: 'Cleanup after week 6 test' })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/stop`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ paymentMethod: 'BALANCE' })
        .expect(201);

      const notifRes = await request(app.getHttpServer())
        .get('/api/notifications')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      const types = notifRes.body.data.items.map((n: any) => n.type);
      expect(types).toEqual(
        expect.arrayContaining(['ORDER', 'OTP', 'BOOKING', 'NEXT_VISIT']),
      );

      const firstUnread = notifRes.body.data.items.find((n: any) => !n.isRead);
      await request(app.getHttpServer())
        .patch(`/api/notifications/${firstUnread.id}/read`)
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/notifications/read-all')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(201);

      const afterReadAll = await request(app.getHttpServer())
        .get('/api/notifications')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(afterReadAll.body.data.unreadCount).toBe(0);

      // 7) Відгук після сесії + проста форма зворотного зв'язку
      await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/review`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ rating: 5, comment: 'Швидка доставка Димочка до ПК!' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/feedback')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          rating: 5,
          message: 'Сподобалась нова система сповіщень у застосунку.',
        })
        .expect(201);

      const allFeedback = await request(app.getHttpServer())
        .get('/api/feedback')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(allFeedback.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });
});
