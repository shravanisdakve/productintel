'use client'

/**
 * Account — real lightweight session management (hackathon scope):
 * - Signed out: sign-in / sign-up forms
 * - Signed in: account info, editable profile, password change, preferences
 */
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Settings2,
  ShieldCheck,
  UserPlus,
  UserRound,
} from 'lucide-react'
import { api } from '@/lib/client/api'
import type { SessionUser } from '@/types/rag'

type Mode = 'signin' | 'signup'

export default function AccountPage() {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(true)

  // Sign-in / sign-up form state
  const [mode, setMode] = useState<Mode>('signin')
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPassword, setFormPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [busyAuth, setBusyAuth] = useState(false)

  // Profile editing
  const [profileName, setProfileName] = useState('')
  const [profileEmail, setProfileEmail] = useState('')
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busyProfile, setBusyProfile] = useState(false)

  // Password change
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busyPw, setBusyPw] = useState(false)

  // Preferences
  const [batchSize, setBatchSize] = useState('25')
  const [autoScroll, setAutoScroll] = useState(false)

  const refreshSession = () =>
    api.sessionUser().then(r => {
      setUser(r.user)
      if (r.user) {
        setProfileName(r.user.name)
        setProfileEmail(r.user.email)
        setBatchSize(String(r.user.prefs?.defaultBatchSize ?? 25))
        setAutoScroll(!!r.user.prefs?.autoScrollRunLog)
      }
    })

  useEffect(() => {
    refreshSession().finally(() => setLoading(false))
  }, [])

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setBusyAuth(true)
    try {
      const res =
        mode === 'signin'
          ? await api.signIn(formEmail.trim(), formPassword)
          : await api.signUp(formName.trim(), formEmail.trim(), formPassword)
      if (res.error) {
        setAuthError(res.error)
        return
      }
      await refreshSession()
      router.refresh()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusyAuth(false)
    }
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileMsg(null)
    setBusyProfile(true)
    try {
      const res = await api.updateProfile({ name: profileName.trim(), email: profileEmail.trim() })
      if (res.error || !res.user) {
        setProfileMsg({ ok: false, text: res.error ?? 'Update failed' })
        return
      }
      setUser(res.user)
      setProfileMsg({ ok: true, text: 'Profile updated' })
      router.refresh()
    } catch (err) {
      setProfileMsg({ ok: false, text: err instanceof Error ? err.message : 'Update failed' })
    } finally {
      setBusyProfile(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwMsg(null)
    if (newPw.length < 8) {
      setPwMsg({ ok: false, text: 'New password must be at least 8 characters' })
      return
    }
    setBusyPw(true)
    try {
      const res = await api.changePassword(currentPw, newPw)
      if (res.error) {
        setPwMsg({ ok: false, text: res.error })
        return
      }
      setPwMsg({ ok: true, text: 'Password changed' })
      setCurrentPw('')
      setNewPw('')
    } catch (err) {
      setPwMsg({ ok: false, text: err instanceof Error ? err.message : 'Change failed' })
    } finally {
      setBusyPw(false)
    }
  }

  const savePrefs = async (prefs: Record<string, unknown>) => {
    try {
      const res = await api.updatePrefs(prefs)
      if (res.user) setUser(res.user)
    } catch {
      // non-critical
    }
  }

  const signOut = async () => {
    await api.signOut().catch(() => {})
    setUser(null)
    setFormPassword('')
    router.push('/app')
    router.refresh()
  }

  const memberSince = user
    ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : null

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-6 lg:px-8">
      {/* ── Page header ─────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your ProductIntel session, profile and preferences.
          </p>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="px-5 py-10 text-sm text-muted-foreground">Checking session…</CardContent>
        </Card>
      ) : !user ? (
        /* ── Signed out ──────────────────────────────── */
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              {mode === 'signin' ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
              {mode === 'signin' ? 'Sign in' : 'Create your account'}
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Accounts are stored locally by this deployment — no third-party identity service.
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitAuth} className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" value={formName} onChange={e => setFormName(e.target.value)} placeholder="Jane Operator" required />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="you@company.com" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={formPassword} onChange={e => setFormPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 8 characters' : ''} required minLength={8} />
              </div>
              {authError && <p className="rounded border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">{authError}</p>}
              <Button type="submit" className="w-full" disabled={busyAuth}>
                {busyAuth ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </Button>
            </form>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              {mode === 'signin' ? "Don't have an account? " : 'Already registered? '}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin')
                  setAuthError(null)
                }}
              >
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* ── Signed in: account information ─────────── */}
          <Card>
            <CardHeader className="border-b border-border/70 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {user.name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U'}
                </span>
                <div>
                  <CardTitle className="text-base">{user.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><Mail className="size-3" /> Email</p>
                <p className="mt-1 text-sm">{user.email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><UserRound className="size-3" /> Display name</p>
                <p className="mt-1 text-sm">{user.name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><ShieldCheck className="size-3" /> Member since</p>
                <p className="mt-1 text-sm">{memberSince}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><KeyRound className="size-3" /> Password</p>
                <p className="mt-1 text-sm">Stored as a salted scrypt hash</p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* ── Edit profile ─────────────────────────── */}
            <Card>
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <CardTitle className="text-sm">Edit profile</CardTitle>
              </CardHeader>
              <CardContent className="px-5 py-5">
                <form onSubmit={saveProfile} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="pname">Display name</Label>
                    <Input id="pname" value={profileName} onChange={e => setProfileName(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pemail">Email</Label>
                    <Input id="pemail" type="email" value={profileEmail} onChange={e => setProfileEmail(e.target.value)} required />
                  </div>
                  {profileMsg && (
                    <p className={`rounded border px-3 py-2 text-xs ${profileMsg.ok ? 'border-success/35 bg-success/10 text-success' : 'border-destructive/35 bg-destructive/10 text-destructive'}`}>
                      {profileMsg.text}
                    </p>
                  )}
                  <Button type="submit" size="sm" disabled={busyProfile}>
                    {busyProfile ? 'Saving…' : 'Save changes'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* ── Change password ──────────────────────── */}
            <Card>
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <CardTitle className="text-sm">Change password</CardTitle>
              </CardHeader>
              <CardContent className="px-5 py-5">
                <form onSubmit={changePassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="cpw">Current password</Label>
                    <Input id="cpw" type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="npw">New password</Label>
                    <Input id="npw" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} required minLength={8} placeholder="At least 8 characters" />
                  </div>
                  {pwMsg && (
                    <p className={`rounded border px-3 py-2 text-xs ${pwMsg.ok ? 'border-success/35 bg-success/10 text-success' : 'border-destructive/35 bg-destructive/10 text-destructive'}`}>
                      {pwMsg.text}
                    </p>
                  )}
                  <Button type="submit" size="sm" disabled={busyPw}>
                    {busyPw ? 'Updating…' : 'Update password'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* ── Settings / preferences ───────────────── */}
            <Card>
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <CardTitle className="flex items-center gap-2 text-sm"><Settings2 className="size-4" /> Settings</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">Saved to your account profile.</p>
              </CardHeader>
              <CardContent className="space-y-5 px-5 py-5">
                <div className="space-y-1.5">
                  <Label htmlFor="batch">Default batch size (products per run)</Label>
                  <Input
                    id="batch"
                    type="number"
                    min={1}
                    max={1000}
                    value={batchSize}
                    onChange={e => setBatchSize(e.target.value)}
                    onBlur={() => {
                      const n = Math.max(1, Math.min(1000, Number(batchSize) || 25))
                      setBatchSize(String(n))
                      void savePrefs({ defaultBatchSize: n })
                    }}
                    className="max-w-[10rem]"
                  />
                  <p className="text-xs text-muted-foreground">Pre-fills the batch limit on Product Intelligence.</p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={autoScroll}
                    onChange={e => {
                      setAutoScroll(e.target.checked)
                      void savePrefs({ autoScrollRunLog: e.target.checked })
                    }}
                    className="h-4 w-4 accent-primary"
                  />
                  Auto-scroll the run log during enrichment
                </label>
              </CardContent>
            </Card>

            {/* ── Session actions ──────────────────────── */}
            <Card>
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <CardTitle className="text-sm">Session</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-5 py-5">
                <p className="text-xs text-muted-foreground">
                  You stay signed in for 30 days on this browser. Sessions are stored server-side and survive restarts.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={signOut} className="gap-2">
                  <LogOut className="size-4" /> Sign out of this device
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
