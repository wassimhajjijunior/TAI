import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8100'
  const trimmed = raw.replace(/\/+$/, '')
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(1))
  return val + ' ' + sizes[i]
}

export function formatDate(date: string | Date): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(date: string | Date): string {
  const d = new Date(date)
  return d.toLocaleString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    uploaded: 'Uploaded',
    reading: 'Reading',
    indexing: 'Indexing',
    qualifying: 'Qualifying',
    qualified: 'Qualified',
    generating: 'Generating',
    completed: 'Completed',
    failed: 'Failed'
  }
  return labels[status] || status
}
export type StatusVariant = 'success' | 'error' | 'warning' | 'info' | 'default'

/** Badge color for a tender stage. */
export function getStatusVariant(status: string): StatusVariant {
  switch (status) {
    case 'completed':
    case 'qualified':
      return 'success'
    case 'failed':
      return 'error'
    case 'qualifying':
    case 'generating':
      return 'warning'
    case 'uploaded':
    case 'reading':
    case 'indexing':
      return 'info'
    default:
      return 'default'
  }
}
