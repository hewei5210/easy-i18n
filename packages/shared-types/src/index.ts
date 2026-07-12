/**
 * easy-i18n 前后端共享类型定义
 * 基于 PRD v1.0.0 的 6 大模块 38 个功能点
 */

// ==================== 枚举与常量 ====================

/** 前端框架类型 */
export enum FrameworkType {
  Vue2 = 'vue2',
  Vue3 = 'vue3',
  React = 'react',
}

/** i18n 运行时库 */
export enum I18nRuntime {
  VueI18n8 = 'vue-i18n@8',
  VueI18n9 = 'vue-i18n@9',
  ReactI18next = 'react-i18next',
  Custom = 'custom',
}

/** 语言包文件格式 */
export enum LocaleFileFormat {
  JSON = 'json',
  JS = 'js',
  TS = 'ts',
}

/** 语言包导出结构 */
export enum ExportStructure {
  Flat = 'flat',
  Nested = 'nested',
  Namespaced = 'namespaced',
}

/** Key 生成策略 */
export enum KeyStrategy {
  /** namespace.component.position */
  Namespace = 'namespace',
  /** MD5 hash */
  Hash = 'hash',
  /** 中文拼音缩写 */
  Abbreviation = 'abbreviation',
}

/** 词条翻译状态 */
export enum EntryStatus {
  Untranslated = 'untranslated',
  Translating = 'translating',
  Translated = 'translated',
  Reviewed = 'reviewed',
  Approved = 'approved',
}

/** 项目改造状态 */
export enum ProjectStatus {
  NotStarted = 'not_started',
  Scanning = 'scanning',
  Extracted = 'extracted',
  Replacing = 'replacing',
  Replaced = 'replaced',
  Translating = 'translating',
  Translated = 'translated',
  WrittenBack = 'written_back',
}

/** Git 平台类型 */
export enum GitPlatform {
  GitHub = 'github',
  GitLab = 'gitlab',
  Gitee = 'gitee',
  Gongfeng = 'gongfeng',
}

/** 机器翻译引擎 */
export enum MTEngine {
  Google = 'google',
  Microsoft = 'microsoft',
  Baidu = 'baidu',
  Volcengine = 'volcengine',
}

/** 用户角色 */
export enum UserRole {
  Admin = 'admin',
  Developer = 'developer',
  Translator = 'translator',
}

/** 文件类型（AST 解析目标） */
export enum FileType {
  Vue = 'vue',
  JSX = 'jsx',
  TSX = 'tsx',
  JS = 'js',
  TS = 'ts',
}

// ==================== 项目管理 ====================

/** 目标语言配置 */
export interface LocaleConfig {
  /** 源语言（默认 zh-CN） */
  sourceLanguage: string;
  /** 目标语言列表 */
  targetLanguages: string[];
}

/** 框架与运行时配置 */
export interface FrameworkConfig {
  framework: FrameworkType;
  runtime: I18nRuntime;
  /** i18n 函数名，如 $t / t / i18n.t */
  i18nFunctionName: string;
  /** 自定义 import 路径 */
  customImportPath?: string;
  /** 语言包文件路径 */
  localeFilePath: string;
  /** 语言包文件格式 */
  localeFileFormat: LocaleFileFormat;
}

/** 扫描规则配置 */
export interface ScanRuleConfig {
  /** 包含目录（默认 src/） */
  includeDirs: string[];
  /** 排除目录 */
  excludeDirs: string[];
  /** 排除文件模式 */
  excludeFilePatterns: string[];
  /** 最小中文文本长度 */
  minChineseLength: number;
  /** 自定义忽略正则 */
  customIgnorePatterns: string[];
  /** 是否提取注释中的中文 */
  extractComments: boolean;
}

/** Git 仓库配置 */
export interface GitRepoConfig {
  platform: GitPlatform;
  repoUrl: string;
  accessToken: string;
  defaultBranch: string;
}

/** 项目 */
export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  localeConfig: LocaleConfig;
  frameworkConfig: FrameworkConfig;
  scanRuleConfig: ScanRuleConfig;
  gitRepoConfig?: GitRepoConfig;
  createdAt: string;
  updatedAt: string;
}

/** 创建项目 DTO */
export interface CreateProjectDto {
  name: string;
  description: string;
  localeConfig: LocaleConfig;
  frameworkConfig: FrameworkConfig;
  scanRuleConfig?: Partial<ScanRuleConfig>;
  gitRepoConfig?: GitRepoConfig;
}

/** 更新项目 DTO */
export interface UpdateProjectDto extends Partial<CreateProjectDto> {
  status?: ProjectStatus;
}

/** 项目仪表盘数据 */
export interface ProjectDashboard {
  projectId: string;
  totalExtracted: number;
  replacedCount: number;
  replacedPercentage: number;
  translatedCount: number;
  translatedPercentage: number;
  writtenBackCount: number;
  writtenBackPercentage: number;
  remainingChinese: number;
  perLanguageProgress: LanguageProgress[];
}

/** 单语言翻译进度 */
export interface LanguageProgress {
  language: string;
  total: number;
  translated: number;
  percentage: number;
}

// ==================== 代码扫描与提取 ====================

/** 提取的文本条目 */
export interface ExtractedEntry {
  id: string;
  /** 源文件路径 */
  filePath: string;
  /** 行号 */
  line: number;
  /** 列号 */
  column: number;
  /** 原始中文文本 */
  text: string;
  /** 生成的 i18n key */
  key: string;
  /** 上下文代码片段 */
  context: string;
  /** 所属组件名 */
  componentName?: string;
  /** 文件类型 */
  fileType: FileType;
  /** 是否已被 i18n 函数包裹 */
  alreadyI18n: boolean;
  /** 是否包含插值变量 */
  hasInterpolation: boolean;
  /** 插值变量列表 */
  variables?: string[];
  /** 是否选中（提取预览阶段） */
  selected: boolean;
}

/** 扫描结果 */
export interface ScanResult {
  projectId: string;
  scanId: string;
  entries: ExtractedEntry[];
  totalFiles: number;
  totalStrings: number;
  duplicateCount: number;
  errorFiles: ScanErrorFile[];
  duration: number;
  scannedAt: string;
}

/** 扫描错误文件 */
export interface ScanErrorFile {
  filePath: string;
  error: string;
}

/** 扫描进度 */
export interface ScanProgress {
  scanId: string;
  filesScanned: number;
  totalFiles: number;
  stringsFound: number;
  estimatedTimeRemaining: number;
  status: 'pending' | 'scanning' | 'completed' | 'failed';
}

// ==================== 国际化函数替换 ====================

/** 替换条目 */
export interface ReplacementEntry {
  id: string;
  filePath: string;
  line: number;
  originalText: string;
  key: string;
  /** 替换后的代码 */
  replacedCode: string;
  /** 原始代码行 */
  originalCode: string;
  /** 是否应用替换 */
  applied: boolean;
  /** 是否延迟处理 */
  deferred: boolean;
}

/** 替换结果 */
export interface ReplacementResult {
  projectId: string;
  replacementId: string;
  entries: ReplacementEntry[];
  totalEntries: number;
  appliedCount: number;
  skippedCount: number;
  failedCount: number;
  /** 生成的语言包 */
  localePacks: LocalePack[];
  /** 快照 ID（用于回滚） */
  snapshotId: string;
}

/** 语言包 */
export interface LocalePack {
  language: string;
  /** 命名空间 */
  namespace: string;
  /** key-value 对 */
  entries: Record<string, string>;
}

/** 代码 Diff */
export interface CodeDiff {
  filePath: string;
  hunks: DiffHunk[];
}

/** Diff 块 */
export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

/** Diff 行 */
export interface DiffLine {
  type: 'context' | 'add' | 'delete';
  content: string;
  lineNumber?: number;
}

// ==================== 翻译管理 ====================

/** 词条 */
export interface TermEntry {
  id: string;
  projectId: string;
  key: string;
  sourceText: string;
  translations: Translation[];
  status: EntryStatus;
  sourceFile: string;
  sourceLine: number;
  tags: string[];
  isMachineTranslated: boolean;
  isAiGenerated: boolean;
  extractedAt: string;
  lastModifiedAt: string;
}

/** 翻译 */
export interface Translation {
  language: string;
  text: string;
  status: EntryStatus;
  translatedBy?: string;
  translatedAt?: string;
}

/** 翻译记忆条目 */
export interface TMMemory {
  id: string;
  sourceText: string;
  targetText: string;
  sourceLanguage: string;
  targetLanguage: string;
  similarity?: number;
}

/** 术语库条目 */
export interface GlossaryEntry {
  id: string;
  projectId: string;
  sourceTerm: string;
  translations: Record<string, string>;
  createdAt: string;
}

/** 翻译任务 */
export interface TranslationTask {
  id: string;
  projectId: string;
  title: string;
  language: string;
  assigneeId: string;
  assigneeName: string;
  entryIds: string[];
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  dueDate: string;
  createdAt: string;
}

/** QA 检查结果 */
export interface QAResult {
  entryId: string;
  issues: QAIssue[];
}

/** QA 问题 */
export interface QAIssue {
  type: 'variable_mismatch' | 'length_warning' | 'glossary_violation' | 'html_tag_mismatch' | 'punctuation';
  severity: 'warning' | 'error';
  message: string;
  language?: string;
}

// ==================== 语言包回写 ====================

/** 回写请求 */
export interface WriteBackRequest {
  projectId: string;
  languages: string[];
  branchName?: string;
  createPR: boolean;
}

/** 回写结果 */
export interface WriteBackResult {
  projectId: string;
  success: boolean;
  prUrl?: string;
  branchName: string;
  commitSha?: string;
  summary: WriteBackSummary;
  error?: string;
}

/** 回写摘要 */
export interface WriteBackSummary {
  addedKeys: number;
  modifiedKeys: number;
  deletedKeys: number;
  totalFiles: number;
}

// ==================== API 通用类型 ====================

/** 分页请求 */
export interface PaginationQuery {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** 分页响应 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** API 统一响应 */
export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
}

/** API 错误响应 */
export interface ApiErrorResponse {
  code: number;
  message: string;
  details?: Record<string, unknown>;
}
