import { Module, forwardRef } from '@nestjs/common';
import { AchievementsModule } from '../achievements/achievements.module';
import { FeedbackController } from './feedback.controller';
import { SessionsController } from './sessions.controller';
import { UserSessionsController } from './user-sessions.controller';
import { SessionsService } from './sessions.service';
import { UsersModule } from '../users/users.module';
import { ComputersModule } from '../computers/computers.module';
import { TariffsModule } from '../tariffs/tariffs.module';
import { ZonesModule } from '../zones/zones.module';
import { BookingsModule } from '../bookings/bookings.module';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [
    UsersModule,
    ComputersModule,
    TariffsModule,
    ZonesModule,
    BookingsModule,
    forwardRef(() => PaymentsModule),
    forwardRef(() => AchievementsModule),
  ],
  controllers: [SessionsController, FeedbackController, UserSessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
