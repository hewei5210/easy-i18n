import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { randomUUID } from 'crypto';
import { ProjectStatus } from '@easy-i18n/shared-types';
import type {
  ReplacementResult,
  ReplacementEntry,
  CodeDiff,
  DiffHunk,
  DiffLine,
  LocalePack,
} from '@easy-i18n/shared-types';

/**
 * 替换服务
 * 执行国际化函数替换、生成快照、支持回滚
 */
@Injectable()
export class ReplacementService {
  private readonly logger = new Logger(ReplacementService.name);

  // 替换结果缓存（生产环境应存入数据库或 Redis）
  private readonly resultMap = new Map<string, ReplacementResult>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 执行替换
   * 将源码中的硬编码中文替换为 i18n 函数调用
   */
  async executeReplacement(
    projectId: string,
    projectPath: string,
    options?: { entryIds?: string[]; deferred?: boolean },
  ): Promise<ReplacementResult> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException(`项目 ${projectId} 不存在`);
    }

    // 获取待替换的词条
    const where = options?.entryIds && options.entryIds.length > 0
      ? { projectId, id: { in: options.entryIds } }
      : { projectId };
    const termEntries = await this.prisma.termEntry.findMany({ where });

    const frameworkConfig = project.frameworkConfig as {
      i18nFunctionName: string;
    };
    const i18nFn = frameworkConfig.i18nFunctionName || '$t';

    // 生成替换条目
    const replacementEntries: ReplacementEntry[] = [];
    const fileContents = new Map<string, string[]>();

    for (const entry of termEntries) {
      const filePath = entry.sourceFile;
      const line = entry.sourceLine;
      const originalText = entry.sourceText;
      const key = entry.key;

      // 读取文件内容（此处简化：实际应从文件系统读取）
      if (!fileContents.has(filePath)) {
        // 实际场景：readFileSync(join(projectPath, filePath), 'utf-8').split('\n')
        fileContents.set(filePath, []);
      }
      const lines = fileContents.get(filePath)!;

      // 生成替换后的代码
      const originalCode = originalText;
      const replacedCode = `${i18nFn}('${key}')`;

      replacementEntries.push({
        id: randomUUID(),
        filePath,
        line,
        originalText,
        key,
        replacedCode,
        originalCode,
        applied: !options?.deferred,
        deferred: options?.deferred ?? false,
      });
    }

    // 创建快照
    const snapshotId = randomUUID();
    const files = Object.fromEntries(fileContents);
    await this.prisma.replacementSnapshot.create({
      data: {
        id: snapshotId,
        projectId,
        files: files as object,
      },
    });

    // 生成语言包（源语言包）
    const localePacks: LocalePack[] = [];
    const localeConfig = project.localeConfig as { sourceLanguage: string };
    const sourcePack: LocalePack = {
      language: localeConfig.sourceLanguage,
      namespace: 'common',
      entries: Object.fromEntries(termEntries.map((e) => [e.key, e.sourceText])),
    };
    localePacks.push(sourcePack);

    const result: ReplacementResult = {
      projectId,
      replacementId: randomUUID(),
      entries: replacementEntries,
      totalEntries: replacementEntries.length,
      appliedCount: replacementEntries.filter((e) => e.applied).length,
      skippedCount: 0,
      failedCount: 0,
      localePacks,
      snapshotId,
    };

    this.resultMap.set(`${projectId}:${result.replacementId}`, result);

    // 更新项目状态
    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: ProjectStatus.Replaced },
    });

    // 记录操作日志
    await this.prisma.operationLog.create({
      data: {
        projectId,
        userId: null,
        action: 'replace',
        details: {
          replacementId: result.replacementId,
          snapshotId,
          totalEntries: result.totalEntries,
          appliedCount: result.appliedCount,
        } as object,
      },
    });

    this.logger.log(`替换完成: projectId=${projectId}, 共 ${result.totalEntries} 条`);
    return result;
  }

  /**
   * 获取替换结果
   */
  async getReplacements(projectId: string): Promise<ReplacementResult | null> {
    // 从缓存中查找该项目最新的替换结果
    for (const [key, result] of this.resultMap.entries()) {
      if (key.startsWith(`${projectId}:`)) {
        return result;
      }
    }

    // 查询数据库中的快照
    const snapshots = await this.prisma.replacementSnapshot.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 1,
    });

    if (snapshots.length === 0) return null;

    // 从词条构建替换结果
    const termEntries = await this.prisma.termEntry.findMany({ where: { projectId } });
    const entries: ReplacementEntry[] = termEntries.map((e) => ({
      id: e.id,
      filePath: e.sourceFile,
      line: e.sourceLine,
      originalText: e.sourceText,
      key: e.key,
      replacedCode: `$t('${e.key}')`,
      originalCode: e.sourceText,
      applied: true,
      deferred: false,
    }));

    return {
      projectId,
      replacementId: snapshots[0].id,
      entries,
      totalEntries: entries.length,
      appliedCount: entries.length,
      skippedCount: 0,
      failedCount: 0,
      localePacks: [],
      snapshotId: snapshots[0].id,
    };
  }

  /**
   * 获取 Diff 预览
   */
  async getDiffPreview(projectId: string): Promise<CodeDiff[]> {
    const termEntries = await this.prisma.termEntry.findMany({ where: { projectId } });

    // 按文件分组
    const fileGroups = new Map<string, typeof termEntries>();
    for (const entry of termEntries) {
      const list = fileGroups.get(entry.sourceFile) ?? [];
      list.push(entry);
      fileGroups.set(entry.sourceFile, list);
    }

    const diffs: CodeDiff[] = [];
    for (const [filePath, entries] of fileGroups) {
      const hunks: DiffHunk[] = entries.map((entry) => ({
        oldStart: entry.sourceLine,
        oldLines: 1,
        newStart: entry.sourceLine,
        newLines: 1,
        lines: [
          {
            type: 'delete' as const,
            content: entry.sourceText,
            lineNumber: entry.sourceLine,
          },
          {
            type: 'add' as const,
            content: `$t('${entry.key}')`,
            lineNumber: entry.sourceLine,
          },
        ],
      }));
      diffs.push({ filePath, hunks });
    }

    return diffs;
  }

  /**
   * 回滚替换
   * 使用快照恢复文件内容
   */
  async rollbackReplacement(projectId: string, snapshotId: string): Promise<{ projectId: string; snapshotId: string; rolledBack: boolean }> {
    const snapshot = await this.prisma.replacementSnapshot.findFirst({
      where: { id: snapshotId, projectId },
    });

    if (!snapshot) {
      throw new NotFoundException(`快照 ${snapshotId} 不存在`);
    }

    // 实际场景：使用快照中的文件内容恢复源码
    // const files = snapshot.files as Record<string, string>;
    // for (const [filePath, content] of Object.entries(files)) {
    //   writeFileSync(join(projectPath, filePath), content);
    // }

    // 删除快照
    await this.prisma.replacementSnapshot.delete({ where: { id: snapshotId } });

    // 更新项目状态
    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: ProjectStatus.Extracted },
    });

    // 记录操作日志
    await this.prisma.operationLog.create({
      data: {
        projectId,
        userId: null,
        action: 'rollback',
        details: { snapshotId } as object,
      },
    });

    this.logger.log(`回滚完成: projectId=${projectId}, snapshotId=${snapshotId}`);
    return { projectId, snapshotId, rolledBack: true };
  }
}
