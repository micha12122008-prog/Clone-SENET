import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentMethod, TournamentStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { UsersService } from '../users/users.service';
import {
  CreateMatchDto,
  CreateTournamentDto,
  RegisterTournamentDto,
  UpdateMatchScoreDto,
  UpdateTournamentDto,
} from './dto/tournaments.dto';

export interface InternalTournament {
  id: string;
  title: string;
  game: string;
  format: string;
  status: TournamentStatus;
  prizePool: number;
  entryFee: number;
  maxSlots: number;
  startTime: Date;
  streamUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalMatch {
  id: string;
  tournamentId: string;
  orderIndex: number;
  participant1: string;
  participant2: string;
  score1: number;
  score2: number;
  winnerName: string | null;
  createdAt: Date;
}

export interface InternalTournamentApplication {
  id: string;
  tournamentId: string;
  userId: string;
  teamName: string | null;
  teamMembers: string[];
  createdAt: Date;
}

const STATUS_LABELS_UA: Record<TournamentStatus, string> = {
  [TournamentStatus.REGISTRATION]: 'реєстрація',
  [TournamentStatus.LIVE]: 'LIVE',
  [TournamentStatus.COMPLETED]: 'завершено',
};

@Injectable()
export class TournamentsService {
  public readonly memoryTournaments = new Map<string, InternalTournament>();
  public readonly memoryMatches = new Map<string, InternalMatch>();
  public readonly memoryApplications = new Map<string, InternalTournamentApplication>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly paymentsService: PaymentsService,
  ) {
    this.initDefaultTournaments();
  }

  private initDefaultTournaments() {
    const now = new Date();
    const tId = 'tour-seed-cs2-1';
    this.memoryTournaments.set(tId, {
      id: tId,
      title: 'Obsidian CS2 Autumn Masters 5v5',
      game: 'CS2',
      format: '5×5 · Single Elimination',
      status: TournamentStatus.REGISTRATION,
      prizePool: 25000,
      entryFee: 500,
      maxSlots: 16,
      startTime: new Date(now.getTime() + 3600 * 1000 * 48),
      streamUrl: 'https://twitch.tv/obsidian_pc_club',
      createdAt: now,
      updatedAt: now,
    });

    this.memoryApplications.set('tapp-seed-1', {
      id: 'tapp-seed-1',
      tournamentId: tId,
      userId: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
      teamName: 'Natus Vincere Academy',
      teamMembers: ['s1mple_pro', 'b1t_clutch', 'blade', 'jl', 'im'],
      createdAt: now,
    });

    this.memoryMatches.set('match-seed-1', {
      id: 'match-seed-1',
      tournamentId: tId,
      orderIndex: 1,
      participant1: 'Natus Vincere Academy',
      participant2: 'Monte Gen',
      score1: 0,
      score2: 0,
      winnerName: null,
      createdAt: now,
    });
  }

  private normalizeGame(game: string): string {
    const clean = game.trim();
    const lower = clean.toLowerCase();
    if (lower === 'cs2') return 'CS2';
    if (lower === 'dota 2' || lower === 'dota2') return 'Dota 2';
    if (lower === 'valorant') return 'Valorant';
    if (lower === 'fifa') return 'FIFA';
    return clean;
  }

  private getGameFilterVariants(game: string): string[] {
    const normalized = this.normalizeGame(game);
    if (normalized === 'Dota 2') return ['Dota 2', 'DOTA2', 'dota 2', 'dota2'];
    if (normalized === 'Valorant') return ['Valorant', 'VALORANT', 'valorant'];
    if (normalized === 'CS2') return ['CS2', 'cs2'];
    if (normalized === 'FIFA') return ['FIFA', 'fifa'];
    return [game.trim()];
  }

  private normalizeStatus(status?: string): TournamentStatus | undefined {
    if (!status) return undefined;
    const lower = status.trim().toLowerCase();
    if (
      lower === 'registration' ||
      lower === 'registration_open' ||
      lower === 'реєстрація'
    ) {
      return TournamentStatus.REGISTRATION;
    }
    if (lower === 'live') {
      return TournamentStatus.LIVE;
    }
    if (lower === 'completed' || lower === 'завершено') {
      return TournamentStatus.COMPLETED;
    }
    throw new BadRequestException(
      `Некоректний статус турніру: ${status}. Допустимі: REGISTRATION, LIVE, COMPLETED`,
    );
  }

  private resolveFormat(format: string, bracketType?: string): string {
    const cleanFormat = format.trim();
    const cleanBracket = bracketType?.trim();
    if (
      cleanBracket &&
      !cleanFormat.toLowerCase().includes(cleanBracket.toLowerCase())
    ) {
      return `${cleanFormat} · ${cleanBracket}`;
    }
    return cleanFormat;
  }

  private formatTournamentSummary(t: {
    id: string;
    title: string;
    game: string;
    format: string;
    status: TournamentStatus;
    prizePool: unknown;
    entryFee: unknown;
    maxSlots: number;
    startTime: Date;
    streamUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
    registeredCount: number;
    matchesCount: number;
  }) {
    const entryFee = Number(t.entryFee);
    return {
      id: t.id,
      title: t.title,
      game: this.normalizeGame(t.game),
      format: t.format,
      status: t.status,
      statusLabel: STATUS_LABELS_UA[t.status],
      prizePool: Number(t.prizePool),
      entryFee,
      isFree: entryFee === 0,
      maxSlots: t.maxSlots,
      registeredCount: t.registeredCount,
      slotsLeft: Math.max(0, t.maxSlots - t.registeredCount),
      startTime: t.startTime,
      streamUrl: t.streamUrl,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      _count: {
        applications: t.registeredCount,
        matches: t.matchesCount,
      },
    };
  }

  async findAll(game?: string, status?: string) {
    const normalizedStatus = this.normalizeStatus(status);
    const gameVariants = game?.trim() ? this.getGameFilterVariants(game) : null;

    if (this.prisma.isConnected) {
      const where: any = {};
      if (gameVariants) where.game = { in: gameVariants };
      if (normalizedStatus) where.status = normalizedStatus;

      const items = await this.prisma.tournament.findMany({
        where,
        include: {
          _count: {
            select: { applications: true, matches: true },
          },
        },
        orderBy: { startTime: 'desc' },
      });

      return items.map((t) =>
        this.formatTournamentSummary({
          ...t,
          registeredCount: t._count.applications,
          matchesCount: t._count.matches,
        }),
      );
    }

    let items = Array.from(this.memoryTournaments.values());
    if (gameVariants) {
      const lowerSet = new Set(gameVariants.map((g) => g.toLowerCase()));
      items = items.filter((t) => lowerSet.has(t.game.toLowerCase()));
    }
    if (normalizedStatus) {
      items = items.filter((t) => t.status === normalizedStatus);
    }

    items.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return items.map((t) => {
      const registeredCount = Array.from(this.memoryApplications.values()).filter(
        (a) => a.tournamentId === t.id,
      ).length;
      const matchesCount = Array.from(this.memoryMatches.values()).filter(
        (m) => m.tournamentId === t.id,
      ).length;
      return this.formatTournamentSummary({
        ...t,
        registeredCount,
        matchesCount,
      });
    });
  }

  async findMyTournaments(userId: string) {
    if (this.prisma.isConnected) {
      const apps = await this.prisma.tournamentApplication.findMany({
        where: { userId },
        include: {
          tournament: {
            include: {
              matches: { orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }] },
              _count: { select: { applications: true, matches: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      return apps.map((app) => ({
        ...this.formatTournamentSummary({
          ...app.tournament,
          registeredCount: app.tournament._count.applications,
          matchesCount: app.tournament._count.matches,
        }),
        myApplication: {
          id: app.id,
          teamName: app.teamName,
          teamMembers: app.teamMembers,
          createdAt: app.createdAt,
        },
        matches: app.tournament.matches,
      }));
    }

    const myApps = Array.from(this.memoryApplications.values())
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return myApps
      .map((app) => {
        const t = this.memoryTournaments.get(app.tournamentId);
        if (!t) return null;
        const registeredCount = Array.from(this.memoryApplications.values()).filter(
          (a) => a.tournamentId === t.id,
        ).length;
        const matches = Array.from(this.memoryMatches.values())
          .filter((m) => m.tournamentId === t.id)
          .sort((a, b) => a.orderIndex - b.orderIndex || a.createdAt.getTime() - b.createdAt.getTime());
        return {
          ...this.formatTournamentSummary({
            ...t,
            registeredCount,
            matchesCount: matches.length,
          }),
          myApplication: {
            id: app.id,
            teamName: app.teamName,
            teamMembers: app.teamMembers,
            createdAt: app.createdAt,
          },
          matches,
        };
      })
      .filter(Boolean);
  }

  async findOne(id: string) {
    if (this.prisma.isConnected) {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id },
        include: {
          applications: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  avatarUrl: true,
                  avatarFrame: true,
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
          matches: {
            orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
          },
        },
      });

      if (!tournament) {
        throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
      }

      return {
        ...this.formatTournamentSummary({
          ...tournament,
          registeredCount: tournament.applications.length,
          matchesCount: tournament.matches.length,
        }),
        applications: tournament.applications,
        matches: tournament.matches,
      };
    }

    const tournament = this.memoryTournaments.get(id);
    if (!tournament) {
      throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
    }

    const apps = Array.from(this.memoryApplications.values())
      .filter((a) => a.tournamentId === id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const applicationsWithUsers = await Promise.all(
      apps.map(async (app) => {
        const user = await this.usersService.findById(app.userId);
        return {
          ...app,
          user: user
            ? {
                id: user.id,
                username: user.username,
                avatarUrl: user.avatarUrl || null,
                avatarFrame: user.avatarFrame || null,
              }
            : null,
        };
      }),
    );

    const matches = Array.from(this.memoryMatches.values())
      .filter((m) => m.tournamentId === id)
      .sort((a, b) => a.orderIndex - b.orderIndex || a.createdAt.getTime() - b.createdAt.getTime());

    return {
      ...this.formatTournamentSummary({
        ...tournament,
        registeredCount: applicationsWithUsers.length,
        matchesCount: matches.length,
      }),
      applications: applicationsWithUsers,
      matches,
    };
  }

  async create(dto: CreateTournamentDto) {
    const maxSlots = dto.maxSlots ?? dto.maxParticipants;
    if (!maxSlots || maxSlots < 2) {
      throw new BadRequestException('Вкажіть коректну кількість слотів (мінімум 2)');
    }

    const game = this.normalizeGame(dto.game);
    const format = this.resolveFormat(dto.format, dto.bracketType);
    const streamUrl = dto.streamUrl?.trim() || null;

    if (this.prisma.isConnected) {
      const created = await this.prisma.tournament.create({
        data: {
          title: dto.title.trim(),
          game,
          format,
          status: TournamentStatus.REGISTRATION,
          prizePool: dto.prizePool,
          entryFee: dto.entryFee,
          maxSlots,
          startTime: new Date(dto.startTime),
          streamUrl,
        },
      });

      return this.formatTournamentSummary({
        ...created,
        registeredCount: 0,
        matchesCount: 0,
      });
    }

    const now = new Date();
    const id = `tour-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const tournament: InternalTournament = {
      id,
      title: dto.title.trim(),
      game,
      format,
      status: TournamentStatus.REGISTRATION,
      prizePool: Number(dto.prizePool),
      entryFee: Number(dto.entryFee),
      maxSlots,
      startTime: new Date(dto.startTime),
      streamUrl,
      createdAt: now,
      updatedAt: now,
    };
    this.memoryTournaments.set(id, tournament);

    return this.formatTournamentSummary({
      ...tournament,
      registeredCount: 0,
      matchesCount: 0,
    });
  }

  async update(id: string, dto: UpdateTournamentDto) {
    const nextStatus = dto.status ? this.normalizeStatus(dto.status) : undefined;

    if (this.prisma.isConnected) {
      const existing = await this.prisma.tournament.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
      }

      const data: any = {};
      if (dto.title !== undefined) data.title = dto.title.trim();
      if (dto.game !== undefined) data.game = this.normalizeGame(dto.game);
      if (dto.format !== undefined) data.format = dto.format.trim();
      if (nextStatus !== undefined) data.status = nextStatus;
      if (dto.prizePool !== undefined) data.prizePool = dto.prizePool;
      if (dto.entryFee !== undefined) data.entryFee = dto.entryFee;
      if (dto.maxSlots !== undefined) data.maxSlots = dto.maxSlots;
      if (dto.startTime !== undefined) data.startTime = new Date(dto.startTime);
      if (dto.streamUrl !== undefined) data.streamUrl = dto.streamUrl?.trim() || null;

      const updated = await this.prisma.tournament.update({
        where: { id },
        data,
        include: {
          _count: { select: { applications: true, matches: true } },
        },
      });

      return this.formatTournamentSummary({
        ...updated,
        registeredCount: updated._count.applications,
        matchesCount: updated._count.matches,
      });
    }

    const existing = this.memoryTournaments.get(id);
    if (!existing) {
      throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
    }

    if (dto.title !== undefined) existing.title = dto.title.trim();
    if (dto.game !== undefined) existing.game = this.normalizeGame(dto.game);
    if (dto.format !== undefined) existing.format = dto.format.trim();
    if (nextStatus !== undefined) existing.status = nextStatus;
    if (dto.prizePool !== undefined) existing.prizePool = Number(dto.prizePool);
    if (dto.entryFee !== undefined) existing.entryFee = Number(dto.entryFee);
    if (dto.maxSlots !== undefined) existing.maxSlots = dto.maxSlots;
    if (dto.startTime !== undefined) existing.startTime = new Date(dto.startTime);
    if (dto.streamUrl !== undefined) existing.streamUrl = dto.streamUrl?.trim() || null;
    existing.updatedAt = new Date();

    const registeredCount = Array.from(this.memoryApplications.values()).filter(
      (a) => a.tournamentId === id,
    ).length;
    const matchesCount = Array.from(this.memoryMatches.values()).filter(
      (m) => m.tournamentId === id,
    ).length;

    return this.formatTournamentSummary({
      ...existing,
      registeredCount,
      matchesCount,
    });
  }

  /**
   * Подача заявки (соло або команда з ніками).
   * Якщо entryFee > 0 — списує внесок з балансу та фіксує в payments + balance_ledger.
   * Якщо entryFee === 0 — безкоштовна заявка без списання балансу.
   */
  async register(id: string, userId: string, dto: RegisterTournamentDto) {
    const cleanTeamName = dto.teamName?.trim() || null;
    const cleanMembers = Array.isArray(dto.teamMembers)
      ? dto.teamMembers.map((m) => m.trim()).filter(Boolean)
      : [];

    if (this.prisma.isConnected) {
      return this.prisma.$transaction(async (tx) => {
        const tournament = await tx.tournament.findUnique({
          where: { id },
          include: {
            _count: { select: { applications: true } },
          },
        });
        if (!tournament) {
          throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
        }
        if (tournament.status !== TournamentStatus.REGISTRATION) {
          throw new BadRequestException(
            'Реєстрація на цей турнір уже закрита',
          );
        }
        if (tournament._count.applications >= tournament.maxSlots) {
          throw new ConflictException('Усі слоти на турнір уже зайняті');
        }

        const duplicate = await tx.tournamentApplication.findUnique({
          where: {
            tournamentId_userId: {
              tournamentId: id,
              userId,
            },
          },
        });
        if (duplicate) {
          throw new ConflictException('Ви вже подали заявку на цей турнір');
        }

        const lockedUsers = await tx.$queryRaw<
          Array<{ id: string; username: string; balance: unknown; total_spent: unknown }>
        >`SELECT id, username, balance, total_spent FROM users WHERE id = ${userId} FOR UPDATE`;

        if (!lockedUsers || lockedUsers.length === 0) {
          throw new NotFoundException('Користувача не знайдено');
        }

        const userRow = lockedUsers[0];
        const entryFee = Number(tournament.entryFee);
        let newBalance = Number(userRow.balance);

        if (entryFee > 0) {
          const balanceBefore = Number(userRow.balance);
          if (balanceBefore < entryFee) {
            throw new BadRequestException(
              `Недостатньо коштів на балансі для внеску: доступно ${balanceBefore.toFixed(2)} грн, потрібно ${entryFee.toFixed(2)} грн`,
            );
          }

          const balanceAfter = Number((balanceBefore - entryFee).toFixed(2));
          newBalance = balanceAfter;

          await tx.user.update({
            where: { id: userId },
            data: {
              balance: balanceAfter,
              totalSpent: Number(
                (Number(userRow.total_spent) + entryFee).toFixed(2),
              ),
            },
          });

          await tx.payment.create({
            data: {
              userId,
              amount: entryFee,
              method: PaymentMethod.BALANCE,
            },
          });

          await tx.balanceLedger.create({
            data: {
              userId,
              amount: -entryFee,
              balanceBefore,
              balanceAfter,
              description: `Вступний внесок на турнір «${tournament.title}»`,
              isCashAdmin: false,
            },
          });
        }

        const members =
          cleanMembers.length > 0 ? cleanMembers : [userRow.username];

        const application = await tx.tournamentApplication.create({
          data: {
            tournamentId: id,
            userId,
            teamName: cleanTeamName,
            teamMembers: members,
          },
        });

        return {
          message:
            entryFee > 0
              ? `Заявку на турнір зареєстровано. З балансу списано ${entryFee.toFixed(2)} грн.`
              : 'Безкоштовну заявку на турнір успішно зареєстровано.',
          chargedAmount: entryFee,
          isFree: entryFee === 0,
          newBalance,
          application,
        };
      });
    }

    const tournament = this.memoryTournaments.get(id);
    if (!tournament) {
      throw new NotFoundException(`Турнір з ID ${id} не знайдено`);
    }
    if (tournament.status !== TournamentStatus.REGISTRATION) {
      throw new BadRequestException('Реєстрація на цей турнір уже закрита');
    }

    const currentApps = Array.from(this.memoryApplications.values()).filter(
      (a) => a.tournamentId === id,
    );
    if (currentApps.length >= tournament.maxSlots) {
      throw new ConflictException('Усі слоти на турнір уже зайняті');
    }
    if (currentApps.some((a) => a.userId === userId)) {
      throw new ConflictException('Ви вже подали заявку на цей турнір');
    }

    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }

    const entryFee = Number(tournament.entryFee);
    let newBalance = Number(user.balance);

    if (entryFee > 0) {
      const balanceBefore = Number(user.balance);
      if (balanceBefore < entryFee) {
        throw new BadRequestException(
          `Недостатньо коштів на балансі для внеску: доступно ${balanceBefore.toFixed(2)} грн, потрібно ${entryFee.toFixed(2)} грн`,
        );
      }
      const balanceAfter = Number((balanceBefore - entryFee).toFixed(2));
      user.balance = balanceAfter;
      user.totalSpent = Number(
        (Number(user.totalSpent || 0) + entryFee).toFixed(2),
      );
      user.updatedAt = new Date();
      newBalance = balanceAfter;

      this.paymentsService.recordInMemoryTournamentFee({
        userId: user.id,
        username: user.username,
        amount: entryFee,
        balanceBefore,
        balanceAfter,
        description: `Вступний внесок на турнір «${tournament.title}»`,
      });
    }

    const members = cleanMembers.length > 0 ? cleanMembers : [user.username];
    const appId = `tapp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const application: InternalTournamentApplication = {
      id: appId,
      tournamentId: id,
      userId,
      teamName: cleanTeamName,
      teamMembers: members,
      createdAt: new Date(),
    };
    this.memoryApplications.set(appId, application);

    return {
      message:
        entryFee > 0
          ? `Заявку на турнір зареєстровано. З балансу списано ${entryFee.toFixed(2)} грн.`
          : 'Безкоштовну заявку на турнір успішно зареєстровано.',
      chargedAmount: entryFee,
      isFree: entryFee === 0,
      newBalance,
      application,
    };
  }

  /**
   * Додавання матчу в упорядкований список (без автопереможця — winnerName завжди null).
   */
  async createMatch(tournamentId: string, dto: CreateMatchDto) {
    if (this.prisma.isConnected) {
      const tournament = await this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        include: { matches: { select: { orderIndex: true } } },
      });
      if (!tournament) {
        throw new NotFoundException(`Турнір з ID ${tournamentId} не знайдено`);
      }

      const maxIndex = tournament.matches.reduce(
        (max, m) => Math.max(max, m.orderIndex),
        0,
      );
      const orderIndex = dto.orderIndex ?? maxIndex + 1;

      return this.prisma.match.create({
        data: {
          tournamentId,
          orderIndex,
          participant1: dto.participant1.trim(),
          participant2: dto.participant2.trim(),
          score1: dto.score1 ?? 0,
          score2: dto.score2 ?? 0,
          winnerName: null,
        },
      });
    }

    const tournament = this.memoryTournaments.get(tournamentId);
    if (!tournament) {
      throw new NotFoundException(`Турнір з ID ${tournamentId} не знайдено`);
    }

    const existingMatches = Array.from(this.memoryMatches.values()).filter(
      (m) => m.tournamentId === tournamentId,
    );
    const maxIndex = existingMatches.reduce(
      (max, m) => Math.max(max, m.orderIndex),
      0,
    );
    const orderIndex = dto.orderIndex ?? maxIndex + 1;

    const matchId = `match-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const match: InternalMatch = {
      id: matchId,
      tournamentId,
      orderIndex,
      participant1: dto.participant1.trim(),
      participant2: dto.participant2.trim(),
      score1: dto.score1 ?? 0,
      score2: dto.score2 ?? 0,
      winnerName: null,
      createdAt: new Date(),
    };
    this.memoryMatches.set(matchId, match);
    return match;
  }

  /**
   * Оновлення рахунку та/або вписування переможця матчу адміністратором.
   */
  async updateMatch(
    tournamentId: string,
    matchId: string,
    dto: UpdateMatchScoreDto,
  ) {
    const incomingWinner =
      dto.winnerName !== undefined ? dto.winnerName : dto.winnerId;

    if (this.prisma.isConnected) {
      const existing = await this.prisma.match.findUnique({
        where: { id: matchId },
      });
      if (!existing || existing.tournamentId !== tournamentId) {
        throw new NotFoundException(
          `Матч ${matchId} у турнірі ${tournamentId} не знайдено`,
        );
      }

      const data: any = {};
      if (dto.participant1 !== undefined) data.participant1 = dto.participant1.trim();
      if (dto.participant2 !== undefined) data.participant2 = dto.participant2.trim();
      if (dto.orderIndex !== undefined) data.orderIndex = dto.orderIndex;
      if (dto.score1 !== undefined) data.score1 = dto.score1;
      if (dto.score2 !== undefined) data.score2 = dto.score2;
      if (incomingWinner !== undefined) {
        data.winnerName = incomingWinner?.trim() || null;
      }

      return this.prisma.match.update({
        where: { id: matchId },
        data,
      });
    }

    const match = this.memoryMatches.get(matchId);
    if (!match || match.tournamentId !== tournamentId) {
      throw new NotFoundException(
        `Матч ${matchId} у турнірі ${tournamentId} не знайдено`,
      );
    }

    if (dto.participant1 !== undefined) match.participant1 = dto.participant1.trim();
    if (dto.participant2 !== undefined) match.participant2 = dto.participant2.trim();
    if (dto.orderIndex !== undefined) match.orderIndex = dto.orderIndex;
    if (dto.score1 !== undefined) match.score1 = dto.score1;
    if (dto.score2 !== undefined) match.score2 = dto.score2;
    if (incomingWinner !== undefined) {
      match.winnerName = incomingWinner?.trim() || null;
    }

    return match;
  }

  async deleteMatch(tournamentId: string, matchId: string) {
    if (this.prisma.isConnected) {
      const existing = await this.prisma.match.findUnique({
        where: { id: matchId },
      });
      if (!existing || existing.tournamentId !== tournamentId) {
        throw new NotFoundException(
          `Матч ${matchId} у турнірі ${tournamentId} не знайдено`,
        );
      }

      await this.prisma.match.delete({ where: { id: matchId } });
      return {
        deleted: true,
        matchId,
        message: 'Матч видалено зі списку турніру',
      };
    }

    const match = this.memoryMatches.get(matchId);
    if (!match || match.tournamentId !== tournamentId) {
      throw new NotFoundException(
        `Матч ${matchId} у турнірі ${tournamentId} не знайдено`,
      );
    }
    this.memoryMatches.delete(matchId);
    return {
      deleted: true,
      matchId,
      message: 'Матч видалено зі списку турніру',
    };
  }
}
