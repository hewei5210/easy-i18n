import { useState, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { Sparkles, Search, Save, Loader2, Filter } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { useAllEntries, useUpdateEntry, useMTTranslate } from '@/hooks/use-translation'
import { cn } from '@/lib/utils'
import { EntryStatus } from '@easy-i18n/shared-types'
import type { Translation } from '@easy-i18n/shared-types'

// 词条状态标签映射
const statusMap: Record<EntryStatus, { label: string; variant: 'secondary' | 'warning' | 'default' | 'success' }> = {
  [EntryStatus.Untranslated]: { label: '未翻译', variant: 'secondary' },
  [EntryStatus.Translating]: { label: '翻译中', variant: 'warning' },
  [EntryStatus.Translated]: { label: '已翻译', variant: 'default' },
  [EntryStatus.Reviewed]: { label: '已审校', variant: 'success' },
  [EntryStatus.Approved]: { label: '已通过', variant: 'success' },
}

// 翻译管理页
export function TranslationPage() {
  const { id } = useParams<{ id: string }>()
  const { data: entries, isLoading } = useAllEntries(id)
  const updateEntry = useUpdateEntry(id!)
  const mtTranslate = useMTTranslate(id!)
  const [activeLang, setActiveLang] = useState('en-US')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // 目标语言列表
  const languages = useMemo(() => {
    const langs = new Set<string>()
    entries?.forEach((e) => e.translations.forEach((t) => langs.add(t.language)))
    return Array.from(langs)
  }, [entries])

  // 过滤后的词条
  const filteredEntries = useMemo(() => {
    if (!entries) return []
    return entries.filter((e) => {
      if (search && !e.sourceText.includes(search) && !e.key.includes(search)) return false
      if (statusFilter !== 'all') {
        const translation = e.translations.find((t) => t.language === activeLang)
        if (statusFilter === 'untranslated' && translation?.status !== EntryStatus.Untranslated) {
          if (translation) return false
        }
        if (statusFilter === 'translated' && !translation) return false
      }
      return true
    })
  }, [entries, search, statusFilter, activeLang])

  // 更新单个翻译
  const handleUpdateTranslation = (entryId: string, language: string, text: string) => {
    const translation: Translation = {
      language,
      text,
      status: EntryStatus.Translated,
      translatedAt: new Date().toISOString(),
    }
    updateEntry.mutate({ entryId, translation })
  }

  // MT 预填
  const handleMTPrefill = () => {
    mtTranslate.mutate({ language: activeLang })
  }

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">翻译管理</h1>
          <p className="text-sm text-muted-foreground">
            管理词条翻译，支持机器翻译预填
          </p>
        </div>
        <Button onClick={handleMTPrefill} disabled={mtTranslate.isPending} className="gap-2">
          {mtTranslate.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          MT 预填（{activeLang}）
        </Button>
      </div>

      {/* 语言 Tab */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">语言切换</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeLang} onValueChange={setActiveLang}>
            <TabsList>
              {languages.map((lang) => (
                <TabsTrigger key={lang} value={lang}>
                  {lang}
                </TabsTrigger>
              ))}
              {languages.length === 0 && (
                <TabsTrigger value="en-US">en-US</TabsTrigger>
              )}
            </TabsList>

            {(languages.length ? languages : ['en-US']).map((lang) => (
              <TabsContent key={lang} value={lang}>
                {/* 筛选栏 */}
                <div className="mb-4 flex items-center gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="pl-8"
                      placeholder="搜索 key 或文案..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部状态</SelectItem>
                      <SelectItem value="untranslated">未翻译</SelectItem>
                      <SelectItem value="translated">已翻译</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="ml-auto text-sm text-muted-foreground">
                    共 {filteredEntries.length} 条
                  </span>
                </div>

                {/* 翻译表格 */}
                {isLoading ? (
                  <div className="py-12 text-center text-muted-foreground">加载中...</div>
                ) : filteredEntries.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">暂无词条</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-48">i18n Key</TableHead>
                        <TableHead className="min-w-[200px]">源文案（zh-CN）</TableHead>
                        <TableHead className="min-w-[240px]">翻译（{lang}）</TableHead>
                        <TableHead className="w-24">状态</TableHead>
                        <TableHead className="w-20">来源</TableHead>
                        <TableHead className="w-16">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEntries.map((entry) => {
                        const translation = entry.translations.find((t) => t.language === lang)
                        const status = translation?.status ?? EntryStatus.Untranslated
                        const statusInfo = statusMap[status]
                        return (
                          <TableRow key={entry.id}>
                            <TableCell>
                              <span className="font-mono text-xs">{entry.key}</span>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{entry.sourceText}</div>
                              <div className="text-xs text-muted-foreground">
                                {entry.sourceFile}:{entry.sourceLine}
                              </div>
                            </TableCell>
                            <TableCell>
                              <TranslationInput
                                defaultValue={translation?.text ?? ''}
                                onSave={(text) =>
                                  handleUpdateTranslation(entry.id, lang, text)
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Badge variant={statusInfo.variant} className="text-xs">
                                {statusInfo.label}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {entry.isMachineTranslated ? (
                                <Badge variant="outline" className="text-xs">MT</Badge>
                              ) : entry.isAiGenerated ? (
                                <Badge variant="outline" className="text-xs">AI</Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground">人工</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 text-xs"
                                onClick={() => {
                                  mtTranslate.mutate({ language: lang, entryIds: [entry.id] })
                                }}
                              >
                                <Sparkles className="h-3 w-3" />
                                MT
                              </Button>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}

// 翻译输入组件：失焦或回车保存
function TranslationInput({
  defaultValue,
  onSave,
}: {
  defaultValue: string
  onSave: (text: string) => void
}) {
  const [value, setValue] = useState(defaultValue)
  const [dirty, setDirty] = useState(false)

  return (
    <div className="flex items-center gap-2">
      <Input
        className={cn('h-8', dirty && 'border-primary')}
        value={value}
        placeholder="请输入翻译..."
        onChange={(e) => {
          setValue(e.target.value)
          setDirty(true)
        }}
        onBlur={() => {
          if (dirty && value !== defaultValue) {
            onSave(value)
            setDirty(false)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (dirty && value !== defaultValue) {
              onSave(value)
              setDirty(false)
            }
            ;(e.target as HTMLInputElement).blur()
          }
        }}
      />
      {dirty && (
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 shrink-0"
          onClick={() => {
            onSave(value)
            setDirty(false)
          }}
        >
          <Save className="h-3 w-3" />
        </Button>
      )}
    </div>
  )
}
