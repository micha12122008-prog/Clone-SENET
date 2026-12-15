import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { ACHIEVEMENT_CATALOG } from './achievements.constants';
import { AchievementsService } from './achievements.service';

describe('AchievementsService (in-memory)', () => {
  let service: AchievementsService;
  let usersService: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AchievementsService,
        UsersService,
        {
          provide: PrismaService,
          useValue: { isConnected: false },
        },
      ],
    }).compile();

    service = module.get<AchievementsService>(AchievementsService);
    usersService = module.get<UsersService>(UsersService);
  });

  it('exposes strictly 4 achievements matching Week 7 specification', async () => {
    const all = await service.findAll();
    expect(all).toHaveLength(4);
    expect(all.map((a) => a.code)).toEqual(
      ACHIEVEMENT_CATALOG.map((c) => c.code),
    );
  });

  it('auto-unlocks HOURS_10 at 600 minutes and HOURS_50 at 3000 minutes', async () => {
    const userId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

    const none = await service.evaluatePlaytimeAchievements(userId, 599);
    expect(none).toEqual([]);

    const ten = await service.evaluatePlaytimeAchievements(userId, 600);
    expect(ten).toEqual(['HOURS_10']);

    const duplicateTen = await service.evaluatePlaytimeAchievements(userId, 1200);
    expect(duplicateTen).toEqual([]);

    const fifty = await service.evaluatePlaytimeAchievements(userId, 3000);
    expect(fifty).toEqual(['HOURS_50']);
  });

  it('auto-unlocks EARLY_SESSION when session starts before 08:00 Europe/Kyiv', async () => {
    const userId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

    // 10:30 Kyiv (UTC+2 in winter -> 08:30Z)
    const late = await service.evaluateSessionStartAchievement(
      userId,
      new Date('2026-12-15T08:30:00.000Z'),
    );
    expect(late).toEqual([]);

    // 07:15 Kyiv (UTC+2 in winter -> 05:15Z)
    const early = await service.evaluateSessionStartAchievement(
      userId,
      new Date('2026-12-15T05:15:00.000Z'),
    );
    expect(early).toEqual(['EARLY_SESSION']);
  });

  it('auto-unlocks DRINKS_10_SESSION when 10+ drinks ordered in one session', async () => {
    const userId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

    expect(await service.evaluateSessionDrinksAchievement(userId, 9)).toEqual([]);
    expect(await service.evaluateSessionDrinksAchievement(userId, 10)).toEqual([
      'DRINKS_10_SESSION',
    ]);
  });

  it('forbids equipping locked achievement frame and allows equipping unlocked frame', async () => {
    const userId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';

    await expect(
      service.equipFrame(userId, { frameCode: 'frame_50_hours' }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.equipFrame(userId, { frameCode: 'unknown_frame_xyz' }),
    ).rejects.toThrow(BadRequestException);

    await service.evaluatePlaytimeAchievements(userId, 3000);
    const equipped = await service.equipFrame(userId, {
      frameCode: 'frame_50_hours',
    });
    expect(equipped.avatarFrame).toBe('frame_50_hours');

    const user = await usersService.findById(userId);
    expect(user?.avatarFrame).toBe('frame_50_hours');
  });
});
