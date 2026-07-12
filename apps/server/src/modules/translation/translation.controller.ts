import { Controller, Get, Post, Put, Delete, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as ApiSwaggerResponse, ApiBearerAuth, ApiQuery, ApiBody } from '@nestjs/swagger';
import { TranslationService } from './translation.service';
import { IsString, IsOptional, IsArray, IsEnum, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EntryStatus } from '@easy-i18n/shared-types';
import type { TermEntry, Translation, PaginatedResponse, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 创建词条 DTO
 */
class CreateEntryDto {
  @ApiProperty({ description: 'i18n key', example: 'common.confirm' })
  @IsString()
  @MinLength(1)
  key: string;

  @ApiProperty({ description: '源文本', example: '确定' })
  @IsString()
  @MinLength(1)
  sourceText: string;

  @ApiPropertyOptional({ description: '源文件路径' })
  @IsOptional()
  @IsString()
  sourceFile?: string;

  @ApiPropertyOptional({ description: '源行号' })
  @IsOptional()
  sourceLine?: number;
}

/**
 * 更新词条 DTO
 */
class UpdateEntryDto {
  @ApiPropertyOptional({ description: '源文本' })
  @IsOptional()
  @IsString()
  sourceText?: string;

  @ApiPropertyOptional({ description: '翻译列表', type: 'array' })
  @IsOptional()
  @IsArray()
  translations?: Translation[];

  @ApiPropertyOptional({ description: '词条状态', enum: EntryStatus })
  @IsOptional()
  @IsEnum(EntryStatus)
  status?: EntryStatus;

  @ApiPropertyOptional({ description: '标签' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

/**
 * 机器翻译 DTO
 */
class MachineTranslateDto {
  @ApiPropertyOptional({ description: '指定词条 ID 列表' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  entryIds?: string[];

  @ApiPropertyOptional({ description: '目标语言列表' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];
}

/**
 * 翻译管理控制器
 * 提供词条 CRUD、机器翻译、导出接口
 */
@ApiTags('翻译管理')
@ApiBearerAuth('JWT-auth')
@Controller('projects/:id/entries')
export class TranslationController {
  constructor(private readonly translationService: TranslationService) {}

  @Get()
  @ApiOperation({ summary: '获取词条列表（分页搜索）' })
  @ApiQuery({ name: 'page', description: '页码', required: false })
  @ApiQuery({ name: 'pageSize', description: '每页条数', required: false })
  @ApiQuery({ name: 'search', description: '搜索关键词', required: false })
  @ApiQuery({ name: 'status', description: '词条状态', enum: EntryStatus, required: false })
  @ApiSwaggerResponse({ status: 200, description: '返回分页词条列表' })
  async findEntries(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('pageSize') pageSize?: number,
    @Query('search') search?: string,
    @Query('status') status?: EntryStatus,
  ): Promise<ApiResponse<PaginatedResponse<TermEntry>>> {
    const data = await this.translationService.findEntries(id, { page, pageSize, search, status });
    return { code: 0, message: 'success', data };
  }

  @Post()
  @ApiOperation({ summary: '创建词条' })
  @ApiSwaggerResponse({ status: 201, description: '创建成功' })
  async createEntry(@Param('id') id: string, @Body() dto: CreateEntryDto): Promise<ApiResponse<TermEntry>> {
    const data = await this.translationService.createEntry(id, dto);
    return { code: 0, message: '创建成功', data };
  }

  @Put(':entryId')
  @ApiOperation({ summary: '更新词条' })
  @ApiSwaggerResponse({ status: 200, description: '更新成功' })
  @ApiSwaggerResponse({ status: 404, description: '词条不存在' })
  async updateEntry(
    @Param('id') id: string,
    @Param('entryId') entryId: string,
    @Body() dto: UpdateEntryDto,
  ): Promise<ApiResponse<TermEntry>> {
    const data = await this.translationService.updateEntry(id, entryId, dto);
    return { code: 0, message: '更新成功', data };
  }

  @Delete(':entryId')
  @ApiOperation({ summary: '删除词条' })
  @ApiSwaggerResponse({ status: 200, description: '删除成功' })
  @ApiSwaggerResponse({ status: 404, description: '词条不存在' })
  async deleteEntry(
    @Param('id') id: string,
    @Param('entryId') entryId: string,
  ): Promise<ApiResponse<{ id: string; deleted: boolean }>> {
    const data = await this.translationService.deleteEntry(id, entryId);
    return { code: 0, message: '删除成功', data };
  }

  @Post('mt')
  @ApiOperation({ summary: '机器翻译预填' })
  @ApiBody({ type: MachineTranslateDto })
  @ApiSwaggerResponse({ status: 200, description: '机器翻译完成' })
  async machineTranslate(
    @Param('id') id: string,
    @Body() dto: MachineTranslateDto,
  ): Promise<ApiResponse<{ projectId: string; translatedCount: number; entries: TermEntry[] }>> {
    const data = await this.translationService.machineTranslate(id, {
      entryIds: dto.entryIds,
      languages: dto.languages,
    });
    return { code: 0, message: '机器翻译完成', data };
  }

  @Post('export')
  @ApiOperation({ summary: '导出词条' })
  @ApiQuery({ name: 'format', description: '导出格式（json/csv）', required: false })
  @ApiQuery({ name: 'language', description: '导出语言', required: false })
  @ApiSwaggerResponse({ status: 200, description: '导出成功' })
  async exportEntries(
    @Param('id') id: string,
    @Query('format') format?: 'json' | 'csv',
    @Query('language') language?: string,
  ): Promise<ApiResponse<{ projectId: string; format: string; data: unknown }>> {
    const data = await this.translationService.exportEntries(id, { format, language });
    return { code: 0, message: '导出成功', data };
  }
}
