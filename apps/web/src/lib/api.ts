import axios, { type AxiosInstance } from 'axios'
import type {
  Project,
  CreateProjectDto,
  UpdateProjectDto,
  ProjectDashboard,
  ScanResult,
  ScanProgress,
  ReplacementResult,
  TermEntry,
  Translation,
  WriteBackRequest,
  WriteBackResult,
  CodeDiff,
  PaginatedResponse,
  PaginationQuery,
} from '@easy-i18n/shared-types'

// 创建 axios 实例
const apiClient: AxiosInstance = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

// 请求拦截器：附加 token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器：统一错误处理
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || '请求失败'
    return Promise.reject(new Error(message))
  },
)

// ==================== 项目管理 ====================

export const projectApi = {
  /** 获取项目列表 */
  list: () => apiClient.get<unknown, Project[]>('/projects'),

  /** 获取单个项目 */
  get: (id: string) => apiClient.get<unknown, Project>(`/projects/${id}`),

  /** 创建项目 */
  create: (data: CreateProjectDto) =>
    apiClient.post<unknown, Project>('/projects', data),

  /** 更新项目 */
  update: (id: string, data: UpdateProjectDto) =>
    apiClient.put<unknown, Project>(`/projects/${id}`, data),

  /** 删除项目 */
  remove: (id: string) => apiClient.delete<unknown, void>(`/projects/${id}`),

  /** 获取项目仪表盘数据 */
  dashboard: (id: string) =>
    apiClient.get<unknown, ProjectDashboard>(`/projects/${id}/dashboard`),
}

// ==================== 扫描提取 ====================

export const scanApi = {
  /** 触发扫描 */
  trigger: (projectId: string) =>
    apiClient.post<unknown, ScanResult>(`/projects/${projectId}/scan`),

  /** 获取扫描结果 */
  result: (projectId: string) =>
    apiClient.get<unknown, ScanResult>(`/projects/${projectId}/scan/result`),

  /** 获取扫描进度 */
  progress: (scanId: string) =>
    apiClient.get<unknown, ScanProgress>(`/scan/${scanId}/progress`),

  /** 更新提取条目（key 编辑、勾选） */
  updateEntry: (projectId: string, entryId: string, data: { key?: string; selected?: boolean }) =>
    apiClient.patch<unknown, void>(`/projects/${projectId}/scan/entries/${entryId}`, data),
}

// ==================== 函数替换 ====================

export const replaceApi = {
  /** 获取替换预览 */
  preview: (projectId: string) =>
    apiClient.get<unknown, ReplacementResult>(`/projects/${projectId}/replace/preview`),

  /** 应用单条替换 */
  applyOne: (projectId: string, entryId: string) =>
    apiClient.post<unknown, void>(`/projects/${projectId}/replace/apply/${entryId}`),

  /** 应用全部替换 */
  applyAll: (projectId: string) =>
    apiClient.post<unknown, ReplacementResult>(`/projects/${projectId}/replace/apply-all`),

  /** 获取代码 diff */
  diff: (projectId: string, filePath: string) =>
    apiClient.get<unknown, CodeDiff>(`/projects/${projectId}/replace/diff`, {
      params: { filePath },
    }),

  /** 回滚 */
  rollback: (projectId: string, snapshotId: string) =>
    apiClient.post<unknown, void>(`/projects/${projectId}/replace/rollback`, { snapshotId }),
}

// ==================== 翻译管理 ====================

export const translationApi = {
  /** 获取词条列表 */
  listEntries: (projectId: string, query?: PaginationQuery) =>
    apiClient.get<unknown, PaginatedResponse<TermEntry>>(
      `/projects/${projectId}/translations/entries`,
      { params: query },
    ),

  /** 更新词条翻译 */
  updateEntry: (projectId: string, entryId: string, translation: Translation) =>
    apiClient.put<unknown, TermEntry>(
      `/projects/${projectId}/translations/entries/${entryId}`,
      translation,
    ),

  /** 机器翻译预填 */
  mtTranslate: (projectId: string, data: { language: string; entryIds?: string[] }) =>
    apiClient.post<unknown, TermEntry[]>(
      `/projects/${projectId}/translations/mt`,
      data,
    ),

  /** 获取替换结果列表（用于翻译表格） */
  listAllEntries: (projectId: string) =>
    apiClient.get<unknown, TermEntry[]>(`/projects/${projectId}/translations/entries/all`),
}

// ==================== 语言包回写 ====================

export const writeBackApi = {
  /** 触发回写 */
  writeBack: (data: WriteBackRequest) =>
    apiClient.post<unknown, WriteBackResult>('/writeback', data),

  /** 获取回写历史 */
  history: (projectId: string) =>
    apiClient.get<unknown, WriteBackResult[]>(`/projects/${projectId}/writeback/history`),
}

export default apiClient
