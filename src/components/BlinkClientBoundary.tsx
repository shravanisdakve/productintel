'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * Next.js client boundary helper for browser-only operations.
 */
export function BlinkClientBoundary({
  children,
  fallback = null,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
