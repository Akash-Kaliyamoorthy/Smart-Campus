# Smart Campus
1. Supabase: new project -> SQL Editor -> run `supabase/migrations/001_smart_campus.sql`. Storage: bucket `student-photos` (public).
2. Auth -> Providers -> Email: disable "Confirm email" is NOT needed (seed confirms users).
3. Local: `cp .env.example .env` (URL + anon key), `npm install`, `npm run dev`.
4. Accounts + demo data: `cp .env.seed.example .env.seed`, fill service-role key + passwords, `npm run seed`. Never commit/deploy `.env.seed`.
5. Vercel: push to GitHub -> Import -> add env vars VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY -> Deploy. HTTPS is required for phone camera.
