import Link from "next/link";

export default function NotFound() {
  return (
    <main className="app-page-main mx-auto flex min-h-[65dvh] w-full max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="type-eyebrow text-emerald-200/75">404</p>
      <h1 className="mt-4 type-display text-white">
        This page could not be <em className="accent-italic">found</em>.
      </h1>
      <p className="mt-4 type-body text-slate-400">
        The page you’re looking for doesn’t exist.
      </p>
      <Link
        href="/"
        className="app-primary-button mt-8 inline-flex min-h-11 items-center justify-center rounded-full px-5 py-3"
      >
        Back to Focusroom
      </Link>
    </main>
  );
}
