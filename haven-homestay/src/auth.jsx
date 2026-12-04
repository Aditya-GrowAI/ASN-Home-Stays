import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (authUser) => {
    if (!supabase || !authUser) {
      setProfile(null)
      return null
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, phone, role')
      .eq('id', authUser.id)
      .maybeSingle()

    if (error) {
      console.error('Failed to load profile:', error.message)
      setProfile(null)
      return null
    }

    if (data) {
      setProfile(data)
      return data
    }

    // Backfill customer profile row if user existed before the DB trigger was installed
    const fallbackRow = {
      id: authUser.id,
      email: authUser.email || '',
      full_name: authUser.user_metadata?.full_name?.trim() || null,
      phone: authUser.user_metadata?.phone?.trim() || null,
      role: 'customer',
    }
    const { data: created, error: insertErr } = await supabase
      .from('profiles')
      .insert(fallbackRow)
      .select('id, email, full_name, phone, role')
      .maybeSingle()

    if (insertErr) {
      console.error('Failed to create fallback profile:', insertErr.message)
      setProfile(null)
      return null
    }
    setProfile(created)
    return created
  }, [])

  useEffect(() => {
    let active = true

    async function init() {
      if (!supabase) {
        if (active) setLoading(false)
        return
      }
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          if (active) {
            setUser(null)
            setProfile(null)
          }
          return
        }
        const { data: { user: verifiedUser }, error } = await supabase.auth.getUser()
        if (error || !verifiedUser) {
          if (active) {
            setUser(null)
            setProfile(null)
          }
          return
        }
        if (active) setUser(verifiedUser)
        await loadProfile(verifiedUser)
      } finally {
        if (active) setLoading(false)
      }
    }

    init()

    if (!supabase) return () => { active = false }

    // IMPORTANT: Never await Supabase DB queries synchronously inside onAuthStateChange
    // to avoid deadlocking GoTrueClient's internal auth lock in supabase-js v2.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (!nextUser) {
        setProfile(null)
        setLoading(false)
        return
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        setTimeout(() => {
          if (active) loadProfile(nextUser)
        }, 0)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    setUser(data.user)
    const prof = await loadProfile(data.user)
    return { user: data.user, profile: prof }
  }

  const signUp = async ({ email, password, fullName, phone }) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        data: {
          full_name: fullName?.trim() || '',
          phone: phone?.trim() || '',
        },
      },
    })
    if (error) throw error
    if (data.user && data.session) {
      setUser(data.user)
      await loadProfile(data.user)
    }
    return data
  }

  const resendConfirmation = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    })
    if (error) throw error
  }

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/booking` : undefined,
    })
    if (error) throw error
  }

  const signInAdmin = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    setUser(data.user)
    const prof = await loadProfile(data.user)
    if (!prof) {
      await supabase.auth.signOut()
      setUser(null)
      setProfile(null)
      throw new Error('Administrator profile not found in public.profiles. Please run the SQL auth fix migration.')
    }
    if (prof.role !== 'admin') {
      await supabase.auth.signOut()
      setUser(null)
      setProfile(null)
      throw new Error('Access denied. This portal is restricted to administrators only.')
    }
    return { user: data.user, profile: prof }
  }

  const signOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setUser(null)
    setProfile(null)
  }

  const value = {
    user,
    profile,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: profile?.role === 'admin',
    signIn,
    signUp,
    resendConfirmation,
    resetPassword,
    signInAdmin,
    signOut,
    refreshProfile: () => loadProfile(user),
  }

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
