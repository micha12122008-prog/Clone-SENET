import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

describe('Week 8 Analytics & Full Defense Scenario Integration E2E', () => {
  jest.setTimeout(35000);
  let app: INestApplication;
  let adminToken: string;
  let clientToken: string;
  let clientId: string;
  let player1Token: string;
  let freePlaceId: string;
  let tariffId: string;
  let bookingId: string;
  let sessionId: string;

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

    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ login: 'admin@obsidianclub.ua', password: 'Password123!' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const p1Login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ login: 'player1@gmail.com', password: 'Password123!' });
    expect(p1Login.status).toBe(200);
    player1Token = p1Login.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces RBAC on all analytics endpoints', async () => {
    const endpoints = [
      '/api/analytics/dashboard-summary',
      '/api/analytics/revenue?period=week',
      '/api/analytics/utilization?period=week',
      '/api/analytics/popular?period=month',
      '/api/analytics/schedule',
    ];

    for (const url of endpoints) {
      await request(app.getHttpServer()).get(url).expect(401);
      await request(app.getHttpServer())
        .get(url)
        .set('Authorization', `Bearer ${player1Token}`)
        .expect(403);
    }
  });

  it('runs full defense scenario: register -> login -> top-up -> zone/tariff -> free place -> book -> session -> stop -> history -> analytics', async () => {
    const uniq = Date.now();
    const email = `w8_client_${uniq}@test.ua`;
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email,
        phone: `+38050${String(uniq).slice(-7)}`,
        username: `w8_user_${String(uniq).slice(-6)}`,
        password: 'Password123!',
      })
      .expect(201);

    clientId = reg.body.data.user.id;

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ login: email, password: 'Password123!' })
      .expect(200);
    clientToken = loginRes.body.data.accessToken;

    // Top-up
    await request(app.getHttpServer())
      .post('/api/payments/top-up')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ amount: 500, method: 'CARD' })
      .expect(201);

    // Zones & tariffs
    const zonesRes = await request(app.getHttpServer())
      .get('/api/zones')
      .expect(200);
    expect(zonesRes.body.data.length).toBeGreaterThanOrEqual(5);

    const tariffsRes = await request(app.getHttpServer())
      .get('/api/tariffs')
      .expect(200);
    const selectedTariff = tariffsRes.body.data[0];
    tariffId = selectedTariff.id;

    // Free places
    const computersRes = await request(app.getHttpServer())
      .get('/api/computers?status=вільно')
      .expect(200);
    const candidate = computersRes.body.data.find(
      (c: any) => !selectedTariff.zoneId || c.zoneId === selectedTariff.zoneId,
    );
    expect(candidate).toBeDefined();
    freePlaceId = candidate.id;

    // Booking (at +8h so parallel suites booking +5h never collide)
    const startTime = new Date(Date.now() + 8 * 3600 * 1000).toISOString();
    const endTime = new Date(Date.now() + 9 * 3600 * 1000).toISOString();
    const bookRes = await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        placeId: freePlaceId,
        tariffId,
        startTime,
        endTime,
      })
      .expect(201);
    bookingId = bookRes.body.data.id;
    expect(bookingId).toBeDefined();

    // Admin sees booking
    const adminBookings = await request(app.getHttpServer())
      .get('/api/bookings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminBookings.body.data.some((b: any) => b.id === bookingId)).toBe(true);

    // Start & stop session on free place
    const beforeSummary = await request(app.getHttpServer())
      .get('/api/analytics/dashboard-summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const startRes = await request(app.getHttpServer())
      .post('/api/sessions/start')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: clientId,
        computerId: freePlaceId,
        tariffId,
      })
      .expect(201);
    sessionId = startRes.body.data.sessionId || startRes.body.data.id;

    const liveRes = await request(app.getHttpServer())
      .get('/api/sessions/active')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      liveRes.body.data.some((s: any) => s.id === sessionId || s.sessionId === sessionId),
    ).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/sessions/${sessionId}/stop`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ paymentMethod: 'BALANCE' })
      .expect(201);

    // Clean up booking created in test so subsequent suites don't hit 409 Conflict
    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({});

    // Client history
    const historyRes = await request(app.getHttpServer())
      .get(`/api/users/${clientId}/sessions`)
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(Array.isArray(historyRes.body.data)).toBe(true);
    expect(
      historyRes.body.data.some((s: any) => s.id === sessionId || s.sessionId === sessionId),
    ).toBe(true);

    // Admin analytics reflect live changes
    const afterSummary = await request(app.getHttpServer())
      .get('/api/analytics/dashboard-summary')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(afterSummary.body.data.shiftRevenue.amount).toBeGreaterThanOrEqual(
      beforeSummary.body.data.shiftRevenue.amount,
    );

    const revenueDay = await request(app.getHttpServer())
      .get('/api/analytics/revenue?period=day')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(revenueDay.body.data.chartData).toHaveLength(24);

    const revenueYear = await request(app.getHttpServer())
      .get('/api/analytics/revenue?period=year')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(revenueYear.body.data.chartData).toHaveLength(12);

    const util = await request(app.getHttpServer())
      .get('/api/analytics/utilization?period=week')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(util.body.data.byZone)).toBe(true);
    expect(Array.isArray(util.body.data.peakHours)).toBe(true);

    const popular = await request(app.getHttpServer())
      .get('/api/analytics/popular?period=month')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(popular.body.data.topTariffs)).toBe(true);
    expect(Array.isArray(popular.body.data.topProducts)).toBe(true);

    const schedule = await request(app.getHttpServer())
      .get('/api/analytics/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(schedule.body.data.hours).toHaveLength(24);
    expect(Array.isArray(schedule.body.data.zones)).toBe(true);
    expect(Array.isArray(schedule.body.data.devices)).toBe(true);
  });

  it('rejects invalid custom revenue dates with 400', async () => {
    await request(app.getHttpServer())
      .get('/api/analytics/revenue?period=custom&from=2026-12-25&to=2026-12-01')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });
});
