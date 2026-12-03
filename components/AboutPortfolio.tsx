import Link from "next/link";
import { PortfolioReveal } from "@/components/PortfolioReveal";
import { PortfolioSocialLink } from "@/components/PortfolioSocialLink";
import { creatorInfo } from "@/lib/creator";

export function AboutPortfolio() {
  return (
    <div className="portfolio-shell relative isolate flex flex-1 flex-col overflow-hidden">
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6 sm:py-7">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-full text-sm font-semibold tracking-wide focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span
            aria-hidden="true"
            className="portfolio-brand-mark grid h-8 w-8 place-items-center rounded-xl text-sm font-bold"
          >
            F
          </span>
          <span>FocusRoom</span>
        </Link>
        <Link
          href="/"
          className="portfolio-nav-link rounded-full border px-4 py-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-sm"
        >
          Back to the app
        </Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6 sm:pb-24">
        <section
          aria-labelledby="portfolio-title"
          className="grid items-center gap-10 py-10 sm:py-16 lg:min-h-[610px] lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-20"
        >
          <PortfolioReveal className="relative z-10">
            <p className="portfolio-kicker inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]">
              <span aria-hidden="true" className="portfolio-status-dot h-1.5 w-1.5 rounded-full" />
              Learning by building
            </p>
            <h1
              id="portfolio-title"
              className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.03] tracking-[-0.055em] sm:text-6xl lg:text-7xl"
            >
              <span className="portfolio-heading-gradient">{creatorInfo.name}</span>
              <span className="portfolio-title-period">.</span>
            </h1>
            <p className="portfolio-copy mt-5 text-base font-medium sm:text-lg">
              {creatorInfo.role}
            </p>
            <p className="portfolio-muted mt-5 max-w-xl text-sm leading-7 sm:text-base sm:leading-8">
              {creatorInfo.introduction}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={creatorInfo.github.url}
                target="_blank"
                rel="noreferrer noopener"
                className="portfolio-primary-link inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                GitHub <span aria-hidden="true">↗</span>
              </a>
              <a
                href={creatorInfo.linkedin.url}
                target="_blank"
                rel="noreferrer noopener"
                className="portfolio-secondary-link inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                LinkedIn <span aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="portfolio-muted mt-7 text-xs tracking-wide">
              A first-year engineering project, built with curiosity.
            </p>
          </PortfolioReveal>

          <PortfolioReveal delay="long" className="mx-auto w-full max-w-md">
            <div
              aria-hidden="true"
              className="portfolio-visual relative mx-auto grid aspect-square w-full max-w-[390px] place-items-center"
            >
              <div className="portfolio-visual-glow absolute inset-[14%] rounded-full blur-3xl" />
              <div className="portfolio-visual-ring portfolio-visual-ring-outer absolute inset-[5%] rounded-full border" />
              <div className="portfolio-visual-ring portfolio-visual-ring-inner absolute inset-[18%] rounded-full border" />
              <div className="portfolio-visual-center relative grid h-[52%] w-[52%] place-items-center rounded-full border text-center shadow-2xl">
                <div>
                  <span className="portfolio-center-mark mx-auto grid h-14 w-14 place-items-center rounded-2xl text-2xl font-semibold">
                    F
                  </span>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em]">
                    FocusRoom
                  </p>
                  <p className="portfolio-muted mt-1 text-[11px]">
                    find your focus
                  </p>
                </div>
              </div>
              <span className="portfolio-orbit-dot absolute left-[15%] top-[29%] h-2.5 w-2.5 rounded-full" />
              <span className="portfolio-orbit-dot portfolio-orbit-dot-alt absolute bottom-[19%] right-[21%] h-2 w-2 rounded-full" />
              <span className="portfolio-orbit-label absolute right-0 top-[22%] rounded-full border px-3 py-1.5 text-[10px] font-medium">
                focus
              </span>
              <span className="portfolio-orbit-label absolute bottom-[16%] left-[5%] rounded-full border px-3 py-1.5 text-[10px] font-medium">
                reset
              </span>
            </div>
          </PortfolioReveal>
        </section>

        <PortfolioReveal>
          <section
            id="about"
            aria-labelledby="about-title"
            className="portfolio-panel grid gap-8 rounded-[1.75rem] border p-6 sm:p-9 lg:grid-cols-[0.7fr_1.3fr] lg:gap-12 lg:p-12"
          >
            <div>
              <p className="portfolio-kicker text-xs font-semibold uppercase tracking-[0.17em]">
                01 / About me
              </p>
              <h2
                id="about-title"
                className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Building as I learn.
              </h2>
            </div>
            <div className="max-w-2xl">
              <p className="portfolio-copy text-sm leading-7 sm:text-base sm:leading-8">
                {creatorInfo.about}
              </p>
              <p className="portfolio-muted mt-4 text-sm leading-7">
                This portfolio focuses on the work in this repository rather
                than a list of credentials. I’m sharing the project and the
                ideas behind it as they develop.
              </p>
            </div>
          </section>
        </PortfolioReveal>

        <section
          id="focusroom"
          aria-labelledby="focusroom-title"
          className="grid gap-8 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14"
        >
          <PortfolioReveal>
            <p className="portfolio-kicker text-xs font-semibold uppercase tracking-[0.17em]">
              02 / The idea
            </p>
            <h2
              id="focusroom-title"
              className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              A little more focus, all in one place.
            </h2>
            <p className="portfolio-muted mt-5 text-sm leading-7">
              {creatorInfo.focusRoom.why}
            </p>
            <p className="portfolio-copy mt-4 text-sm leading-7">
              {creatorInfo.focusRoom.problem}
            </p>
          </PortfolioReveal>

          <PortfolioReveal delay="short">
            <div className="grid gap-3 sm:grid-cols-2">
              {creatorInfo.focusRoom.features.map((feature, index) => (
                <article
                  key={feature}
                  className="portfolio-feature rounded-2xl border p-5 transition duration-200"
                >
                  <span className="portfolio-feature-index text-xs font-semibold tabular-nums">
                    0{index + 1}
                  </span>
                  <h3 className="mt-5 text-sm font-medium leading-6">
                    {feature}
                  </h3>
                </article>
              ))}
            </div>
            <div className="mt-6">
              <p className="portfolio-muted text-xs font-semibold uppercase tracking-[0.15em]">
                Built with
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {creatorInfo.focusRoom.technologies.map((technology) => (
                  <li
                    key={technology}
                    className="portfolio-tech rounded-full border px-3 py-1.5 text-xs"
                  >
                    {technology}
                  </li>
                ))}
              </ul>
            </div>
          </PortfolioReveal>
        </section>

        <PortfolioReveal>
          <section
            id="work"
            aria-labelledby="work-title"
            className="border-t border-[var(--portfolio-border)] py-16 sm:py-20"
          >
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="portfolio-kicker text-xs font-semibold uppercase tracking-[0.17em]">
                  03 / My work
                </p>
                <h2
                  id="work-title"
                  className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
                >
                  Selected project
                </h2>
              </div>
              <p className="portfolio-muted max-w-sm text-sm leading-6">
                One project for now, with room for what I build next.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {creatorInfo.projects.map((project) => (
                <Link
                  key={project.name}
                  href={project.href}
                  className="portfolio-project group rounded-[1.75rem] border p-6 transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="portfolio-kicker text-[11px] font-semibold uppercase tracking-[0.15em]">
                      {project.kind}
                    </span>
                    <span
                      aria-hidden="true"
                      className="portfolio-project-arrow grid h-10 w-10 shrink-0 place-items-center rounded-full border text-lg transition duration-200"
                    >
                      ↗
                    </span>
                  </div>
                  <h3 className="mt-12 text-2xl font-semibold tracking-tight">
                    {project.name}
                  </h3>
                  <p className="portfolio-muted mt-3 max-w-lg text-sm leading-7">
                    {project.description}
                  </p>
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {project.technologies.map((technology) => (
                      <li
                        key={technology}
                        className="portfolio-tech rounded-full border px-3 py-1.5 text-[11px]"
                      >
                        {technology}
                      </li>
                    ))}
                  </ul>
                  <span className="portfolio-project-cta mt-7 inline-flex items-center gap-2 text-sm font-semibold">
                    Explore FocusRoom <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
              <div className="portfolio-next-project flex min-h-56 items-center justify-center rounded-[1.75rem] border border-dashed p-6 text-center md:p-8">
                <p className="portfolio-muted max-w-xs text-sm leading-6">
                  The next project will find its place here when it’s ready.
                </p>
              </div>
            </div>
          </section>
        </PortfolioReveal>

        <PortfolioReveal delay="short">
          <section
            id="connect"
            aria-labelledby="connect-title"
            className="portfolio-connect-panel relative overflow-hidden rounded-[1.75rem] border p-6 sm:p-9 lg:p-12"
          >
            <div className="portfolio-connect-glow pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full blur-3xl" />
            <div className="relative grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
              <div>
                <p className="portfolio-kicker text-xs font-semibold uppercase tracking-[0.17em]">
                  04 / Connect
                </p>
                <h2
                  id="connect-title"
                  className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl"
                >
                  Let’s stay in touch.
                </h2>
                <p className="portfolio-muted mt-4 max-w-md text-sm leading-7">
                  Find me on GitHub or connect with me on LinkedIn.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <PortfolioSocialLink
                  href={creatorInfo.github.url}
                  label={creatorInfo.github.label}
                  detail={creatorInfo.github.detail}
                />
                <PortfolioSocialLink
                  href={creatorInfo.linkedin.url}
                  label={creatorInfo.linkedin.label}
                  detail={creatorInfo.linkedin.detail}
                />
              </div>
            </div>
          </section>
        </PortfolioReveal>
      </main>
    </div>
  );
}
