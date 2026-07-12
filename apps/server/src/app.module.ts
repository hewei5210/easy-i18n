import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectModule } from './modules/project/project.module';
import { ScanModule } from './modules/scan/scan.module';
import { ReplacementModule } from './modules/replacement/replacement.module';
import { TranslationModule } from './modules/translation/translation.module';
import { LocalePackModule } from './modules/locale-pack/locale-pack.module';
import { AuthModule } from './modules/auth/auth.module';

/**
 * 应用根模块
 * 聚合所有功能模块
 */
@Module({
  imports: [
    // 环境变量配置
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    // 数据库
    PrismaModule,
    // 认证模块
    AuthModule,
    // 业务模块
    ProjectModule,
    ScanModule,
    ReplacementModule,
    TranslationModule,
    LocalePackModule,
  ],
})
export class AppModule {}
