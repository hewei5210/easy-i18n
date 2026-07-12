import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EntryStatus } from '@easy-i18n/shared-types';
import type { TermEntry, Translation, PaginatedResponse, ApiResponse } from '@easy-i18n/shared-types';

/**
 * 翻译管理服务
 * 处理词条 CRUD、机器翻译预填、导出
 */
@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 获取词条列表（分页搜索）
   */
  async findEntries(
    projectId: string,
    options: {
      page?: number;
      pageSize?: number;
      search?: string;
      status?: EntryStatus;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    } = {},
  ): Promise<PaginatedResponse<TermEntry>> {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 20;
    const sortBy = options.sortBy ?? 'extractedAt';
    const sortOrder = options.sortOrder ?? 'desc';

    const where: Prisma.TermEntryWhereInput = { projectId };
    const andConditions: Prisma.TermEntryWhereInput[] = [];

    if (options.search) {
      andConditions.push({
        OR: [
          { key: { contains: options.search, mode: 'insensitive' as const } },
          { sourceText: { contains: options.search, mode: 'insensitive' as const } },
        ],
      });
    }

    if (options.status) {
      andConditions.push({ status: options.status });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const [total, entries] = await Promise.all([
      this.prisma.termEntry.count({ where }),
      this.prisma.termEntry.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: entries.map((e) => this.toTermEntry(e)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 创建词条
   */
  async createEntry(projectId: string, data: { key: string; sourceText: string; sourceFile?: string; sourceLine?: number }): Promise<TermEntry> {
    const entry = await this.prisma.termEntry.create({
      data: {
        projectId,
        key: data.key,
        sourceText: data.sourceText,
        translations: [],
        status: EntryStatus.Untranslated,
        sourceFile: data.sourceFile ?? 'manual',
        sourceLine: data.sourceLine ?? 0,
        tags: [],
        isMachineTranslated: false,
        isAiGenerated: false,
      },
    });

    this.logger.log(`创建词条: projectId=${projectId}, key=${data.key}`);
    return this.toTermEntry(entry);
  }

  /**
   * 更新词条
   */
  async updateEntry(projectId: string, entryId: string, data: { sourceText?: string; translations?: Translation[]; status?: EntryStatus; tags?: string[] }): Promise<TermEntry> {
    const entry = await this.prisma.termEntry.findFirst({
      where: { id: entryId, projectId },
    });
    if (!entry) {
      throw new NotFoundException(`词条 ${entryId} 不存在`);
    }

    const updateData: Record<string, unknown> = {};
    if (data.sourceText !== undefined) updateData.sourceText = data.sourceText;
    if (data.translations !== undefined) updateData.translations = data.translations as object;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.tags !== undefined) updateData.tags = data.tags;

    const updated = await this.prisma.termEntry.update({
      where: { id: entryId },
      data: updateData,
    });

    return this.toTermEntry(updated);
  }

  /**
   * 删除词条
   */
  async deleteEntry(projectId: string, entryId: string): Promise<{ id: string; deleted: boolean }> {
    const entry = await this.prisma.termEntry.findFirst({
      where: { id: entryId, projectId },
    });
    if (!entry) {
      throw new NotFoundException(`词条 ${entryId} 不存在`);
    }

    await this.prisma.termEntry.delete({ where: { id: entryId } });
    return { id: entryId, deleted: true };
  }

  /**
   * 机器翻译预填
   * 调用机器翻译引擎对未翻译的词条进行预填
   */
  async machineTranslate(
    projectId: string,
    options: { entryIds?: string[]; languages?: string[] } = {},
  ): Promise<{ projectId: string; translatedCount: number; entries: TermEntry[] }> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException(`项目 ${projectId} 不存在`);
    }

    const localeConfig = project.localeConfig as { sourceLanguage: string; targetLanguages: string[] };
    const targetLanguages = options.languages ?? localeConfig.targetLanguages ?? [];

    // 查询待翻译词条
    const where = options.entryIds && options.entryIds.length > 0
      ? { projectId, id: { in: options.entryIds } }
      : { projectId, status: EntryStatus.Untranslated };
    const entries = await this.prisma.termEntry.findMany({ where });

    let translatedCount = 0;
    const updatedEntries: TermEntry[] = [];

    for (const entry of entries) {
      const translations: Translation[] = (entry.translations as unknown as Translation[]) ?? [];

      for (const lang of targetLanguages) {
        // 检查是否已有该语言的翻译
        const existing = translations.find((t) => t.language === lang);
        if (existing && existing.text) continue;

        // 调用机器翻译（此处为占位实现）
        const translatedText = await this.callMT(entry.sourceText, localeConfig.sourceLanguage, lang);

        translations.push({
          language: lang,
          text: translatedText,
          status: EntryStatus.Translated,
          translatedBy: 'machine',
          translatedAt: new Date().toISOString(),
        });
      }

      const updated = await this.prisma.termEntry.update({
        where: { id: entry.id },
        data: {
          translations: translations as object,
          status: EntryStatus.Translating,
          isMachineTranslated: true,
        },
      });

      updatedEntries.push(this.toTermEntry(updated));
      translatedCount++;
    }

    // 记录操作日志
    await this.prisma.operationLog.create({
      data: {
        projectId,
        userId: null,
        action: 'machine_translate',
        details: { translatedCount, targetLanguages } as object,
      },
    });

    this.logger.log(`机器翻译完成: projectId=${projectId}, 共 ${translatedCount} 条`);
    return { projectId, translatedCount, entries: updatedEntries };
  }

  /**
   * 导出词条
   */
  async exportEntries(projectId: string, options: { language?: string; format?: 'json' | 'csv' } = {}): Promise<{ projectId: string; format: string; data: unknown }> {
    const entries = await this.prisma.termEntry.findMany({ where: { projectId } });
    const format = options.format ?? 'json';

    if (format === 'csv') {
      // CSV 格式导出
      const rows = entries.map((e) => {
        const translations = (e.translations as unknown as Translation[]) ?? [];
        const lang = options.language ?? 'en';
        const translation = translations.find((t) => t.language === lang);
        return {
          key: e.key,
          sourceText: e.sourceText,
          translation: translation?.text ?? '',
          status: e.status,
          sourceFile: e.sourceFile,
        };
      });
      return { projectId, format, data: rows };
    }

    // JSON 格式导出
    const data = entries.map((e) => {
      const translations = (e.translations as unknown as Translation[]) ?? [];
      const translationsMap: Record<string, string> = {};
      for (const t of translations) {
        translationsMap[t.language] = t.text;
      }
      return {
        id: e.id,
        key: e.key,
        sourceText: e.sourceText,
        translations: translationsMap,
        status: e.status,
        sourceFile: e.sourceFile,
        sourceLine: e.sourceLine,
        tags: e.tags as string[],
        isMachineTranslated: e.isMachineTranslated,
      };
    });

    return { projectId, format, data };
  }

  /**
   * 调用机器翻译引擎（占位实现）
   * 生产环境应接入 Google / Microsoft / Baidu / Volcengine API
   */
  private async callMT(text: string, _sourceLang: string, _targetLang: string): Promise<string> {
    // 占位实现：返回原文作为占位
    // 实际场景应调用对应 MT API
    return text;
  }

  /**
   * 将 Prisma 模型转换为 API 返回的 TermEntry 类型
   */
  private toTermEntry(e: {
    id: string;
    projectId: string;
    key: string;
    sourceText: string;
    translations: unknown;
    status: string;
    sourceFile: string;
    sourceLine: number;
    tags: unknown;
    isMachineTranslated: boolean;
    isAiGenerated: boolean;
    extractedAt: Date;
    lastModifiedAt: Date;
  }): TermEntry {
    return {
      id: e.id,
      projectId: e.projectId,
      key: e.key,
      sourceText: e.sourceText,
      translations: (e.translations as Translation[]) ?? [],
      status: e.status as EntryStatus,
      sourceFile: e.sourceFile,
      sourceLine: e.sourceLine,
      tags: (e.tags as string[]) ?? [],
      isMachineTranslated: e.isMachineTranslated,
      isAiGenerated: e.isAiGenerated,
      extractedAt: e.extractedAt.toISOString(),
      lastModifiedAt: e.lastModifiedAt.toISOString(),
    };
  }
}
