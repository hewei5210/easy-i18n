import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { translationApi } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import type { Translation, PaginationQuery } from '@easy-i18n/shared-types'

// 查询键
const ENTRIES_KEY = (projectId: string) => ['entries', projectId] as const

// 获取词条列表（分页）
export function useEntries(projectId: string | undefined, query?: PaginationQuery) {
  return useQuery({
    queryKey: ['entries', projectId, query],
    queryFn: () => translationApi.listEntries(projectId!, query),
    enabled: !!projectId,
  })
}

// 获取全部词条（不分页）
export function useAllEntries(projectId: string | undefined) {
  return useQuery({
    queryKey: ['entries-all', projectId],
    queryFn: () => translationApi.listAllEntries(projectId!),
    enabled: !!projectId,
  })
}

// 更新词条翻译
export function useUpdateEntry(projectId: string) {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: ({
      entryId,
      translation,
    }: {
      entryId: string
      translation: Translation
    }) => translationApi.updateEntry(projectId, entryId, translation),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['entries', projectId] })
      qc.invalidateQueries({ queryKey: ['entries-all', projectId] })
      toast({ type: 'success', title: '保存成功' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '保存失败', description: e.message })
    },
  })
}

// 机器翻译预填
export function useMTTranslate(projectId: string) {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (data: { language: string; entryIds?: string[] }) =>
      translationApi.mtTranslate(projectId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['entries', projectId] })
      qc.invalidateQueries({ queryKey: ['entries-all', projectId] })
      toast({ type: 'success', title: '机器翻译完成', description: '已预填翻译结果' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '机器翻译失败', description: e.message })
    },
  })
}

export { ENTRIES_KEY }
