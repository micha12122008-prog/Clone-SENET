import { Module } from '@nestjs/common';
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
  ],
  controllers: [StoreController, OrdersController],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
