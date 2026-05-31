import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { CompatUsersController } from './compat-users.controller';
import { UsersService } from './users.service';
import { RelationalUserPersistenceModule } from './infrastructure/persistence/relational/relational-persistence.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [RelationalUserPersistenceModule, FilesModule],
  controllers: [UsersController, CompatUsersController],
  providers: [UsersService],
  exports: [UsersService, RelationalUserPersistenceModule],
})
export class UsersModule {}
