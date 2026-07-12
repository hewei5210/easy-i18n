import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse as ApiSwaggerResponse,
  ApiBearerAuth,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';
import { LocalePackService } from './locale-pack.service';
import { IsArray, IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExportStructure } from '@easy-i18n/shared-types';
import type { LocalePack, WriteBackResult, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 回写请求 DTO
 */
class WriteBackDto {
  @ApiProperty({ description: '回写语言列表', example: ['en', 'ja'] })
  @IsArray()
  @IsString({ each: true })
  languages: string[];

  @ApiPropertyOptional({ description: '分支名称' })
  @IsOptional()
  @IsString()
  branchName?: string;

  @ApiProperty({ description: '是否创建 PR', default: true })
  @IsBoolean()
  createPR: boolean;
}

/**
 * 语言包控制器
 * 提供语言包导出和仓库回写接口
 */
@ApiTags('语言包')
@ApiBearerAuth('JWT-auth')
@Controller('projects/:id')
export class LocalePackController {
  constructor(private readonly localePackService: LocalePackService) {}

  @Get('locales/:lang')
  @ApiOperation({ summary: '导出指定语言的语言包' })
  @ApiQuery({ name: 'structure', description: '导出结构', enum: ExportStructure, required: false })
  @ApiQuery({ name: 'namespace', description: '命名空间', required: false })
  @ApiSwaggerResponse({ status: 200, description: '返回语言包' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async exportLocalePack(
    @Param('id') id: string,
    @Param('lang') lang: string,
    @Query('structure') structure?: ExportStructure,
    @Query('namespace') namespace?: string,
  ): Promise<ApiResponse<LocalePack>> {
    const data = await this.localePackService.exportLocalePack(id, lang, { structure, namespace });
    return { code: 0, message: 'success', data };
  }

  @Post('writeback')
  @ApiOperation({ summary: '回写仓库' })
  @ApiBody({ type: WriteBackDto })
  @ApiSwaggerResponse({ status: 200, description: '回写完成' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async writeBack(
    @Param('id') id: string,
    @Body() dto: WriteBackDto,
  ): Promise<ApiResponse<WriteBackResult>> {
    const data = await this.localePackService.writeBack(id, {
      languages: dto.languages,
      branchName: dto.branchName,
      createPR: dto.createPR,
    });
    return { code: 0, message: data.success ? '回写成功' : '回写失败', data };
  }
}
