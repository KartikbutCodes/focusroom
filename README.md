This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Supabase setup

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
To enable accounts, study groups, and shared distraction stats, apply the
following migrations in order in your Supabase SQL Editor:
- [`supabase/migrations/20261202163000_groups.sql`](./supabase/migrations/20261202163000_groups.sql)
- [`supabase/migrations/20261203182100_guest_accounts.sql`](./supabase/migrations/20261203182100_guest_accounts.sql)
- [`supabase/migrations/20261203191700_group_distraction_stats.sql`](./supabase/migrations/20261203191700_group_distraction_stats.sql)
Enable anonymous sign-ins in Supabase Auth settings to allow guest accounts.
Guests can join groups but
cannot create them. Distraction counts and time-away summaries are shared with
all members of a group.
Without Supabase configuration and these migrations, the solo timer remains
available but account and group features are disabled.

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

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to self-host Fraunces for display text, Hanken Grotesk for body and interface text, and Caveat for small handwritten accents.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel App website

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
