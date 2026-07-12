import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { PaginationDto } from './dto/pagination.dto';
import { ProjectStatus, EntryStatus } from '@easy-i18n/shared-types';
import type {
  Project,
  ProjectDashboard,
  PaginatedResponse,
  LanguageProgress,
} from '@easy-i18n/shared-types';

/**
 * 项目服务
 * 处理项目 CRUD 与仪表盘数据聚合
 */
@Injectable()
export class ProjectService {
  private readonly logger = new Logger(ProjectService.name);

  // 默认扫描规则
  private readonly DEFAULT_SCAN_RULES = {
    includeDirs: ['src'],
    excludeDirs: ['node_modules', 'dist', 'build', '.git', '.turbo', 'coverage'],
    excludeFilePatterns: ['*.test.ts', '*.test.tsx', '*.spec.ts', '*.spec.tsx', '*.stories.tsx'],
    minChineseLength: 1,
    customIgnorePatterns: [],
    extractComments: false,
  };

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 创建项目
   */
  async create(dto: CreateProjectDto): Promise<Project> {
    const scanRuleConfig = {
      ...this.DEFAULT_SCAN_RULES,
      ...(dto.scanRuleConfig ?? {}),
    };

    const project = await this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description ?? '',
        status: ProjectStatus.NotStarted,
        localeConfig: dto.localeConfig as object,
        frameworkConfig: dto.frameworkConfig as object,
        scanRuleConfig: scanRuleConfig as object,
        gitRepoConfig: (dto.gitRepoConfig as object) ?? null,
      },
    });

    this.logger.log(`创建项目: ${project.id} - ${project.name}`);

    // 记录操作日志
    await this.logOperation(project.id, null, 'create_project', { name: project.name });

    return this.toProject(project);
  }

  /**
   * 获取项目列表（分页）
   */
  async findAll(query: PaginationDto): Promise<PaginatedResponse<Project>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const where = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as const } },
            { description: { contains: query.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [total, projects] = await Promise.all([
      this.prisma.project.count({ where }),
      this.prisma.project.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: projects.map((p) => this.toProject(p)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 获取项目详情
   */
  async findOne(id: string): Promise<Project> {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundException(`项目 ${id} 不存在`);
    }
    return this.toProject(project);
  }

  /**
   * 更新项目
   */
  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    // 确认项目存在
    await this.findOne(id);

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.localeConfig !== undefined) data.localeConfig = dto.localeConfig as object;
    if (dto.frameworkConfig !== undefined) data.frameworkConfig = dto.frameworkConfig as object;
    if (dto.scanRuleConfig !== undefined) {
      data.scanRuleConfig = { ...this.DEFAULT_SCAN_RULES, ...(dto.scanRuleConfig as object) };
    }
    if (dto.gitRepoConfig !== undefined) data.gitRepoConfig = (dto.gitRepoConfig as object) ?? null;

    const project = await this.prisma.project.update({ where: { id }, data });
    this.logger.log(`更新项目: ${id}`);

    await this.logOperation(id, null, 'update_project', { fields: Object.keys(data) });

    return this.toProject(project);
  }

  /**
   * 删除项目
   */
  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    await this.findOne(id);
    await this.prisma.project.delete({ where: { id } });
    this.logger.log(`删除项目: ${id}`);

    await this.logOperation(id, null, 'delete_project', {});

    return { id, deleted: true };
  }

  /**
   * 获取项目仪表盘数据
   * 聚合词条统计、替换进度、翻译进度等
   */
  async getDashboard(id: string): Promise<ProjectDashboard> {
    const project = await this.findOne(id);

    // 统计词条总数
    const totalExtracted = await this.prisma.termEntry.count({
      where: { projectId: id },
    });

    // 统计已替换数量（状态非 not_started 的项目）
    const replacedCount = ['replaced', 'translated', 'written_back'].includes(project.status)
      ? totalExtracted
      : 0;

    // 统计已翻译数量
    const translatedCount = await this.prisma.termEntry.count({
      where: {
        projectId: id,
        status: { in: [EntryStatus.Translated, EntryStatus.Reviewed, EntryStatus.Approved] },
      },
    });

    // 统计已回写数量
    const writtenBackCount = project.status === ProjectStatus.WrittenBack ? totalExtracted : 0;

    // 统计剩余中文
    const remainingChinese = await this.prisma.termEntry.count({
      where: {
        projectId: id,
        status: EntryStatus.Untranslated,
      },
    });

    // 各语言翻译进度
    const targetLanguages: string[] = (project.localeConfig as { targetLanguages: string[] }).targetLanguages ?? [];
    const perLanguageProgress: LanguageProgress[] = await Promise.all(
      targetLanguages.map(async (lang) => {
        const total = totalExtracted;
        const translated = await this.prisma.termEntry.count({
          where: {
            projectId: id,
            status: { in: [EntryStatus.Translated, EntryStatus.Reviewed, EntryStatus.Approved] },
          },
        });
        return {
          language: lang,
          total,
          translated,
          percentage: total > 0 ? Math.round((translated / total) * 100) : 0,
        };
      }),
    );

    const replacedPercentage = totalExtracted > 0 ? Math.round((replacedCount / totalExtracted) * 100) : 0;
    const translatedPercentage = totalExtracted > 0 ? Math.round((translatedCount / totalExtracted) * 100) : 0;
    const writtenBackPercentage = totalExtracted > 0 ? Math.round((writtenBackCount / totalExtracted) * 100) : 0;

    return {
      projectId: id,
      totalExtracted,
      replacedCount,
      replacedPercentage,
      translatedCount,
      translatedPercentage,
      writtenBackCount,
      writtenBackPercentage,
      remainingChinese,
      perLanguageProgress,
    };
  }

  /**
   * 记录操作日志
   */
  private async logOperation(projectId: string, userId: string | null, action: string, details: object): Promise<void> {
    try {
      await this.prisma.operationLog.create({
        data: {
          projectId,
          userId,
          action,
          details: details as object,
        },
      });
    } catch (err) {
      this.logger.error(`记录操作日志失败: ${err}`);
    }
  }

  /**
   * 将 Prisma 模型转换为 API 返回的 Project 类型
   */
  private toProject(p: {
    id: string;
    name: string;
    description: string;
    status: string;
    localeConfig: unknown;
    frameworkConfig: unknown;
    scanRuleConfig: unknown;
    gitRepoConfig: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): Project {
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status as ProjectStatus,
      localeConfig: p.localeConfig as Project['localeConfig'],
      frameworkConfig: p.frameworkConfig as Project['frameworkConfig'],
      scanRuleConfig: p.scanRuleConfig as Project['scanRuleConfig'],
      gitRepoConfig: (p.gitRepoConfig as Project['gitRepoConfig']) ?? undefined,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  }
}
