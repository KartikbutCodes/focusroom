interface PortfolioSocialLinkProps {
  href: string;
  label: string;
  detail: string;
}

export function PortfolioSocialLink({
  href,
  label,
  detail,
}: PortfolioSocialLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="portfolio-social-link group flex min-w-0 items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 sm:px-5"
    >
      <span className="min-w-0">
        <span className="block type-body ">{label}</span>
        <span className="portfolio-muted mt-0.5 block truncate type-caption">
          {detail}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="portfolio-social-arrow type-subheading transition-transform duration-200"
      >
        ↗
      </span>
    </a>
  );
}
