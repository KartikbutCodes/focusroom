"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface PortfolioRevealProps {
  children: ReactNode;
  className?: string;
  delay?: "short" | "long";
}

export function PortfolioReveal({
  children,
  className = "",
  delay,
}: PortfolioRevealProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const element = elementRef.current;
    if (!element || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const delayClass =
    delay === "short"
      ? "portfolio-reveal-delay-short"
      : delay === "long"
        ? "portfolio-reveal-delay-long"
        : "";

  return (
    <div
      ref={elementRef}
      className={`${className} ${
        entered ? `portfolio-reveal-enter ${delayClass}` : ""
      }`}
    >
      {children}
    </div>
  );
}
