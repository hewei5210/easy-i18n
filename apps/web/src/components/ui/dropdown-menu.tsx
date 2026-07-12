import * as React from 'react'
import { cn } from '@/lib/utils'

// 下拉菜单上下文
interface DropdownContextValue {
  open: boolean
  setOpen: (open: boolean) => void
}
const DropdownContext = React.createContext<DropdownContextValue | null>(null)

function useDropdownContext() {
  const ctx = React.useContext(DropdownContext)
  if (!ctx) throw new Error('DropdownMenu 组件需在 DropdownMenu 内使用')
  return ctx
}

// 根
function DropdownMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)

  // 点击外部关闭
  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div ref={ref} className="relative inline-block">
        {children}
      </div>
    </DropdownContext.Provider>
  )
}

// 触发器
function DropdownMenuTrigger({ children }: { children: React.ReactNode }) {
  const { setOpen } = useDropdownContext()
  return <div onClick={() => setOpen(true)}>{children}</div>
}

// 内容
function DropdownMenuContent({
  className,
  children,
  align = 'end',
}: {
  className?: string
  children: React.ReactNode
  align?: 'start' | 'end'
}) {
  const { open } = useDropdownContext()
  if (!open) return null
  return (
    <div
      className={cn(
        'absolute z-50 mt-1 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 shadow-md',
        align === 'end' ? 'right-0' : 'left-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

// 菜单项
function DropdownMenuItem({
  className,
  children,
  onClick,
}: {
  className?: string
  children: React.ReactNode
  onClick?: () => void
}) {
  const { setOpen } = useDropdownContext()
  return (
    <div
      className={cn(
        'relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground',
        className,
      )}
      onClick={() => {
        onClick?.()
        setOpen(false)
      }}
    >
      {children}
    </div>
  )
}

// 分隔符
function DropdownMenuSeparator() {
  return <div className="-mx-1 my-1 h-px bg-muted" />
}

// 标签
function DropdownMenuLabel({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('px-2 py-1.5 text-sm font-semibold', className)}>{children}</div>
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
}
