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