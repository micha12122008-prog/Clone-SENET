import { Module, forwardRef } from '@nestjs/common';
import { SessionsController } from './sessions.controller';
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
  ],
  controllers: [SessionsController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
