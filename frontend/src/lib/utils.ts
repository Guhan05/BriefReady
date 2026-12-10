import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    draft: 'bg-secondary-100 text-secondary-800',
    analyzing: 'bg-blue-100 text-blue-800',
    clarifying: 'bg-yellow-100 text-yellow-800',
    finalized: 'bg-green-100 text-green-800',
    archived: 'bg-secondary-100 text-secondary-600',
  };
  return colors[status] || 'bg-secondary-100 text-secondary-800';
}

export function getProjectTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    software: 'Software Development',
    design: 'Design & Creative',
    marketing: 'Marketing',
    content: 'Content Creation',
    construction: 'Construction',
    consulting: 'Consulting',
    research: 'Research',
    event: 'Event Planning',
    other: 'Other',
  };
  return labels[type] || type;
}

export function getPriorityLabel(priority: number): { label: string; color: string } {
  const priorities: Record<number, { label: string; color: string }> = {
    1: { label: 'High', color: 'bg-red-100 text-red-800' },
    2: { label: 'Medium', color: 'bg-yellow-100 text-yellow-800' },
    3: { label: 'Low', color: 'bg-green-100 text-green-800' },
  };
  return priorities[priority] || { label: 'Medium', color: 'bg-yellow-100 text-yellow-800' };
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

export function getErrorMessage(error: any, fallback = 'An unexpected error occurred'): string {
  const detail = error?.response?.data?.detail;
  if (!detail) {
    return error?.message || fallback;
  }
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((item: any) => item?.msg || item?.message || (typeof item === 'string' ? item : JSON.stringify(item)))
      .join('; ');
  }
  if (typeof detail === 'object') {
    return detail.message || detail.msg || JSON.stringify(detail);
  }
  return String(detail);
}