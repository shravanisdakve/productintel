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

const themeInitScript = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`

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
