import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { ComputersModule } from '../computers/computers.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { SessionsModule } from '../sessions/sessions.module';
import { StoreModule } from '../store/store.module';
import { TariffsModule } from '../tariffs/tariffs.module';
import { ZonesModule } from '../zones/zones.module';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  imports: [
    ZonesModule,
    ComputersModule,
    TariffsModule,
    BookingsModule,
    SessionsModule,
    StoreModule,
    PaymentsModule,
    NotificationsModule,
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
