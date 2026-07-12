/**
 * 语言包生成器
 * 基于 PRD F3.2 语言包生成 + F5.1 多语言管理
 *
 * 支持三种导出结构：
 *  - Flat：扁平 JSON，key 中带点号
 *  - Nested：按 key 中的点号自动嵌套
 *  - Namespaced：按 key 第一段分组，生成多个 LocalePack
 *
 * 同时生成：
 *  - 源语言包（zh-CN）：填充原始中文文本
 *  - 目标语言占位包：空字符串或带 [TODO] 前缀，等待翻译
 */

import { ExportStructure } from '@easy-i18n/shared-types';
import type { ExtractedEntry, LocalePack, TermEntry } from '@easy-i18n/shared-types';

/** 语言包生成选项 */
export interface GenerateLocalePacksOptions {
  /** 导出结构 */
  structure: ExportStructure;
  /** 命名空间（仅 Namespaced 模式作为兜底 namespace） */
  namespace?: string;
  /** 目标语言占位文本策略：empty / todo / copy */
  placeholderStrategy?: 'empty' | 'todo' | 'copy';
}

/** 统一的内部条目结构 */
interface NormalizedEntry {
  key: string;
  text: string;
  namespace?: string;
}

/**
 * 把 ExtractedEntry[] | TermEntry[] 归一化为内部结构
 */
function normalizeEntries(
  entries: ExtractedEntry[] | TermEntry[],
): NormalizedEntry[] {
  const result: NormalizedEntry[] = [];
  for (const entry of entries) {
    // 通过判断字段区分两种类型
    if ('text' in entry && (entry as ExtractedEntry).text !== undefined) {
      const e = entry as ExtractedEntry;
      result.push({
        key: e.key,
        text: e.text,
      });
    } else if ('sourceText' in entry) {
      const e = entry as TermEntry;
      result.push({
        key: e.key,
        text: e.sourceText,
      });
    }
  }
  return result;
}

/**
 * 获取目标语言的占位文本
 */
function getPlaceholder(
  sourceText: string,
  language: string,
  strategy: 'empty' | 'todo' | 'copy',
): string {
  switch (strategy) {
    case 'empty':
      return '';
    case 'copy':
      return sourceText;
    case 'todo':
    default:
      return `[TODO:${language}] ${sourceText}`;
  }
}

/**
 * 把扁平的 key-value 转为嵌套对象
 * 例如：{ 'a.b.c': 'v' } → { a: { b: { c: 'v' } } }
 */
function flattenToNested(flatEntries: Record<string, string>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(flatEntries)) {
    const segments = key.split('.');
    let current = result;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (i === segments.length - 1) {
        current[seg] = value;
      } else {
        if (typeof current[seg] !== 'object' || current[seg] === null) {
          current[seg] = {};
        }
        current = current[seg];
      }
    }
  }
  return result;
}

/**
 * 从 key 中提取命名空间（第一段）
 */
function extractNamespace(key: string): string {
  const idx = key.indexOf('.');
  if (idx < 0) return 'common';
  return key.substring(0, idx);
}

/**
 * 去掉 key 中的命名空间前缀
 */
function stripNamespace(key: string): string {
  const idx = key.indexOf('.');
  if (idx < 0) return key;
  return key.substring(idx + 1);
}

/**
 * 生成 Flat 结构的语言包
 * 单个 LocalePack，entries 中 key 带点号
 */
function generateFlatPacks(
  entries: NormalizedEntry[],
  sourceLanguage: string,
  targetLanguages: string[],
  placeholderStrategy: 'empty' | 'todo' | 'copy',
): LocalePack[] {
  const packs: LocalePack[] = [];

  // 源语言包
  const sourceEntries: Record<string, string> = {};
  for (const entry of entries) {
    if (!entry.key) continue;
    sourceEntries[entry.key] = entry.text;
  }
  packs.push({
    language: sourceLanguage,
    namespace: '*',
    entries: sourceEntries,
  });

  // 目标语言占位包
  for (const lang of targetLanguages) {
    const targetEntries: Record<string, string> = {};
    for (const entry of entries) {
      if (!entry.key) continue;
      targetEntries[entry.key] = getPlaceholder(entry.text, lang, placeholderStrategy);
    }
    packs.push({
      language: lang,
      namespace: '*',
      entries: targetEntries,
    });
  }

  return packs;
}

/**
 * 生成 Nested 结构的语言包
 * 单个 LocalePack，但 entries 中的值用 JSON 字符串形式存储嵌套对象
 * 调用方可通过 JSON.parse 还原嵌套结构
 */
function generateNestedPacks(
  entries: NormalizedEntry[],
  sourceLanguage: string,
  targetLanguages: string[],
  placeholderStrategy: 'empty' | 'todo' | 'copy',
): LocalePack[] {
  const packs: LocalePack[] = [];

  // 源语言包
  const sourceFlat: Record<string, string> = {};
  for (const entry of entries) {
    if (!entry.key) continue;
    sourceFlat[entry.key] = entry.text;
  }
  const sourceNested = flattenToNested(sourceFlat);
  packs.push({
    language: sourceLanguage,
    namespace: '*',
    entries: serializeNested(sourceNested),
  });

  // 目标语言占位包
  for (const lang of targetLanguages) {
    const targetFlat: Record<string, string> = {};
    for (const entry of entries) {
      if (!entry.key) continue;
      targetFlat[entry.key] = getPlaceholder(entry.text, lang, placeholderStrategy);
    }
    const targetNested = flattenToNested(targetFlat);
    packs.push({
      language: lang,
      namespace: '*',
      entries: serializeNested(targetNested),
    });
  }

  return packs;
}

/**
 * 把嵌套对象序列化为扁平的 key-value（值为 JSON 字符串）
 * 这样 LocalePack.entries 仍是 Record<string, string>，
 * 但每条 value 是嵌套对象的 JSON 表示
 */
function serializeNested(nested: Record<string, any>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(nested)) {
    if (typeof value === 'string') {
      result[key] = value;
    } else {
      result[key] = JSON.stringify(value);
    }
  }
  return result;
}

/**
 * 生成 Namespaced 结构的语言包
 * 按命名空间（key 第一段）分组，每个命名空间 + 每种语言一个 LocalePack
 */
function generateNamespacedPacks(
  entries: NormalizedEntry[],
  sourceLanguage: string,
  targetLanguages: string[],
  fallbackNamespace: string,
  placeholderStrategy: 'empty' | 'todo' | 'copy',
): LocalePack[] {
  const packs: LocalePack[] = [];

  // 按命名空间分组
  const groups = new Map<string, NormalizedEntry[]>();
  for (const entry of entries) {
    if (!entry.key) continue;
    const ns = entry.namespace || extractNamespace(entry.key) || fallbackNamespace;
    if (!groups.has(ns)) {
      groups.set(ns, []);
    }
    groups.get(ns)!.push({
      ...entry,
      // key 去掉命名空间前缀
      key: stripNamespace(entry.key),
    });
  }

  // 每个命名空间生成源语言包 + 目标语言占位包
  for (const [ns, nsEntries] of groups) {
    const sourceEntries: Record<string, string> = {};
    for (const entry of nsEntries) {
      sourceEntries[entry.key] = entry.text;
    }
    packs.push({
      language: sourceLanguage,
      namespace: ns,
      entries: sourceEntries,
    });

    for (const lang of targetLanguages) {
      const targetEntries: Record<string, string> = {};
      for (const entry of nsEntries) {
        targetEntries[entry.key] = getPlaceholder(entry.text, lang, placeholderStrategy);
      }
      packs.push({
        language: lang,
        namespace: ns,
        entries: targetEntries,
      });
    }
  }

  return packs;
}

/**
 * 生成语言包
 *
 * 根据词条列表生成源语言包（zh-CN）和目标语言占位包，兼容 react-i18next / vue-i18n 格式。
 *
 * @param entries 提取的条目或词条
 * @param sourceLanguage 源语言（如 zh-CN）
 * @param targetLanguages 目标语言列表
 * @param options 生成选项
 * @returns 语言包数组
 */
export function generateLocalePacks(
  entries: ExtractedEntry[] | TermEntry[],
  sourceLanguage: string,
  targetLanguages: string[],
  options: GenerateLocalePacksOptions,
): LocalePack[] {
  const normalized = normalizeEntries(entries);
  const placeholderStrategy = options.placeholderStrategy ?? 'empty';

  if (normalized.length === 0) {
    return [];
  }

  switch (options.structure) {
    case ExportStructure.Flat:
      return generateFlatPacks(normalized, sourceLanguage, targetLanguages, placeholderStrategy);

    case ExportStructure.Nested:
      return generateNestedPacks(normalized, sourceLanguage, targetLanguages, placeholderStrategy);

    case ExportStructure.Namespaced:
      return generateNamespacedPacks(
        normalized,
        sourceLanguage,
        targetLanguages,
        options.namespace || 'common',
        placeholderStrategy,
      );

    default:
      return generateFlatPacks(normalized, sourceLanguage, targetLanguages, placeholderStrategy);
  }
}

/**
 * 把 LocalePack 序列化为 JSON 字符串
 * 兼容 vue-i18n / react-i18next 的默认格式
 *
 * @param pack 语言包
 * @param pretty 是否格式化输出
 */
export function serializeLocalePack(pack: LocalePack, pretty = true): string {
  return JSON.stringify(pack.entries, null, pretty ? 2 : 0);
}

/**
 * 把多个同语言的语言包合并为一个（按命名空间合并）
 * 适用于 Namespaced 模式下导出单文件场景
 *
 * @param packs 多个语言包
 * @returns 合并后的语言包数组（按语言分组）
 */
export function mergeLocalePacks(packs: LocalePack[]): LocalePack[] {
  const langMap = new Map<string, LocalePack>();

  for (const pack of packs) {
    if (!langMap.has(pack.language)) {
      langMap.set(pack.language, {
        language: pack.language,
        namespace: '*',
        entries: {},
      });
    }
    const target = langMap.get(pack.language)!;
    // 命名空间作为 key 前缀
    if (pack.namespace && pack.namespace !== '*') {
      for (const [key, value] of Object.entries(pack.entries)) {
        target.entries[`${pack.namespace}.${key}`] = value;
      }
    } else {
      Object.assign(target.entries, pack.entries);
    }
  }

  return Array.from(langMap.values());
}
