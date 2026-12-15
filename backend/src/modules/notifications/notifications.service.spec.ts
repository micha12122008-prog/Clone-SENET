import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService Unit Tests (Week 6)', () => {
  let service: NotificationsService;
  let usersService: UsersService;

  const player1Id = 'player-uuid-1a2b-3c4d-5e6f-7a8b9c0d1e2f';
  const player2Id = 'player-uuid-2b3c-4d5e-6f7a-8b9c0d1e2f3a';
  const adminId = 'admin-uuid-1111-2222-3333-444455556666';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        UsersService,
        {
          provide: PrismaService,
          useValue: { isConnected: false },
        },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    usersService = module.get<UsersService>(UsersService);
  });

  it('повинен створювати та повертати сповіщення користувача з підрахунком unreadCount', async () => {
    await service.notifyBookingEvent(player1Id, 'CREATED', {
      placeName: 'PC-01',
      startTime: new Date(),
    });

    const res = await service.getMyNotifications(player1Id);
    expect(res.unreadCount).toBeGreaterThanOrEqual(2);
    expect(res.items.some((i) => i.type === 'BOOKING' && i.title.includes('Бронювання'))).toBe(true);
  });

  it('повинен позначати окреме сповіщення прочитаним та забороняти доступ чужому користувачу', async () => {
    const created = await service.createNotification({
      userId: player1Id,
      type: 'ORDER',
      title: 'Замовлення бару: нове',
      message: 'Тестове замовлення',
    });

    await expect(service.markAsRead(created.id, player2Id)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.markAsRead('missing-id', player1Id)).rejects.toThrow(
      NotFoundException,
    );

    const marked = await service.markAsRead(created.id, player1Id);
    expect(marked.isRead).toBe(true);
  });

  it('повинен позначати всі сповіщення поточного користувача прочитаними (readAll)', async () => {
    await service.notifyNextVisit(player2Id, 'PC-02');
    await service.notifyBookingEvent(player2Id, 'CONFIRMED', { placeName: 'PC-02' });

    const before = await service.getMyNotifications(player2Id);
    expect(before.unreadCount).toBe(2);

    const readRes = await service.readAll(player2Id);
    expect(readRes.success).toBe(true);
    expect(readRes.updatedCount).toBe(2);

    const after = await service.getMyNotifications(player2Id);
    expect(after.unreadCount).toBe(0);
  });

  it('повинен створювати OTP-сповіщення для існуючого користувача та ігнорувати неіснуючого', async () => {
    const user = await usersService.findById(player1Id);
    expect(user).toBeDefined();

    await service.notifyOtpCode(user!.phone, '123456', 'PASSWORD_RESET');
    await service.notifyOtpCode('+380999999999', '654321', 'REGISTRATION');

    const res = await service.getMyNotifications(player1Id);
    expect(res.items.some((i) => i.type === 'OTP' && i.message.includes('123456'))).toBe(true);
  });

  it('повинен сповіщати адмінів при новому замовленні (new) і надсилати broadcast клієнтам', async () => {
    await service.notifyOrderEvent({
      userId: player1Id,
      orderId: 'ord-12345678',
      status: OrderStatus.new,
      placeName: 'PC-01',
      zoneName: 'Standard Zone',
      totalAmount: 105,
    });

    const adminNotifs = await service.getMyNotifications(adminId);
    expect(adminNotifs.items.some((i) => i.type === 'ORDER')).toBe(true);

    const bc = await service.broadcast({
      title: 'Оголошення клубу',
      message: 'Сьогодні діє комбо тижня!',
    });
    expect(bc.sentToUsersCount).toBeGreaterThanOrEqual(2);

    const p2Notifs = await service.getMyNotifications(player2Id);
    expect(p2Notifs.items.some((i) => i.title === 'Оголошення клубу')).toBe(true);
  });
});
