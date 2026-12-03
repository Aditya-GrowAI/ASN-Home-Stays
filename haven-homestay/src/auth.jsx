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
    setProfile(data)
    return data
  }, [])

  const syncSession = useCallback(async () => {
    if (!supabase) {
      setLoading(false)
      return
    }
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        setUser(null)
        setProfile(null)
        return
      }
      const { data: { user: verifiedUser }, error } = await supabase.auth.getUser()
      if (error || !verifiedUser) {
        setUser(null)
        setProfile(null)
        return
      }
      setUser(verifiedUser)
      await loadProfile(verifiedUser)
    } finally {
      setLoading(false)
    }
  }, [loadProfile])

  useEffect(() => {
    syncSession()
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (nextUser) {
        loadProfile(nextUser)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [loadProfile, syncSession])

  const signIn = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
    const prof = await loadProfile(data.user)
    return { user: data.user, profile: prof }
  }

  const signUp = async ({ email, password, fullName, phone }) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName?.trim() || '',
          phone: phone?.trim() || '',
        },
      },
    })
    if (error) throw error
    if (data.user && data.session) {
      await loadProfile(data.user)
    }
    return data
  }

  const signInAdmin = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
    const prof = await loadProfile(data.user)
    if (prof?.role !== 'admin') {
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
    signInAdmin,
    signOut,
    refreshProfile: () => loadProfile(user),
  }

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
