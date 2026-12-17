import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { RegisterDto } from '../auth/dto/auth.dto';
import { UpdateProfileDto, UpdateUserSettingsDto } from './dto/users.dto';

export interface InternalUser {
  id: string;
  email: string;
  phone: string;
  username: string;
  passwordHash: string;
  firstName?: string | null;
  lastName?: string | null;
  birthDate?: Date | null;
  avatarUrl?: string | null;
  avatarFrame?: string | null;
  bannerUrl?: string | null;
  role: UserRole;
  balance: any;
  bonusBalance: any;
  totalPlayTimeMinutes: number;
  totalSpent: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSettingsState {
  notifications: {
    email: boolean;
    push: boolean;
    tournaments: boolean;
    promos: boolean;
  };
  privacy: {
    showProfilePublicly: boolean;
    showPlaytime: boolean;
    showAchievements: boolean;
  };
}

export const PROFILE_AVATAR_LIBRARY = [
  {
    id: 'avatar-cyber-1',
    label: 'Cyber Striker',
    url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=CyberStriker',
  },
  {
    id: 'avatar-neon-2',
    label: 'Neon Sniper',
    url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=NeonSniper',
  },
  {
    id: 'avatar-obsidian-3',
    label: 'Obsidian Tactician',
    url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=ObsidianTactician',
  },
  {
    id: 'avatar-phantom-4',
    label: 'Phantom Carry',
    url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=PhantomCarry',
  },
];

export const PROFILE_BANNER_LIBRARY = [
  {
    id: 'banner-arena-1',
    label: 'Obsidian Arena Neon',
    url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e',
  },
  {
    id: 'banner-cyber-2',
    label: 'Cyberpunk Setup',
    url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420',
  },
  {
    id: 'banner-esports-3',
    label: 'Esports Stage',
    url: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc',
  },
];

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  // In-memory резервне сховище на випадок відсутності підключення до PostgreSQL
  private readonly memoryUsers = new Map<string, InternalUser>();
  // Додаткові метадані профілю/налаштувань (без змін prisma/schema.prisma)
  private readonly profileStatusMap = new Map<string, string | null>();
  private readonly userSettingsMap = new Map<string, UserSettingsState>();

  constructor(private readonly prisma: PrismaService) {
    this.initDefaultUsers();
  }

  private initDefaultUsers() {
    const defaultPasswordHash = bcrypt.hashSync('Password123!', 10);

    const defaultUsers: InternalUser[] = [
      {
        id: 'admin-uuid-1111-2222-3333-444455556666',
        email: 'admin@obsidianclub.ua',
        phone: '+380992223344',
        username: 'admin_alex',
        passwordHash: defaultPasswordHash,
        firstName: 'Олексій',
        lastName: 'Адмін',
        role: UserRole.ADMIN,
        balance: 500.0,
        bonusBalance: 0.0,
        avatarFrame: 'frame_cyber_admin',
        totalPlayTimeMinutes: 2400,
        totalSpent: 0.0,
        createdAt: new Date('2026-10-01T10:00:00.000Z'),
        updatedAt: new Date('2026-10-01T10:00:00.000Z'),
      },
      {
        id: 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f',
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
        avatarFrame: 'frame_10_hours',
        bannerUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e',
        totalPlayTimeMinutes: 1240,
        totalSpent: 1650.0,
        createdAt: new Date('2026-10-10T12:00:00.000Z'),
        updatedAt: new Date('2026-10-10T12:00:00.000Z'),
      },
      {
        id: 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a',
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
        totalSpent: 750.0,
        createdAt: new Date('2026-10-15T14:00:00.000Z'),
        updatedAt: new Date('2026-10-15T14:00:00.000Z'),
      },
    ];

    for (const u of defaultUsers) {
      this.memoryUsers.set(u.id, u);
    }
    this.profileStatusMap.set('player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f', 'Готовий до катки в CS2');
  }

  private getDefaultSettings(): UserSettingsState {
    return {
      notifications: {
        email: true,
        push: true,
        tournaments: true,
        promos: true,
      },
      privacy: {
        showProfilePublicly: true,
        showPlaytime: true,
        showAchievements: true,
      },
    };
  }

  /**
   * Пошук користувача за логіном (email, телефон або username)
   */
  async findByLogin(login: string): Promise<InternalUser | null> {
    const trimmed = login.trim();
    const lower = trimmed.toLowerCase();

    if (this.prisma.isConnected) {
      try {
        const user = await this.prisma.user.findFirst({
          where: {
            OR: [
              { email: { equals: lower, mode: 'insensitive' } },
              { phone: trimmed },
              { username: { equals: lower, mode: 'insensitive' } },
            ],
          },
        });

        if (user) {
          return user as unknown as InternalUser;
        }
      } catch {
        // Fallback
      }
    }

    for (const user of this.memoryUsers.values()) {
      if (
        (user.email && user.email.toLowerCase() === lower) ||
        user.phone === trimmed ||
        (user.username && user.username.toLowerCase() === lower)
      ) {
        return user;
      }
    }

    return null;
  }

  /**
   * Пошук за ID
   */
  async findById(id: string): Promise<InternalUser | null> {
    if (this.prisma.isConnected) {
      try {
        const user = await this.prisma.user.findUnique({
          where: { id },
        });
        if (user) {
          return user as unknown as InternalUser;
        }
      } catch {
        // Fallback
      }
    }

    return this.memoryUsers.get(id) || null;
  }

  /**
   * Пошук за ID або username (для публічного шерингу профілю)
   */
  async findByIdOrUsername(usernameOrId: string): Promise<InternalUser | null> {
    const clean = usernameOrId.trim();
    const lower = clean.toLowerCase();

    if (this.prisma.isConnected) {
      try {
        const user = await this.prisma.user.findFirst({
          where: {
            OR: [
              { id: clean },
              { username: { equals: lower, mode: 'insensitive' } },
            ],
          },
        });
        if (user) {
          return user as unknown as InternalUser;
        }
      } catch {
        // Fallback
      }
    }

    const byId = this.memoryUsers.get(clean);
    if (byId) return byId;

    for (const u of this.memoryUsers.values()) {
      if (u.username && u.username.toLowerCase() === lower) {
        return u;
      }
    }

    return null;
  }

  /**
   * Пошук за Email або Телефоном
   */
  async findByIdentifier(identifier: string): Promise<InternalUser | null> {
    return this.findByLogin(identifier);
  }

  /**
   * Створення нового користувача (реєстрація)
   */
  async create(dto: RegisterDto): Promise<InternalUser> {
    const trimmedEmail = dto.email.trim().toLowerCase();
    const trimmedPhone = dto.phone.trim();
    const trimmedUsername = dto.username.trim();

    const existing = await this.findConflict(trimmedEmail, trimmedPhone, trimmedUsername);
    if (existing) {
      if (existing.email.toLowerCase() === trimmedEmail) {
        throw new ConflictException('Користувач із такою електронною поштою вже зареєстрований');
      }
      if (existing.phone === trimmedPhone) {
        throw new ConflictException('Користувач із таким номером телефону вже зареєстрований');
      }
      if (existing.username.toLowerCase() === trimmedUsername.toLowerCase()) {
        throw new ConflictException('Цей нікнейм уже зайнятий');
      }
      throw new ConflictException('Користувач із такими даними вже існує');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const role = dto.role === UserRole.ADMIN ? UserRole.ADMIN : UserRole.CLIENT;
    const now = new Date();

    const newUserData = {
      email: trimmedEmail,
      phone: trimmedPhone,
      username: trimmedUsername,
      passwordHash,
      firstName: dto.firstName?.trim() || null,
      lastName: dto.lastName?.trim() || null,
      birthDate: dto.birthDate ? new Date(dto.birthDate) : null,
      role,
      avatarFrame: role === UserRole.ADMIN ? 'frame_cyber_admin' : 'frame_novice',
      balance: 0.0 as any,
      bonusBalance: 0.0 as any,
      totalPlayTimeMinutes: 0,
      totalSpent: 0.0 as any,
    };

    if (this.prisma.isConnected) {
      try {
        const createdPrismaUser = await this.prisma.user.create({
          data: newUserData,
        });

        const internalUser = createdPrismaUser as unknown as InternalUser;
        this.memoryUsers.set(internalUser.id, internalUser);
        return internalUser;
      } catch (err: any) {
        this.logger.warn(`Prisma create fallback to memory store: ${err.message}`);
      }
    }

    const fallbackUser: InternalUser = {
      id: `user-uuid-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ...newUserData,
      createdAt: now,
      updatedAt: now,
    };
    this.memoryUsers.set(fallbackUser.id, fallbackUser);
    return fallbackUser;
  }

  private async findConflict(
    email: string,
    phone: string,
    username: string,
    excludeUserId?: string,
  ): Promise<InternalUser | null> {
    if (this.prisma.isConnected) {
      try {
        const orConditions: any[] = [];
        if (email) orConditions.push({ email: { equals: email, mode: 'insensitive' } });
        if (phone) orConditions.push({ phone });
        if (username) orConditions.push({ username: { equals: username, mode: 'insensitive' } });

        if (orConditions.length > 0) {
          const conflict = await this.prisma.user.findFirst({
            where: {
              OR: orConditions,
              ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
            },
          });
          if (conflict) {
            return conflict as unknown as InternalUser;
          }
        }
      } catch {
        // Fallback
      }
    }

    for (const u of this.memoryUsers.values()) {
      if (excludeUserId && u.id === excludeUserId) continue;
      if (
        (email && u.email && u.email.toLowerCase() === email.toLowerCase()) ||
        (phone && u.phone === phone) ||
        (username && u.username && u.username.toLowerCase() === username.toLowerCase())
      ) {
        return u;
      }
    }

    return null;
  }

  /**
   * Оновлення пароля
   */
  async updatePassword(userId: string, newPasswordHash: string): Promise<InternalUser> {
    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.user.update({
          where: { id: userId },
          data: { passwordHash: newPasswordHash },
        });
        const existing = this.memoryUsers.get(userId);
        const internal = { ...existing, ...updated } as unknown as InternalUser;
        this.memoryUsers.set(userId, internal);
        return internal;
      } catch {
        // Fallback
      }
    }

    const user = this.memoryUsers.get(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    user.passwordHash = newPasswordHash;
    user.updatedAt = new Date();
    return user;
  }

  /**
   * Зміна контактних даних (email або телефону)
   */
  async updateContactTarget(oldTarget: string, newTarget: string): Promise<InternalUser | null> {
    const user = await this.findByIdentifier(oldTarget);
    if (!user) {
      return null;
    }

    const isEmail = newTarget.includes('@');
    const updateData: Record<string, string> = isEmail
      ? { email: newTarget.toLowerCase().trim() }
      : { phone: newTarget.trim() };

    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.user.update({
          where: { id: user.id },
          data: updateData,
        });
        const existing = this.memoryUsers.get(user.id);
        const internal = { ...existing, ...updated } as unknown as InternalUser;
        this.memoryUsers.set(user.id, internal);
        return internal;
      } catch {
        // Fallback
      }
    }

    if (isEmail) {
      user.email = newTarget.toLowerCase().trim();
    } else {
      user.phone = newTarget.trim();
    }
    user.updatedAt = new Date();
    return user;
  }

  /**
   * Оновлення профілю (особисті дані, нік, фото/бібліотека, банер, рамка, статус)
   */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<InternalUser> {
    const current = await this.findById(userId);
    if (!current) {
      throw new NotFoundException('Користувача не знайдено');
    }

    const nextUsername = dto.username?.trim();
    const nextPhone = dto.phone?.trim();

    if (nextUsername && nextUsername.toLowerCase() !== current.username.toLowerCase()) {
      const conflict = await this.findConflict('', '', nextUsername, userId);
      if (conflict) {
        throw new ConflictException('Цей нікнейм уже зайнятий');
      }
    }

    if (nextPhone && nextPhone !== current.phone) {
      const conflict = await this.findConflict('', nextPhone, '', userId);
      if (conflict) {
        throw new ConflictException('Користувач із таким номером телефону вже зареєстрований');
      }
    }

    const updateData: Record<string, any> = {};
    if (dto.firstName !== undefined) updateData.firstName = dto.firstName?.trim() || null;
    if (dto.lastName !== undefined) updateData.lastName = dto.lastName?.trim() || null;
    if (nextPhone !== undefined) updateData.phone = nextPhone;
    if (nextUsername !== undefined) updateData.username = nextUsername;
    if (dto.birthDate !== undefined) {
      updateData.birthDate = dto.birthDate ? new Date(dto.birthDate) : null;
    }
    if (dto.avatarUrl !== undefined) updateData.avatarUrl = dto.avatarUrl?.trim() || null;
    if (dto.bannerUrl !== undefined) updateData.bannerUrl = dto.bannerUrl?.trim() || null;
    if (dto.avatarFrame !== undefined) updateData.avatarFrame = dto.avatarFrame?.trim() || null;

    const incomingStatus =
      dto.profileStatus !== undefined ? dto.profileStatus : dto.status;
    if (incomingStatus !== undefined) {
      this.profileStatusMap.set(userId, incomingStatus?.trim() || null);
    }

    if (this.prisma.isConnected && Object.keys(updateData).length > 0) {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: updateData,
      });
      const existing = this.memoryUsers.get(userId);
      const internal = { ...existing, ...updated } as unknown as InternalUser;
      this.memoryUsers.set(userId, internal);
      return internal;
    }

    if (this.prisma.isConnected && Object.keys(updateData).length === 0) {
      return current;
    }

    Object.assign(current, updateData);
    current.updatedAt = new Date();
    this.memoryUsers.set(userId, current);
    return current;
  }

  /**
   * Оновлення рамки аватара (викликається з AchievementsService)
   */
  async updateAvatarFrame(userId: string, avatarFrame: string | null): Promise<InternalUser> {
    if (this.prisma.isConnected) {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: { avatarFrame },
      });
      const existing = this.memoryUsers.get(userId);
      const internal = { ...existing, ...updated } as unknown as InternalUser;
      this.memoryUsers.set(userId, internal);
      return internal;
    }

    const user = this.memoryUsers.get(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    user.avatarFrame = avatarFrame;
    user.updatedAt = new Date();
    return user;
  }

  getProfileAssets() {
    return {
      avatars: PROFILE_AVATAR_LIBRARY,
      banners: PROFILE_BANNER_LIBRARY,
    };
  }

  async getUserSettings(userId: string): Promise<UserSettingsState> {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    return this.userSettingsMap.get(userId) || this.getDefaultSettings();
  }

  async updateUserSettings(userId: string, dto: UpdateUserSettingsDto) {
    const current = await this.getUserSettings(userId);
    const updated: UserSettingsState = {
      notifications: {
        ...current.notifications,
        ...(dto.notifications || {}),
      },
      privacy: {
        ...current.privacy,
        ...(dto.privacy || {}),
      },
    };
    this.userSettingsMap.set(userId, updated);
    return {
      message: 'Налаштування успішно збережено',
      settings: updated,
    };
  }

  async requestAccountDeletionStub(userId: string) {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Користувача не знайдено');
    }
    return {
      stub: true,
      deleted: false,
      userId: user.id,
      username: user.username,
      message: 'Запит на видалення акаунта зафіксовано (заглушка: акаунт не видалено).',
    };
  }

  /**
   * Отримання списку користувачів для адміністратора (пошук за ніком, телефоном, email, ПІБ)
   */
  async findAll(query: { search?: string; role?: string; status?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();

    if (this.prisma.isConnected) {
      const where: any = {};
      if (query.role) {
        where.role = query.role.toUpperCase();
      }
      if (search) {
        where.OR = [
          { username: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { email: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [items, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.user.count({ where }),
      ]);

      return {
        items: items.map((u) => this.sanitize(u as unknown as InternalUser)),
        total,
        page,
        limit,
      };
    }

    let items = Array.from(this.memoryUsers.values());
    if (query.role) {
      items = items.filter((u) => u.role.toUpperCase() === query.role.toUpperCase());
    }
    if (search) {
      const s = search.toLowerCase();
      items = items.filter(
        (u) =>
          u.username.toLowerCase().includes(s) ||
          u.email.toLowerCase().includes(s) ||
          u.phone.includes(search) ||
          (u.firstName && u.firstName.toLowerCase().includes(s)) ||
          (u.lastName && u.lastName.toLowerCase().includes(s)),
      );
    }

    const total = items.length;
    const paginated = items.slice((page - 1) * limit, page * limit);

    return {
      items: paginated.map((u) => this.sanitize(u)),
      total,
      page,
      limit,
    };
  }

  /**
   * Очищення конфіденційних полів перед відправкою клієнту
   */
  sanitize(user: InternalUser) {
    const { passwordHash, ...safeUser } = user;
    return {
      ...safeUser,
      balance: safeUser.balance !== undefined ? Number(safeUser.balance) : 0,
      bonusBalance: safeUser.bonusBalance !== undefined ? Number(safeUser.bonusBalance) : 0,
      totalSpent: safeUser.totalSpent !== undefined ? Number(safeUser.totalSpent) : 0,
      profileStatus: this.profileStatusMap.get(user.id) ?? null,
    };
  }
}
