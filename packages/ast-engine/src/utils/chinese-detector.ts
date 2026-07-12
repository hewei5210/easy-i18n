/**
 * 中文文本检测工具
 * 基于 PRD F2.2 硬编码中文识别规则
 */

/** CJK 字符正则 */
const CJK_REGEX = /[\u4e00-\u9fa5]+/g;

/** 单个 CJK 字符检测 */
const SINGLE_CJK = /[\u4e00-\u9fa5]/;

/** 插值变量检测：{var} 或 {{var}} 或 ${var} */
const INTERPOLATION_REGEX = /\{?\{(\w+)\}\}?|\$\{(\w+)\}/g;

/**
 * 检测字符串是否包含中文
 */
export function containsChinese(text: string): boolean {
  return SINGLE_CJK.test(text);
}

/**
 * 提取字符串中的所有中文片段
 * @returns 中文片段数组
 */
export function extractChineseSegments(text: string): string[] {
  const matches = text.match(CJK_REGEX);
  return matches ?? [];
}

/**
 * 检测文本中是否包含插值变量
 */
export function detectInterpolation(text: string): { hasInterpolation: boolean; variables: string[] } {
  const variables: string[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(INTERPOLATION_REGEX);
  while ((match = regex.exec(text)) !== null) {
    const varName = match[1] || match[2];
    if (varName && !variables.includes(varName)) {
      variables.push(varName);
    }
  }
  return {
    hasInterpolation: variables.length > 0,
    variables,
  };
}

/**
 * 检测中文文本长度是否满足阈值
 */
export function meetsMinLength(text: string, minLength: number): boolean {
  const segments = extractChineseSegments(text);
  const totalLength = segments.join('').length;
  return totalLength >= minLength;
}

/**
 * 检测文本是否已包含 i18n 函数调用
 * 匹配 $t('...'), t('...'), i18n.t('...')
 */
export function isAlreadyI18n(text: string): boolean {
  const i18nPattern = /(\$t|[^.]\bt|i18n\.t)\s*\(\s*['"`]/;
  return i18nPattern.test(text);
}
