import { NavLink, useParams } from 'react-router-dom'
import {
  LayoutDashboard,
  ScanLine,
  Replace,
  Languages,
  FileOutput,
  Settings,
  Globe,
  FolderKanban,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// 侧边导航项配置
const navItems = [
  { label: '仪表盘', icon: LayoutDashboard, path: 'dashboard' },
  { label: '扫描提取', icon: ScanLine, path: 'scan' },
  { label: '函数替换', icon: Replace, path: 'replace' },
  { label: '翻译管理', icon: Languages, path: 'translation' },
  { label: '语言包回写', icon: FileOutput, path: 'translation' },
  { label: '设置', icon: Settings, path: 'settings' },
]

// 侧边栏导航
export function Sidebar() {
  const { id } = useParams<{ id: string }>()

  return (
    <aside className="flex h-full w-60 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <Globe className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="text-lg font-bold">easy-i18n</span>
      </div>

      {/* 导航列表 */}
      <nav className="flex-1 space-y-1 overflow-auto p-3">
        {/* 全部项目（全局入口） */}
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )
          }
        >
          <FolderKanban className="h-4 w-4" />
          全部项目
        </NavLink>

        {/* 分隔线 */}
        {id && <div className="my-2 border-t" />}

        {/* 项目内导航 */}
        {id &&
          navItems.map((item) => {
            const Icon = item.icon
            const to = `/projects/${id}/${item.path}`
            return (
              <NavLink
                key={item.label}
                to={to}
                end={item.path === 'dashboard'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            )
          })}
      </nav>

      {/* 底部信息 */}
      <div className="border-t p-4">
        <p className="text-xs text-muted-foreground">easy-i18n v1.0.0</p>
      </div>
    </aside>
  )
}
