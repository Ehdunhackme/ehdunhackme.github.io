"use client";

import { useEffect, useRef, useState } from "react";

type Section = { id: string; label: string };

export function ArticleContents() {
  const aside = useRef<HTMLElement>(null);
  const mobile = useRef<HTMLDetailsElement>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [active, setActive] = useState("");

  useEffect(() => {
    const article = aside.current?.parentElement?.querySelector("article");
    if (!article) return;
    const headings = Array.from(
      article.querySelectorAll<HTMLElement>("h1, h2"),
    ).filter((heading) => !heading.closest("details, [role=dialog]"));
    const items = headings.map((heading, index) => {
      if (!heading.id) {
        const slug = (heading.textContent ?? "section")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        heading.id = `article-${index}-${slug}`;
      }
      heading.tabIndex = -1;
      return {
        id: heading.id,
        label:
          heading.tagName === "H1"
            ? "Introduction"
            : (heading.textContent ?? ""),
      };
    });
    setSections(items);
    let frame = 0;
    const update = () => {
      frame = 0;
      let selected = items[0]?.id ?? "";
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > 140) break;
        selected = heading.id;
      }
      setActive(selected);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(article);
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const links = (
    <nav aria-label="Article contents">
      <ol>
        {sections.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => {
                if (mobile.current) mobile.current.open = false;
                requestAnimationFrame(() =>
                  document.getElementById(id)?.focus({ preventScroll: true }),
                );
              }}
            >
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );

  return (
    <aside ref={aside} className="article-contents">
      <div className="article-contents-desktop">
        <p>Contents</p>
        {links}
      </div>
      <details className="article-contents-mobile" ref={mobile}>
        <summary>
          Contents
          <svg
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path d="m4 6 4 4 4-4" />
          </svg>
        </summary>
        {links}
      </details>
    </aside>
  );
}
