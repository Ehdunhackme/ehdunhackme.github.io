"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import "../../public/assets/writings/arcbench/player.css";
import styles from "./arcbench.module.css";

export function ArticleFilm({
  file,
  title,
  labels,
  task,
  aspectRatio,
  sound = false,
}: {
  file: string;
  title: string;
  labels?: readonly string[];
  task?: string;
  aspectRatio?: number;
  sound?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const wantsPlay = useRef(true);
  const resume = useRef<number | null>(null);
  // A paused decoder can settle on a nearby presentation time after a seek.
  // Keep the requested time on the controls until playback resumes.
  const pausedSeek = useRef<number | null>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    const media = video.current;
    if (!media) return;
    // A cached MP4 can fire loadedmetadata before React attaches the controls.
    const syncDuration = () => {
      if (Number.isFinite(media.duration) && media.duration > 0)
        setDuration(media.duration);
    };
    // A slider or linked diagram knows the requested time before the decoder
    // settles. Native seeks fall back to the player's actual time.
    let timer: number | undefined;
    let pending: number | null = null;
    const cancel = () => {
      window.clearTimeout(timer);
      timer = undefined;
      pending = null;
    };
    const commit = () => {
      timer = undefined;
      if (media.seeking || pending === null) return;
      const t = pending;
      pending = null;
      media.currentTime = t;
    };
    const syncSeek = (event: Event) => {
      const t = Number(media.dataset.seekTarget ?? media.currentTime);
      pausedSeek.current = media.paused ? t : null;
      setTime(t);
      if (event.type !== "filmseek") return;
      if (media.paused) {
        // A reader who selected a decision while the film was off screen
        // should find it there when they scroll back.
        wantsPlay.current = false;
        if (resume.current !== null) {
          cancelAnimationFrame(resume.current);
          resume.current = null;
          setPlaying(false);
        }
      }
      cancel();
      // While scrubbing through recorded decisions, show each still immediately.
      // Give the video decoder only the final request, not a queue of old seeks.
      if (
        media.paused &&
        media.closest("[data-frame-prefix]") &&
        Math.abs(t * 10 - Math.round(t * 10)) < 0.001
      ) {
        event.preventDefault();
        pending = t;
        timer = window.setTimeout(commit, 180);
      }
    };
    const settled = () => {
      if (!media.seeking && timer === undefined) {
        if (pending !== null) commit();
        else delete media.dataset.seekTarget;
      }
    };
    media.addEventListener("play", cancel);
    media.addEventListener("filmseek", syncSeek);
    media.addEventListener("seeking", syncSeek);
    media.addEventListener("seeked", settled);
    media.addEventListener("durationchange", syncDuration);
    syncDuration();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    wantsPlay.current = !motion.matches;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && wantsPlay.current) {
        if (resume.current === null) void media.play().catch(() => {});
      } else {
        if (resume.current !== null) {
          cancelAnimationFrame(resume.current);
          resume.current = null;
          setPlaying(false);
        }
        media.pause();
      }
    };
    const onMotion = () => {
      if (motion.matches) {
        wantsPlay.current = false;
        media.pause();
      }
    };
    const onFull = () => setFull(document.fullscreenElement === player.current);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(media);
    setCanExpand(
      Boolean(document.fullscreenEnabled && player.current?.requestFullscreen),
    );
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", onMotion);
    return () => {
      observer.disconnect();
      if (resume.current !== null) cancelAnimationFrame(resume.current);
      resume.current = null;
      cancel();
      media.removeEventListener("play", cancel);
      media.removeEventListener("filmseek", syncSeek);
      media.removeEventListener("seeking", syncSeek);
      media.removeEventListener("seeked", settled);
      media.removeEventListener("durationchange", syncDuration);
      media.pause();
      document.removeEventListener("fullscreenchange", onFull);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  function toggle() {
    const media = video.current;
    if (!media) return;
    if (resume.current !== null) {
      cancelAnimationFrame(resume.current);
      resume.current = null;
      wantsPlay.current = false;
      setPlaying(false);
      return;
    }
    wantsPlay.current = media.paused;
    if (!media.paused) {
      media.pause();
      return;
    }
    if (media.ended && media.dataset.seekTarget === undefined)
      media.currentTime = 0;
    if (
      media.closest("[data-frame-prefix]") &&
      media.dataset.seekTarget !== undefined
    ) {
      // On a slow decoder, playing before seeked can expose an old position.
      // Keep the selected still visible until the last seek finishes.
      const deadline = performance.now() + 2200;
      setPlaying(true);
      const start = () => {
        if (
          (media.seeking || media.dataset.seekTarget !== undefined) &&
          performance.now() < deadline
        ) {
          resume.current = requestAnimationFrame(start);
          return;
        }
        resume.current = null;
        if (wantsPlay.current && !document.hidden)
          void media.play().catch(() => setPlaying(false));
        else setPlaying(false);
      };
      resume.current = requestAnimationFrame(start);
      return;
    }
    void media.play().catch(() => setPlaying(false));
  }

  // Each recorded reach scene is 83 frames at 20 fps, including the end holds.
  const fixture =
    task === "reach"
      ? ["Low fence", "Tall post", "Overhead zone"][
          Math.min(2, Math.floor(time / 4.15))
        ]
      : "";

  return (
    <div
      className={styles.filmPlayer}
      ref={player}
      style={
        aspectRatio
          ? ({ "--film-aspect": aspectRatio } as CSSProperties)
          : undefined
      }
    >
      {labels && (
        <div className={styles.filmLabels}>
          {labels.map((label) => (
            <div key={label}>
              {label}
              {fixture && <span>{fixture}</span>}
            </div>
          ))}
        </div>
      )}
      <div
        className={styles.filmWindow}
        data-task={task}
        style={{ aspectRatio }}
      >
        <video
          className={styles.film}
          ref={video}
          muted={muted}
          onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          playsInline
          preload="metadata"
          poster={file + ".webp"}
          aria-label={title}
          onClick={toggle}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setTime(
              v.paused ? (pausedSeek.current ?? v.currentTime) : v.currentTime,
            );
          }}
          onPlay={() => {
            pausedSeek.current = null;
            setPlaying(true);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            wantsPlay.current = false;
            pausedSeek.current = null;
            setPlaying(false);
          }}
          onError={() => setFailed(true)}
        >
          <source
            src={file + ".mp4"}
            type="video/mp4"
            onError={() => setFailed(true)}
          />
        </video>
      </div>
      <div className="so-playerbar">
        <button
          type="button"
          className="so-play"
          aria-label={(playing ? "Pause " : "Play ") + title}
          data-playing={playing}
          disabled={failed}
          onClick={toggle}
        />
        <input
          className="so-seek"
          type="range"
          min={0}
          max={duration || 1}
          step="0.01"
          value={time}
          disabled={!duration || failed}
          aria-label="Video position"
          aria-valuetext={
            time.toFixed(2) + " of " + duration.toFixed(2) + " seconds"
          }
          style={
            {
              "--played": (duration ? (100 * time) / duration : 0) + "%",
            } as CSSProperties
          }
          onChange={(e) => {
            if (video.current) {
              const t = Number(e.target.value);
              const media = video.current;
              media.dataset.seekTarget = String(t);
              if (
                media.dispatchEvent(new Event("filmseek", { cancelable: true }))
              )
                media.currentTime = t;
            }
          }}
        />
        <output>{time.toFixed(2)} s</output>
        <select
          defaultValue="1"
          aria-label="Video speed"
          onChange={(e) => {
            if (video.current)
              video.current.playbackRate = Number(e.target.value);
          }}
        >
          <option value="0.5">0.5×</option>
          <option value="1">1×</option>
          <option value="2">2×</option>
        </select>
        {sound && (
          <button
            type="button"
            className={styles.expand}
            disabled={failed}
            title={muted ? "Turn on motor sound" : "Mute motor sound"}
            aria-label={muted ? "Turn on motor sound" : "Mute motor sound"}
            onClick={() => {
              const media = video.current;
              if (!media) return;
              media.muted = !media.muted;
              setMuted(media.muted);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 9h4l5-4v14l-5-4H3z" />
              <path
                d={
                  muted
                    ? "m16 10 5 5m0-5-5 5"
                    : "M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"
                }
              />
            </svg>
          </button>
        )}
        {canExpand && (
          <button
            className={styles.expand}
            type="button"
            aria-label={full ? "Exit full screen" : "Full screen"}
            onClick={() => {
              const action = full
                ? document.exitFullscreen()
                : player.current?.requestFullscreen();
              void action?.catch(() => {});
            }}
          >
            <svg
              viewBox="0 0 20 20"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path
                d={
                  full
                    ? "M2 7h5V2m11 5h-5V2M2 13h5v5m11-5h-5v5"
                    : "M2 7V2h5m11 5V2h-5M2 13v5h5m11-5v5h-5"
                }
              />
            </svg>
          </button>
        )}
      </div>
      {failed && (
        <p role="status">
          The video couldn’t load.{" "}
          <a href={file + ".mp4"}>Open the comparison film</a>.
        </p>
      )}
    </div>
  );
}
