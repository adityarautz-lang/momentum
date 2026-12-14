"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Hole = { x: number; y: number; width: number; height: number };

const RADIUS = 10;

/**
 * Dims the whole screen except the elements marked with
 * data-spotlight-lit="true".
 *
 * One dark gray layer sits over the page with crisp, rounded cut-outs over
 * the lit elements. The dimmed area is also softly blurred, so the lit tasks
 * read as sitting in front. It ignores the pointer, so everything underneath
 * stays clickable, and it sits above the sidebar and top bar but below
 * dialogs (z-index 190 and up).
 */
export default function SpotlightScrim({
  active,
  darkMode,
}: {
  active: boolean;
  darkMode: boolean;
}) {
  const [holes, setHoles] = useState<Hole[]>([]);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [shown, setShown] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Fade in after mounting so the dimming eases on instead of snapping.
  useEffect(() => {
    if (!active) {
      setShown(false);
      return;
    }
    const frame = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  // Follow the lit elements through scrolling, resizing and reordering.
  useEffect(() => {
    if (!active) {
      setHoles([]);
      return;
    }

    let frame = 0;
    let lastKey = "";

    const measure = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      const next: Hole[] = Array.from(
        document.querySelectorAll<HTMLElement>('[data-spotlight-lit="true"]')
      ).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      });

      const key =
        `${width}x${height}:` +
        next
          .map((hole) => `${hole.x},${hole.y},${hole.width},${hole.height}`)
          .join("|");

      if (key !== lastKey) {
        lastKey = key;
        setViewport({ width, height });
        setHoles(next);
      }

      frame = window.requestAnimationFrame(measure);
    };

    frame = window.requestAnimationFrame(measure);

    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  if (!mounted || !active || viewport.width === 0) return null;

  // The mask is opaque where the scrim shows and transparent over the
  // lit elements. Holes are rounded rectangles cut with the even-odd rule.
  const { width, height } = viewport;

  const holePaths = holes
    .map(({ x, y, width: w, height: h }) => {
      const r = Math.min(RADIUS, w / 2, h / 2);
      return (
        `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
        `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
        `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
        `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
      );
    })
    .join("");

  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${height}' ` +
    `width='${width}' height='${height}'>` +
    `<path fill='black' fill-rule='evenodd' d='M0 0H${width}V${height}H0Z${holePaths}'/>` +
    `</svg>`;

  const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

  return createPortal(
    <div
      aria-hidden="true"
      data-testid="spotlight-scrim"
      className="pointer-events-none fixed inset-0 z-[160] transition-opacity duration-500"
      style={{
        opacity: shown ? 1 : 0,
        backgroundColor: darkMode
          ? "rgba(0,0,0,0.68)"
          : "rgba(20,22,27,0.68)",
        backdropFilter: "blur(1.5px)",
        WebkitBackdropFilter: "blur(1.5px)",
        maskImage: mask,
        WebkitMaskImage: mask,
        maskSize: "100% 100%",
        WebkitMaskSize: "100% 100%",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
      }}
    />,
    document.body
  );
}
