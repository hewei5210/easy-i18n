import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse as ApiSwaggerResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectService } from './project.service';
import { CreateProjectDto, UpdateProjectDto, PaginationDto } from './dto';
import type { Project, ProjectDashboard, PaginatedResponse, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 项目管理控制器
 * 提供项目 CRUD 和仪表盘接口
 */
@ApiTags('项目管理')
@ApiBearerAuth('JWT-auth')
@Controller('projects')
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  @ApiOperation({ summary: '创建项目' })
  @ApiSwaggerResponse({ status: 201, description: '创建成功' })
  async create(@Body() dto: CreateProjectDto): Promise<ApiResponse<Project>> {
    const data = await this.projectService.create(dto);
    return { code: 0, message: '创建成功', data };
  }

  @Get()
  @ApiOperation({ summary: '获取项目列表（分页）' })
  @ApiSwaggerResponse({ status: 200, description: '返回分页项目列表' })
  async findAll(@Query() query: PaginationDto): Promise<ApiResponse<PaginatedResponse<Project>>> {
    const data = await this.projectService.findAll(query);
    return { code: 0, message: 'success', data };
  }

  @Get(':id')
  @ApiOperation({ summary: '获取项目详情' })
  @ApiSwaggerResponse({ status: 200, description: '返回项目详情' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async findOne(@Param('id') id: string): Promise<ApiResponse<Project>> {
    const data = await this.projectService.findOne(id);
    return { code: 0, message: 'success', data };
  }

  @Put(':id')
  @ApiOperation({ summary: '更新项目' })
  @ApiSwaggerResponse({ status: 200, description: '更新成功' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async update(@Param('id') id: string, @Body() dto: UpdateProjectDto): Promise<ApiResponse<Project>> {
    const data = await this.projectService.update(id, dto);
    return { code: 0, message: '更新成功', data };
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除项目' })
  @ApiSwaggerResponse({ status: 200, description: '删除成功' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async remove(@Param('id') id: string): Promise<ApiResponse<{ id: string; deleted: boolean }>> {
    const data = await this.projectService.remove(id);
    return { code: 0, message: '删除成功', data };
  }

  @Get(':id/dashboard')
  @ApiOperation({ summary: '获取项目仪表盘数据' })
  @ApiSwaggerResponse({ status: 200, description: '返回项目统计数据' })
  @ApiSwaggerResponse({ status: 404, description: '项目不存在' })
  async getDashboard(@Param('id') id: string): Promise<ApiResponse<ProjectDashboard>> {
    const data = await this.projectService.getDashboard(id);
    return { code: 0, message: 'success', data };
  }
}
