import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export async function getSignedScreenshotUrl(path) {
  if (!supabase || !path || path === 'admin-recorded') return null
  const { data, error } = await supabase.storage
    .from('payment-screenshots')
    .createSignedUrl(path, 300)
  if (error) throw error
  return data?.signedUrl ?? null
}
