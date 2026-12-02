import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

describe('Sessions & Payments API Week 5 Integration E2E', () => {
  jest.setTimeout(35000);
  let app: INestApplication;
  let adminToken: string;
  let clientToken: string;
  let clientId: string;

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
        login: 'player1@gmail.com',
        password: 'Password123!',
      });
    clientToken = clientLoginRes.body.data.accessToken;
    clientId = clientLoginRes.body.data.user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Захист JWT та RBAC', () => {
    it('повинен повертати 401 без JWT-токена для /api/sessions/my-active та /api/payments/transactions/my', async () => {
      await request(app.getHttpServer())
        .get('/api/sessions/my-active')
        .expect(401);

      await request(app.getHttpServer())
        .get('/api/payments/transactions/my')
        .expect(401);
    });

    it('повинен повертати 403 коли CLIENT викликає ADMIN-ендпоінти сесій та каси', async () => {
      await request(app.getHttpServer())
        .post('/api/sessions/start')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ computerId: 'comp-1', tariffId: 'tariff-1' })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/payments/admin-top-up')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ userId: clientId, amount: 100, method: 'CASH' })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/payments/transactions')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(403);
    });
  });

  describe('2. Єдиний balance_ledger: навчальне поповнення клієнта + каса адміна', () => {
    it('повинен записувати обидва поповнення в один журнал транзакцій', async () => {
      const clientTopUpRes = await request(app.getHttpServer())
        .post('/api/payments/top-up')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ amount: 120, method: 'CARD' })
        .expect(201);

      expect(clientTopUpRes.body.data.isCashAdmin).toBe(false);
      expect(clientTopUpRes.body.data.status).toBe('COMPLETED');

      const adminTopUpRes = await request(app.getHttpServer())
        .post('/api/payments/admin-top-up')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ userId: clientId, amount: 200, method: 'CASH' })
        .expect(201);

      expect(adminTopUpRes.body.data.isCashAdmin).toBe(true);
      expect(adminTopUpRes.body.data.methodLabel).toBe('готівка');

      const myTxRes = await request(app.getHttpServer())
        .get('/api/payments/transactions/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      const myIds = myTxRes.body.data.map((t: any) => t.id);
      expect(myIds).toContain(clientTopUpRes.body.data.ledgerId);
      expect(myIds).toContain(adminTopUpRes.body.data.ledgerId);

      const adminTxRes = await request(app.getHttpServer())
        .get(`/api/payments/transactions?userId=${clientId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const adminIds = adminTxRes.body.data.items.map((t: any) => t.id);
      expect(adminIds).toContain(clientTopUpRes.body.data.ledgerId);
      expect(adminIds).toContain(adminTopUpRes.body.data.ledgerId);
    });
  });

  describe('3. Повний цикл сесії: check-in -> pause -> resume -> extend -> relocate -> stop -> review -> receipt/CSV', () => {
    it('повинен провести сесію від чек-іну з броні до чека CSV та відгуку', async () => {
      // Беремо перший доступний комп’ютер та тариф
      const compRes = await request(app.getHttpServer())
        .get('/api/computers?status=вільно')
        .expect(200);
      const freeComputers = compRes.body.data;
      expect(freeComputers.length).toBeGreaterThanOrEqual(2);
      const place1 = freeComputers[0];
      const place2 = freeComputers[1];

      const tariffsRes = await request(app.getHttpServer())
        .get('/api/tariffs')
        .expect(200);
      const tariff = tariffsRes.body.data[0];

      // 1. Клієнт створює бронь
      const startTime = new Date(Date.now() + 3600 * 1000 * 5).toISOString();
      const bookingRes = await request(app.getHttpServer())
        .post('/api/bookings')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          placeId: place1.id,
          tariffId: tariff.id,
          startTime,
          durationHours: 1,
        })
        .expect(201);

      const qrCode = bookingRes.body.data.qrCode;
      expect(qrCode).toBeDefined();

      // 2. Адмін запускає сесію з броні (check-in)
      const checkInRes = await request(app.getHttpServer())
        .post('/api/sessions/check-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ qrCode })
        .expect(201);

      const sessionId = checkInRes.body.data.sessionId;
      expect(sessionId).toBeDefined();
      expect(checkInRes.body.data.status).toBe('ACTIVE');

      // 3. Клієнт бачить живу сесію (GET /api/sessions/my-active)
      const myActiveRes = await request(app.getHttpServer())
        .get('/api/sessions/my-active')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      expect(myActiveRes.body.data.id).toBe(sessionId);
      expect(myActiveRes.body.data.isPaused).toBe(false);

      // 4. Адмін ставить паузу
      const pauseRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/pause`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);

      expect(pauseRes.body.data.isPaused).toBe(true);
      const costDuringPause = pauseRes.body.data.currentCost;

      // 5. Адмін знімає з паузи
      const resumeRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/resume`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);

      expect(resumeRes.body.data.isPaused).toBe(false);
      expect(costDuringPause).toBeGreaterThanOrEqual(0);

      // 6. Адмін додає час (extend)
      const extendRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/extend`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalMinutes: 30 })
        .expect(201);

      expect(extendRes.body.data.addedMinutes).toBe(30);

      // 7. Адмін пересаджує на інший вільний ПК (relocate)
      const relocateRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/relocate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newComputerId: place2.id })
        .expect(201);

      expect(relocateRes.body.data.newComputerId).toBe(place2.id);

      // 8. Клієнт достроково завершує сесію (stop)
      const stopRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/stop`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ paymentMethod: 'BALANCE' })
        .expect(201);

      expect(stopRes.body.data.status).toBe('FINISHED');
      expect(stopRes.body.data.reviewPrompt).toBe(true);

      // 9. Клієнт залишає оцінку
      const reviewRes = await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/review`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ rating: 5, comment: 'Все супер, зручна пересадка!' })
        .expect(201);

      expect(reviewRes.body.data.rating).toBe(5);

      // 10. Адмін отримує чек JSON для друку та CSV
      const receiptRes = await request(app.getHttpServer())
        .get(`/api/payments/receipt/${sessionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(receiptRes.body.data.sessionId).toBe(sessionId);
      expect(receiptRes.body.data.receiptNumber).toMatch(/^CHK-/);

      const csvRes = await request(app.getHttpServer())
        .get(`/api/payments/receipt/${sessionId}/csv`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain('Номер чеку;Клуб');
    });
  });
});
