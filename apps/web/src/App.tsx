import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { ProjectListPage } from '@/pages/ProjectListPage'
import { ProjectDetailPage } from '@/pages/ProjectDetailPage'
import { ScanPage } from '@/pages/ScanPage'
import { ReplacePage } from '@/pages/ReplacePage'
import { TranslationPage } from '@/pages/TranslationPage'
import { SettingsPage } from '@/pages/SettingsPage'

// 应用根组件：路由配置
function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<ProjectListPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/projects/:id/scan" element={<ScanPage />} />
        <Route path="/projects/:id/replace" element={<ReplacePage />} />
        <Route path="/projects/:id/translation" element={<TranslationPage />} />
        <Route path="/projects/:id/dashboard" element={<ProjectDetailPage />} />
        <Route path="/projects/:id/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
