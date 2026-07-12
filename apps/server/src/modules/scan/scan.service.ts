import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  scanDirectory,
  extractFromFile,
  generateKey,
  generateKeysForEntries,
} from '@easy-i18n/ast-engine';
import { KeyStrategy, ProjectStatus, FileType } from '@easy-i18n/shared-types';
import type {
  ScanResult,
  ExtractedEntry,
  ScanProgress,
  ScanErrorFile,
} from '@easy-i18n/shared-types';
import type { ScannedFile } from '@easy-i18n/ast-engine';
import { randomUUID } from 'crypto';

/**
 * 扫描服务
 * 调用 ast-engine 进行源码扫描与中文提取
 */
@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);

  // 扫描进度缓存（生产环境应存入 Redis）
  private readonly progressMap = new Map<string, ScanProgress>();

  // 扫描结果缓存
  private readonly resultMap = new Map<string, ScanResult>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 触发扫描
   * @param projectId 项目 ID
   * @param projectPath 项目根目录路径
   */
  async triggerScan(projectId: string, projectPath: string): Promise<ScanResult> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException(`项目 ${projectId} 不存在`);
    }

    const scanId = randomUUID();
    const scanRuleConfig = project.scanRuleConfig as {
      includeDirs: string[];
      excludeDirs: string[];
      excludeFilePatterns: string[];
      minChineseLength: number;
      customIgnorePatterns: string[];
      extractComments: boolean;
    };

    const frameworkConfig = project.frameworkConfig as {
      i18nFunctionName: string;
      framework: string;
    };

    // 初始化进度
    this.progressMap.set(scanId, {
      scanId,
      filesScanned: 0,
      totalFiles: 0,
      stringsFound: 0,
      estimatedTimeRemaining: 0,
      status: 'scanning',
    });

    // 更新项目状态
    await this.prisma.project.update({
      where: { id: projectId },
      data: { status: ProjectStatus.Scanning },
    });

    const startTime = Date.now();
    const entries: ExtractedEntry[] = [];
    const errorFiles: ScanErrorFile[] = [];
    let totalFiles = 0;

    try {
      // 调用 ast-engine 扫描目录
      const files: ScannedFile[] = scanDirectory(projectPath, scanRuleConfig);
      totalFiles = files.length;

      this.progressMap.set(scanId, {
        ...this.progressMap.get(scanId)!,
        totalFiles,
      });

      // 遍历文件，调用 ast-engine 提取中文
      for (const file of files) {
        try {
          const fileEntries = extractFromFile(file, scanRuleConfig);

          // 为每个条目生成 i18n key
          for (const entry of fileEntries) {
            if (!entry.key) {
              entry.key = generateKey(entry.text, {
                strategy: KeyStrategy.Namespace,
                namespace: 'common',
                componentName: entry.componentName,
              });
            }
            // 确保有唯一 ID
            if (!entry.id) {
              entry.id = randomUUID();
            }
          }

          entries.push(...fileEntries);
        } catch (err) {
          errorFiles.push({
            filePath: file.relativePath,
            error: err instanceof Error ? err.message : String(err),
          });
        }

        // 更新进度
        const current = this.progressMap.get(scanId)!;
        this.progressMap.set(scanId, {
          ...current,
          filesScanned: current.filesScanned + 1,
          stringsFound: entries.length,
        });
      }

      // 去重统计
      const uniqueTexts = new Set(entries.map((e) => e.text));
      const duplicateCount = entries.length - uniqueTexts.size;

      const duration = Date.now() - startTime;
      const result: ScanResult = {
        projectId,
        scanId,
        entries,
        totalFiles,
        totalStrings: entries.length,
        duplicateCount,
        errorFiles,
        duration,
        scannedAt: new Date().toISOString(),
      };

      // 缓存扫描结果
      this.resultMap.set(`${projectId}:${scanId}`, result);

      // 更新进度为完成
      this.progressMap.set(scanId, {
        ...this.progressMap.get(scanId)!,
        status: 'completed',
        filesScanned: totalFiles,
        stringsFound: entries.length,
      });

      // 更新项目状态
      await this.prisma.project.update({
        where: { id: projectId },
        data: { status: ProjectStatus.Extracted },
      });

      // 将提取的条目写入数据库
      await this.saveEntries(projectId, entries);

      // 记录操作日志
      await this.prisma.operationLog.create({
        data: {
          projectId,
          userId: null,
          action: 'scan',
          details: {
            scanId,
            totalFiles,
            totalStrings: entries.length,
            duration,
          } as object,
        },
      });

      this.logger.log(`扫描完成: projectId=${projectId}, scanId=${scanId}, 共 ${entries.length} 条`);
      return result;
    } catch (err) {
      this.progressMap.set(scanId, {
        ...this.progressMap.get(scanId)!,
        status: 'failed',
      });
      this.logger.error(`扫描失败: ${err}`);
      throw err;
    }
  }

  /**
   * 获取扫描结果
   */
  async getScanResults(projectId: string): Promise<ScanResult | null> {
    // 从缓存中查找该项目最新的扫描结果
    for (const [key, result] of this.resultMap.entries()) {
      if (key.startsWith(`${projectId}:`)) {
        return result;
      }
    }
    return null;
  }

  /**
   * 获取扫描进度
   */
  async getScanProgress(projectId: string, scanId?: string): Promise<ScanProgress | null> {
    if (scanId) {
      return this.progressMap.get(scanId) ?? null;
    }
    // 查找该项目最新的进度
    for (const [key, progress] of this.progressMap.entries()) {
      if (key === scanId && progress.projectId === projectId) {
        return progress;
      }
    }
    // 兜底：返回第一个未完成的
    for (const progress of this.progressMap.values()) {
      if (progress.status === 'scanning') {
        return progress;
      }
    }
    return null;
  }

  /**
   * 将扫描结果保存到数据库
   */
  private async saveEntries(projectId: string, entries: ExtractedEntry[]): Promise<void> {
    if (entries.length === 0) return;

    // 批量写入（分批避免单次 SQL 过大）
    const batchSize = 100;
    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      await this.prisma.termEntry.createMany({
        data: batch.map((entry) => ({
          projectId,
          key: entry.key,
          sourceText: entry.text,
          translations: [],
          status: 'untranslated',
          sourceFile: entry.filePath,
          sourceLine: entry.line,
          tags: [],
          isMachineTranslated: false,
          isAiGenerated: false,
        })),
        skipDuplicates: true,
      });
    }
  }
}
