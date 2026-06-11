"use client";

import { AnimatePresence, motion } from "@ojpp/ui";
import { useEffect, useState } from "react";

import { SiteThemeMenu } from "@/components/site-theme-menu";

interface NavItem {
  href: string;
  label: string;
}

interface DarkNavigationBarProps {
  items: NavItem[];
}

export function DarkNavigationBar({ items }: DarkNavigationBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled
          ? "border-[var(--pv-border-card-hover)] bg-[var(--pv-nav-bg-scrolled)] shadow-lg shadow-black/20 backdrop-blur-xl"
          : "border-[var(--pv-border-card)] bg-[var(--pv-nav-bg)] backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <a href="/" className="text-xl font-bold">
          <span className="text-[var(--pv-accent)]">Pol</span>
          <span className="text-[var(--pv-text-primary)]">Voice</span>
        </a>

        <div className="hidden items-center md:flex">
          <nav aria-label="メインナビゲーション" className="flex items-center gap-8 text-sm">
            {items.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="relative text-[var(--pv-text-secondary)] transition-colors duration-200 hover:text-[var(--pv-accent)] after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-[var(--pv-accent)] after:transition-all after:duration-300 hover:after:w-full"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <SiteThemeMenu />
        </div>

        <button
          type="button"
          className="p-2 text-[var(--pv-text-secondary)] md:hidden"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="メニューを開く"
          aria-expanded={isOpen}
        >
          <svg
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            {isOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.nav
            aria-label="モバイルナビゲーション"
            className="overflow-hidden border-t border-[var(--pv-border-card)] bg-[var(--pv-nav-bg-scrolled)] px-6 py-4 backdrop-blur-xl md:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            {items.map((item, i) => (
              <motion.a
                key={item.href}
                href={item.href}
                className="block py-2.5 text-sm text-[var(--pv-text-secondary)] transition-colors hover:text-[var(--pv-accent)]"
                onClick={() => setIsOpen(false)}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                {item.label}
              </motion.a>
            ))}
            <SiteThemeMenu mobile />
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
