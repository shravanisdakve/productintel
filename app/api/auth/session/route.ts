import { NextResponse } from 'next/server'
import { currentUser, updateProfile, updatePassword, updatePrefs } from '@/lib/auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Current session user (or null when signed out). */
export async function GET() {
  const user = await currentUser()
  return NextResponse.json({ user })
}

/** Update profile fields (name / email). */
export async function PATCH(req: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (body?.prefs !== undefined && typeof body.prefs === 'object') {
    try {
      await updatePrefs(me.email, body.prefs)
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Update failed' }, { status: 400 })
    }
    return NextResponse.json({ user: await currentUser() })
  }
  const name = body?.name === undefined ? undefined : String(body.name)
  const email = body?.email === undefined ? undefined : String(body.email)
  try {
    await updateProfile(me.email, { name, email })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Update failed' }, { status: 400 })
  }
  return NextResponse.json({ user: await currentUser() })
}

/** Change password (requires current password). */
export async function PUT(req: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const currentPassword = String(body?.currentPassword ?? '')
  const newPassword = String(body?.newPassword ?? '')
  if (newPassword.length < 8) {
    return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 })
  }
  let ok = false
  try {
    ok = await updatePassword(me.email, currentPassword, newPassword)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Update failed' }, { status: 400 })
  }
  if (!ok) return NextResponse.json({ error: 'Current password is incorrect' }, { status: 403 })
  return NextResponse.json({ ok: true })
}
