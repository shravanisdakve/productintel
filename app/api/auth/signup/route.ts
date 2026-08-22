import { NextResponse } from 'next/server'
import { signUp, signIn, issueSession } from '@/lib/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const name = String(body?.name ?? '').trim()
  const email = String(body?.email ?? '').trim()
  const password = String(body?.password ?? '')

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Name, email and password are required' }, { status: 400 })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  try {
    await signUp(name, email, password)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Sign-up failed' }, { status: 409 })
  }

  const user = await signIn(email, password)
  if (!user) return NextResponse.json({ error: 'Account created but sign-in failed' }, { status: 500 })
  await issueSession(user)
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt, prefs: {} },
  })
}
