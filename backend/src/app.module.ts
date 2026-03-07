import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AccountsModule } from './accounts/accounts.module';
import { SellersModule } from './sellers/sellers.module';
import { IcloudTypesModule } from './icloud-types/icloud-types.module';
import { StatsModule } from './stats/stats.module';
import { CustomersModule } from './customers/customers.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AccountsModule,
    SellersModule,
    IcloudTypesModule,
    CustomersModule,
    StatsModule,
  ],
})
export class AppModule {}
