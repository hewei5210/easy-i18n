import { Module } from '@nestjs/common';
import { LocalePackController } from './locale-pack.controller';
import { LocalePackService } from './locale-pack.service';

/**
 * 语言包模块
 */
@Module({
  controllers: [LocalePackController],
  providers: [LocalePackService],
  exports: [LocalePackService],
})
export class LocalePackModule {}
