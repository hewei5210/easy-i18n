/**
 * 提取器统一入口
 * 根据 fileType 分发到不同的提取器
 */

import { FileType } from '@easy-i18n/shared-types';
import type { ExtractedEntry, ScanRuleConfig } from '@easy-i18n/shared-types';
import type { ScannedFile } from '../scanner';
import { extractFromBabelFile } from './babel-extractor';
import { extractFromVueFile } from './vue-extractor';

export { extractFromBabelFile } from './babel-extractor';
export { extractFromVueFile } from './vue-extractor';
export { getParserPlugins, inferComponentName } from './babel-extractor';

/**
 * 从单个文件中提取中文文本条目
 * 根据文件类型自动选择对应的提取器
 *
 * @param file 扫描到的文件
 * @param rules 扫描规则
 * @returns 提取的条目数组；遇到不支持或空文件时返回空数组
 */
export function extractFromFile(
  file: ScannedFile,
  rules: ScanRuleConfig = {
    includeDirs: [],
    excludeDirs: [],
    excludeFilePatterns: [],
    minChineseLength: 1,
    customIgnorePatterns: [],
    extractComments: false,
  },
): ExtractedEntry[] {
  switch (file.fileType) {
    case FileType.Vue:
      return extractFromVueFile(file, rules);

    case FileType.JS:
    case FileType.JSX:
    case FileType.TS:
    case FileType.TSX:
      return extractFromBabelFile(file, rules);

    default:
      return [];
  }
}

/**
 * 批量提取多个文件中的中文文本条目
 * @param files 扫描到的文件列表
 * @param rules 扫描规则
 * @returns 所有文件提取的条目数组（扁平）
 */
export function extractFromFiles(
  files: ScannedFile[],
  rules: ScanRuleConfig = {
    includeDirs: [],
    excludeDirs: [],
    excludeFilePatterns: [],
    minChineseLength: 1,
    customIgnorePatterns: [],
    extractComments: false,
  },
): ExtractedEntry[] {
  const all: ExtractedEntry[] = [];
  for (const file of files) {
    try {
      const entries = extractFromFile(file, rules);
      all.push(...entries);
    } catch {
      // 单文件失败不影响整体流程
    }
  }
  return all;
}
