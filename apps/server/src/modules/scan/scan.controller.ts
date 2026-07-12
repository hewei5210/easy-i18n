import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as ApiSwaggerResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ScanService } from './scan.service';
import type { ScanResult, ScanProgress, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 扫描控制器
 * 提供源码扫描触发、结果查询、进度查询接口
 */
@ApiTags('代码扫描')
@ApiBearerAuth('JWT-auth')
@Controller('projects/:id/scan')
export class ScanController {
  constructor(private readonly scanService: ScanService) {}

  @Post()
  @ApiOperation({ summary: '触发项目扫描' })
  @ApiQuery({ name: 'projectPath', description: '项目本地根目录路径', required: true })
  @ApiSwaggerResponse({ status: 201, description: '扫描触发成功' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async triggerScan(
    @Param('id') id: string,
    @Query('projectPath') projectPath: string,
  ): Promise<ApiResponse<ScanResult>> {
    const data = await this.scanService.triggerScan(id, projectPath);
    return { code: 0, message: '扫描完成', data };
  }

  @Get('results')
  @ApiOperation({ summary: '获取扫描结果' })
  @ApiSwaggerResponse({ status: 200, description: '返回最新扫描结果' })
  async getScanResults(@Param('id') id: string): Promise<ApiResponse<ScanResult | null>> {
    const data = await this.scanService.getScanResults(id);
    return { code: 0, message: 'success', data };
  }

  @Get('progress')
  @ApiOperation({ summary: '获取扫描进度' })
  @ApiQuery({ name: 'scanId', description: '扫描任务 ID', required: false })
  @ApiSwaggerResponse({ status: 200, description: '返回扫描进度信息' })
  async getScanProgress(
    @Param('id') id: string,
    @Query('scanId') scanId?: string,
  ): Promise<ApiResponse<ScanProgress | null>> {
    const data = await this.scanService.getScanProgress(id, scanId);
    return { code: 0, message: 'success', data };
  }
}
