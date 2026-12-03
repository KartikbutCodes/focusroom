export const creatorInfo = {
  name: "Kartik Pratyush",
  role: "Software Developer / Engineering Student",
  copyrightYear: 2026,
  introduction:
    "I’m an engineering student who enjoys learning by building useful software. FocusRoom is my personal project from my first-year engineering journey.",
  about:
    "FocusRoom is my personal engineering project, developed as part of my first-year engineering journey. I’m learning by building it end to end and iterating on tools that make focused study easier to organize.",
  github: {
    label: "GitHub",
    url: "https://github.com/KartikbutCodes",
    detail: "@KartikbutCodes",
  },
  linkedin: {
    label: "LinkedIn",
    url: "https://www.linkedin.com/in/kartik-pratyush-01226643a/",
    detail: "Connect with me",
  },
  focusRoom: {
    name: "FocusRoom",
    description:
      "A personal study space for focused sessions, study planning, and shared progress.",
    why:
      "I created FocusRoom to bring a few useful study habits together: set a focus session, keep track of subjects and exams, and stay accountable with a group.",
    problem:
      "Study tools can feel scattered. FocusRoom brings the timer, study notes, progress, and group sessions into one calm place.",
    features: [
      "Focus timer and exam countdown",
      "Subject tracking and study statistics",
      "Notes and distraction tracking",
      "Study groups with shared progress",
    ],
    technologies: [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS",
      "Supabase",
      "PostgreSQL",
    ],
  },
  projects: [
    {
      name: "FocusRoom",
      kind: "Personal engineering project",
      description:
        "A calm study app for focused sessions, personal progress, and studying together.",
      href: "/",
      technologies: ["Next.js", "TypeScript", "Supabase"],
    },
  ],
} as const;
