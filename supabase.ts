import { createClient } from '@supabase/supabase-js';

// Robust environment variable access that won't crash even if import.meta.env is somehow missing
const getEnv = (key: string) => {
    try {
        // @ts-ignore
        return import.meta.env?.[key] || '';
    } catch (e) {
        return '';
    }
};

const supabaseUrl = getEnv('VITE_SUPABASE_URL') || getEnv('REACT_APP_SUPABASE_URL');
const supabaseKey = getEnv('VITE_SUPABASE_ANON_KEY') || getEnv('REACT_APP_SUPABASE_ANON_KEY');

export const supabase = (supabaseUrl && supabaseKey) 
  ? createClient(supabaseUrl, supabaseKey) 
  : null;