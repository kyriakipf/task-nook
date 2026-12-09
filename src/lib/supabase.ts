import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// Only the publishable (anon) key is ever used in the browser. Row Level Security does the protecting.
// CI passes empty strings when a variable is missing, so use || (not ??) to fall back to placeholders.
export const supabase = createClient(url || 'http://localhost', key || 'missing-key')
