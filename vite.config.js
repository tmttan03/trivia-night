import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Supabase keys can come from:
//  • VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (manual, .env.local)
//  • Vercel's Supabase integration: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEY
// Only the URL and the public anon/publishable key are passed to the browser. Server-only secrets
// (service role key, Postgres password, JWT secret) are never exposed.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '';
  const key = env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || '';
  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key),
    },
  };
});
