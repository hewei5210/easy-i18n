import { useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, User, LogOut, Settings as SettingsIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { useProjects } from '@/hooks/use-projects'
import { useProjectStore } from '@/stores/project-store'
import { cn } from '@/lib/utils'

// 顶部导航
export function Header() {
  const navigate = useNavigate()
  const { data: projects } = useProjects()
  const { currentProject, setCurrentProject } = useProjectStore()

  return (
    <header className="flex h-16 items-center justify-between border-b bg-card px-6">
      {/* 左侧：项目选择器 */}
      <div className="flex items-center gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="outline" size="sm" className="gap-2">
              <span className="font-medium">
                {currentProject?.name || '选择项目'}
              </span>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuLabel>项目列表</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(projects ?? []).map((p) => (
              <DropdownMenuItem
                key={p.id}
                onClick={() => {
                  setCurrentProject(p)
                  navigate(`/projects/${p.id}/dashboard`)
                }}
              >
                <span className={cn('flex-1 truncate', currentProject?.id === p.id && 'font-bold')}>
                  {p.name}
                </span>
              </DropdownMenuItem>
            ))}
            {(!projects || projects.length === 0) && (
              <div className="px-2 py-1.5 text-sm text-muted-foreground">暂无项目</div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* 右侧：通知 + 用户菜单 */}
      <div className="flex items-center gap-2">
        {/* 通知 */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
        </Button>

        {/* 用户菜单 */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="ghost" size="icon" className="rounded-full">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <User className="h-4 w-4" />
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-48">
            <DropdownMenuLabel>admin@example.com</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <SettingsIcon className="mr-2 h-4 w-4" />
              个人设置
            </DropdownMenuItem>
            <DropdownMenuItem>
              <LogOut className="mr-2 h-4 w-4" />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
