import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { ToastProvider } from '@/components/ui/toast'

// 整体布局：Header + Sidebar + 主内容区
export function AppLayout() {
  return (
    <ToastProvider>
      <div className="flex h-screen overflow-hidden">
        {/* 侧边栏 */}
        <Sidebar />

        {/* 主区域 */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-auto bg-muted/30 p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
