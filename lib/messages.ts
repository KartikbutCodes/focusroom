import type { FocusTone } from "./types";

export type DistractionLevel = 1 | 2 | 3;

export const DISTRACTION_MESSAGES: Record<
  FocusTone,
  Record<DistractionLevel, readonly string[]>
> = {
  gentle: {
    1: [
      "Welcome back. That's distraction {count}; you were away {time}. Take a breath and ease back in.",
      "Good to have you back. {count} distraction so far, {time} away. One moment at a time.",
      "Welcome back. You spent {time} away ({count} distraction). Ready when you are.",
    ],
    2: [
      "That's {count} distractions and {time} away. Let's gently bring your attention back.",
      "{count} distractions so far, with {time} away. Take a breath and choose your next small step.",
      "Welcome back. The detours add up to {time} across {count} distractions; you can begin again now.",
    ],
    3: [
      "{count} distractions and {time} away. No judgment—let's make this next stretch yours.",
      "The detours have taken {time} over {count} distractions. Be kind to yourself and return to one task.",
      "Welcome back. That's {count} distractions and {time} away; a fresh moment of focus starts here.",
    ],
  },
  strict: {
    1: [
      "Distraction {count}: {time} away. Return to the task now.",
      "{count} distraction recorded; {time} lost. Refocus and continue.",
      "You were away {time}. That's distraction {count}; resume the task.",
    ],
    2: [
      "{count} distractions, {time} lost. Refocus and stay with the task.",
      "Distraction {count}: {time} away in total. Close the detour and continue working.",
      "{count} distractions have cost {time}. Put your attention back on the task.",
    ],
    3: [
      "{count} distractions and {time} lost. Stop the interruptions and return to work.",
      "The total is {count} distractions and {time} away. End the detours; continue the session.",
      "{count} distractions. {time} lost. Refocus now and keep the next stretch uninterrupted.",
    ],
  },
  savage: {
    1: [
      "Distraction #{count}: {time} away. The tab-hopping made a cameo; back to the task?",
      "{count} distraction and {time} away. That detour got its screen time—let's get back to work.",
      "Welcome back. {time} away for distraction #{count}; the side quest can wait.",
    ],
    2: [
      "{count} distractions and {time} wasted. This session has more plot twists than progress—back to it?",
      "That's {count} distractions and {time} away. The detours are getting a little too much screen time.",
      "{time} lost across {count} distractions. The side quests are multiplying; return to the main quest.",
    ],
    3: [
      "{count} distractions, {time} wasted. The detours are winning this round—close the side quests.",
      "The tab-hopping sequel is up to {count} distractions and {time} lost. Time to cancel that series.",
      "{count} distractions and {time} away. Those detours have had their fun; back to the actual task.",
    ],
  },
};
