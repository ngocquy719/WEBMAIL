import { Module } from '@nestjs/common';
import { IcloudTypesController } from './icloud-types.controller';
import { IcloudTypesService } from './icloud-types.service';

@Module({
  controllers: [IcloudTypesController],
  providers: [IcloudTypesService],
})
export class IcloudTypesModule {}
