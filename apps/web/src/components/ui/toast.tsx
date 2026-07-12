import * as React from 'react'
import { CheckCircle2, AlertCircle, Info, X, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

// Toast 类型
type ToastType = 'success' | 'error' | 'warning' | 'info'

interface ToastItem {
  id: string
  type: ToastType
  title: string
  description?: string
}

// Toast 上下文
interface ToastContextValue {
  toast: (toast: Omit<ToastItem, 'id'>) => void
}
const ToastContext = React.createContext<ToastContextValue | null>(null)

// Toast 图标与颜色映射
const toastConfig: Record<ToastType, { icon: React.ElementType; color: string }> = {
  success: { icon: CheckCircle2, color: 'text-green-500' },
  error: { icon: XCircle, color: 'text-red-500' },
  warning: { icon: AlertCircle, color: 'text-yellow-500' },
  info: { icon: Info, color: 'text-blue-500' },
}

// Toast Provider
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  const toast = React.useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((prev) => [...prev, { ...t, id }])
    // 3 秒后自动移除
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 3000)
  }, [])

  const remove = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id))

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
        {toasts.map((t) => {
          const config = toastConfig[t.type]
          const Icon = config.icon
          return (
            <div
              key={t.id}
              className="flex w-80 items-start gap-3 rounded-lg border bg-background p-4 shadow-lg"
            >
              <Icon className={cn('h-5 w-5 shrink-0', config.color)} />
              <div className="flex-1">
                <p className="text-sm font-medium">{t.title}</p>
                {t.description && (
                  <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                )}
              </div>
              <button onClick={() => remove(t.id)} className="shrink-0">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// useToast hook
export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error('useToast 需在 ToastProvider 内使用')
  return ctx
}
