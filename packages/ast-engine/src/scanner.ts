/**
 * 文件扫描器
 * 基于 PRD F2.1 源码扫描 + F2.4 提取规则配置
 * 递归扫描项目目录，根据规则过滤文件
 */

import { readdirSync, statSync, readFileSync } from 'fs';
import { join, relative, extname, basename } from 'path';
import { FileType } from '@easy-i18n/shared-types';
import type { ScanRuleConfig } from '@easy-i18n/shared-types';

export interface ScannedFile {
  /** 相对路径 */
  relativePath: string;
  /** 绝对路径 */
  absolutePath: string;
  /** 文件类型 */
  fileType: FileType;
  /** 文件内容 */
  content: string;
}

/** 默认扫描规则 */
export const DEFAULT_SCAN_RULES: ScanRuleConfig = {
  includeDirs: ['src'],
  excludeDirs: ['node_modules', 'dist', 'build', '.git', '.turbo', 'coverage'],
  excludeFilePatterns: ['*.test.ts', '*.test.tsx', '*.test.js', '*.test.jsx', '*.spec.ts', '*.spec.tsx', '*.spec.js', '*.spec.jsx', '*.stories.tsx', '*.stories.jsx'],
  minChineseLength: 1,
  customIgnorePatterns: [],
  extractComments: false,
};

/** 支持的文件扩展名映射 */
const EXTENSION_MAP: Record<string, FileType> = {
  '.vue': FileType.Vue,
  '.jsx': FileType.JSX,
  '.tsx': FileType.TSX,
  '.js': FileType.JS,
  '.ts': FileType.TS,
};

/**
 * 根据文件扩展名获取文件类型
 */
export function getFileType(filePath: string): FileType | null {
  const ext = extname(filePath).toLowerCase();
  return EXTENSION_MAP[ext] ?? null;
}

/**
 * 检测文件是否匹配排除模式
 */
function matchesPattern(fileName: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    // 将 glob 模式转为正则
    const regexStr = pattern
      .replace(/\./g, '\\.')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regexStr}$`).test(fileName);
  });
}

/**
 * 检测路径是否匹配自定义忽略正则
 */
function matchesCustomIgnore(relativePath: string, patterns: string[]): boolean {
  return patterns.some((pattern) => {
    try {
      return new RegExp(pattern).test(relativePath);
    } catch {
      return false;
    }
  });
}

/**
 * 递归扫描目录
 * @param rootDir 项目根目录
 * @param rules 扫描规则
 * @returns 扫描到的文件列表
 */
export function scanDirectory(rootDir: string, rules: ScanRuleConfig = DEFAULT_SCAN_RULES): ScannedFile[] {
  const files: ScannedFile[] = [];
  const effectiveRules = { ...DEFAULT_SCAN_RULES, ...rules };

  /**
   * 递归遍历目录
   */
  function traverseDir(dir: string) {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = join(dir, entry);
      const relativePath = relative(rootDir, fullPath);

      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        continue;
      }

      if (stat.isDirectory()) {
        // 检查是否在排除目录中
        const dirName = entry;
        if (effectiveRules.excludeDirs.includes(dirName)) continue;

        // 检查自定义忽略
        if (matchesCustomIgnore(relativePath, effectiveRules.customIgnorePatterns)) continue;

        traverseDir(fullPath);
      } else if (stat.isFile()) {
        const fileType = getFileType(entry);
        if (!fileType) continue;

        const fileName = basename(entry);

        // 检查排除文件模式
        if (matchesPattern(fileName, effectiveRules.excludeFilePatterns)) continue;

        // 检查自定义忽略
        if (matchesCustomIgnore(relativePath, effectiveRules.customIgnorePatterns)) continue;

        // 读取文件内容
        let content: string;
        try {
          content = readFileSync(fullPath, 'utf-8');
        } catch {
          continue;
        }

        files.push({
          relativePath,
          absolutePath: fullPath,
          fileType,
          content,
        });
      }
    }
  }

  // 从包含目录开始扫描
  const includeDirs = effectiveRules.includeDirs.length > 0 ? effectiveRules.includeDirs : ['.'];
  for (const includeDir of includeDirs) {
    const startDir = includeDir === '.' ? rootDir : join(rootDir, includeDir);
    try {
      if (statSync(startDir).isDirectory()) {
        traverseDir(startDir);
      }
    } catch {
      // 目录不存在，跳过
    }
  }

  return files;
}
