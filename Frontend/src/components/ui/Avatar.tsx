'use client'

import React from 'react'
import { cn, getInitials } from '../../lib/utils'

interface AvatarProps {
  src?: string | null
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
}

export default function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          'shrink-0 rounded-full border border-slate-200 bg-slate-100 object-cover',
          sizeClasses[size],
          className
        )}
      />
    )
  }

  return (
    <div
      aria-label={name}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-indigo-100 bg-indigo-50 font-semibold text-indigo-700',
        sizeClasses[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  )
}
