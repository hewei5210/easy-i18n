import { useNavigate } from 'react-router-dom'
import { Plus, FolderGit2, MoreVertical, Trash2, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { useProjects, useCreateProject, useDeleteProject } from '@/hooks/use-projects'
import { useProjectStore } from '@/stores/project-store'
import { formatDate } from '@/lib/utils'
import { ProjectStatus, FrameworkType } from '@easy-i18n/shared-types'
import { useState } from 'react'

// 项目状态标签映射
const statusMap: Record<ProjectStatus, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' }> = {
  [ProjectStatus.NotStarted]: { label: '未开始', variant: 'secondary' },
  [ProjectStatus.Scanning]: { label: '扫描中', variant: 'warning' },
  [ProjectStatus.Extracted]: { label: '已提取', variant: 'default' },
  [ProjectStatus.Replacing]: { label: '替换中', variant: 'warning' },
  [ProjectStatus.Replaced]: { label: '已替换', variant: 'default' },
  [ProjectStatus.Translating]: { label: '翻译中', variant: 'warning' },
  [ProjectStatus.Translated]: { label: '已翻译', variant: 'success' },
  [ProjectStatus.WrittenBack]: { label: '已回写', variant: 'success' },
}

// 项目列表页
export function ProjectListPage() {
  const navigate = useNavigate()
  const { data: projects, isLoading } = useProjects()
  const createProject = useCreateProject()
  const deleteProject = useDeleteProject()
  const { setCurrentProject } = useProjectStore()
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    description: '',
    framework: FrameworkType.React,
    sourceLanguage: 'zh-CN',
    targetLanguages: 'en-US,ja-JP',
  })

  // 进入项目
  const enterProject = (id: string) => {
    const project = projects?.find((p) => p.id === id)
    if (project) setCurrentProject(project)
    navigate(`/projects/${id}/dashboard`)
  }

  // 提交创建
  const handleCreate = () => {
    if (!form.name.trim()) return
    createProject.mutate(
      {
        name: form.name,
        description: form.description,
        localeConfig: {
          sourceLanguage: form.sourceLanguage,
          targetLanguages: form.targetLanguages.split(',').map((l) => l.trim()).filter(Boolean),
        },
        frameworkConfig: {
          framework: form.framework,
          runtime: 'react-i18next' as never,
          i18nFunctionName: 't',
          localeFilePath: 'src/locales',
          localeFileFormat: 'json' as never,
        },
      },
      {
        onSuccess: () => {
          setCreateOpen(false)
          setForm({ name: '', description: '', framework: FrameworkType.React, sourceLanguage: 'zh-CN', targetLanguages: 'en-US,ja-JP' })
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">项目列表</h1>
          <p className="text-sm text-muted-foreground">管理所有国际化改造项目及进度</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          新建项目
        </Button>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>总项目数</CardDescription>
            <CardTitle className="text-3xl">{projects?.length ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>进行中</CardDescription>
            <CardTitle className="text-3xl">
              {projects?.filter((p) =>
                [ProjectStatus.Scanning, ProjectStatus.Replacing, ProjectStatus.Translating].includes(p.status),
              ).length ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>已完成</CardDescription>
            <CardTitle className="text-3xl">
              {projects?.filter((p) => p.status === ProjectStatus.WrittenBack).length ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>待处理</CardDescription>
            <CardTitle className="text-3xl">
              {projects?.filter((p) => p.status === ProjectStatus.NotStarted).length ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 项目表格 */}
      <Card>
        <CardHeader>
          <CardTitle>所有项目</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">加载中...</div>
          ) : !projects || projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
              <FolderGit2 className="h-12 w-12" />
              <p>暂无项目，点击右上角"新建项目"开始</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>项目名称</TableHead>
                  <TableHead>框架</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>语言</TableHead>
                  <TableHead>创建时间</TableHead>
                  <TableHead className="w-[60px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((p) => {
                  const status = statusMap[p.status]
                  return (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => enterProject(p.id)}
                    >
                      <TableCell>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {p.description}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{p.frameworkConfig.framework}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {p.localeConfig.targetLanguages.join(', ')}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(p.createdAt)}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => enterProject(p.id)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              进入项目
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => deleteProject.mutate(p.id)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              删除
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 新建项目对话框 */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建项目</DialogTitle>
            <DialogDescription>创建一个新的国际化改造项目</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">项目名称</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="请输入项目名称"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">项目描述</label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="请输入项目描述"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">前端框架</label>
              <Select
                value={form.framework}
                onValueChange={(v) => setForm({ ...form, framework: v as FrameworkType })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择框架" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={FrameworkType.React}>React</SelectItem>
                  <SelectItem value={FrameworkType.Vue2}>Vue 2</SelectItem>
                  <SelectItem value={FrameworkType.Vue3}>Vue 3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">源语言</label>
                <Input
                  value={form.sourceLanguage}
                  onChange={(e) => setForm({ ...form, sourceLanguage: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">目标语言（逗号分隔）</label>
                <Input
                  value={form.targetLanguages}
                  onChange={(e) => setForm({ ...form, targetLanguages: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              取消
            </Button>
            <Button onClick={handleCreate} disabled={createProject.isPending || !form.name.trim()}>
              {createProject.isPending ? '创建中...' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
