import { SharedAppLayout } from '@/layouts/shared-app-layout'

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SharedAppLayout appName="ProductIntel">
      {children}
    </SharedAppLayout>
  )
}
