/**
 * i18n 函数替换器
 * 基于 PRD F3.1 国际化函数自动替换
 *
 * 根据框架类型执行不同的替换策略：
 *  - Vue2/Vue3 template 文本：`中文` → `{{ $t('key') }}` 或 `{{ t('key') }}`
 *  - Vue2/Vue3 script 字符串：`'中文'` → `this.$t('key')` (Options API) / `t('key')` (Composition API)
 *  - React JSX 文本：`中文` → `{t('key')}`
 *  - React / 普通 JS 字符串：`'中文'` → `t('key')`
 *
 * 同时支持：
 *  - 插值变量自动参数化：`你好{name}` → `t('key', { name })`
 *  - 自动添加 i18n import 语句
 *  - 生成替换预览（每条目的 originalCode / replacedCode）
 */

import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';
import type { NodePath } from '@babel/traverse';
import _generate from '@babel/generator';
import * as t from '@babel/types';
import { parse as parseSFC } from '@vue/compiler-sfc';
import {
  FileType,
  FrameworkType,
  I18nRuntime,
} from '@easy-i18n/shared-types';
import type {
  ExtractedEntry,
  FrameworkConfig,
  ReplacementEntry,
} from '@easy-i18n/shared-types';
import type { ScannedFile } from '../scanner';
import { getParserPlugins } from '../extractors/babel-extractor';
import { containsChinese } from '../utils/chinese-detector';

const traverse = (_traverse as any).default || _traverse;
const generate = (_generate as any).default || _generate;

/** 默认 i18n import 信息 */
interface ImportInfo {
  /** import 语句中的模块说明符，如 'vue-i18n' */
  moduleSpecifier: string;
  /** 导入的命名成员，如 'useI18n'；为空表示默认导入 */
  namedImport?: string;
  /** 默认导入名 */
  defaultImport?: string;
}

/**
 * 根据运行时库推断 import 信息
 */
function resolveImportInfo(config: FrameworkConfig): ImportInfo | null {
  if (config.customImportPath) {
    return {
      moduleSpecifier: config.customImportPath,
      namedImport: config.i18nFunctionName,
    };
  }
  switch (config.runtime) {
    case I18nRuntime.VueI18n8:
      // vue-i18n@8 通常不需要在组件内额外 import（this.$t 全局可用）
      return null;
    case I18nRuntime.VueI18n9:
      return {
        moduleSpecifier: 'vue-i18n',
        namedImport: 'useI18n',
      };
    case I18nRuntime.ReactI18next:
      return {
        moduleSpecifier: 'react-i18next',
        namedImport: 'useTranslation',
      };
    default:
      return null;
  }
}

/**
 * 判断是否为 Composition API（Vue3 setup / React hook 风格）
 */
function isCompositionApi(config: FrameworkConfig): boolean {
  return (
    config.framework === FrameworkType.React ||
    config.runtime === I18nRuntime.VueI18n9
  );
}

/**
 * 生成 i18n 函数调用代码
 * @param key i18n key
 * @param variables 插值变量列表
 * @param functionName 函数名（如 $t / t / this.$t）
 */
function buildI18nCallExpression(
  key: string,
  variables: string[] | undefined,
  functionName: string,
): t.CallExpression {
  const callee = functionName.includes('.')
    ? t.memberExpression(
        t.identifier(functionName.split('.')[0]),
        t.identifier(functionName.split('.')[1]),
      )
    : t.identifier(functionName);

  const args: t.Expression[] = [t.stringLiteral(key)];

  if (variables && variables.length > 0) {
    const properties = variables.map((v) =>
      t.objectProperty(t.identifier(v), t.identifier(v)),
    );
    args.push(t.objectExpression(properties));
  }

  return t.callExpression(callee, args);
}

/**
 * 把 i18n 调用表达式渲染为字符串代码
 */
function codeToString(expr: t.Expression): string {
  return generate(expr, { compact: false }).code;
}

/**
 * 从源码指定行号附近查找原始字符串字面量
 * 用于在没有精确 AST 节点定位时兜底
 */
function findOriginalCodeAtLine(content: string, line: number): string {
  const lines = content.split('\n');
  if (line < 1 || line > lines.length) return '';
  return lines[line - 1];
}

/**
 * 构造 ReplacementEntry 对象
 */
function buildReplacementEntry(
  entry: ExtractedEntry,
  replacedCode: string,
  originalCode: string,
  applied: boolean,
  deferred: boolean,
): ReplacementEntry {
  return {
    id: entry.id,
    filePath: entry.filePath,
    line: entry.line,
    originalText: entry.text,
    key: entry.key,
    replacedCode,
    originalCode,
    applied,
    deferred,
  };
}

// ==================== Babel 路径替换（JS/JSX/TS/TSX + Vue script） ====================

/**
 * 在 babel AST 中查找与 entry 匹配的字符串节点并生成替换代码
 */
function replaceBabelEntries(
  file: ScannedFile,
  entries: ExtractedEntry[],
  functionName: string,
  isVueScript: boolean,
): ReplacementEntry[] {
  const results: ReplacementEntry[] = [];
  if (!file.content || file.content.trim().length === 0) return results;

  // 用 line:column:text 做映射，便于查找
  const entryMap = new Map<string, ExtractedEntry>();
  for (const e of entries) {
    entryMap.set(`${e.line}:${e.column}:${e.text}`, e);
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
    // 解析失败：逐条标记为 deferred
    for (const entry of entries) {
      const originalCode = findOriginalCodeAtLine(file.content, entry.line);
      results.push(
        buildReplacementEntry(entry, originalCode, originalCode, false, true),
      );
    }
    return results;
  }

  // 记录命中的 entry，剩下的标记为 deferred
  const matched = new Set<string>();

  traverse(ast, {
    StringLiteral(path: NodePath<t.StringLiteral>) {
      const { node } = path;
      if (!node.loc) return;
      if (!containsChinese(node.value)) return;
      const key = `${node.loc.start.line}:${node.loc.start.column + 1}:${node.value}`;
      const entry = entryMap.get(key);
      if (!entry) return;
      matched.add(key);

      // 跳过已被 i18n 包裹的（不重复替换）
      if (entry.alreadyI18n) {
        results.push(
          buildReplacementEntry(entry, entry.text, entry.text, false, true),
        );
        return;
      }

      const callExpr = buildI18nCallExpression(
        entry.key,
        entry.variables,
        functionName,
      );
      const replacedCode = codeToString(callExpr);
      const originalCode = `'${entry.text}'`;
      results.push(buildReplacementEntry(entry, replacedCode, originalCode, true, false));
    },

    TemplateLiteral(path: NodePath<t.TemplateLiteral>) {
      const { node } = path;
      if (!node.loc) return;
      // 拼装文本，与 extractor 保持一致
      let text = '';
      for (let i = 0; i < node.quasis.length; i++) {
        text += node.quasis[i].value.raw;
        if (i < node.expressions.length) {
          const expr = node.expressions[i];
          if (t.isIdentifier(expr)) text += `{${expr.name}}`;
          else text += '{arg}';
        }
      }
      if (!containsChinese(text)) return;

      const key = `${node.loc.start.line}:${node.loc.start.column + 1}:${text}`;
      const entry = entryMap.get(key);
      if (!entry) return;
      matched.add(key);

      if (entry.alreadyI18n) {
        results.push(
          buildReplacementEntry(entry, entry.text, entry.text, false, true),
        );
        return;
      }

      const callExpr = buildI18nCallExpression(
        entry.key,
        entry.variables,
        functionName,
      );
      const replacedCode = codeToString(callExpr);
      const originalCode = `\`${entry.text}\``;
      results.push(buildReplacementEntry(entry, replacedCode, originalCode, true, false));
    },

    JSXText(path: NodePath<t.JSXText>) {
      const { node } = path;
      if (!node.loc) return;
      const trimmed = node.value.trim();
      if (!trimmed || !containsChinese(trimmed)) return;

      const loc = node.loc;
      if (!loc) return;

      // JSXText 的 column 需要对齐 trim 后的位置
      const startLine = loc.start.line;
      const key = `${startLine}:${loc.start.column + 1}:${trimmed}`;
      const entry = entryMap.get(key);
      if (!entry) {
        // 兜底：只按行号 + 文本匹配
        const fallback = entries.find(
          (e) => e.line === startLine && e.text === trimmed,
        );
        if (!fallback) return;
        matched.add(`${fallback.line}:${fallback.column}:${fallback.text}`);
        const callExpr = buildI18nCallExpression(
          fallback.key,
          fallback.variables,
          functionName,
        );
        const replacedCode = `{${codeToString(callExpr)}}`;
        results.push(buildReplacementEntry(fallback, replacedCode, trimmed, true, false));
        return;
      }
      matched.add(key);

      if (entry.alreadyI18n) {
        results.push(
          buildReplacementEntry(entry, entry.text, entry.text, false, true),
        );
        return;
      }

      const callExpr = buildI18nCallExpression(
        entry.key,
        entry.variables,
        functionName,
      );
      const replacedCode = `{${codeToString(callExpr)}}`;
      results.push(buildReplacementEntry(entry, replacedCode, trimmed, true, false));
    },
  });

  // 未命中的 entry 标记为 deferred
  for (const entry of entries) {
    const key = `${entry.line}:${entry.column}:${entry.text}`;
    if (!matched.has(key)) {
      const originalCode = findOriginalCodeAtLine(file.content, entry.line);
      results.push(
        buildReplacementEntry(entry, originalCode, originalCode, false, true),
      );
    }
  }

  return results;
}

// ==================== Vue template 替换 ====================

/**
 * 生成 Vue template 中的替换字符串
 * 文本节点 → `{{ $t('key') }}` 或 `{{ t('key') }}`
 */
function buildVueTemplateReplacement(
  entry: ExtractedEntry,
  functionName: string,
): string {
  const args = [`'${entry.key}'`];
  if (entry.variables && entry.variables.length > 0) {
    const vars = entry.variables.map((v) => v).join(', ');
    args.push(`{ ${vars} }`);
  }
  return `{{ ${functionName}(${args.join(', ')}) }}`;
}

/**
 * 生成 Vue template 属性中的替换字符串
 * `title="中文"` → `:title="$t('key')"`
 */
function buildVueAttributeReplacement(
  entry: ExtractedEntry,
  functionName: string,
): string {
  const args = [`'${entry.key}'`];
  if (entry.variables && entry.variables.length > 0) {
    const vars = entry.variables.map((v) => v).join(', ');
    args.push(`{ ${vars} }`);
  }
  return `${functionName}(${args.join(', ')})`;
}

/**
 * 替换 Vue SFC 文件中的中文
 */
function replaceVueEntries(
  file: ScannedFile,
  entries: ExtractedEntry[],
  config: FrameworkConfig,
): ReplacementEntry[] {
  const results: ReplacementEntry[] = [];
  const source = file.content;

  let descriptor: ReturnType<typeof parseSFC>['descriptor'];
  try {
    const parsed = parseSFC(source, { filename: file.absolutePath, sourceRoot: '' });
    descriptor = parsed.descriptor;
  } catch {
    for (const entry of entries) {
      const originalCode = findOriginalCodeAtLine(source, entry.line);
      results.push(buildReplacementEntry(entry, originalCode, originalCode, false, true));
    }
    return results;
  }

  const composition = isCompositionApi(config);
  // template 中使用的函数名：composition 用 t，options 用 $t
  const templateFn = composition ? 't' : '$t';
  // script 中使用的函数名
  let scriptFn: string;
  if (config.framework === FrameworkType.React) {
    scriptFn = config.i18nFunctionName || 't';
  } else if (composition) {
    scriptFn = config.i18nFunctionName || 't';
  } else {
    // Vue Options API
    scriptFn = config.i18nFunctionName || '$t';
  }

  // 计算 template 内容起始行号
  const templateBlock = descriptor.template;
  const templateStartLine = templateBlock
    ? resolveContentLineOffset(source, templateBlock.content, templateBlock.loc.start.line)
    : 0;

  const scriptBlock = descriptor.scriptSetup ?? descriptor.script;
  const scriptStartLine = scriptBlock
    ? resolveContentLineOffset(source, scriptBlock.content, scriptBlock.loc.start.line)
    : 0;

  // 分类 entry
  const templateEntries: ExtractedEntry[] = [];
  const scriptEntries: ExtractedEntry[] = [];

  for (const entry of entries) {
    if (templateBlock && entry.line >= templateStartLine && entry.line < templateStartLine + countLines(templateBlock.content)) {
      templateEntries.push(entry);
    } else if (scriptBlock && entry.line >= scriptStartLine && entry.line < scriptStartLine + countLines(scriptBlock.content)) {
      scriptEntries.push(entry);
    } else {
      // 不在任何已知块中
      const originalCode = findOriginalCodeAtLine(source, entry.line);
      results.push(buildReplacementEntry(entry, originalCode, originalCode, false, true));
    }
  }

  // 处理 template 条目
  for (const entry of templateEntries) {
    if (entry.alreadyI18n) {
      results.push(buildReplacementEntry(entry, entry.text, entry.text, false, true));
      continue;
    }
    const replacedCode = buildVueTemplateReplacement(entry, templateFn);
    const originalCode = entry.text;
    results.push(buildReplacementEntry(entry, replacedCode, originalCode, true, false));
  }

  // 处理 script 条目（复用 babel 替换器）
  if (scriptEntries.length > 0 && scriptBlock) {
    // 构造 script 临时文件
    const lang = scriptBlock.lang || 'js';
    const scriptFileType = lang === 'ts' ? FileType.TS : FileType.JS;
    // 将 entry 的 line 转换为 script 内容中的相对行号
    const relativeEntries: ExtractedEntry[] = scriptEntries.map((e) => ({
      ...e,
      line: e.line - scriptStartLine + 1,
    }));
    const scriptFile: ScannedFile = {
      ...file,
      content: scriptBlock.content,
      fileType: scriptFileType,
    };
    const scriptResults = replaceBabelEntries(scriptFile, relativeEntries, scriptFn, true);
    // 修正 line 回 SFC 行号
    for (const r of scriptResults) {
      const originalEntry = scriptEntries.find(
        (e) => e.id === r.id || (e.line === r.line + scriptStartLine - 1 && e.text === r.originalText),
      );
      if (originalEntry) {
        r.line = originalEntry.line;
      }
      results.push(r);
    }
  }

  return results;
}

/**
 * 统计字符串中的行数
 */
function countLines(content: string): number {
  if (!content) return 0;
  return content.split('\n').length;
}

/**
 * 计算 SFC 块内容在源文件中的起始行号
 */
function resolveContentLineOffset(source: string, content: string, blockStartLine: number): number {
  if (!content) return blockStartLine;
  const idx = source.indexOf(content);
  if (idx < 0) return blockStartLine;
  const newlinesBefore = source.substring(0, idx).split('\n').length - 1;
  return newlinesBefore + 1;
}

// ==================== Import 自动注入 ====================

/**
 * 检查文件中是否已包含某 import 模块
 */
export function hasImportStatement(content: string, moduleSpecifier: string): boolean {
  // 简化判断：正则匹配 from 'moduleSpecifier'
  const escaped = moduleSpecifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`from\\s+['"]${escaped}['"]`);
  return regex.test(content);
}

/**
 * 在文件顶部插入 import 语句
 * @param content 源码
 * @param info import 信息
 * @returns 新源码
 */
export function ensureImport(content: string, info: ImportInfo): string {
  if (hasImportStatement(content, info.moduleSpecifier)) {
    return content;
  }

  let importStmt: string;
  if (info.defaultImport && info.namedImport) {
    importStmt = `import ${info.defaultImport}, { ${info.namedImport} } from '${info.moduleSpecifier}';`;
  } else if (info.defaultImport) {
    importStmt = `import ${info.defaultImport} from '${info.moduleSpecifier}';`;
  } else if (info.namedImport) {
    importStmt = `import { ${info.namedImport} } from '${info.moduleSpecifier}';`;
  } else {
    return content;
  }

  // 找到第一个非注释 import 的位置，插入到其前；否则插入到文件开头
  const lines = content.split('\n');
  let insertIndex = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('import ') || line.startsWith('} from ')) {
      insertIndex = i;
      break;
    }
  }
  lines.splice(insertIndex, 0, importStmt);
  return lines.join('\n');
}

// ==================== 入口函数 ====================

/**
 * 根据框架配置执行 i18n 函数替换
 *
 * @param file 待替换文件
 * @param entries 提取的中文条目
 * @param frameworkConfig 框架配置
 * @returns 替换条目列表（包含替换预览）
 */
export function replaceEntries(
  file: ScannedFile,
  entries: ExtractedEntry[],
  frameworkConfig: FrameworkConfig,
): ReplacementEntry[] {
  if (entries.length === 0) return [];

  // 过滤出当前文件的条目
  const fileEntries = entries.filter((e) => e.filePath === file.relativePath);
  if (fileEntries.length === 0) return [];

  // 已被 i18n 包裹的不参与替换
  const toReplace = fileEntries.filter((e) => !e.alreadyI18n);
  const alreadyI18n = fileEntries.filter((e) => e.alreadyI18n);

  const results: ReplacementEntry[] = [];

  // 已 i18n 的标记为 deferred
  for (const entry of alreadyI18n) {
    results.push(buildReplacementEntry(entry, entry.text, entry.text, false, true));
  }

  // 分发到具体替换器
  if (file.fileType === FileType.Vue) {
    const vueResults = replaceVueEntries(file, toReplace, frameworkConfig);
    results.push(...vueResults);
  } else {
    // JS / JSX / TS / TSX
    const composition = isCompositionApi(frameworkConfig);
    const functionName = composition
      ? frameworkConfig.i18nFunctionName || 't'
      : frameworkConfig.i18nFunctionName || 't';
    const babelResults = replaceBabelEntries(file, toReplace, functionName, false);
    results.push(...babelResults);
  }

  // 自动注入 import（返回的替换条目中附带 import 信息由调用方决定是否落盘）
  const importInfo = resolveImportInfo(frameworkConfig);
  if (importInfo && !hasImportStatement(file.content, importInfo.moduleSpecifier)) {
    // 这里不直接修改 file.content，仅通过 ReplacementEntry 体现
    // 实际应用时调用方需调用 ensureImport 注入 import
  }

  return results;
}

/**
 * 生成完整的替换后文件内容
 * 将所有 ReplacementEntry 应用到源码上
 *
 * @param content 原始文件内容
 * @param replacements 替换条目列表
 * @param frameworkConfig 框架配置（用于注入 import）
 * @returns 替换后的完整文件内容
 */
export function applyReplacements(
  content: string,
  replacements: ReplacementEntry[],
  frameworkConfig: FrameworkConfig,
): string {
  // 按行号倒序排列，便于从后往前替换不影响行号
  const sorted = [...replacements]
    .filter((r) => r.applied)
    .sort((a, b) => b.line - a.line);

  let result = content;
  for (const r of sorted) {
    if (!r.originalCode || !r.replacedCode) continue;
    // 简单字符串替换：找到原始代码片段并替换
    // 注意：这里按行精确替换，避免误伤
    const lines = result.split('\n');
    if (r.line < 1 || r.line > lines.length) continue;
    const line = lines[r.line - 1];
    const idx = line.indexOf(r.originalCode);
    if (idx >= 0) {
      const newLine = line.substring(0, idx) + r.replacedCode + line.substring(idx + r.originalCode.length);
      lines[r.line - 1] = newLine;
      result = lines.join('\n');
    }
  }

  // 注入 import
  const importInfo = resolveImportInfo(frameworkConfig);
  if (importInfo) {
    result = ensureImport(result, importInfo);
  }

  return result;
}
