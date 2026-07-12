/**
 * i18n Key 生成器
 * 基于 PRD F2.3 文本提取与 Key 生成
 * 支持三种策略：namespace、hash、abbreviation
 */

import { createHash } from 'crypto';
import { pinyin } from 'pinyin-pro';
import { KeyStrategy } from '@easy-i18n/shared-types';

export interface KeyGeneratorOptions {
  strategy: KeyStrategy;
  namespace?: string;
  componentName?: string;
}

/**
 * 生成 i18n key
 */
export function generateKey(text: string, options: KeyGeneratorOptions): string {
  switch (options.strategy) {
    case KeyStrategy.Namespace:
      return generateNamespaceKey(text, options.namespace, options.componentName);
    case KeyStrategy.Hash:
      return generateHashKey(text);
    case KeyStrategy.Abbreviation:
      return generateAbbreviationKey(text);
    default:
      return generateNamespaceKey(text, options.namespace, options.componentName);
  }
}

/**
 * 策略 A：namespace.component.position 格式
 * 例如：common.login.buttonText
 */
function generateNamespaceKey(text: string, namespace?: string, componentName?: string): string {
  const parts: string[] = [];

  if (namespace) {
    parts.push(namespace);
  } else {
    parts.push('common');
  }

  if (componentName) {
    parts.push(toCamelCase(componentName));
  }

  // 从中文文本生成语义化的 key
  const textKey = textToKey(text);
  parts.push(textKey);

  return parts.join('.');
}

/**
 * 策略 B：MD5 hash
 * 例如：k_a3f5b2
 */
function generateHashKey(text: string): string {
  const hash = createHash('md5').update(text, 'utf8').digest('hex');
  return `k_${hash.substring(0, 8)}`;
}

/**
 * 策略 C：中文拼音缩写
 * 例如：登录 → login
 */
function generateAbbreviationKey(text: string): string {
  // 获取拼音（不带声调）
  const pinyinStr = pinyin(text, { toneType: 'none', type: 'array' });

  if (!pinyinStr || pinyinStr.length === 0) {
    // 回退到 hash
    return generateHashKey(text);
  }

  // 取每个拼音的首字母，组合成缩写
  const abbreviation = pinyinStr
    .map((py: string) => py.charAt(0))
    .join('')
    .toLowerCase();

  // 如果缩写太短，用完整拼音
  if (abbreviation.length < 2) {
    const fullPinyin = pinyinStr.join('').toLowerCase();
    return fullPinyin.substring(0, 20);
  }

  return abbreviation;
}

/**
 * 将中文文本转换为语义化的 key
 * "确定要删除吗？" → "confirmDelete"
 */
function textToKey(text: string): string {
  // 获取拼音
  const pinyinStr = pinyin(text, { toneType: 'none', type: 'array' });

  if (!pinyinStr || pinyinStr.length === 0) {
    // 非中文，直接处理
    return toCamelCase(text.replace(/[^\w]/g, '_'));
  }

  // 组合成 camelCase
  const result = pinyinStr
    .map((py: string, index: number) => {
      const lower = py.toLowerCase();
      return index === 0 ? lower : capitalize(lower);
    })
    .join('');

  // 截断过长的 key
  return result.substring(0, 50);
}

/**
 * 处理 key 冲突：追加数字后缀
 */
export function resolveKeyConflict(key: string, existingKeys: Set<string>): string {
  if (!existingKeys.has(key)) return key;

  let suffix = 1;
  let newKey = `${key}_${suffix}`;
  while (existingKeys.has(newKey)) {
    suffix++;
    newKey = `${key}_${suffix}`;
  }
  return newKey;
}

/**
 * 批量生成 key，自动去重和冲突处理
 */
export function generateKeysForEntries(
  entries: Array<{ text: string; componentName?: string }>,
  options: KeyGeneratorOptions,
): string[] {
  const existingKeys = new Set<string>();
  const textToKeyMap = new Map<string, string>();

  return entries.map((entry) => {
    // 重复文本复用已有 key
    if (textToKeyMap.has(entry.text)) {
      return textToKeyMap.get(entry.text)!;
    }

    let key = generateKey(entry.text, {
      ...options,
      componentName: entry.componentName,
    });

    // 冲突处理
    key = resolveKeyConflict(key, existingKeys);
    existingKeys.add(key);
    textToKeyMap.set(entry.text, key);

    return key;
  });
}

// ==================== 工具函数 ====================

function toCamelCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)/g, (_, char) => char.toUpperCase())
    .replace(/^(.)/, (_, char) => char.toLowerCase())
    .replace(/[^\w]/g, '');
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
