import { Module } from '@nestjs/common';
import { ReplacementController } from './replacement.controller';
import { ReplacementService } from './replacement.service';

/**
 * 替换模块
 */
@Module({
  controllers: [ReplacementController],
  providers: [ReplacementService],
  exports: [ReplacementService],
})
export class ReplacementModule {}
