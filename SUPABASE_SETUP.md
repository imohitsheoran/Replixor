# REPLIXOR Supabase setup

The frontend is hosted on GitHub Pages. Supabase provides cloud authentication and private PostgreSQL records.

## 1. Create a Supabase project

1. Open https://supabase.com/dashboard and create a project.
2. Choose the Free plan.
3. In Project Settings -> API, copy the Project URL and the publishable key (or legacy anon public key).
4. Never copy the `service_role` key or database password into this repository or browser code.

## 2. Create the database tables and security policies

1. Open Supabase -> SQL Editor -> New query.
2. Copy all contents of `supabase/schema.sql`.
3. Run the SQL.
4. Confirm `profiles` and `environment_manifests` exist and RLS is enabled.

The trigger creates a profile and starter environment manifest when a Supabase Auth user is created. RLS limits each authenticated user to their own records.

## 3. Configure the GitHub Pages frontend

1. Open `supabase-config.js` in this repository.
2. Replace `YOUR_SUPABASE_PROJECT_URL` with the Project URL.
3. Replace `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with the publishable key (or anon public key).
4. Commit the file. These two values are intended for browser use; the service-role key is not.

## 4. Configure email authentication

In Supabase -> Authentication -> URL Configuration:
- Site URL: `https://imohitsheoran.github.io/Replixor/`
- Add the same URL to Redirect URLs.

For local testing, add your local development URL as an additional redirect URL. Keep email confirmation enabled for real users.

## 5. Test

1. Open https://imohitsheoran.github.io/Replixor/
2. Choose Create workspace and register with an email you can access.
3. Verify the email if confirmation is enabled.
4. Sign in. The workspace reads the profile and environment manifest from Supabase.

## Current scope

- Supabase Auth: email/password registration, sign-in, sign-out, password reset.
- PostgreSQL: user profile and starter environment manifest.
- RLS: users can only read/update their own rows.
- No service-role secret in frontend.
- GitHub Pages hosts static frontend only; it is not the private database.
