import * as React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

// 复选框组件
interface CheckboxProps {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  className?: string
  disabled?: boolean
}

const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ checked = false, onCheckedChange, className, disabled }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded border border-primary ring-offset-background transition-colors',
          checked ? 'bg-primary text-primary-foreground' : 'bg-background',
          disabled && 'cursor-not-allowed opacity-50',
          className,
        )}
        onClick={() => onCheckedChange?.(!checked)}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>
    )
  },
)
Checkbox.displayName = 'Checkbox'

export { Checkbox }
