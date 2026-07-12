import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { scanApi } from '@/lib/api'
import { useToast } from '@/components/ui/toast'

// 查询键工厂
const scanKeys = {
  result: (projectId: string) => ['scan-result', projectId] as const,
  progress: (scanId: string) => ['scan-progress', scanId] as const,
}

// 获取扫描结果
export function useScanResult(projectId: string | undefined) {
  return useQuery({
    queryKey: ['scan-result', projectId],
    queryFn: () => scanApi.result(projectId!),
    enabled: !!projectId,
  })
}

// 触发扫描
export function useTriggerScan() {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (projectId: string) => scanApi.trigger(projectId),
    onSuccess: (_, projectId) => {
      qc.invalidateQueries({ queryKey: ['scan-result', projectId] })
      toast({ type: 'success', title: '扫描已触发', description: '正在扫描代码中的中文文本' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '扫描失败', description: e.message })
    },
  })
}

// 获取扫描进度
export function useScanProgress(scanId: string | undefined) {
  return useQuery({
    queryKey: ['scan-progress', scanId],
    queryFn: () => scanApi.progress(scanId!),
    enabled: !!scanId,
    // 扫描中时每 2 秒轮询
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (status === 'scanning' || status === 'pending') return 2000
      return false
    },
  })
}

// 更新扫描条目（key 编辑、勾选）
export function useUpdateScanEntry(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      entryId,
      data,
    }: {
      entryId: string
      data: { key?: string; selected?: boolean }
    }) => scanApi.updateEntry(projectId, entryId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scan-result', projectId] })
    },
  })
}

export { scanKeys }
