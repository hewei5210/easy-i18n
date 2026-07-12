import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import {
  Play,
  Search,
  Folder,
  FileCode,
  CheckCircle2,
  Circle,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { useScanResult, useTriggerScan, useUpdateScanEntry } from '@/hooks/use-scan'
import { useScanProgress } from '@/hooks/use-scan'
import { cn } from '@/lib/utils'
import type { ExtractedEntry } from '@easy-i18n/shared-types'

// 扫描提取页
export function ScanPage() {
  const { id } = useParams<{ id: string }>()
  const { data: scanResult, isLoading } = useScanResult(id)
  const triggerScan = useTriggerScan()
  const updateEntry = useUpdateScanEntry(id!)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  // 文件树构建
  const fileTree = useMemo(() => {
    if (!scanResult?.entries) return []
    const fileMap = new Map<string, ExtractedEntry[]>()
    scanResult.entries.forEach((e) => {
      if (!fileMap.has(e.filePath)) fileMap.set(e.filePath, [])
      fileMap.get(e.filePath)!.push(e)
    })
    return Array.from(fileMap.entries()).map(([path, entries]) => ({
      path,
      entries,
      count: entries.length,
    }))
  }, [scanResult])

  // 当前文件条目（带搜索过滤）
  const currentEntries = useMemo(() => {
    const file = fileTree.find((f) => f.path === selectedFile)
    if (!file) return []
    if (!search) return file.entries
    return file.entries.filter(
      (e) => e.text.includes(search) || e.key.includes(search),
    )
  }, [fileTree, selectedFile, search])

  // 已选条目数
  const selectedCount = scanResult?.entries?.filter((e) => e.selected).length ?? 0
  const totalCount = scanResult?.entries?.length ?? 0

  return (
    <div className="flex h-full flex-col space-y-4">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">扫描提取</h1>
          <p className="text-sm text-muted-foreground">
            扫描代码中的中文文本，生成 i18n key
          </p>
        </div>
        <Button
          onClick={() => triggerScan.mutate(id!)}
          disabled={triggerScan.isPending}
          className="gap-2"
        >
          {triggerScan.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {triggerScan.isPending ? '扫描中...' : '开始扫描'}
        </Button>
      </div>

      {/* 概览 */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{scanResult?.totalFiles ?? 0}</div>
            <p className="text-sm text-muted-foreground">扫描文件</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{totalCount}</div>
            <p className="text-sm text-muted-foreground">提取文案</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">{selectedCount}</div>
            <p className="text-sm text-muted-foreground">已确认</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{scanResult?.duplicateCount ?? 0}</div>
            <p className="text-sm text-muted-foreground">重复文案</p>
          </CardContent>
        </Card>
      </div>

      {/* 主内容：左侧文件树 + 右侧条目列表 */}
      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* 左侧文件树 */}
        <Card className="w-72 shrink-0 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">文件列表</CardTitle>
          </CardHeader>
          <CardContent className="overflow-auto p-0" style={{ maxHeight: 'calc(100vh - 380px)' }}>
            {isLoading ? (
              <div className="p-4 text-center text-sm text-muted-foreground">加载中...</div>
            ) : fileTree.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                暂无扫描结果
              </div>
            ) : (
              <div className="space-y-0.5 p-2">
                {fileTree.map((file) => (
                  <div
                    key={file.path}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
                      selectedFile === file.path && 'bg-accent',
                    )}
                    onClick={() => setSelectedFile(file.path)}
                  >
                    {selectedFile === file.path ? (
                      <Folder className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <FileCode className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="flex-1 truncate" title={file.path}>
                      {file.path.split('/').pop()}
                    </span>
                    <Badge variant="secondary" className="shrink-0">
                      {file.count}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 右侧条目列表 */}
        <Card className="flex-1 overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {selectedFile ? selectedFile.split('/').pop() : '请选择文件'}
              </CardTitle>
              <div className="relative w-64">
                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-9 pl-8"
                  placeholder="搜索文案或 key..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-auto p-0" style={{ maxHeight: 'calc(100vh - 380px)' }}>
            {!selectedFile ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
                <FileCode className="h-10 w-10" />
                <p>从左侧选择文件查看提取结果</p>
              </div>
            ) : currentEntries.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                无匹配条目
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>行号</TableHead>
                    <TableHead className="min-w-[200px]">原始文案</TableHead>
                    <TableHead className="min-w-[200px]">i18n Key</TableHead>
                    <TableHead>标签</TableHead>
                    <TableHead className="w-32">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentEntries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <Checkbox
                          checked={entry.selected}
                          onCheckedChange={(checked) =>
                            updateEntry.mutate({
                              entryId: entry.id,
                              data: { selected: checked as boolean },
                            })
                          }
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        L{entry.line}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{entry.text}</div>
                        {entry.context && (
                          <div className="mt-1 max-w-md truncate rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                            {entry.context}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 font-mono text-xs"
                          defaultValue={entry.key}
                          onBlur={(e) => {
                            if (e.target.value !== entry.key) {
                              updateEntry.mutate({
                                entryId: entry.id,
                                data: { key: e.target.value },
                              })
                            }
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {entry.alreadyI18n && (
                            <Badge variant="success" className="text-xs">已包裹</Badge>
                          )}
                          {entry.hasInterpolation && (
                            <Badge variant="warning" className="text-xs">含变量</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {entry.selected ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 底部确认进度 */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">确认进度</span>
            <Progress value={totalCount ? (selectedCount / totalCount) * 100 : 0} className="flex-1" />
            <span className="text-sm text-muted-foreground">
              {selectedCount} / {totalCount}
            </span>
            <Button size="sm" disabled={selectedCount === 0}>
              确认并进入替换
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
