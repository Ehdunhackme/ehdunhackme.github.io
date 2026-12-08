"use client";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

type Photo = { src: string; full: string; alt: string };
export function Gallery({ label, items }: { label: string; items: Photo[] }) {
  const track = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [loop, setLoop] = useState(false);
  const [playing, setPlaying] = useState(true);
  const autoplay = useRef(true);
  const targetIndex = useRef<number | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const trackId = useId();
  const pausedUntil = useRef(0);
  const hovered = useRef(false);
  const photoOpen = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const savedScroll = useRef(0);
  const savedBody = useRef("");
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = track.current!;
    const media = matchMedia("(max-width:600px)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let canLoop = items.length > (media.matches ? 2 : 5);
    let frame = 0,
      last = 0,
      visible = false,
      position = el.scrollLeft;
    const tick = (time: number) => {
      frame = 0;
      const elapsed = last ? Math.min(time - last, 50) : 0;
      last = time;
      if (
        visible &&
        !document.hidden &&
        !el.closest("[hidden]") &&
        autoplay.current &&
        !hovered.current &&
        !photoOpen.current &&
        !el.matches(":focus-within") &&
        !reduced.matches &&
        time > pausedUntil.current
      ) {
        const clone = el.children[items.length] as HTMLElement | undefined;
        const first = el.children[0] as HTMLElement | undefined;
        const width = clone && first ? clone.offsetLeft - first.offsetLeft : 0;
        if (width > 0) {
          el.classList.add("is-auto-scrolling");
          position = (position + (26 * elapsed) / 1000) % width;
          el.scrollLeft = position;
        }
      } else {
        position = el.scrollLeft;
        el.classList.remove("is-auto-scrolling");
      }
      schedule();
    };
    const schedule = () => {
      if (
        visible &&
        canLoop &&
        autoplay.current &&
        !document.hidden &&
        !reduced.matches
      ) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = last = 0;
      }
    };
    const resize = () => {
      canLoop = items.length > (media.matches ? 2 : 5);
      setLoop(canLoop);
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    observer.observe(el);
    resize();
    media.addEventListener("change", resize);
    reduced.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      el.classList.remove("is-auto-scrolling");
      observer.disconnect();
      media.removeEventListener("change", resize);
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [items.length, playing]);
  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(settleTimer.current);
      if (photoOpen.current) {
        document.body.style.cssText = savedBody.current;
        window.scrollTo({ top: savedScroll.current, behavior: "instant" });
      }
    },
    [],
  );
  function playback(enabled: boolean) {
    autoplay.current = enabled;
    setPlaying(enabled);
  }
  function pauseForInteraction() {
    playback(false);
    targetIndex.current = null;
    clearTimeout(settleTimer.current);
  }
  function move(direction: number) {
    const el = track.current!;
    playback(false);
    pausedUntil.current = performance.now() + 1800;
    el.classList.remove("is-auto-scrolling");
    const next =
      ((targetIndex.current ?? index) + direction + items.length) %
      items.length;
    targetIndex.current = next;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      targetIndex.current = null;
    }, 600);
    const target = el.children[next] as HTMLElement;
    const first = el.children[0] as HTMLElement;
    el.scrollTo({
      left: target.offsetLeft - first.offsetLeft,
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
        ? "instant"
        : "smooth",
    });
    setIndex(next);
  }
  function open(item: Photo, event: React.MouseEvent<HTMLButtonElement>) {
    pausedUntil.current = Infinity;
    photoOpen.current = true;
    opener.current = event.currentTarget;
    setPhoto(item);
    clearTimeout(closeTimer.current);
    savedScroll.current = window.scrollY;
    savedBody.current = document.body.style.cssText;
    const width = document.documentElement.clientWidth;
    Object.assign(document.body.style, {
      position: "fixed",
      top: `-${savedScroll.current}px`,
      left: "0",
      width: `${width}px`,
    });
    dialog.current!.showModal();
    requestAnimationFrame(() => dialog.current?.classList.add("is-open"));
  }
  function close() {
    if (!photoOpen.current) return;
    dialog.current?.classList.remove("is-open");
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(
      () => {
        dialog.current?.close();
        setPhoto(null);
        photoOpen.current = false;
        document.body.style.cssText = savedBody.current;
        window.scrollTo({ top: savedScroll.current, behavior: "instant" });
        opener.current?.focus({ preventScroll: true });
        pausedUntil.current = performance.now() + 1800;
      },
      matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 220,
    );
  }
  const photos = loop ? [...items, ...items] : items;
  return (
    <div
      className="timeline-gallery"
      onPointerEnter={() => {
        hovered.current = true;
      }}
      onPointerLeave={() => {
        hovered.current = false;
      }}
    >
      <div
        ref={track}
        id={trackId}
        className="timeline-gallery-track"
        tabIndex={0}
        aria-label={label}
        onPointerDown={() => {
          pauseForInteraction();
          pausedUntil.current = performance.now() + 3000;
        }}
        onWheel={() => {
          pauseForInteraction();
          pausedUntil.current = performance.now() + 1800;
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
        onScroll={() => {
          const el = track.current!;
          const a = el.children[0] as HTMLElement;
          const b = el.children[1] as HTMLElement;
          if (a && b) {
            const step = b.offsetLeft - a.offsetLeft;
            if (step && targetIndex.current === null)
              setIndex(Math.round(el.scrollLeft / step) % items.length);
          }
        }}
      >
        {photos.map((item, i) => (
          <button
            key={`${item.src}-${i}`}
            className="timeline-gallery-item"
            type="button"
            tabIndex={i >= items.length ? -1 : 0}
            aria-hidden={i >= items.length ? true : undefined}
            data-gallery-clone={i >= items.length ? "true" : undefined}
            onClick={(event) => open(item, event)}
          >
            <Image
              src={item.src}
              alt={item.alt}
              width={320}
              height={240}
              sizes="(max-width:600px) 150px, 140px"
            />
          </button>
        ))}
      </div>
      <div
        className="timeline-gallery-controls"
        role="group"
        aria-label={`${label} controls`}
      >
        {loop && (
          <button
            className="timeline-gallery-playback"
            type="button"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            aria-controls={trackId}
            onClick={() => playback(!playing)}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              {playing ? (
                <path d="M4 3h2v10H4zm6 0h2v10h-2z" />
              ) : (
                <path d="M5 2.5 13 8l-8 5.5z" />
              )}
            </svg>
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <div className="timeline-gallery-navigation">
          <button
            className="timeline-gallery-control"
            type="button"
            aria-label="Previous image"
            aria-controls={trackId}
            onClick={() => move(-1)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m11 5-5 5 5 5M6 10h10" />
            </svg>
          </button>
          <span className="timeline-gallery-position" aria-live="off">
            {index + 1} / {items.length}
          </span>
          <button
            className="timeline-gallery-control"
            type="button"
            aria-label="Next image"
            aria-controls={trackId}
            onClick={() => move(1)}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 5 5 5-5 5M4 10h10" />
            </svg>
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        className="gallery-lightbox"
        aria-label={photo?.alt || "Photo preview"}
        onCancel={(event) => {
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.stopPropagation();
        }}
      >
        <button
          className="lightbox-close"
          type="button"
          aria-label="Close image"
          onClick={close}
        >
          ×
        </button>
        <div className="gallery-lightbox-image">
          {photo && <img src={photo.full} alt={photo.alt} />}
        </div>
      </dialog>
    </div>
  );
}
