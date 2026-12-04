import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// NEXT_PUBLIC_ lets the env vars added by Vercel's Supabase integration reach the browser.
export default defineConfig({ plugins: [react()], envPrefix: ['VITE_', 'NEXT_PUBLIC_'] });
