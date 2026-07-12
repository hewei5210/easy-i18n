/**
 * Vue SFC 提取器
 * 基于 PRD F2.2 硬编码中文识别
 * 使用 @vue/compiler-sfc 解析 SFC，分别处理 template / script / style 块
 *
 * 实现策略：
 *  - template：用 baseParse 解析为 Vue 模板 AST，遍历节点树找中文文本节点 / 属性 / 插值
 *  - script：复用 babel-extractor
 *  - style：默认不提取（CSS 中的中文通常是字体名等，不参与 i18n）
 */

import { parse as parseSFC } from '@vue/compiler-sfc';
import { baseParse } from '@vue/compiler-core';
import { basename } from 'path';
import { FileType } from '@easy-i18n/shared-types';
import type { ExtractedEntry, ScanRuleConfig } from '@easy-i18n/shared-types';
import type { ScannedFile } from '../scanner';
import { containsChinese, detectInterpolation, meetsMinLength } from '../utils/chinese-detector';
import { isAlreadyI18n } from '../utils/chinese-detector';
import { extractFromBabelFile, inferComponentName } from './babel-extractor';

/**
 * Vue 模板 AST NodeTypes 常量
 * 与 @vue/compiler-core 中的 NodeTypes 枚举对应，避免直接依赖枚举导入
 */
const NodeTypes = {
  ROOT: 0,
  ELEMENT: 1,
  TEXT: 2,
  COMMENT: 3,
  SIMPLE_EXPRESSION: 4,
  INTERPOLATION: 5,
  ATTRIBUTE: 6,
  DIRECTIVE: 7,
  COMPOUND_EXPRESSION: 8,
} as const;

/** Vue 模板 AST 节点的最小类型描述 */
interface TemplateNode {
  type: number;
  loc: {
    start: { offset: number; line: number; column: number };
    end: { offset: number; line: number; column: number };
    source: string;
  };
  // 各类型节点可能有的字段
  content?: any;
  name?: string;
  props?: TemplateNode[];
  children?: TemplateNode[];
  value?: any;
  exp?: any;
  arg?: any;
}

/** 上下文片段前后扩展的行数 */
const CONTEXT_PADDING = 2;

/**
 * 计算模板内容在源文件中的起始行号
 * @param source 源文件全文
 * @param content 模板内容字符串
 * @param blockStartLine <template> 标签所在行
 */
function resolveContentLineOffset(source: string, content: string, blockStartLine: number): number {
  if (!content) return blockStartLine;
  const idx = source.indexOf(content);
  if (idx < 0) return blockStartLine;
  // 统计 content 之前的换行符数量
  const newlinesBefore = source.substring(0, idx).split('\n').length - 1;
  // newlinesBefore 是 0-indexed 的行号，转为 1-indexed
  return newlinesBefore + 1;
}

/**
 * 提取某行号附近的上下文代码片段
 */
function extractContext(content: string, line: number): string {
  const lines = content.split('\n');
  const start = Math.max(0, line - 1 - CONTEXT_PADDING);
  const end = Math.min(lines.length, line + CONTEXT_PADDING);
  return lines.slice(start, end).join('\n');
}

/**
 * 从 Vue SFC 文件中提取中文文本条目
 * @param file 扫描到的 Vue 文件
 * @param rules 扫描规则
 * @returns 提取的条目数组
 */
export function extractFromVueFile(
  file: ScannedFile,
  rules: ScanRuleConfig,
): ExtractedEntry[] {
  const entries: ExtractedEntry[] = [];
  const source = file.content;

  // 空文件直接返回
  if (!source || source.trim().length === 0) {
    return entries;
  }

  // 解析 SFC
  let descriptor: ReturnType<typeof parseSFC>['descriptor'];
  try {
    const parsed = parseSFC(source, {
      filename: file.absolutePath,
      sourceRoot: '',
    });
    descriptor = parsed.descriptor;
    if (parsed.errors && parsed.errors.length > 0) {
      // 解析有错误但仍返回了 descriptor，继续尽力提取
    }
  } catch {
    return entries;
  }

  const componentName = resolveVueComponentName(file.relativePath, descriptor);
  const minLength = rules.minChineseLength ?? 1;

  // 提取 template 块
  if (descriptor.template) {
    const templateEntries = extractFromTemplate(
      source,
      descriptor.template.content,
      descriptor.template.loc.start.line,
      file,
      componentName,
      minLength,
    );
    entries.push(...templateEntries);
  }

  // 提取 script / scriptSetup 块（交给 babel-extractor 处理）
  const scriptBlock = descriptor.scriptSetup ?? descriptor.script;
  if (scriptBlock && scriptBlock.content) {
    const lang = scriptBlock.lang || 'js';
    const scriptFileType = lang === 'ts' ? FileType.TS : FileType.JS;
    const scriptFile: ScannedFile = {
      ...file,
      // 用 script 内容构造一个临时扫描文件
      content: scriptBlock.content,
      fileType: scriptFileType,
    };
    const scriptEntries = extractFromBabelFile(scriptFile, rules);
    // 把行号修正为 SFC 文件中的行号
    const scriptOffset = resolveContentLineOffset(
      source,
      scriptBlock.content,
      scriptBlock.loc.start.line,
    );
    for (const entry of scriptEntries) {
      entry.line += scriptOffset - 1;
      entry.filePath = file.relativePath;
      entry.fileType = FileType.Vue;
      entry.componentName = componentName;
      entry.context = extractContext(source, entry.line);
      entry.id = `${file.relativePath}:${entry.line}:${entry.column}`;
      entries.push(entry);
    }
  }

  return entries;
}

/**
 * 从 Vue template 内容中提取中文
 */
function extractFromTemplate(
  source: string,
  templateContent: string,
  templateBlockLine: number,
  file: ScannedFile,
  componentName: string | undefined,
  minLength: number,
): ExtractedEntry[] {
  const entries: ExtractedEntry[] = [];

  let ast: { children: TemplateNode[] };
  try {
    ast = baseParse(templateContent) as unknown as { children: TemplateNode[] };
  } catch {
    return entries;
  }

  const lineOffset = resolveContentLineOffset(source, templateContent, templateBlockLine);
  const seen = new Set<string>();

  /**
   * 推入条目（带去重）
   */
  function push(text: string, line: number, column: number, variables: string[], hasInterpolation: boolean, alreadyI18n = false) {
    const trimmed = text.trim();
    if (trimmed.length === 0) return;
    if (!containsChinese(trimmed)) return;
    if (!meetsMinLength(trimmed, minLength)) return;

    const fileLine = lineOffset + line - 1;
    const dedupeKey = `${fileLine}:${column}:${trimmed}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    entries.push({
      id: `${file.relativePath}:${fileLine}:${column}`,
      filePath: file.relativePath,
      line: fileLine,
      column,
      text: trimmed,
      key: '',
      context: extractContext(source, fileLine),
      componentName,
      fileType: FileType.Vue,
      alreadyI18n,
      hasInterpolation,
      variables: variables.length > 0 ? variables : undefined,
      selected: !alreadyI18n,
    });
  }

  /**
   * 递归遍历模板 AST
   */
  function walk(node: TemplateNode) {
    if (!node) return;

    switch (node.type) {
      case NodeTypes.TEXT: {
        // 纯文本节点：node.content 是字符串
        const raw = typeof node.content === 'string' ? node.content : node.content?.content ?? '';
        if (!raw) break;
        const already = isAlreadyI18n(raw);
        const interp = detectInterpolation(raw);
        push(raw, node.loc.start.line, node.loc.start.column, interp.variables, interp.hasInterpolation, already);
        break;
      }

      case NodeTypes.INTERPOLATION: {
        // 插值表达式 {{ expr }} —— 如果 expr 是字符串字面量 '中文'，需要提取
        const expr = node.content; // SIMPLE_EXPRESSION
        if (expr && expr.type === NodeTypes.SIMPLE_EXPRESSION && typeof expr.content === 'string') {
          const raw = expr.content.trim();
          // 匹配 '中文' 或 "中文"
          const strMatch = raw.match(/^['"`](.+?)['"`]$/);
          if (strMatch && containsChinese(strMatch[1])) {
            const text = strMatch[1];
            const already = isAlreadyI18n(raw);
            const interp = detectInterpolation(text);
            push(text, node.loc.start.line, node.loc.start.column, interp.variables, interp.hasInterpolation, already);
          }
        }
        break;
      }

      case NodeTypes.ELEMENT: {
        // 元素节点：遍历 props 和 children
        if (node.props) {
          for (const prop of node.props) {
            walkProp(prop, push);
          }
        }
        if (node.children) {
          for (const child of node.children) {
            walk(child);
          }
        }
        break;
      }

      case NodeTypes.ROOT: {
        if (node.children) {
          for (const child of node.children) {
            walk(child);
          }
        }
        break;
      }

      case NodeTypes.COMPOUND_EXPRESSION: {
        // 复合表达式：children 可能是字符串或节点
        if (node.children) {
          for (const child of node.children) {
            if (typeof child === 'string') {
              if (containsChinese(child)) {
                const interp = detectInterpolation(child);
                push(child, node.loc.start.line, node.loc.start.column, interp.variables, interp.hasInterpolation);
              }
            } else if (child && typeof child === 'object') {
              walk(child as TemplateNode);
            }
          }
        }
        break;
      }

      default:
        // 其他类型节点（COMMENT 等）暂不处理
        break;
    }
  }

  walk(ast as unknown as TemplateNode);
  return entries;
}

/**
 * 处理属性节点
 */
function walkProp(
  prop: TemplateNode,
  push: (text: string, line: number, column: number, variables: string[], hasInterpolation: boolean, alreadyI18n?: boolean) => void,
) {
  if (!prop) return;

  switch (prop.type) {
    case NodeTypes.ATTRIBUTE: {
      // 普通属性：title="中文"
      // prop.value 可能是 TEXT 节点
      const value = prop.value;
      if (value && value.type === NodeTypes.TEXT) {
        const raw = typeof value.content === 'string' ? value.content : value.content?.content ?? '';
        if (raw && containsChinese(raw)) {
          const already = isAlreadyI18n(raw);
          const interp = detectInterpolation(raw);
          push(raw, value.loc.start.line, value.loc.start.column, interp.variables, interp.hasInterpolation, already);
        }
      }
      break;
    }

    case NodeTypes.DIRECTIVE: {
      // 指令：:title="'中文'" / v-bind:title="'中文'"
      const exp = prop.exp;
      if (exp && exp.type === NodeTypes.SIMPLE_EXPRESSION && typeof exp.content === 'string') {
        const raw = exp.content.trim();
        const strMatch = raw.match(/^['"`](.+?)['"`]$/);
        if (strMatch && containsChinese(strMatch[1])) {
          const text = strMatch[1];
          const already = isAlreadyI18n(raw);
          const interp = detectInterpolation(text);
          push(text, exp.loc.start.line, exp.loc.start.column, interp.variables, interp.hasInterpolation, already);
        }
      }
      break;
    }

    default:
      break;
  }
}

/**
 * 解析 Vue 组件名
 * 优先级：script 中 name 属性 > 文件名
 */
function resolveVueComponentName(
  relativePath: string,
  descriptor: { script?: { content?: string } | null; scriptSetup?: { content?: string } | null },
): string | undefined {
  // 先尝试从 script 内容中正则匹配 name 属性
  const scriptContent = descriptor.scriptSetup?.content || descriptor.script?.content || '';
  if (scriptContent) {
    const nameMatch = scriptContent.match(/name\s*:\s*['"`]([A-Z][\w-]*)['"`]/);
    if (nameMatch) {
      return nameMatch[1];
    }
    const defineNameMatch = scriptContent.match(/defineOptions\s*\(\s*\{[^}]*name\s*:\s*['"`]([A-Z][\w-]*)['"`]/);
    if (defineNameMatch) {
      return defineNameMatch[1];
    }
  }

  // 退回文件名推断
  const base = basename(relativePath);
  const name = base.replace(/\.vue$/i, '');
  // PascalCase / kebab-case 都保留
  if (name === 'index') {
    const parts = relativePath.split(/[\\/]/);
    if (parts.length > 1) return parts[parts.length - 2];
  }
  return inferComponentName(relativePath);
}
