import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">PI</div>
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">Industrial commerce intelligence</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">ProductIntel</h1>
        <p className="mx-auto mt-3 max-w-lg text-base text-muted-foreground">Transform fragmented industrial data into trusted product intelligence.</p>
      </div>
      <Link href="/app" className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-transform hover:scale-[1.02]">Open command center</Link>
      <p className="text-xs text-muted-foreground">Evidence-backed enrichment · validation · commerce-ready records</p>
    </main>
  )
}
