import { useParams, useNavigate } from 'react-router-dom'
import {
  ScanLine,
  Replace,
  Languages,
  FileOutput,
  AlertCircle,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { useProject, useProjectDashboard } from '@/hooks/use-projects'
import { ProjectStatus } from '@easy-i18n/shared-types'
import { formatPercent } from '@/lib/utils'

// 状态标签映射
const statusLabels: Record<ProjectStatus, string> = {
  [ProjectStatus.NotStarted]: '未开始',
  [ProjectStatus.Scanning]: '扫描中',
  [ProjectStatus.Extracted]: '已提取',
  [ProjectStatus.Replacing]: '替换中',
  [ProjectStatus.Replaced]: '已替换',
  [ProjectStatus.Translating]: '翻译中',
  [ProjectStatus.Translated]: '已翻译',
  [ProjectStatus.WrittenBack]: '已回写',
}

// 改造流程步骤
const steps = [
  { key: 'scan', label: '扫描提取', icon: ScanLine, path: 'scan', status: ProjectStatus.Extracted },
  { key: 'replace', label: '函数替换', icon: Replace, path: 'replace', status: ProjectStatus.Replaced },
  { key: 'translation', label: '翻译管理', icon: Languages, path: 'translation', status: ProjectStatus.Translated },
  { key: 'writeback', label: '语言包回写', icon: FileOutput, path: 'translation', status: ProjectStatus.WrittenBack },
]

// 项目详情/仪表盘页
export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: project, isLoading: projectLoading } = useProject(id)
  const { data: dashboard, isLoading: dashboardLoading } = useProjectDashboard(id)

  if (projectLoading) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">加载中...</div>
  }

  if (!project) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">项目不存在</div>
  }

  return (
    <div className="space-y-6">
      {/* 项目信息头 */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <Badge variant={project.status === ProjectStatus.WrittenBack ? 'success' : 'warning'}>
              {statusLabels[project.status]}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{project.description}</p>
        </div>
        <Button variant="outline" onClick={() => navigate(`/projects/${id}/settings`)}>
          项目设置
        </Button>
      </div>

      {/* 改造进度总览 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>提取文案</CardDescription>
              <ScanLine className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">{dashboard?.totalExtracted ?? 0}</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={dashboard ? 100 : 0} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">条中文文本</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>替换进度</CardDescription>
              <Replace className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">{formatPercent(dashboard?.replacedPercentage ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={dashboard?.replacedPercentage ?? 0} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">
              {dashboard?.replacedCount ?? 0} / {dashboard?.totalExtracted ?? 0} 处
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>翻译进度</CardDescription>
              <Languages className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">{formatPercent(dashboard?.translatedPercentage ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={dashboard?.translatedPercentage ?? 0} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">
              {dashboard?.translatedCount ?? 0} / {dashboard?.totalExtracted ?? 0} 条
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>回写进度</CardDescription>
              <FileOutput className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">{formatPercent(dashboard?.writtenBackPercentage ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={dashboard?.writtenBackPercentage ?? 0} className="h-2" />
            <p className="mt-2 text-xs text-muted-foreground">
              {dashboard?.writtenBackCount ?? 0} / {dashboard?.totalExtracted ?? 0} 条
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 改造流程 */}
      <Card>
        <CardHeader>
          <CardTitle>改造流程</CardTitle>
          <CardDescription>点击对应环节进入操作页面</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {steps.map((step, index) => {
              const Icon = step.icon
              const isDone =
                dashboard &&
                (step.status === ProjectStatus.Extracted ? dashboard.totalExtracted > 0 : true) &&
                project.status >= step.status
              return (
                <div
                  key={step.key}
                  className="cursor-pointer rounded-lg border p-4 transition-colors hover:border-primary hover:bg-accent"
                  onClick={() => navigate(`/projects/${id}/${step.path}`)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <span className="text-xs text-muted-foreground">步骤 {index + 1}</span>
                  </div>
                  <h3 className="mt-3 font-medium">{step.label}</h3>
                  <div className="mt-2 flex items-center gap-1">
                    {isDone ? (
                      <Badge variant="success">已完成</Badge>
                    ) : (
                      <Badge variant="secondary">待处理</Badge>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* 各语言翻译进度 + 剩余中文 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              <CardTitle>各语言翻译进度</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {dashboardLoading ? (
              <p className="text-sm text-muted-foreground">加载中...</p>
            ) : dashboard?.perLanguageProgress?.length ? (
              dashboard.perLanguageProgress.map((lang) => (
                <div key={lang.language}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium">{lang.language}</span>
                    <span className="text-muted-foreground">
                      {lang.translated} / {lang.total} ({formatPercent(lang.percentage)})
                    </span>
                  </div>
                  <Progress value={lang.percentage} className="h-2" />
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">暂无翻译数据</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              <CardTitle>待处理事项</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm">剩余未替换中文</span>
              <Badge variant="warning">{dashboard?.remainingChinese ?? 0} 处</Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm">扫描错误文件</span>
              <Badge variant="destructive">0 个</Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm">目标语言数</span>
              <Badge variant="outline">
                {project.localeConfig.targetLanguages.length} 种
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
