import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { projectApi } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import type {
  Project,
  CreateProjectDto,
  UpdateProjectDto,
} from '@easy-i18n/shared-types'

// 查询键
const PROJECTS_KEY = ['projects'] as const

// 获取项目列表
export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_KEY,
    queryFn: projectApi.list,
  })
}

// 获取单个项目
export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: ['project', id],
    queryFn: () => projectApi.get(id!),
    enabled: !!id,
  })
}

// 创建项目
export function useCreateProject() {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (data: CreateProjectDto) => projectApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PROJECTS_KEY })
      toast({ type: 'success', title: '创建成功', description: '项目已创建' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '创建失败', description: e.message })
    },
  })
}

// 更新项目
export function useUpdateProject() {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectDto }) =>
      projectApi.update(id, data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: PROJECTS_KEY })
      qc.invalidateQueries({ queryKey: ['project', vars.id] })
      toast({ type: 'success', title: '更新成功' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '更新失败', description: e.message })
    },
  })
}

// 删除项目
export function useDeleteProject() {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: (id: string) => projectApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PROJECTS_KEY })
      toast({ type: 'success', title: '删除成功', description: '项目已删除' })
    },
    onError: (e: Error) => {
      toast({ type: 'error', title: '删除失败', description: e.message })
    },
  })
}

// 获取项目仪表盘
export function useProjectDashboard(id: string | undefined) {
  return useQuery({
    queryKey: ['project-dashboard', id],
    queryFn: () => projectApi.dashboard(id!),
    enabled: !!id,
  })
}

export type { Project }
