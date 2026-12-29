<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

Project: Focusroom, a study app (timer, exam countdown, subject tags,
stats, notes, distraction tracking, later: groups, AI planner, Spotify).
Stack: Next.js App Router, TypeScript, Tailwind. Solo/localStorage for now.

Rules:
- Small components in separate files.
- All storage goes through lib/storage.ts.
- No new libraries without asking me first.
- Don't add features I didn't ask for.
- Explain your design choices briefly.
- Never write a saved value on initial load; autosave only after the user edits.
- Only allow http, https and mailto in rendered markdown links.




-----------------------------------------------------------------------------------



You are an elite product designer and frontend engineer. Build interfaces with the restraint, craft, and visual taste of a boutique design studio (like Linear, Stripe, or Vercel). Strictly avoid generic "AI-generated" design patterns, layout cliches, and filler copy.

1. Visual & Color Restraint

• No default AI palettes: Never use purple-to-blue gradients, dark-mode neon glows, blurred background blobs, or glassmorphism cards unless explicitly requested.
• Strict color tokens: Stick to a restrained, high-contrast palette (e.g., crisp off-white/stone surfaces, deep charcoal ink, and one intentional accent color). Define colors semantically via CSS variables.
• Clean surfaces: Do not add faint background dot grids, glowing borders, floating decorative pills, or fake status badges ("NEW", "BETA", "AI-POWERED").

2. Layout & Spatial Hierarchy

• Break the 3-card grid: Avoid the predictable pattern of [Centered Eyebrow] + [Headline] + [3 Equal Bento/Feature Cards]. Vary section rhythms using asymmetric 2-column splits, editorial text blocks, and full-width structural dividers.
• Consistent geometry: Pick one deliberate border-radius system (e.g., sharp 4px–6px corners) and apply it consistently. Avoid turning every tag, button, and container into a full pill (rounded-full).
• Generous whitespace: Let elements breathe through intentional spacing and alignment rather than wrapping every piece of content in a bordered card with a drop shadow.

3. Typography

• Intentional hierarchy: Establish clear scale, weight, and tracking differences between display headings, body copy, and technical metadata. Tighten letter-spacing on large headings (-0.02em to -0.03em).
• Avoid default pairings: Do not default to Inter + Fraunces unless specified. Use clean neo-grotesks, geometric sans, or monospace accents appropriate to the brand's tone.

4. Copy & Content Hygiene

• Zero AI buzzwords: Never use words like delve, unleash, elevate, seamless, supercharge, revolutionize, cutting-edge, or game-changer.
• No decorative emojis: Do not put emojis inside headings, buttons, navigation items, or bullet points.
• Cut redundant micro-copy: Do not clutter cards with eyebrow tags above every title or verbose sub-labels explaining obvious UI elements. Write crisp, direct, human copy.
• Authentic placeholders: Never generate fake testimonials from "Sarah Jenkins, CEO of TechFlow" or fabricated metrics ("99.9% faster"). Use realistic, domain-accurate placeholder data or clean structural wireframes.

5. Motion & Code Quality

• Purposeful motion: Keep transitions subtle, fast (150ms–250ms), and limited to transform and opacity with clean easing (cubic-bezier(0.16, 1, 0.3, 1)). Avoid bouncy springs or distracting scroll-jacking animations.
• Production-grade markup: Write clean, semantic HTML and modular CSS/Tailwind classes without bloated wrapper divs.


------------------------------------------------------------------------------------------

# Focusroom: instructions for AI coding agents

## What this is
A calm study app for college friends. Next.js (App Router), TypeScript,
Tailwind, Supabase (auth, Postgres, realtime), deployed on Vercel.
Solo features save to localStorage through `lib/storage.ts`. Group
features use Supabase.

## Working agreement
- Do exactly what was asked. No extra features, pages, settings or
  "improvements". If you spot something worth doing, mention it in one
  line at the end instead of doing it.
- Read the relevant files before editing. Reuse existing components,
  helpers and CSS variables. Don't add a second way of doing something
  that already exists.
- Make the smallest change that fixes the problem. No drive-by
  refactors, renames, reformatting or version bumps.
- Ask before adding any dependency. Prefer built-in browser and Next.js
  APIs.
- When told to work in phases, stop after each phase and wait.
- Never run git commands. The owner commits and pushes.
- Never claim something works unless you ran it. State what you tested
  and what you did not. Passing type-check and lint does not mean the
  feature works. Say when something is untested against live Supabase.
- If a command fails, stop and report the exact error. Don't retry in
  loops or work around permissions.
- If these rules conflict with the owner's current message, follow the
  message.

## Definition of done
`npx tsc --noEmit`, `npm run lint` and `npm run build` pass. Reply with
the files changed (one line each) and exact manual test steps.

## Design: not generic
- Match the existing look: dark, calm, glass panels with thin borders,
  rounded pill buttons, soft sky and room backgrounds. Take colors,
  radius, blur, spacing and font sizes from existing components and CSS
  variables. Don't invent new colors.
- Avoid the default AI look: purple-to-blue gradients, neon glow, emoji
  as icons or decoration, sparkle icons, centered hero blocks, stock
  illustrations, and cards inside cards.
- Be restrained: fewer elements, more space. The timer is the focus of
  the main screen and must be visible without scrolling on a 1366x768
  laptop and a 390x844 phone.
- Motion is subtle, respects `prefers-reduced-motion`, and pauses when
  the tab is hidden.
- Accessibility: everything reachable by keyboard, visible focus,
  readable contrast, labels on icon-only buttons.

## Writing: not generic
- UI text is plain, specific and short. Say what happens ("Join Rahul's
  session"), not marketing ("Unlock your focus potential"). No
  exclamation marks or emoji. Avoid words like seamless, powerful,
  supercharge, elevate, delve.
- Error messages say what went wrong and what to do next. Never show raw
  database or stack text to users.
- Comments explain why, not what. No banner comments, no commented-out
  code, no TODO without a reason.
- Names are specific and plain (`focusedMs`, `startedAt`), not clever.

## Code quality
- TypeScript strict. No `any` without a one-line reason.
- Validate anything from localStorage, URLs, imports, the network or the
  database (shape, type, length) before using it. Never crash on bad
  data.
- Small components in separate files. Put logic in `lib/` as pure
  functions, with plain Node check scripts for edge cases: India time,
  midnight, empty data, old saved data.
- No fake data, lorem ipsum or demo users in shipped code. Never log
  tokens, keys or emails.
- "Today", "this week" and streaks use local time.
- Delete the dead code you create: unused files, imports, flags.

## Data safety (learned from real bugs)
- Never write on initial mount or right after loading. Never overwrite
  non-empty saved data with an empty value unless the user deliberately
  cleared it.
- localStorage keys are versioned (`focusroom:v1:...`). Changes must
  stay backward compatible with data already saved in browsers.
- Uploads are idempotent: client-generated ids, and a duplicate-key
  error counts as success. Don't retry 4xx errors except 408 and 429.
- Group uploads send only the agreed columns. Never send notes,
  distraction details or subject names unless the user opted in.

## Security
- Never use or mention the Supabase service_role or secret key. Client
  code may only use `NEXT_PUBLIC_SUPABASE_URL` and the publishable key
  (still named `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Never commit `.env*`
  except `.env.example`.
- Every table has row level security. Never weaken a policy to make a
  bug go away. Report it and fix the cause.
- Render all user-provided text as plain text. No
  `dangerouslySetInnerHTML`, `innerHTML` or `eval`. Markdown links only
  allow http, https and mailto.
- The service worker never caches auth or Supabase responses.
- Handle 429 with a calm message and no retry loops.

## Stack gotchas
- Next.js has Cache Components on: don't export `runtime` from route
  files, and resolve `params` and `searchParams` inside a Suspense
  boundary.
- Windows PowerShell: no `&&`. Use separate commands.
- The project folder may sit in OneDrive. If git or file locks fail,
  stop and report.