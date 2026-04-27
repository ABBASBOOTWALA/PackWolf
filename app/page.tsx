'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getMoveConfig } from '@/lib/decisions'
import { isSupabaseConfigured, createClient } from '@/lib/supabase/client'
import { ArrowRight, Loader2 } from 'lucide-react'

export default function WelcomePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [error, setError] = useState('')
  const [checkingAuth, setCheckingAuth] = useState(true)

  useEffect(() => {
    const config = getMoveConfig()
    if (config) {
      router.replace('/capture')
      return
    }
    setCheckingAuth(false)
  }, [router])

  async function handleGoogleSignIn() {
    if (!isSupabaseConfigured) return handleGuestContinue()
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?next=/setup` },
      })
      if (error) throw error
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed')
      setLoading(false)
    }
  }

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault()
    if (!isSupabaseConfigured) return handleGuestContinue()
    if (!email.trim()) return
    setLoading(true)
    setError('')
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/setup` },
      })
      if (error) throw error
      setEmailSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed')
    } finally {
      setLoading(false)
    }
  }

  function handleGuestContinue() {
    router.push('/setup')
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-muted w-6 h-6" />
      </div>
    )
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12 safe-top safe-bottom">
      <div className="w-full max-w-sm text-center mb-10">
        <div className="text-6xl mb-6">📦</div>
        <h1 className="text-3xl font-bold tracking-tight mb-3">
          Should I Even<br />Take This?
        </h1>
        <p className="text-muted text-base leading-relaxed">
          AI-powered moving advisor. Point your camera at any item and get a
          brutally honest verdict in under 5 seconds.
        </p>
      </div>

      <div className="flex gap-2 mb-10 flex-wrap justify-center">
        {[
          { v: 'KEEP', c: 'bg-verdict-keep' },
          { v: 'SELL', c: 'bg-verdict-sell' },
          { v: 'DONATE', c: 'bg-verdict-donate' },
          { v: 'TRASH', c: 'bg-verdict-trash' },
        ].map(({ v, c }) => (
          <span key={v} className={`${c} text-white text-xs font-bold px-3 py-1 rounded-full`}>
            {v}
          </span>
        ))}
      </div>

      {emailSent ? (
        <div className="w-full max-w-sm text-center">
          <div className="text-4xl mb-4">✉️</div>
          <p className="text-foreground font-medium mb-2">Check your email</p>
          <p className="text-muted text-sm">
            We sent a magic link to <strong>{email}</strong>.<br />
            Tap it to sign in and start your move.
          </p>
          <button onClick={() => setEmailSent(false)} className="mt-6 text-muted text-sm underline">
            Use a different email
          </button>
        </div>
      ) : (
        <div className="w-full max-w-sm flex flex-col gap-3">
          {isSupabaseConfigured && (
            <>
              <button
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex items-center justify-center gap-3 w-full py-4 rounded-xl bg-white text-black font-semibold text-sm disabled:opacity-50 active:scale-95 transition-transform"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden>
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                )}
                Continue with Google
              </button>

              <form onSubmit={handleEmailSignIn} className="flex flex-col gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full py-4 px-4 rounded-xl bg-surface-2 border border-border text-foreground placeholder:text-muted text-sm focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="w-full py-4 rounded-xl bg-surface-2 border border-border text-foreground font-medium text-sm disabled:opacity-40"
                >
                  {loading ? 'Sending…' : 'Send magic link'}
                </button>
              </form>

              <div className="flex items-center gap-3 my-1">
                <div className="flex-1 h-px bg-border" />
                <span className="text-muted text-xs">or</span>
                <div className="flex-1 h-px bg-border" />
              </div>
            </>
          )}

          <button
            onClick={handleGuestContinue}
            className="flex items-center justify-center gap-2 w-full py-4 rounded-xl border border-border text-muted font-medium text-sm active:scale-95 transition-transform"
          >
            Continue without account
            <ArrowRight className="w-4 h-4" />
          </button>
          {isSupabaseConfigured && (
            <p className="text-center text-xs text-muted/60">Decisions saved on this device only</p>
          )}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-verdict-trash text-center">{error}</p>}
    </main>
  )
}
