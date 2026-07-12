import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued'
import {
  FileCode,
  Check,
  X,
  Loader2,
  ChevronRight,
  Play,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'

// 替换预览页：左右分栏 diff 视图
export function ReplacePage() {
  const { id } = useParams<{ id: string }>()
  const { toast } = useToast()

  // 本地状态：模拟替换条目数据
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'split' | 'unified'>('split')

  // 模拟替换条目数据（实际应来自 replaceApi.preview）
  const entries = useMemo(
    () => [
      {
        id: '1',
        filePath: 'src/components/Login.tsx',
        line: 12,
        originalCode: '<div className="title">欢迎登录</div>',
        replacedCode: '<div className="title">{t("login.welcome")}</div>',
        applied: false,
        key: 'login.welcome',
      },
      {
        id: '2',
        filePath: 'src/components/Login.tsx',
        line: 25,
        originalCode: 'const tip = "请输入用户名";',
        replacedCode: 'const tip = t("login.usernamePlaceholder");',
        applied: true,
        key: 'login.usernamePlaceholder',
      },
      {
        id: '3',
        filePath: 'src/pages/Home.tsx',
        line: 8,
        originalCode: '<h1>首页</h1>',
        replacedCode: '<h1>{t("home.title")}</h1>',
        applied: false,
        key: 'home.title',
      },
      {
        id: '4',
        filePath: 'src/pages/Home.tsx',
        line: 15,
        originalCode: '<button>查看更多</button>',
        replacedCode: '<button>{t("home.viewMore")}</button>',
        applied: false,
        key: 'home.viewMore',
      },
    ],
    [],
  )

  // 文件分组
  const fileGroups = useMemo(() => {
    const map = new Map<string, typeof entries>()
    entries.forEach((e) => {
      if (!map.has(e.filePath)) map.set(e.filePath, [])
      map.get(e.filePath)!.push(e)
    })
    return Array.from(map.entries())
  }, [entries])

  // 当前选中文件的条目
  const currentEntries = useMemo(
    () => entries.filter((e) => e.filePath === selectedFile),
    [entries, selectedFile],
  )

  const appliedCount = entries.filter((e) => e.applied).length
  const totalCount = entries.length

  // 应用单条替换
  const applyOne = (entryId: string) => {
    toast({ type: 'success', title: '已应用替换', description: `条目 ${entryId} 替换成功` })
  }

  // 应用全部
  const applyAll = () => {
    toast({ type: 'success', title: '批量应用完成', description: `共应用 ${totalCount - appliedCount} 条替换` })
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">函数替换</h1>
          <p className="text-sm text-muted-foreground">
            预览代码替换 diff，支持单文件/单条应用
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={viewMode} onValueChange={(v) => setViewMode(v as 'split' | 'unified')}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="split">分栏对比</SelectItem>
              <SelectItem value="unified">合并视图</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="gap-2">
            <RotateCcw className="h-4 w-4" />
            回滚
          </Button>
          <Button onClick={applyAll} className="gap-2">
            <Play className="h-4 w-4" />
            全部应用
          </Button>
        </div>
      </div>

      {/* 进度 */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">替换进度</span>
            <Progress value={totalCount ? (appliedCount / totalCount) * 100 : 0} className="flex-1" />
            <span className="text-sm text-muted-foreground">
              {appliedCount} / {totalCount}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 主内容：文件列表 + diff 视图 */}
      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* 左侧文件列表 */}
        <Card className="w-72 shrink-0 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">文件列表</CardTitle>
          </CardHeader>
          <CardContent className="overflow-auto p-0" style={{ maxHeight: 'calc(100vh - 320px)' }}>
            <div className="space-y-0.5 p-2">
              {fileGroups.map(([path, items]) => {
                const fileApplied = items.filter((i) => i.applied).length
                const fileTotal = items.length
                return (
                  <div
                    key={path}
                    className={cn(
                      'cursor-pointer rounded-md px-2 py-2 text-sm hover:bg-accent',
                      selectedFile === path && 'bg-accent',
                    )}
                    onClick={() => setSelectedFile(path)}
                  >
                    <div className="flex items-center gap-2">
                      <FileCode className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate" title={path}>
                        {path.split('/').pop()}
                      </span>
                      {fileApplied === fileTotal ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Badge variant="secondary" className="shrink-0 text-xs">
                          {fileApplied}/{fileTotal}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-0.5 truncate pl-6 text-xs text-muted-foreground">
                      {path}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* 右侧 diff 视图 */}
        <Card className="flex-1 overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">
                {selectedFile || '请选择文件'}
              </span>
              {selectedFile && (
                <Badge variant="outline" className="text-xs">
                  {currentEntries.length} 处替换
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
            {!selectedFile ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
                <FileCode className="h-10 w-10" />
                <p>从左侧选择文件查看 diff</p>
              </div>
            ) : (
              <div className="space-y-6">
                {currentEntries.map((entry) => (
                  <div key={entry.id} className="rounded-lg border">
                    {/* 条目头 */}
                    <div className="flex items-center justify-between border-b px-4 py-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-xs text-muted-foreground">
                          L{entry.line}
                        </span>
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                        <Badge variant="outline" className="font-mono text-xs">
                          {entry.key}
                        </Badge>
                        {entry.applied && (
                          <Badge variant="success" className="text-xs">
                            <Check className="mr-1 h-3 w-3" />
                            已应用
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={entry.applied}
                          onCheckedChange={() => !entry.applied && applyOne(entry.id)}
                        />
                        <Button
                          size="sm"
                          variant={entry.applied ? 'outline' : 'default'}
                          disabled={entry.applied}
                          onClick={() => applyOne(entry.id)}
                          className="h-7 gap-1 text-xs"
                        >
                          {entry.applied ? (
                            <>
                              <Check className="h-3 w-3" />
                              已应用
                            </>
                          ) : (
                            '应用替换'
                          )}
                        </Button>
                      </div>
                    </div>
                    {/* Diff 视图 */}
                    <ReactDiffViewer
                      oldValue={entry.originalCode}
                      newValue={entry.replacedCode}
                      splitView={viewMode === 'split'}
                      compareMethod={DiffMethod.WORDS}
                      useDarkTheme={false}
                      styles={{
                        contentText: { fontSize: '13px', fontFamily: 'monospace' },
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
