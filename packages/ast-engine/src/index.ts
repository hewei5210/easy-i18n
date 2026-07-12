/**
 * ast-engine 统一入口
 * 导出扫描器、提取器、替换器、语言包生成器及各类工具
 */

// 文件扫描器
export {
  scanDirectory,
  getFileType,
  DEFAULT_SCAN_RULES,
  type ScannedFile,
} from './scanner';

// 中文检测工具
export {
  containsChinese,
  extractChineseSegments,
  detectInterpolation,
  meetsMinLength,
  isAlreadyI18n,
} from './utils/chinese-detector';

// i18n 函数检测
export {
  isI18nCall,
  getI18nCallKey,
  isWrappedInI18n,
} from './utils/i18n-detector';

// Key 生成器
export {
  generateKey,
  resolveKeyConflict,
  generateKeysForEntries,
  type KeyGeneratorOptions,
} from './utils/key-generator';

// 提取器
export {
  extractFromFile,
  extractFromFiles,
  extractFromBabelFile,
  extractFromVueFile,
  getParserPlugins,
  inferComponentName,
} from './extractors';

// 替换器
export {
  replaceEntries,
  applyReplacements,
  ensureImport,
  hasImportStatement,
} from './replacer';

// 语言包生成器
export {
  generateLocalePacks,
  serializeLocalePack,
  mergeLocalePacks,
  type GenerateLocalePacksOptions,
} from './locale-pack-generator';
