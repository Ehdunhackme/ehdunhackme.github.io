"use client";

import { useEffect, useRef } from "react";

type Point = {
  x: number;
  y: number;
  originX: number;
  originY: number;
  phase: number;
};

export function AmbientNetwork({ route }: { route: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = matchMedia("(min-width: 601px) and (pointer: fine)");
    const shell = canvas.closest(".site-shell")!;
    const main = shell.querySelector("main");
    const header = shell.querySelector(".site-header");
    let width = 0;
    let height = 0;
    let points: Point[] = [];
    let leftEdge = 0;
    let rightEdge = 0;
    let sideMask: CanvasGradient;
    let geometryDirty = true;
    let frame = 0;
    let previousTime = 0;
    let elapsed = 0;
    const pointer = { x: -1000, y: -1000 };
    const layoutSeed =
      (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1;
    const still = () =>
      reducedMotion.matches ||
      !finePointer.matches ||
      (leftEdge === 0 && rightEdge === width);
    const pointerInContent = () =>
      pointer.x >= leftEdge && pointer.x <= rightEdge;

    const measure = () => {
      const contentAreas = [main, header]
        .filter((element): element is Element => !!element)
        .map((element) => element.getBoundingClientRect());
      const contentLeft = Math.min(...contentAreas.map((rect) => rect.left));
      const contentRight = Math.max(...contentAreas.map((rect) => rect.right));
      // Keep the effect at the outer edges, with a full-height clear centre.
      const leftSpace = Math.min(360, Math.max(0, contentLeft - 32));
      const rightSpace = Math.min(360, Math.max(0, width - contentRight - 32));
      leftEdge = leftSpace >= 72 ? leftSpace : 0;
      rightEdge = width - (rightSpace >= 72 ? rightSpace : 0);
      const fade = 140;
      sideMask = ctx.createLinearGradient(0, 0, width, 0);
      sideMask.addColorStop(0, leftEdge ? "#000" : "transparent");
      if (leftEdge) {
        sideMask.addColorStop(Math.max(0, leftEdge - fade) / width, "#000");
        sideMask.addColorStop(leftEdge / width, "transparent");
      }
      if (rightEdge < width) {
        sideMask.addColorStop(rightEdge / width, "transparent");
        sideMask.addColorStop(
          Math.min(width, rightEdge + fade) / width,
          "#000",
        );
      }
      sideMask.addColorStop(1, rightEdge < width ? "#000" : "transparent");
      geometryDirty = false;
    };

    const resize = () => {
      width = document.documentElement.clientWidth;
      height = window.innerHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      measure();
      const columns = Math.ceil(width / 160);
      const rows = Math.ceil(height / 145);
      let seed = layoutSeed;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      points = Array.from(
        { length: Math.min(columns * rows, 120) },
        (_, index) => {
          const x =
            (((index % columns) + 0.12 + random() * 0.76) * width) / columns;
          const y =
            ((Math.floor(index / columns) + 0.12 + random() * 0.76) * height) /
            rows;
          return {
            x,
            y,
            originX: x,
            originY: y,
            phase: random() * Math.PI * 2,
          };
        },
      );
      syncMotion();
    };

    const paint = () => {
      if (geometryDirty) measure();
      ctx.clearRect(0, 0, width, height);
      if (leftEdge === 0 && rightEdge === width) return;
      const interactive = !still();
      const pointerInText = pointerInContent();
      const reaches = points.map((point) =>
        interactive && !pointerInText
          ? Math.max(
              0,
              1 - Math.hypot(point.x - pointer.x, point.y - pointer.y) / 190,
            )
          : 0,
      );

      points.forEach((point, index) => {
        // A bounded number of neighbours avoids a dense mesh behind the page.
        const neighbours = points
          .slice(index + 1)
          .map((other, offset) => ({
            other,
            index: index + offset + 1,
            distance: Math.hypot(point.x - other.x, point.y - other.y),
          }))
          .filter(({ distance }) => distance < 210)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 3);
        neighbours.forEach(({ other, index: otherIndex, distance }) => {
          const proximity = Math.max(reaches[index], reaches[otherIndex]);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 * (1 - distance / 250) + proximity * 0.4})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(point.x, point.y);
          ctx.lineTo(other.x, other.y);
          ctx.stroke();
          if ((index + otherIndex) % 9 === 0 && interactive) {
            const travel = (elapsed * 0.14 + point.phase / (Math.PI * 2)) % 1;
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.sin(travel * Math.PI) * 0.48})`;
            ctx.beginPath();
            ctx.arc(
              point.x + (other.x - point.x) * travel,
              point.y + (other.y - point.y) * travel,
              1.2,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        });
        const reach = reaches[index];
        if (reach > 0) {
          const radius = 3 + reach * 5;
          const glow = ctx.createRadialGradient(
            point.x,
            point.y,
            0,
            point.x,
            point.y,
            radius,
          );
          glow.addColorStop(0, `rgba(255, 255, 255, ${reach * 0.2})`);
          glow.addColorStop(0.4, `rgba(255, 255, 255, ${reach * 0.06})`);
          glow.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + reach * 0.5})`;
        ctx.beginPath();
        ctx.arc(
          point.x,
          point.y,
          (index % 4 === 0 ? 1.8 : 1.1) + reach * 0.75,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      });

      if (interactive && !pointerInText) {
        points
          .map((point, index) => ({ point, reach: reaches[index] }))
          .filter(({ reach }) => reach > 0)
          .sort((a, b) => b.reach - a.reach)
          .slice(0, 3)
          .forEach(({ point, reach }) => {
            ctx.strokeStyle = `rgba(255, 255, 255, ${reach * 0.45})`;
            ctx.beginPath();
            ctx.moveTo(point.x, point.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          });
      }

      // Fade towards the content without exposing a mesh below shorter pages.
      ctx.save();
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = sideMask;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    };

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - previousTime < 32) return;
      const delta = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      elapsed += delta;
      const ease = 1 - Math.exp(-delta * 4);
      points.forEach((point) => {
        const dx = point.originX - pointer.x;
        const dy = point.originY - pointer.y;
        const distance = Math.hypot(dx, dy);
        const push = pointerInContent()
          ? 0
          : Math.max(0, 1 - distance / 160) * 24;
        const targetX =
          point.originX +
          Math.sin(elapsed * 0.16 + point.phase) * 9 +
          (dx / (distance || 1)) * push;
        const targetY =
          point.originY +
          Math.cos(elapsed * 0.12 + point.phase) * 12 +
          (dy / (distance || 1)) * push;
        point.x += (targetX - point.x) * ease;
        point.y += (targetY - point.y) * ease;
      });
      paint();
    };
    const syncMotion = () => {
      cancelAnimationFrame(frame);
      previousTime = performance.now();
      paint();
      if (!document.hidden && !still()) frame = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || still()) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    const leave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
    };
    const updateGeometry = () => {
      geometryDirty = true;
      if (still()) syncMotion();
    };
    const observer = new ResizeObserver(updateGeometry);
    [main, header].forEach((element) => {
      if (element) observer.observe(element);
    });
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", updateGeometry, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", syncMotion);
    reducedMotion.addEventListener("change", syncMotion);
    finePointer.addEventListener("change", syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateGeometry);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", syncMotion);
      reducedMotion.removeEventListener("change", syncMotion);
      finePointer.removeEventListener("change", syncMotion);
    };
  }, [route]);

  return (
    <canvas
      key={route}
      className="ambient-network"
      ref={canvasRef}
      aria-hidden="true"
    />
  );
}
