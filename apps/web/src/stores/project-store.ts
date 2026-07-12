import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Project } from '@easy-i18n/shared-types'

// 项目状态 store：管理当前选中的项目
interface ProjectStoreState {
  /** 当前选中的项目 */
  currentProject: Project | null
  /** 设置当前项目 */
  setCurrentProject: (project: Project | null) => void
  /** 清空当前项目 */
  clearCurrentProject: () => void
}

export const useProjectStore = create<ProjectStoreState>()(
  persist(
    (set) => ({
      currentProject: null,
      setCurrentProject: (project) => set({ currentProject: project }),
      clearCurrentProject: () => set({ currentProject: null }),
    }),
    {
      name: 'easy-i18n-project',
      // 仅持久化项目 id，便于刷新后恢复
      partialize: (state) => ({ currentProject: state.currentProject }),
    },
  ),
)
