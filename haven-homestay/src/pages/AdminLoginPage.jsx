import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck, Loader2, AlertCircle, Lock } from 'lucide-react'
import { useAuth } from '../auth'

export default function AdminLoginPage() {
  const { isAdmin, loading, signInAdmin } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && isAdmin) {
      navigate('/admin', { replace: true })
    }
  }, [loading, isAdmin, navigate])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signInAdmin(email, password)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto flex min-h-[82vh] max-w-md items-center px-5 pt-28 pb-20">
      <div className="glass w-full rounded-3xl bg-pine/60 p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <img src="/images/ASNLogo.jpeg" alt="ASN Home Stay" className="mx-auto h-14 w-14 rounded-2xl bg-white p-1 object-cover shadow-md" />
          <p className="text-xs uppercase tracking-wider text-amber pt-1">ASN Home Stay</p>
          <h1 className="font-display text-3xl text-white">Host Admin Portal</h1>
          <p className="text-xs text-fog/65">
            Authorized administrator sign-in only. Public registration is disabled.
          </p>
        </div>

        {error && (
          <p className="flex items-start gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-fog/75">Admin Email</label>
            <input
              className="field"
              type="email"
              required
              autoFocus
              placeholder="admin@asnhomestay.example"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-fog/75">Password</label>
            <input
              className="field"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button disabled={busy} className="btn btn-amber w-full disabled:opacity-50">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
            {busy ? 'Verifying…' : 'Sign in to Dashboard'}
          </button>
        </form>

        <div className="border-t border-white/10 pt-4 text-center">
          <Link to="/" className="text-xs text-fog/65 hover:text-white underline">
            Return to ASN Home Stay website
          </Link>
        </div>
      </div>
    </section>
  )
}
