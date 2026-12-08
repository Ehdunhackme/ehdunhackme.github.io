"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AmbientNetwork } from "./ambient-network";
import {
  ContactLanguageProvider,
  ContactLanguageSwitch,
} from "./contact-language";

const links = [
  ["/", "Home"],
  ["/about/", "More about me"],
  ["/projects/", "Projects"],
  ["/writings/", "Writings"],
] as const;
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [motionPaused, setMotionPaused] = useState(false);
  useEffect(() => {
    try {
      setMotionPaused(localStorage.getItem("background-motion") === "paused");
    } catch {}
  }, []);
  const toggleMotion = () => {
    const next = !motionPaused;
    setMotionPaused(next);
    try {
      localStorage.setItem("background-motion", next ? "paused" : "playing");
    } catch {}
  };
  const isDemo = pathname.startsWith("/projects/chert");
  const home = pathname === "/";
  const about = pathname.startsWith("/about");
  const article =
    pathname.startsWith("/writings/") && pathname !== "/writings/";
  const showNetwork = !isDemo;
  const classes = isDemo
    ? "demo-shell"
    : `site-shell ${home || about || article ? "home-style page-layout" : "standard-style directory-layout"} ${home ? "home-page" : ""} ${about ? "about-route" : ""} ${pathname.startsWith("/writings") ? "writing-route" : ""} ${pathname.startsWith("/projects") || pathname.startsWith("/writings") ? "card-subpage" : ""}`;
  return (
    <ContactLanguageProvider>
      <div className={classes}>
        {showNetwork && (
          <AmbientNetwork paused={motionPaused} route={pathname} />
        )}
        {!isDemo && (
          <header className="site-header">
            <nav className="main-nav" aria-label="Main navigation">
              {links.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={
                    (href === "/" ? home : pathname.startsWith(href))
                      ? "page"
                      : undefined
                  }
                >
                  {label}
                </Link>
              ))}
            </nav>
            {showNetwork && (
              <button
                className="background-motion-toggle"
                onClick={toggleMotion}
                aria-label={
                  motionPaused
                    ? "Play background motion"
                    : "Pause background motion"
                }
                title={
                  motionPaused
                    ? "Play background motion"
                    : "Pause background motion"
                }
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                >
                  {motionPaused ? (
                    <path d="m4 2 7 5-7 5Z" />
                  ) : (
                    <path d="M4 2v10M10 2v10" />
                  )}
                </svg>
              </button>
            )}
            {pathname.startsWith("/contact") && (
              <div className="header-actions">
                <ContactLanguageSwitch />
              </div>
            )}
          </header>
        )}
        <div className="route-content" key={pathname}>
          {children}
        </div>
        {!isDemo && <div className="network-tail" aria-hidden="true" />}
      </div>
    </ContactLanguageProvider>
  );
}
