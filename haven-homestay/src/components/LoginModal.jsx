import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Loader2 } from 'lucide-react'
import { useAuth } from '../auth'

export default function LoginModal({ open, onClose }) {
  const { signIn, signUp, resendConfirmation, resetPassword } = useAuth()
  const [mode, setMode] = useState('signin')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    if (open) window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])

  useEffect(() => {
    if (open) {
      setError('')
      setNotice('')
      setNeedsConfirm(false)
    }
  }, [open, mode])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setNeedsConfirm(false)
    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
        setPassword('')
        onClose()
      } else if (mode === 'signup') {
        const res = await signUp({ email, password, fullName, phone })
        setPassword('')
        if (res.session) {
          onClose()
        } else {
          setNeedsConfirm(true)
          setNotice('Account created! Please check your email inbox (or spam) to confirm your email address, then sign in.')
          setMode('signin')
        }
      } else {
        await resetPassword(email)
        setNotice('Password reset instructions sent. Please check your email.')
      }
    } catch (err) {
      const msg = err.message || 'Authentication failed. Please try again.'
      if (err.code === 'email_not_confirmed' || msg.toLowerCase().includes('email not confirmed')) {
        setNeedsConfirm(true)
        setError('Your email is not confirmed yet. Check your inbox for the verification link, or resend it below.')
      } else {
        setError(msg)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    if (!email.trim()) return
    setBusy(true)
    setError('')
    try {
      await resendConfirmation(email)
      setNotice('Confirmation email sent! Check your inbox or spam folder.')
    } catch (err) {
      setError(err.message || 'Could not resend confirmation email.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-5 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-label={mode === 'signin' ? 'Log in to ASN Home Stay' : mode === 'signup' ? 'Create ASN Home Stay account' : 'Reset password'}
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 20 }}
            animate={{ y: 0 }}
            className="glass w-full max-w-sm space-y-4 rounded-3xl bg-pine/95 p-7"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/images/ASNLogo.jpeg" alt="ASN Home Stay" className="h-9 w-9 rounded-xl object-cover bg-white p-0.5" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-amber">ASN Home Stay</p>
                  <h2 className="font-display text-xl text-white">
                    {mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create account' : 'Reset password'}
                  </h2>
                </div>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="text-fog/70 hover:text-white">
                <X />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-full bg-white/5 p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`rounded-full py-2 font-semibold transition ${mode === 'signin' ? 'bg-amber text-ink' : 'text-fog/75 hover:text-white'}`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`rounded-full py-2 font-semibold transition ${mode === 'signup' ? 'bg-amber text-ink' : 'text-fog/75 hover:text-white'}`}
              >
                Sign up
              </button>
            </div>

            {error && (
              <div className="space-y-2 rounded-2xl border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                <p>{error}</p>
                {needsConfirm && email && (
                  <button type="button" onClick={handleResend} disabled={busy} className="underline font-semibold text-amber hover:brightness-110">
                    Resend confirmation email
                  </button>
                )}
              </div>
            )}
            {notice && <p className="rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">{notice}</p>}

            {mode === 'signup' && (
              <>
                <input
                  className="field"
                  type="text"
                  required
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-label="Full name"
                />
                <input
                  className="field"
                  type="tel"
                  placeholder="Phone number (optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-label="Phone number"
                />
              </>
            )}

            <input
              className="field"
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="Email"
              autoFocus
            />

            {mode !== 'reset' && (
              <input
                className="field"
                type="password"
                required
                minLength={6}
                placeholder="Password (min. 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-label="Password"
              />
            )}

            <button disabled={busy} className="btn btn-amber w-full disabled:opacity-60">
              {busy && <Loader2 size={16} className="animate-spin" />}
              {mode === 'signin' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
            </button>

            <div className="flex justify-between text-xs text-fog/65">
              {mode === 'signin' ? (
                <button type="button" onClick={() => setMode('reset')} className="hover:text-white underline">
                  Forgot password?
                </button>
              ) : (
                <button type="button" onClick={() => setMode('signin')} className="hover:text-white underline">
                  Back to sign in
                </button>
              )}
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
