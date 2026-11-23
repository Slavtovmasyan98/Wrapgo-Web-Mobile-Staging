import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

console.log('[Supabase] URL configured:', !!supabaseUrl, 'Key configured:', !!supabaseKey);

let supabase;

if (!supabaseUrl || !supabaseKey) {
  console.error('[Supabase] Missing configuration. URL:', !!supabaseUrl, 'Key:', !!supabaseKey);
  // Create a dummy client to prevent crashes - will show error in UI instead
  supabase = createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseKey || 'placeholder-key',
    {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    }
  );
} else {
  supabase = createClient(
    supabaseUrl,
    supabaseKey,
    {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    }
  );
}

export { supabase };