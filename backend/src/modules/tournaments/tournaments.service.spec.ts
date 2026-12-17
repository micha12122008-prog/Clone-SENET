import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TournamentStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { UsersService } from '../users/users.service';
import { TournamentsService } from './tournaments.service';

describe('TournamentsService (in-memory)', () => {
  let service: TournamentsService;
  let usersService: UsersService;
  let paymentsService: PaymentsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TournamentsService,
        UsersService,
        PaymentsService,
        {
          provide: PrismaService,
          useValue: { isConnected: false },
        },
        {
          provide: 'SessionsService',
          useValue: {},
        },
      ],
    })
      .overrideProvider(PaymentsService)
      .useValue(
        new PaymentsService(
          { isConnected: false } as any,
          new UsersService({ isConnected: false } as any),
          {} as any,
        ),
      )
      .compile();

    service = module.get<TournamentsService>(TournamentsService);
    usersService = module.get<UsersService>(UsersService);
    paymentsService = module.get<PaymentsService>(PaymentsService);
  });

  it('creates a tournament with format field and streamUrl without generating matches', async () => {
    const created = await service.create({
      title: 'Obsidian Valorant Cup',
      game: 'Valorant',
      format: '5×5 · Single Elimination',
      prizePool: 10000,
      entryFee: 100,
      maxSlots: 8,
      startTime: '2026-12-25T16:00:00.000Z',
      streamUrl: 'https://twitch.tv/obsidian_pc_club',
    });

    expect(created.title).toBe('Obsidian Valorant Cup');
    expect(created.game).toBe('Valorant');
    expect(created.format).toBe('5×5 · Single Elimination');
    expect(created.streamUrl).toBe('https://twitch.tv/obsidian_pc_club');
    expect(created.status).toBe(TournamentStatus.REGISTRATION);

    const details = await service.findOne(created.id);
    expect(details.matches).toHaveLength(0);
  });

  it('deducts entryFee on paid tournament registration and records in ledger', async () => {
    const paid = await service.create({
      title: 'Paid CS2 Cup',
      game: 'CS2',
      format: '1×1 · Round Robin',
      prizePool: 5000,
      entryFee: 150,
      maxSlots: 16,
      startTime: '2026-12-26T16:00:00.000Z',
    });

    const playerId = 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f';
    const beforeUser = await usersService.findById(playerId);
    const balanceBefore = Number(beforeUser!.balance);

    const res = await service.register(paid.id, playerId, {
      teamMembers: ['s1mple_pro'],
    });

    expect(res.chargedAmount).toBe(150);
    expect(res.isFree).toBe(false);
    expect(res.newBalance).toBe(balanceBefore - 150);

    const afterUser = await usersService.findById(playerId);
    expect(Number(afterUser!.balance)).toBe(balanceBefore - 150);

    const txs = await paymentsService.getMyTransactions(playerId);
    expect(txs[0].amount).toBe(-150);
    expect(txs[0].type).toBe('TOURNAMENT_FEE');
  });

  it('does not deduct balance on free tournament registration', async () => {
    const freeTour = await service.create({
      title: 'Free FIFA Cup',
      game: 'FIFA',
      format: '1×1 · Single Elimination',
      prizePool: 2000,
      entryFee: 0,
      maxSlots: 8,
      startTime: '2026-12-27T14:00:00.000Z',
    });

    const playerId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';
    const beforeUser = await usersService.findById(playerId);
    const balanceBefore = Number(beforeUser!.balance);

    const res = await service.register(freeTour.id, playerId, {});
    expect(res.chargedAmount).toBe(0);
    expect(res.isFree).toBe(true);
    expect(res.newBalance).toBe(balanceBefore);
  });

  it('rejects duplicate registration and insufficient balance', async () => {
    const expensive = await service.create({
      title: 'High Stakes Dota 2',
      game: 'Dota 2',
      format: '5×5 · Double Elimination',
      prizePool: 50000,
      entryFee: 9999,
      maxSlots: 8,
      startTime: '2026-12-28T14:00:00.000Z',
    });

    const playerId = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';
    await expect(service.register(expensive.id, playerId, {})).rejects.toThrow(
      BadRequestException,
    );

    const freeTour = await service.create({
      title: 'Open Cup',
      game: 'CS2',
      format: '1×1',
      prizePool: 0,
      entryFee: 0,
      maxSlots: 8,
      startTime: '2026-12-28T15:00:00.000Z',
    });
    await service.register(freeTour.id, playerId, {});
    await expect(service.register(freeTour.id, playerId, {})).rejects.toThrow(
      ConflictException,
    );
  });

  it('creates matches with winnerName=null and updates winnerName only when admin sets it', async () => {
    const tour = await service.create({
      title: 'Match List Tour',
      game: 'CS2',
      format: '1×1',
      prizePool: 1000,
      entryFee: 0,
      maxSlots: 4,
      startTime: '2026-12-29T12:00:00.000Z',
    });

    const m1 = await service.createMatch(tour.id, {
      participant1: 's1mple_pro',
      participant2: 'b1t_clutch',
    });
    expect(m1.orderIndex).toBe(1);
    expect(m1.winnerName).toBeNull();

    const updated = await service.updateMatch(tour.id, m1.id, {
      score1: 13,
      score2: 9,
      winnerName: 's1mple_pro',
    });
    expect(updated.score1).toBe(13);
    expect(updated.score2).toBe(9);
    expect(updated.winnerName).toBe('s1mple_pro');

    await expect(
      service.updateMatch(tour.id, 'non-existent', { score1: 1 }),
    ).rejects.toThrow(NotFoundException);
  });
});
