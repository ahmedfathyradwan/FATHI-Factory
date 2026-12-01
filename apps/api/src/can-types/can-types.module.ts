import { Module } from '@nestjs/common';
import { CanTypesController } from './can-types.controller';
import { CanTypesService } from './can-types.service';

@Module({
  controllers: [CanTypesController],
  providers: [CanTypesService],
})
export class CanTypesModule {}
