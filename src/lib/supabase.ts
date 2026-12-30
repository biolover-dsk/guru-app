import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Supabase client, or null when keys are not configured yet.
 * The app must still run (local-only mode) without Supabase keys,
 * so every feature should check `isSupabaseConfigured` first.
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null

if (!isSupabaseConfigured) {
  console.warn(
    '[GURU] Supabase keys missing. Copy .env.example to .env and add ' +
      'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable login/cloud save.',
  )
}
