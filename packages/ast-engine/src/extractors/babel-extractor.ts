/**
 * JS / JSX / TS / TSX 提取器
 * 基于 PRD F2.2 硬编码中文识别
 * 使用 @babel/parser 解析源码为 AST，再用 @babel/traverse 遍历查找中文字符串
 */

import { parse } from '@babel/parser';
import type { ParserPlugin } from '@babel/parser';
import _traverse from '@babel/traverse';
import type { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { FileType } from '@easy-i18n/shared-types';
import type { ExtractedEntry, ScanRuleConfig } from '@easy-i18n/shared-types';
import type { ScannedFile } from '../scanner';
import { containsChinese, detectInterpolation, meetsMinLength } from '../utils/chinese-detector';
import { isI18nCall } from '../utils/i18n-detector';

// @babel/traverse 在 CommonJS 包中默认导出 traverse 函数，
// 在 ESM 环境下通过 interop 拿到 default 才是可调用对象
const traverse = (_traverse as any).default || _traverse;

/** 上下文片段前后扩展的行数 */
const CONTEXT_PADDING = 2;

/**
 * 根据文件类型返回 babel parser 插件配置
 * @param fileType 文件类型
 */
export function getParserPlugins(fileType: FileType): ParserPlugin[] {
  const plugins: ParserPlugin[] = [];
  if (fileType === FileType.JSX || fileType === FileType.TSX) {
    plugins.push('jsx');
  }
  if (fileType === FileType.TS || fileType === FileType.TSX) {
    plugins.push('typescript');
  }
  // decorators-async / classProperties 等保持默认
  return plugins;
}

/**
 * 从文件名推断组件名
 * @param filePath 文件路径
 */
export function inferComponentName(filePath: string): string | undefined {
  const parts = filePath.split(/[\\/]/);
  const fileName = parts[parts.length - 1];
  const baseName = fileName.replace(/\.[^.]+$/, '');
  // index.{ts,tsx,js,jsx} 用父目录名
  if (baseName === 'index' && parts.length > 1) {
    return parts[parts.length - 2];
  }
  return baseName || undefined;
}

/**
 * 提取某行号附近的上下文代码片段
 * @param content 源码
 * @param line 目标行号（1-indexed）
 */
function extractContext(content: string, line: number): string {
  const lines = content.split('\n');
  const start = Math.max(0, line - 1 - CONTEXT_PADDING);
  const end = Math.min(lines.length, line + CONTEXT_PADDING);
  return lines.slice(start, end).join('\n');
}

/**
 * 判断节点是否位于 import 语句中
 * @param path babel path 对象
 */
function isInsideImport(path: NodePath): boolean {
  let current: NodePath | null = path;
  while (current) {
    const node = current.node;
    if (node && t.isImportDeclaration(node)) {
      return true;
    }
    // ExportDeclaration 中的字符串也不该替换（如 export { x } from 'mod'）
    if (node && t.isExportNamedDeclaration(node) && node.source) {
      return true;
    }
    if (node && t.isExportAllDeclaration(node)) {
      return true;
    }
    current = current.parentPath;
  }
  return false;
}

/**
 * 判断节点是否被 i18n 函数包裹（向上查找父级 CallExpression）
 * @param path babel path
 * @param i18nFunctionName 自定义 i18n 函数名
 */
function isInsideI18nCall(path: NodePath, i18nFunctionName?: string): boolean {
  let current: NodePath | null = path.parentPath;
  while (current) {
    const node = current.node;
    if (node && t.isCallExpression(node) && isI18nCall(node, i18nFunctionName)) {
      return true;
    }
    // 如果跨过了语句边界，就停止
    if (node && (t.isStatement(node) || t.isProgram(node))) {
      break;
    }
    current = current.parentPath;
  }
  return false;
}

/**
 * 从 TemplateLiteral 节点中拼装出可读文本
 * 把表达式替换为 {varName} 占位符，便于检测插值变量
 * @param node TemplateLiteral 节点
 */
function composeTemplateText(node: t.TemplateLiteral): { text: string; variables: string[] } {
  const variables: string[] = [];
  let text = '';
  for (let i = 0; i < node.quasis.length; i++) {
    text += node.quasis[i].value.raw;
    if (i < node.expressions.length) {
      const expr = node.expressions[i];
      let varName = '';
      if (t.isIdentifier(expr)) {
        varName = expr.name;
      } else if (t.isMemberExpression(expr) && t.isIdentifier(expr.property)) {
        varName = expr.property.name;
      } else {
        varName = 'arg';
      }
      if (!variables.includes(varName)) {
        variables.push(varName);
      }
      text += `{${varName}}`;
    }
  }
  return { text, variables };
}

/**
 * 构造 ExtractedEntry 对象
 */
function buildEntry(
  file: ScannedFile,
  text: string,
  line: number,
  column: number,
  componentName: string | undefined,
  variables: string[],
  hasInterpolation: boolean,
): ExtractedEntry {
  return {
    id: `${file.relativePath}:${line}:${column}`,
    filePath: file.relativePath,
    line,
    column,
    text,
    key: '',
    context: extractContext(file.content, line),
    componentName,
    fileType: file.fileType,
    alreadyI18n: false,
    hasInterpolation,
    variables: variables.length > 0 ? variables : undefined,
    selected: true,
  };
}

/**
 * 从 JS / JSX / TS / TSX 文件中提取中文文本条目
 * @param file 扫描到的文件
 * @param rules 扫描规则
 * @returns 提取的条目数组
 */
export function extractFromBabelFile(
  file: ScannedFile,
  rules: ScanRuleConfig,
): ExtractedEntry[] {
  const entries: ExtractedEntry[] = [];

  // 空文件直接返回
  if (!file.content || file.content.trim().length === 0) {
    return entries;
  }

  let ast: t.File;
  try {
    ast = parse(file.content, {
      sourceType: 'unambiguous',
      allowReturnOutsideFunction: true,
      plugins: getParserPlugins(file.fileType),
      errorRecovery: true,
    });
  } catch {
    // 语法错误：尝试用正则兜底，避免完全丢失
    return fallbackRegexExtract(file, rules);
  }

  const componentName = inferComponentName(file.relativePath);
  const minLength = rules.minChineseLength ?? 1;
  const seen = new Set<string>();

  /**
   * 去重并推入条目
   */
  function pushEntry(entry: ExtractedEntry) {
    const dedupeKey = `${entry.line}:${entry.column}:${entry.text}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    entries.push(entry);
  }

  traverse(ast, {
    StringLiteral(path: NodePath<t.StringLiteral>) {
      const { node } = path;
      const value = node.value;
      if (!value || !containsChinese(value)) return;
      if (!meetsMinLength(value, minLength)) return;

      // 跳过 import 语句中的字符串
      if (isInsideImport(path)) return;

      // 跳过已被 i18n 函数包裹的字符串
      if (isInsideI18nCall(path)) {
        // 标记为 alreadyI18n，便于后续统计
        const loc = node.loc;
        if (!loc) return;
        pushEntry({
          ...buildEntry(file, value, loc.start.line, loc.start.column + 1, componentName, [], false),
          alreadyI18n: true,
          selected: false,
        });
        return;
      }

      const loc = node.loc;
      if (!loc) return;

      const interpolation = detectInterpolation(value);
      pushEntry(
        buildEntry(
          file,
          value,
          loc.start.line,
          loc.start.column + 1,
          componentName,
          interpolation.variables,
          interpolation.hasInterpolation,
        ),
      );
    },

    TemplateLiteral(path: NodePath<t.TemplateLiteral>) {
      const { node } = path;
      const { text, variables } = composeTemplateText(node);

      if (!containsChinese(text)) return;
      if (!meetsMinLength(text, minLength)) return;

      // 跳过 import（模板字符串一般不会在 import 中，但保险起见）
      if (isInsideImport(path)) return;

      // 跳过已被 i18n 包裹
      if (isInsideI18nCall(path)) {
        const loc = node.loc;
        if (!loc) return;
        pushEntry({
          ...buildEntry(file, text, loc.start.line, loc.start.column + 1, componentName, variables, true),
          alreadyI18n: true,
          selected: false,
        });
        return;
      }

      const loc = node.loc;
      if (!loc) return;
      pushEntry(
        buildEntry(
          file,
          text,
          loc.start.line,
          loc.start.column + 1,
          componentName,
          variables,
          true,
        ),
      );
    },

    JSXText(path: NodePath<t.JSXText>) {
      const { node } = path;
      const value = node.value;
      if (!value || !containsChinese(value)) return;
      const trimmed = value.trim();
      if (trimmed.length === 0) return;
      if (!meetsMinLength(trimmed, minLength)) return;

      const loc = node.loc;
      if (!loc) return;

      const interpolation = detectInterpolation(trimmed);
      pushEntry(
        buildEntry(
          file,
          trimmed,
          loc.start.line,
          loc.start.column + 1,
          componentName,
          interpolation.variables,
          interpolation.hasInterpolation,
        ),
      );
    },
  });

  return entries;
}

/**
 * 正则兜底提取
 * 当 babel 解析失败（语法错误等）时使用，保证不丢数据
 * @param file 文件
 * @param rules 规则
 */
function fallbackRegexExtract(file: ScannedFile, rules: ScanRuleConfig): ExtractedEntry[] {
  const entries: ExtractedEntry[] = [];
  const componentName = inferComponentName(file.relativePath);
  const minLength = rules.minChineseLength ?? 1;

  // 匹配单引号、双引号、反引号字符串中的中文
  const regex = /(['"`])([^'"`\n]*[\u4e00-\u9fa5][^'"`\n]*)\1/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(file.content)) !== null) {
    const text = match[2];
    if (!meetsMinLength(text, minLength)) continue;

    const offset = match.index;
    const before = file.content.substring(0, offset);
    const line = before.split('\n').length;
    const lastLineStart = before.lastIndexOf('\n') + 1;
    const column = offset - lastLineStart + 2; // +1 引号，+1 1-indexed

    const interpolation = detectInterpolation(text);
    entries.push(
      buildEntry(file, text, line, column, componentName, interpolation.variables, interpolation.hasInterpolation),
    );
  }
  return entries;
}
