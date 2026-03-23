import { createClient } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  projectId,
  publicAnonKey,
} from '/utils/supabase/info';

/** Placeholder client when env is missing (dev only); blocked in UI via isSupabaseConfigured. */
const supabaseUrl = isSupabaseConfigured
  ? `https://${projectId}.supabase.co`
  : 'https://placeholder.supabase.co';
const supabaseKey = isSupabaseConfigured
  ? publicAnonKey
  : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.';

export const supabase = createClient(supabaseUrl, supabaseKey);
