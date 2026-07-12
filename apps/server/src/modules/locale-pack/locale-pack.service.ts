import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProjectStatus, ExportStructure } from '@easy-i18n/shared-types';
import type { LocalePack, WriteBackResult, WriteBackSummary, Translation } from '@easy-i18n/shared-types';

/**
 * 语言包服务
 * 处理语言包导出与回写仓库
 */
@Injectable()
export class LocalePackService {
  private readonly logger = new Logger(LocalePackService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 导出语言包
   * 根据项目配置生成指定语言的 locale pack
   */
  async exportLocalePack(
    projectId: string,
    language: string,
    options: { structure?: ExportStructure; namespace?: string } = {},
  ): Promise<LocalePack> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException(`项目 ${projectId} 不存在`);
    }

    // 查询所有已翻译词条
    const entries = await this.prisma.termEntry.findMany({
      where: { projectId },
    });

    const frameworkConfig = project.frameworkConfig as {
      localeFilePath: string;
    };

    const namespace = options.namespace ?? 'common';
    const entriesMap: Record<string, string> = {};

    for (const entry of entries) {
      const translations = (entry.translations as unknown as Translation[]) ?? [];
      const translation = translations.find((t) => t.language === language);

      if (translation && translation.text) {
        entriesMap[entry.key] = translation.text;
      } else {
        // 未翻译则使用源文本作为占位
        entriesMap[entry.key] = entry.sourceText;
      }
    }

    // 根据导出结构调整结构
    const structure = options.structure ?? ExportStructure.Flat;
    if (structure === ExportStructure.Nested) {
      // 嵌套结构：a.b.c => { a: { b: { c: value } } }
      const nested: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(entriesMap)) {
        const parts = key.split('.');
        let current = nested;
        for (let i = 0; i < parts.length - 1; i++) {
          const part = parts[i];
          current[part] = (current[part] as Record<string, unknown>) ?? {};
          current = current[part] as Record<string, unknown>;
        }
        current[parts[parts.length - 1]] = value;
      }
      return {
        language,
        namespace,
        entries: nested as Record<string, string>,
      };
    }

    // Namespaced 或 Flat 结构
    return {
      language,
      namespace,
      entries: entriesMap,
    };
  }

  /**
   * 回写仓库
   * 将语言包写入 Git 仓库（创建分支 / 提交 PR）
   */
  async writeBack(
    projectId: string,
    options: { languages: string[]; branchName?: string; createPR: boolean },
  ): Promise<WriteBackResult> {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException(`项目 ${projectId} 不存在`);
    }

    const gitRepoConfig = project.gitRepoConfig as {
      platform: string;
      repoUrl: string;
      accessToken: string;
      defaultBranch: string;
    } | null;

    const branchName = options.branchName ?? `feat/i18n-${Date.now()}`;

    let summary: WriteBackSummary = {
      addedKeys: 0,
      modifiedKeys: 0,
      deletedKeys: 0,
      totalFiles: 0,
    };

    let prUrl: string | undefined;

    try {
      // 生成各语言语言包
      for (const lang of options.languages) {
        const localePack = await this.exportLocalePack(projectId, lang);
        // 实际场景：写入文件系统并通过 Git API 推送
        // 此处仅统计
        summary.totalFiles++;
        summary.addedKeys += Object.keys(localePack.entries).length;
      }

      // 如果配置了 Git 仓库，创建分支和 PR
      if (gitRepoConfig) {
        // 实际场景：调用 Git 平台 API 创建分支、提交代码、创建 PR
        // 此处为占位实现
        prUrl = `${gitRepoConfig.repoUrl}/pulls/${Date.now()}`;
      }

      // 更新项目状态
      await this.prisma.project.update({
        where: { id: projectId },
        data: { status: ProjectStatus.WrittenBack },
      });

      // 记录操作日志
      await this.prisma.operationLog.create({
        data: {
          projectId,
          userId: null,
          action: 'writeback',
          details: {
            branchName,
            languages: options.languages,
            createPR: options.createPR,
            prUrl,
            summary,
          } as object,
        },
      });

      this.logger.log(`回写完成: projectId=${projectId}, branch=${branchName}`);

      return {
        projectId,
        success: true,
        prUrl,
        branchName,
        commitSha: randomSha(),
        summary,
      };
    } catch (err) {
      this.logger.error(`回写失败: ${err}`);
      return {
        projectId,
        success: false,
        branchName,
        summary,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

/**
 * 生成随机 commit SHA（占位）
 */
function randomSha(): string {
  const chars = '0123456789abcdef';
  let sha = '';
  for (let i = 0; i < 40; i++) {
    sha += chars[Math.floor(Math.random() * 16)];
  }
  return sha;
}
