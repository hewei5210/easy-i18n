import { Controller, Post, Get, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as ApiSwaggerResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { ReplacementService } from './replacement.service';
import type { ReplacementResult, CodeDiff, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 替换请求 DTO
 */
class ReplaceRequestDto {
  projectPath: string;
  entryIds?: string[];
  deferred?: boolean;
}

/**
 * 回滚请求 DTO
 */
class RollbackRequestDto {
  snapshotId: string;
}

/**
 * 替换控制器
 * 提供国际化函数替换、Diff 预览、回滚接口
 */
@ApiTags('国际化函数替换')
@ApiBearerAuth('JWT-auth')
@Controller('projects/:id')
export class ReplacementController {
  constructor(private readonly replacementService: ReplacementService) {}

  @Post('replace')
  @ApiOperation({ summary: '执行国际化函数替换' })
  @ApiSwaggerResponse({ status: 201, description: '替换完成' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async executeReplacement(
    @Param('id') id: string,
    @Body() dto: ReplaceRequestDto,
  ): Promise<ApiResponse<ReplacementResult>> {
    const data = await this.replacementService.executeReplacement(id, dto.projectPath, {
      entryIds: dto.entryIds,
      deferred: dto.deferred,
    });
    return { code: 0, message: '替换完成', data };
  }

  @Get('replacements')
  @ApiOperation({ summary: '获取替换结果' })
  @ApiSwaggerResponse({ status: 200, description: '返回替换结果' })
  async getReplacements(@Param('id') id: string): Promise<ApiResponse<ReplacementResult | null>> {
    const data = await this.replacementService.getReplacements(id);
    return { code: 0, message: 'success', data };
  }

  @Get('replacements/diff')
  @ApiOperation({ summary: '获取 Diff 预览' })
  @ApiSwaggerResponse({ status: 200, description: '返回代码 Diff' })
  async getDiffPreview(@Param('id') id: string): Promise<ApiResponse<CodeDiff[]>> {
    const data = await this.replacementService.getDiffPreview(id);
    return { code: 0, message: 'success', data };
  }

  @Post('rollback')
  @ApiOperation({ summary: '回滚替换' })
  @ApiBody({ type: RollbackRequestDto })
  @ApiSwaggerResponse({ status: 200, description: '回滚成功' })
  @ApiSwaggerResponse({ status: 404, description: '快照不存在' })
  async rollback(
    @Param('id') id: string,
    @Body() dto: RollbackRequestDto,
  ): Promise<ApiResponse<{ projectId: string; snapshotId: string; rolledBack: boolean }>> {
    const data = await this.replacementService.rollbackReplacement(id, dto.snapshotId);
    return { code: 0, message: '回滚成功', data };
  }
}
