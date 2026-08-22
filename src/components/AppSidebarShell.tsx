'use client'

/**
 * Collapsible SaaS sidebar — rendered by SharedAppLayout.
 * Expands to 15rem, collapses to 3rem (icon-only).
 * State is persisted to localStorage. Tooltips appear automatically when collapsed.
 * Footer reflects the real account session (see /app/api/auth).
 */
import { useState, useEffect, useCallback } from 'react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Image from 'next/image'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  Database,
  GitCompare,
  LogIn,
  LogOut,
  PanelLeft,
  PackageSearch,
  UserRound,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { api } from '@/lib/client/api'
import type { SessionUser } from '@/types/rag'

const SIDEBAR_KEY = 'sidebar_collapsed'

interface NavItemDef {
  href: string
  icon: ReactNode
  label: string
}

const NAV_ITEMS: NavItemDef[] = [
  { href: '/app', icon: <BarChart3 className="h-4 w-4" />, label: 'Dashboard' },
  { href: '/app/intelligence', icon: <BrainCircuit className="h-4 w-4" />, label: 'Product Intelligence' },
  { href: '/app/catalog', icon: <PackageSearch className="h-4 w-4" />, label: 'Product Catalog' },
  { href: '/app/knowledge-base', icon: <Database className="h-4 w-4" />, label: 'Knowledge Base' },
  { href: '/app/validation', icon: <ClipboardCheck className="h-4 w-4" />, label: 'Validation Queue' },
  { href: '/app/comparison', icon: <GitCompare className="h-4 w-4" />, label: 'Product Comparison' },
]

function NavItem({ item, collapsed }: { item: NavItemDef; collapsed: boolean }) {
  const pathname = usePathname()
  const isActive = pathname === item.href || (item.href !== '/app' && pathname?.startsWith(item.href))

  const link = (
    <Link
      href={item.href}
      className={cn(
        'flex items-center gap-2.5 rounded-md text-sm transition-colors cursor-pointer',
        collapsed ? 'justify-center w-8 h-8 mx-auto' : 'px-3 py-2 w-full',
        isActive
          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium ring-1 ring-inset ring-border-active'
          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
      )}
    >
      <span className={cn('shrink-0', isActive && 'text-primary')}>{item.icon}</span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  )

  if (!collapsed) return link

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  )
}

export function AppSidebarShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [user, setUser] = useState<SessionUser | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (localStorage.getItem(SIDEBAR_KEY) === 'true') setCollapsed(true)
    api.sessionUser().then(r => setUser(r.user)).catch(() => {})
  }, [])

  // Refresh the session display when navigating (e.g. after sign-in on /app/account).
  useEffect(() => {
    api.sessionUser().then(r => setUser(r.user)).catch(() => {})
  }, [pathname])

  const toggle = useCallback(() => {
    setCollapsed(v => {
      const next = !v
      localStorage.setItem(SIDEBAR_KEY, String(next))
      return next
    })
  }, [])

  const signOut = useCallback(async () => {
    try {
      await api.signOut()
      setUser(null)
      router.push('/app')
      router.refresh()
    } catch {
      // keep UI state; network errors are surfaced by the account page
    }
  }, [router])

  const initials = user
    ? user.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U'
    : null

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          'flex flex-col h-full bg-background border-r border-border overflow-hidden',
          'transition-[width] duration-200 ease-linear shrink-0',
          collapsed ? 'w-[3rem]' : 'w-[15rem]'
        )}
      >
        {/* ── Header ────────────────────────────────────── */}
        <div
          className={cn(
            'flex items-center gap-2 shrink-0 border-b border-border h-[52px] px-3',
            collapsed && 'justify-center px-2'
          )}
        >
          {!collapsed && (
            <Link href="/app" className="flex items-center gap-2 flex-1 min-w-0">
              <Image src="/brand/logo-primary.svg" alt="ProductIntel" width={160} height={40} className="h-7 w-auto dark:hidden" priority />
              <Image src="/brand/logo-primary-dark.svg" alt="ProductIntel" width={160} height={40} className="h-7 w-auto hidden dark:block" priority />
            </Link>
          )}
          {collapsed && (
            <Link href="/app" className="flex justify-center">
              <Image src="/brand/symbol-mark.svg" alt="ProductIntel" width={24} height={24} className="h-6 w-6 dark:hidden" priority />
              <Image src="/brand/symbol-mark-dark.svg" alt="ProductIntel" width={24} height={24} className="h-6 w-6 hidden dark:block" priority />
            </Link>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={toggle}
              >
                <PanelLeft
                  className={cn(
                    'h-4 w-4 transition-transform duration-200',
                    collapsed && 'rotate-180'
                  )}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* ── Nav (only this section scrolls) ───────────── */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 py-2 space-y-0.5">
          {!collapsed && (
            <p className="px-3 pt-1 pb-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
              Main
            </p>
          )}
          {NAV_ITEMS.map(item => (
            <NavItem key={item.href} item={item} collapsed={collapsed} />
          ))}
        </div>

        {/* ── Footer (always pinned to bottom) ──────────── */}
        <div
          className={cn(
            'shrink-0 border-t border-border',
            collapsed ? 'flex flex-col items-center gap-1 p-2' : 'p-3 space-y-1'
          )}
        >
          {/* User row — real session state */}
          {user ? (
            collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link href="/app/account" className="flex items-center justify-center h-8 w-8 rounded-md hover:bg-secondary transition-colors cursor-pointer">
                    <Avatar className="h-6 w-6 shrink-0">
                      <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{initials}</AvatarFallback>
                    </Avatar>
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{user.name} · {user.email}</TooltipContent>
              </Tooltip>
            ) : (
              <Link href="/app/account" className="flex items-center gap-2 rounded-md hover:bg-secondary transition-colors cursor-pointer w-full px-2 py-1.5">
                <Avatar className="h-6 w-6 shrink-0">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">{initials}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-xs font-medium leading-tight truncate">{user.name}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight truncate">{user.email}</p>
                </div>
              </Link>
            )
          ) : collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link href="/app/account" className="flex items-center justify-center h-8 w-8 rounded-md hover:bg-secondary transition-colors cursor-pointer">
                  <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">Sign in</TooltipContent>
            </Tooltip>
          ) : (
            <Link href="/app/account" className="flex items-center gap-2 rounded-md hover:bg-secondary transition-colors cursor-pointer w-full px-2 py-1.5">
              <span className="flex items-center justify-center h-6 w-6 rounded-full bg-muted shrink-0">
                <LogIn className="h-3.5 w-3.5 text-muted-foreground" />
              </span>
              <div className="flex-1 min-w-0 text-left">
                <p className="text-xs font-medium leading-tight">Sign in</p>
                <p className="text-[10px] text-muted-foreground leading-tight">Create an account</p>
              </div>
            </Link>
          )}

          {/* Sign out / account entry */}
          {user &&
            (collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    onClick={signOut}
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Sign out</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start px-2 gap-2 text-muted-foreground hover:text-foreground"
                onClick={signOut}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                Sign out
              </Button>
            ))}
        </div>
      </div>
    </TooltipProvider>
  )
}
