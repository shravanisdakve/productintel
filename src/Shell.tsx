'use client'

/**
 * Shell — Mobile-responsive app layout (shadcn/ui based).
 *
 * USAGE (in a route or SharedAppLayout):
 *   <Shell sidebar={<MySidebarContent />}>
 *     <Page>...</Page>
 *   </Shell>
 *
 * Desktop (md+): the sidebar is a fixed column on the left, main content fills
 * the rest. Mobile: the sidebar is hidden and opens in a Sheet drawer via the
 * hamburger button in the mobile header. Customize freely — this is your code.
 */
import Image from 'next/image'
import { useState } from 'react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, BrainCircuit, ClipboardCheck, Menu, PackageSearch } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

interface ShellProps {
  /** Sidebar content — e.g. <AppSidebarShell /> or your own nav */
  sidebar: ReactNode
  /** App name shown in the mobile header */
  appName?: string
  children: ReactNode
}

/** Primary destinations for the thumb-zone bottom bar (mobile only). */
const BOTTOM_NAV = [
  { href: '/app', label: 'Home', icon: BarChart3 },
  { href: '/app/intelligence', label: 'Enrich', icon: BrainCircuit },
  { href: '/app/catalog', label: 'Catalog', icon: PackageSearch },
  { href: '/app/validation', label: 'Review', icon: ClipboardCheck },
]

export function Shell({ sidebar, children }: ShellProps) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar — hidden on mobile, always visible on md+.
          AppSidebarShell owns its own width and collapse animation. */}
      <aside className="hidden md:block shrink-0">{sidebar}</aside>

      {/* Mobile sidebar — Sheet drawer opened by the hamburger below. */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 p-0">
          {sidebar}
        </SheetContent>
      </Sheet>

      {/* Main content column */}
      <main className="flex flex-1 min-w-0 flex-col">
        {/* Mobile header — logo + app name + hamburger, only shown below md. */}
        <div className="md:hidden flex items-center justify-between px-4 h-14 border-b border-border bg-background sticky top-0 z-30">
          <Link href="/app" className="flex items-center gap-2">
            <Image src="/brand/logo-primary.svg" alt="ProductIntel" width={140} height={35} priority className="h-7 w-auto dark:hidden" />
            <Image src="/brand/logo-primary-dark.svg" alt="ProductIntel" width={140} height={35} priority className="h-7 w-auto hidden dark:block" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
        </div>

        {children}

        {/* Mobile bottom nav — thumb-zone primary destinations. */}
        <nav
          className="md:hidden sticky bottom-0 z-30 grid grid-cols-4 border-t border-border bg-background"
          aria-label="Primary"
        >
          {BOTTOM_NAV.map(item => {
            const active =
              item.href === '/app' ? pathname === '/app' : pathname?.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <item.icon className="size-5" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </main>
    </div>
  )
}
