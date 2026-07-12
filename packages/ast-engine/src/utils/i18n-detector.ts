/**
 * i18n 函数调用检测工具
 * 识别 $t('xxx'), t('xxx'), i18n.t('xxx') 等调用
 */

import type { Node, CallExpression, StringLiteral, TemplateLiteral } from '@babel/types';

/** 常见 i18n 函数名 */
const I18N_FUNCTION_NAMES = new Set(['$t', 't', 'i18n.t', '$tc', 'tc', 'i18n.tc']);

/**
 * 检测 AST 节点是否为 i18n 函数调用
 */
export function isI18nCall(node: Node, functionName?: string): node is CallExpression {
  if (node.type !== 'CallExpression') return false;

  const callee = node.callee;

  // $t('xxx') 或 t('xxx')
  if (callee.type === 'Identifier') {
    const name = callee.name;
    if (functionName) {
      const fn = functionName.includes('.') ? functionName.split('.').pop() : functionName;
      return name === fn || name === `$${fn}`;
    }
    return I18N_FUNCTION_NAMES.has(name) || name.startsWith('$t');
  }

  // i18n.t('xxx') — MemberExpression
  if (callee.type === 'MemberExpression') {
    if (callee.object.type === 'Identifier' && callee.property.type === 'Identifier') {
      const fullName = `${callee.object.name}.${callee.property.name}`;
      if (functionName && fullName === functionName) return true;
      return I18N_FUNCTION_NAMES.has(fullName);
    }
  }

  return false;
}

/**
 * 获取 i18n 调用的 key 参数
 */
export function getI18nCallKey(node: CallExpression): string | null {
  const firstArg = node.arguments[0];
  if (!firstArg) return null;

  if (firstArg.type === 'StringLiteral') {
    return (firstArg as StringLiteral).value;
  }

  if (firstArg.type === 'TemplateLiteral' && firstArg.quasis.length === 1) {
    return firstArg.quasis[0].value.raw;
  }

  return null;
}

/**
 * 检测节点是否被 i18n 函数包裹
 * 即父节点是否为 i18n 调用
 */
export function isWrappedInI18n(node: Node, parent: Node | null, functionName?: string): boolean {
  if (!parent) return false;
  if (parent.type === 'CallExpression') {
    return isI18nCall(parent, functionName);
  }
  return false;
}
