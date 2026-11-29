# Digital Heroes

## Supabase migrations

The Supabase CLI is a project development dependency. Install it with the rest of the project using `npm install`.

For the disposable local database, start Docker Desktop, then run:

```powershell
npm run db:reset:local
```

This recreates only the local Supabase database, applies every migration in `supabase/migrations`, and runs `supabase/seed.sql`.

To deploy migrations to a hosted project, authenticate and link this checkout once:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

The link command will ask for the hosted database password. Then preview and apply migrations with:

```powershell
npm run db:push:dry-run
npm run db:push:remote
```

Both hosted push commands explicitly target the remote project. Supabase CLI asks for confirmation before changing the hosted database. For a fresh, disposable project that should also receive demo data, use `npm run db:push:with-seed` instead of the migration-only push. Avoid including seed data on routine pushes because the seed refreshes demo catalog entries.

For the explicitly disposable assessment database, `npm run db:reset:remote` drops its user-created database objects, replays every migration, and runs the configured seed. It is destructive and must only be used against the intended throwaway project. The CLI prints the target and requires interactive confirmation; do not add `--yes` to this script.

See `docs/PHASE_PROGRESS.md` for the current database recovery and verification checklist.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
