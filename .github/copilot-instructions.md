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
- Typography is a project-wide contract: keep Fraunces for display headings and Hanken Grotesk for body/UI text; use the existing typography tokens in `app/globals.css`.
- Do not add, remove, or change font imports, font-family tokens, or component-level font overrides during unrelated work. If a typography change is explicitly requested, update the shared tokens and verify the affected pages instead of introducing per-component font values.
- Do not add Tailwind font-family utilities, inline font styles, external font links, or extra fallback families; use the `next/font` variables only.