import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Save, GitBranch, ScanLine, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@/components/ui/tabs'
import { useProject, useUpdateProject } from '@/hooks/use-projects'
import { useToast } from '@/components/ui/toast'
import { FrameworkType, I18nRuntime, LocaleFileFormat, KeyStrategy, GitPlatform } from '@easy-i18n/shared-types'

// 项目设置页
export function SettingsPage() {
  const { id } = useParams<{ id: string }>()
  const { data: project, isLoading } = useProject(id)
  const updateProject = useUpdateProject()
  const { toast } = useToast()

  // 表单状态
  const [form, setForm] = useState({
    name: project?.name ?? '',
    description: project?.description ?? '',
    framework: project?.frameworkConfig.framework ?? FrameworkType.React,
    runtime: project?.frameworkConfig.runtime ?? I18nRuntime.ReactI18next,
    i18nFunctionName: project?.frameworkConfig.i18nFunctionName ?? 't',
    localeFilePath: project?.frameworkConfig.localeFilePath ?? 'src/locales',
    localeFileFormat: project?.frameworkConfig.localeFileFormat ?? LocaleFileFormat.JSON,
    sourceLanguage: project?.localeConfig.sourceLanguage ?? 'zh-CN',
    targetLanguages: project?.localeConfig.targetLanguages.join(', ') ?? 'en-US',
    includeDirs: project?.scanRuleConfig.includeDirs.join(', ') ?? 'src/',
    excludeDirs: project?.scanRuleConfig.excludeDirs.join(', ') ?? 'node_modules, dist',
    minChineseLength: project?.scanRuleConfig.minChineseLength ?? 2,
    extractComments: project?.scanRuleConfig.extractComments ?? false,
    gitPlatform: project?.gitRepoConfig?.platform ?? GitPlatform.GitHub,
    repoUrl: project?.gitRepoConfig?.repoUrl ?? '',
    accessToken: project?.gitRepoConfig?.accessToken ?? '',
    defaultBranch: project?.gitRepoConfig?.defaultBranch ?? 'main',
  })

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">加载中...</div>
  }

  if (!project) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">项目不存在</div>
  }

  // 保存设置
  const handleSave = () => {
    updateProject.mutate({
      id: id!,
      data: {
        name: form.name,
        description: form.description,
        localeConfig: {
          sourceLanguage: form.sourceLanguage,
          targetLanguages: form.targetLanguages.split(',').map((l) => l.trim()).filter(Boolean),
        },
        frameworkConfig: {
          framework: form.framework,
          runtime: form.runtime,
          i18nFunctionName: form.i18nFunctionName,
          localeFilePath: form.localeFilePath,
          localeFileFormat: form.localeFileFormat,
        },
        scanRuleConfig: {
          includeDirs: form.includeDirs.split(',').map((d) => d.trim()).filter(Boolean),
          excludeDirs: form.excludeDirs.split(',').map((d) => d.trim()).filter(Boolean),
          excludeFilePatterns: [],
          minChineseLength: Number(form.minChineseLength),
          customIgnorePatterns: [],
          extractComments: form.extractComments,
        },
        gitRepoConfig: {
          platform: form.gitPlatform,
          repoUrl: form.repoUrl,
          accessToken: form.accessToken,
          defaultBranch: form.defaultBranch,
        },
      },
    })
  }

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">项目设置</h1>
          <p className="text-sm text-muted-foreground">配置框架、扫描规则与仓库关联</p>
        </div>
        <Button onClick={handleSave} disabled={updateProject.isPending} className="gap-2">
          <Save className="h-4 w-4" />
          {updateProject.isPending ? '保存中...' : '保存设置'}
        </Button>
      </div>

      <Tabs defaultValue="framework">
        <TabsList>
          <TabsTrigger value="framework">
            <Code2 className="mr-2 h-4 w-4" />
            框架配置
          </TabsTrigger>
          <TabsTrigger value="scan">
            <ScanLine className="mr-2 h-4 w-4" />
            扫描规则
          </TabsTrigger>
          <TabsTrigger value="git">
            <GitBranch className="mr-2 h-4 w-4" />
            仓库关联
          </TabsTrigger>
        </TabsList>

        {/* 框架配置 */}
        <TabsContent value="framework" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>基本信息</CardTitle>
              <CardDescription>项目名称与描述</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">项目名称</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">项目描述</label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>框架与运行时</CardTitle>
              <CardDescription>i18n 库与函数配置</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">前端框架</label>
                <Select
                  value={form.framework}
                  onValueChange={(v) => setForm({ ...form, framework: v as FrameworkType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={FrameworkType.React}>React</SelectItem>
                    <SelectItem value={FrameworkType.Vue2}>Vue 2</SelectItem>
                    <SelectItem value={FrameworkType.Vue3}>Vue 3</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">i18n 运行时</label>
                <Select
                  value={form.runtime}
                  onValueChange={(v) => setForm({ ...form, runtime: v as I18nRuntime })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={I18nRuntime.ReactI18next}>react-i18next</SelectItem>
                    <SelectItem value={I18nRuntime.VueI18n8}>vue-i18n@8</SelectItem>
                    <SelectItem value={I18nRuntime.VueI18n9}>vue-i18n@9</SelectItem>
                    <SelectItem value={I18nRuntime.Custom}>自定义</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">i18n 函数名</label>
                <Input
                  value={form.i18nFunctionName}
                  onChange={(e) => setForm({ ...form, i18nFunctionName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">语言包路径</label>
                <Input
                  value={form.localeFilePath}
                  onChange={(e) => setForm({ ...form, localeFilePath: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">语言包格式</label>
                <Select
                  value={form.localeFileFormat}
                  onValueChange={(v) => setForm({ ...form, localeFileFormat: v as LocaleFileFormat })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={LocaleFileFormat.JSON}>JSON</SelectItem>
                    <SelectItem value={LocaleFileFormat.JS}>JS</SelectItem>
                    <SelectItem value={LocaleFileFormat.TS}>TS</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>语言配置</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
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
            </CardContent>
          </Card>
        </TabsContent>

        {/* 扫描规则 */}
        <TabsContent value="scan" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>扫描范围</CardTitle>
              <CardDescription>配置扫描目录与排除规则</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">包含目录（逗号分隔）</label>
                <Input
                  value={form.includeDirs}
                  onChange={(e) => setForm({ ...form, includeDirs: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">排除目录（逗号分隔）</label>
                <Input
                  value={form.excludeDirs}
                  onChange={(e) => setForm({ ...form, excludeDirs: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">最小中文长度</label>
                <Input
                  type="number"
                  value={form.minChineseLength}
                  onChange={(e) => setForm({ ...form, minChineseLength: Number(e.target.value) })}
                />
              </div>
              <div className="flex items-end space-y-1.5">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={form.extractComments}
                    onChange={(e) => setForm({ ...form, extractComments: e.target.checked })}
                    className="h-4 w-4"
                  />
                  提取注释中的中文
                </label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Key 生成策略</CardTitle>
              <CardDescription>i18n key 的命名规则</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: KeyStrategy.Namespace, label: '命名空间', desc: 'namespace.component.position' },
                  { value: KeyStrategy.Hash, label: 'MD5 哈希', desc: '基于内容生成 hash' },
                  { value: KeyStrategy.Abbreviation, label: '拼音缩写', desc: '中文拼音首字母' },
                ].map((s) => (
                  <div
                    key={s.value}
                    className="cursor-pointer rounded-lg border p-3 hover:border-primary"
                  >
                    <div className="font-medium">{s.label}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{s.desc}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 仓库关联 */}
        <TabsContent value="git" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Git 仓库</CardTitle>
              <CardDescription>关联代码仓库以支持回写</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Git 平台</label>
                <Select
                  value={form.gitPlatform}
                  onValueChange={(v) => setForm({ ...form, gitPlatform: v as GitPlatform })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GitPlatform.GitHub}>GitHub</SelectItem>
                    <SelectItem value={GitPlatform.GitLab}>GitLab</SelectItem>
                    <SelectItem value={GitPlatform.Gitee}>Gitee</SelectItem>
                    <SelectItem value={GitPlatform.Gongfeng}>工蜂</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">默认分支</label>
                <Input
                  value={form.defaultBranch}
                  onChange={(e) => setForm({ ...form, defaultBranch: e.target.value })}
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="text-sm font-medium">仓库地址</label>
                <Input
                  value={form.repoUrl}
                  onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
                  placeholder="https://github.com/org/repo.git"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="text-sm font-medium">访问令牌</label>
                <Input
                  type="password"
                  value={form.accessToken}
                  onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                  placeholder="ghp_xxxxxxxxxxxx"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>当前状态</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Badge variant={form.repoUrl ? 'success' : 'secondary'}>
                    {form.repoUrl ? '已关联' : '未关联'}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    toast({ type: 'info', title: '测试连接', description: '正在测试仓库连接...' })
                  }
                >
                  测试连接
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
