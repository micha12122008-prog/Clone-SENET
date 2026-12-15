import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AchievementsService } from './modules/achievements/achievements.service';

describe('Tournaments, Client Card, Profile & Achievements Week 7 Integration E2E', () => {
  jest.setTimeout(35000);
  let app: INestApplication;
  let adminToken: string;
  let clientToken: string;
  let clientId: string;
  let clientUsername: string;
  let clientPhone: string;
  let achievementsService: AchievementsService;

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
    achievementsService = moduleFixture.get<AchievementsService>(AchievementsService);

    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        login: 'admin@obsidianclub.ua',
        password: 'Password123!',
      });
    adminToken = adminLoginRes.body.data.accessToken;

    const suffix = `${Date.now()}${Math.floor(Math.random() * 100)}`;
    clientUsername = `w7_user_${suffix}`;
    clientPhone = `+38067${suffix.slice(-7)}`;
    const clientEmail = `w7_${suffix}@test.local`;

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: clientEmail,
        phone: clientPhone,
        username: clientUsername,
        password: 'Password123!',
        firstName: 'Тест',
        lastName: 'Тиждень7',
      })
      .expect(201);

    const clientLoginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        login: clientEmail,
        password: 'Password123!',
      })
      .expect(200);
    clientToken = clientLoginRes.body.data.accessToken;
    clientId = clientLoginRes.body.data.user.id;

    await request(app.getHttpServer())
      .post('/api/payments/admin-top-up')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userId: clientId,
        amount: 300,
        method: 'CASH',
        description: 'Початковий баланс для e2e Тижня 7',
      })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Захист JWT та RBAC', () => {
    it('повинен повертати 401 без токена та 403 при спробі CLIENT виконати дії ADMIN', async () => {
      await request(app.getHttpServer()).get('/api/tournaments/my').expect(401);
      await request(app.getHttpServer()).get('/api/achievements/my').expect(401);
      await request(app.getHttpServer()).get('/api/users/profile').expect(401);
      await request(app.getHttpServer()).get('/api/sessions/my').expect(401);

      await request(app.getHttpServer())
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          title: 'Unauthorized Tour',
          game: 'CS2',
          format: '1×1',
          prizePool: 1000,
          entryFee: 0,
          maxSlots: 8,
          startTime: '2026-12-30T14:00:00.000Z',
        })
        .expect(403);
    });
  });

  describe('2. Турніри: створення, матчі, платна/безкоштовна заявка', () => {
    let paidTournamentId: string;
    let freeTournamentId: string;
    let matchId: string;

    it('адмін створює платний та безкоштовний турніри з форматом та URL стріму без автосітки', async () => {
      const paidRes = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Week 7 Paid Valorant Cup',
          game: 'Valorant',
          format: '5×5 · Single Elimination',
          prizePool: 15000,
          entryFee: 50,
          maxSlots: 8,
          startTime: '2026-12-25T16:00:00.000Z',
          streamUrl: 'https://twitch.tv/obsidian_pc_club',
        })
        .expect(201);

      paidTournamentId = paidRes.body.data.id;
      expect(paidRes.body.data.format).toBe('5×5 · Single Elimination');
      expect(paidRes.body.data.streamUrl).toBe('https://twitch.tv/obsidian_pc_club');
      expect(paidRes.body.data.isFree).toBe(false);

      const freeRes = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Week 7 Free FIFA Cup',
          game: 'FIFA',
          format: '1×1 · Round Robin',
          prizePool: 3000,
          entryFee: 0,
          maxSlots: 16,
          startTime: '2026-12-26T14:00:00.000Z',
          streamUrl: 'https://youtube.com/@obsidian_pc_club',
        })
        .expect(201);

      freeTournamentId = freeRes.body.data.id;
      expect(freeRes.body.data.isFree).toBe(true);

      const detail = await request(app.getHttpServer())
        .get(`/api/tournaments/${paidTournamentId}`)
        .expect(200);
      expect(detail.body.data.matches).toHaveLength(0);
    });

    it('фільтр списку турнірів за грою і статусом працює', async () => {
      const filtered = await request(app.getHttpServer())
        .get('/api/tournaments')
        .query({ game: 'Valorant', status: 'реєстрація' })
        .expect(200);
      expect(filtered.body.data.some((t: any) => t.id === paidTournamentId)).toBe(true);
    });

    it('платна заявка списує баланс і записує в журнал, а безкоштовна — не списує', async () => {
      const profileBefore = await request(app.getHttpServer())
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      const balanceBefore = Number(profileBefore.body.data.balance);

      const paidReg = await request(app.getHttpServer())
        .post(`/api/tournaments/${paidTournamentId}/register`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          teamName: 'B1T Squad',
          teamMembers: ['b1t_clutch', 'player_a', 'player_b', 'player_c', 'player_d'],
        })
        .expect(201);

      expect(paidReg.body.data.chargedAmount).toBe(50);
      expect(paidReg.body.data.newBalance).toBe(Number((balanceBefore - 50).toFixed(2)));

      const freeReg = await request(app.getHttpServer())
        .post(`/api/tournaments/${freeTournamentId}/register`)
        .set('Authorization', `Bearer ${clientToken}`)
        .send({})
        .expect(201);

      expect(freeReg.body.data.chargedAmount).toBe(0);
      expect(freeReg.body.data.isFree).toBe(true);
      expect(freeReg.body.data.newBalance).toBe(Number((balanceBefore - 50).toFixed(2)));

      const myTours = await request(app.getHttpServer())
        .get('/api/tournaments/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(myTours.body.data.some((t: any) => t.id === paidTournamentId)).toBe(true);
      expect(myTours.body.data.some((t: any) => t.id === freeTournamentId)).toBe(true);
    });

    it('матч створюється без переможця, і переможець з’являється лише після вписування адміном', async () => {
      const mRes = await request(app.getHttpServer())
        .post(`/api/tournaments/${paidTournamentId}/matches`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          participant1: 'B1T Squad',
          participant2: 'Obsidian Five',
        })
        .expect(201);

      matchId = mRes.body.data.id;
      expect(mRes.body.data.winnerName).toBeNull();

      const updRes = await request(app.getHttpServer())
        .patch(`/api/tournaments/${paidTournamentId}/matches/${matchId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          score1: 13,
          score2: 7,
          winnerName: 'B1T Squad',
        })
        .expect(200);
      expect(updRes.body.data.winnerName).toBe('B1T Squad');
      expect(updRes.body.data.score1).toBe(13);
    });
  });

  describe('3. Пошук клієнта, історія сесій та готівкове поповнення (Admin)', () => {
    it('пошук за ніком і телефоном знаходить клієнта, готівкове поповнення пише в той самий баланс-журнал', async () => {
      const byNick = await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ search: clientUsername })
        .expect(200);
      expect(byNick.body.data.items.some((u: any) => u.id === clientId)).toBe(true);

      const byPhone = await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ search: clientPhone })
        .expect(200);
      expect(byPhone.body.data.items.some((u: any) => u.id === clientId)).toBe(true);

      const topUp = await request(app.getHttpServer())
        .post('/api/payments/admin-top-up')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          userId: clientId,
          amount: 200,
          method: 'CASH',
          description: 'Готівка на касі Тиждень 7',
        })
        .expect(201);
      expect(topUp.body.data.isCashAdmin).toBe(true);

      const txRes = await request(app.getHttpServer())
        .get('/api/payments/transactions')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ userId: clientId })
        .expect(200);
      expect(txRes.body.data.items.some((t: any) => t.description.includes('Готівка на касі Тиждень 7'))).toBe(true);

      const sessHistory = await request(app.getHttpServer())
        .get(`/api/users/${clientId}/sessions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(Array.isArray(sessHistory.body.data)).toBe(true);
    });
  });

  describe('4. Досягнення (рівно 4) та автоматична видача', () => {
    it('повертає рівно 4 досягнення і автоматично видає «10 напоїв за одну сесію» та решту правил', async () => {
      const listRes = await request(app.getHttpServer())
        .get('/api/achievements')
        .expect(200);
      expect(listRes.body.data).toHaveLength(4);

      const placesRes = await request(app.getHttpServer())
        .get('/api/computers')
        .expect(200);
      const freePlaces = placesRes.body.data.filter((p: any) => p.status === 'вільно');
      const freePlace = freePlaces[freePlaces.length - 1];
      const tariffsRes = await request(app.getHttpServer())
        .get('/api/tariffs')
        .expect(200);
      const tariff = tariffsRes.body.data[0];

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

      const menuRes = await request(app.getHttpServer())
        .get('/api/store/menu')
        .expect(200);
      const drink = menuRes.body.data.items.find(
        (m: any) => m.category === 'Газовані напої' || m.category === 'Кава',
      );

      await request(app.getHttpServer())
        .post('/api/orders')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          paymentType: 'CASH',
          items: [{ menuItemId: drink.id, quantity: 10 }],
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/api/sessions/${sessionId}/stop`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ paymentMethod: 'CASH' })
        .expect(201);

      const myAchRes = await request(app.getHttpServer())
        .get('/api/achievements/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      const drinksAch = myAchRes.body.data.find(
        (a: any) => a.code === 'DRINKS_10_SESSION',
      );
      expect(drinksAch.isUnlocked).toBe(true);

      const equipRes = await request(app.getHttpServer())
        .post('/api/achievements/equip-frame')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ frameCode: 'frame_10_drinks' })
        .expect(201);
      expect(equipRes.body.data.avatarFrame).toBe('frame_10_drinks');

      // Перевірка 3-х інших правил (ранковий старт < 08:00, 10 год, 50 год)
      await achievementsService.evaluateSessionStartAchievement(
        clientId,
        new Date('2026-12-15T05:00:00.000Z'),
      );
      await achievementsService.evaluatePlaytimeAchievements(clientId, 3000);

      const allUnlockedRes = await request(app.getHttpServer())
        .get('/api/achievements/my')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(allUnlockedRes.body.data.every((a: any) => a.isUnlocked)).toBe(true);
    });
  });

  describe('5. Профіль, Налаштування, «Поділитися» та заглушки', () => {
    it('оновлює профіль, повертає публічне посилання для «Поділитися», змінює пароль і не видаляє акаунт при заглушці', async () => {
      const assetsRes = await request(app.getHttpServer())
        .get('/api/users/profile/assets')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(assetsRes.body.data.avatars.length).toBeGreaterThan(0);

      await request(app.getHttpServer())
        .patch('/api/users/profile')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          profileStatus: 'Топ-фрагер Obsidian',
          avatarUrl: assetsRes.body.data.avatars[0].url,
          bannerUrl: assetsRes.body.data.banners[0].url,
        })
        .expect(200);

      const shareRes = await request(app.getHttpServer())
        .get(`/api/users/share/${clientUsername}`)
        .expect(200);
      expect(shareRes.body.data.profileStatus).toBe('Топ-фрагер Obsidian');
      expect(shareRes.body.data.sharePath).toBe(`/profile/${clientUsername}`);
      expect(shareRes.body.data.email).toBeUndefined();

      await request(app.getHttpServer())
        .patch('/api/users/settings')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({
          notifications: { promos: false },
          privacy: { showPlaytime: true },
        })
        .expect(200);

      // Зміна пароля і повернення назад
      await request(app.getHttpServer())
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ currentPassword: 'Password123!', newPassword: 'NewPassword123!' })
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${clientToken}`)
        .send({ currentPassword: 'NewPassword123!', newPassword: 'Password123!' })
        .expect(200);

      // Заглушка видалення акаунта
      const delRes = await request(app.getHttpServer())
        .delete('/api/users/account')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);
      expect(delRes.body.data.deleted).toBe(false);
      expect(delRes.body.data.stub).toBe(true);

      // Акаунт усе ще існує
      await request(app.getHttpServer())
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${clientToken}`)
        .expect(200);

      // Заглушки юридичних сторінок
      const legalRes = await request(app.getHttpServer())
        .get('/api/settings/legal')
        .expect(200);
      expect(legalRes.body.data.stub).toBe(true);
      expect(legalRes.body.data.pages[0].content).toBeNull();
    });
  });
});
