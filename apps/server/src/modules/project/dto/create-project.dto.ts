import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  IsObject,
  MinLength,
  MaxLength,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FrameworkType,
  I18nRuntime,
  LocaleFileFormat,
  KeyStrategy,
  GitPlatform,
} from '@easy-i18n/shared-types';

/**
 * 语言配置 DTO
 */
class LocaleConfigDto {
  @ApiProperty({ description: '源语言', example: 'zh-CN' })
  @IsString()
  sourceLanguage: string;

  @ApiProperty({ description: '目标语言列表', example: ['en', 'ja', 'ko'] })
  @IsArray()
  @IsString({ each: true })
  targetLanguages: string[];
}

/**
 * 框架配置 DTO
 */
class FrameworkConfigDto {
  @ApiProperty({ description: '前端框架', enum: FrameworkType, example: FrameworkType.Vue3 })
  @IsEnum(FrameworkType)
  framework: FrameworkType;

  @ApiProperty({ description: 'i18n 运行时库', enum: I18nRuntime, example: I18nRuntime.VueI18n9 })
  @IsEnum(I18nRuntime)
  runtime: I18nRuntime;

  @ApiProperty({ description: 'i18n 函数名', example: '$t' })
  @IsString()
  i18nFunctionName: string;

  @ApiPropertyOptional({ description: '自定义 import 路径' })
  @IsOptional()
  @IsString()
  customImportPath?: string;

  @ApiProperty({ description: '语言包文件路径', example: 'src/locales' })
  @IsString()
  localeFilePath: string;

  @ApiProperty({ description: '语言包文件格式', enum: LocaleFileFormat, example: LocaleFileFormat.JSON })
  @IsEnum(LocaleFileFormat)
  localeFileFormat: LocaleFileFormat;
}

/**
 * 扫描规则配置 DTO
 */
class ScanRuleConfigDto {
  @ApiProperty({ description: '包含目录', example: ['src'] })
  @IsArray()
  @IsString({ each: true })
  includeDirs: string[];

  @ApiProperty({ description: '排除目录', example: ['node_modules', 'dist'] })
  @IsArray()
  @IsString({ each: true })
  excludeDirs: string[];

  @ApiPropertyOptional({ description: '排除文件模式' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludeFilePatterns?: string[];

  @ApiPropertyOptional({ description: '最小中文文本长度', default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minChineseLength?: number;

  @ApiPropertyOptional({ description: '自定义忽略正则' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  customIgnorePatterns?: string[];

  @ApiPropertyOptional({ description: '是否提取注释中的中文', default: false })
  @IsOptional()
  extractComments?: boolean;
}

/**
 * Git 仓库配置 DTO
 */
class GitRepoConfigDto {
  @ApiProperty({ description: 'Git 平台', enum: GitPlatform })
  @IsEnum(GitPlatform)
  platform: GitPlatform;

  @ApiProperty({ description: '仓库地址' })
  @IsString()
  repoUrl: string;

  @ApiProperty({ description: '访问令牌' })
  @IsString()
  accessToken: string;

  @ApiProperty({ description: '默认分支', example: 'main' })
  @IsString()
  defaultBranch: string;
}

/**
 * 创建项目 DTO
 */
export class CreateProjectDto {
  @ApiProperty({ description: '项目名称', example: '我的前端项目' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: '项目描述' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ description: '语言配置', type: LocaleConfigDto })
  @IsObject()
  localeConfig: LocaleConfigDto;

  @ApiProperty({ description: '框架配置', type: FrameworkConfigDto })
  @IsObject()
  frameworkConfig: FrameworkConfigDto;

  @ApiPropertyOptional({ description: '扫描规则配置', type: ScanRuleConfigDto })
  @IsOptional()
  @IsObject()
  scanRuleConfig?: Partial<ScanRuleConfigDto>;

  @ApiPropertyOptional({ description: 'Git 仓库配置', type: GitRepoConfigDto })
  @IsOptional()
  @IsObject()
  gitRepoConfig?: GitRepoConfigDto;
}
