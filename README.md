# CEYLON LEGACY POS — Phase 2

## Included
- Supabase JS v2 client, email/password sign-up and sign-in
- Per-user cloud snapshot in `public.pos_state`
- Same-account access from multiple devices
- Browser-local POS data remains usable offline; online changes queue for cloud upload
- Cloud state loads on sign-in and reconnect
- Supabase setup SQL, backup/restore and PWA shell cache

## Setup
1. Create a Supabase project.
2. Run `supabase_setup.sql` in Supabase Dashboard → SQL Editor.
3. Copy Project URL and anon/publishable key from Project Settings → API.
4. Host this folder on HTTPS (or localhost during development).
5. In POS → Settings & Backup, enter URL, anon/publishable key, email and password.
6. Save cloud settings, create account or sign in. Use the same account on each device.
7. If email confirmation is enabled, confirm your email before signing in.

## Important limitations
This is a Phase 2 prototype, not production-ready multi-user accounting software.
- One authenticated owner account is shared across devices; no separate cashier roles yet.
- Cloud data is stored as one JSON snapshot per user. Simultaneous edits on multiple devices can overwrite each other (last-write-wins). Avoid concurrent editing until normalized transactional sync is built.
- Offline changes remain local until connectivity returns. The app shell and Supabase library must have been loaded online at least once.
- Browser local storage is not encrypted and can be cleared. Keep regular JSON backups.
- Production phase should use normalized products, sales, sale_items, customers and expenses tables, server-side atomic checkout, audit logs, conflict-safe sync, and role-based access.
- Never expose the Supabase service_role key in frontend code. Use only the anon/publishable key.
