import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// cn 工具函数：合并 class-variance-authority 与 tailwind 类名
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// 格式化日期
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// 格式化百分比
export function formatPercent(value: number): string {
  return `${Math.round(value * 10) / 10}%`
}
