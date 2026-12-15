import { Module, forwardRef } from '@nestjs/common';
import { AchievementsModule } from '../achievements/achievements.module';
import { ComputersModule } from '../computers/computers.module';
import { PaymentsModule } from '../payments/payments.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { ZonesModule } from '../zones/zones.module';
import { OrdersController } from './orders.controller';
import { StoreController } from './store.controller';
import { StoreService } from './store.service';

@Module({
  imports: [
    UsersModule,
    SessionsModule,
    ComputersModule,
    ZonesModule,
    PaymentsModule,
    forwardRef(() => AchievementsModule),
  ],
  controllers: [StoreController, OrdersController],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
