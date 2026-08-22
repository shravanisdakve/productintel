import type { Metadata } from 'next'
import '@/index.css'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'

export const metadata: Metadata = {
  title: 'ProductIntel · Trusted product intelligence',
  description: 'Transform fragmented industrial data into trusted product intelligence.',
  icons: {
    icon: '/favicon.svg',
  },
}

// ProductIntel ships a permanent industrial-dark theme: both token roots are
// dark, and the `dark` class stays on so all `dark:` variants are consistent.
const themeInitScript = `(function(){try{document.documentElement.classList.add('dark');}catch(e){}})();`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <TooltipProvider delayDuration={0}>
          <Toaster />
          {children}
        </TooltipProvider>
      </body>
    </html>
  )
}
