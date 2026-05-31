import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { Transaction } from '../transactions/transaction.entity';
import { UserEntity } from '../users/infrastructure/persistence/relational/entities/user.entity';
import { Category } from '../categories/category.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Transaction, UserEntity, Category])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
