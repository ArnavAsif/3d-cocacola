"use client";

import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";

export interface DragState {
  /**
   * Continuous, UNBOUNDED slide position (integer + drag fraction). Consumers
   * wrap it via `displayPosition` so the slider loops seamlessly forever.
   */
  trackPosition: number;
  /** While dragging, the pointer-mapped target that trackPosition eases toward. */
  targetPosition: number;
  isDragging: boolean;
  /** Normalized -1..1 pointer position within the container, for idle parallax. */
  pointerX: number;
  pointerY: number;
  /** 0..1, eases toward 1 while dragging / just after, for extra tilt while active. */
  dragEnergy: number;
  /** Pointer velocity in px/s — drives the bottle's drag rotation. */
  velocityPx: number;
}

/** Wraps a value into [0, n). */
const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Wraps a value into [lo, lo + n). */
const wrapRange = (v: number, lo: number, n: number) =>
  lo + ((((v - lo) % n) + n) % n);

/**
 * The clone-index-space position used by both the DOM slide track and the 3D
 * bottle track. `trackPosition` is unbounded; this clamps the *display* into
 * the safe band [1, 1+n), so there are always clones on both sides (seamless
 * infinite loop with no empty space and no visible wrap jump).
 */
export const displayPosition = (track: number, n: number) =>
  wrapRange(track, 1, n);

interface UseCarouselDragOptions {
  productCount: number;
  onSettle?: (index: number) => void;
  onDragStart?: () => void;
}

// 1:1 — dragging 30% of the container width moves the track 30% of a slide.
const DRAG_SENSITIVITY = 1;
// track-units / second beyond which a quick flick counts as an intentional swipe.
const VELOCITY_FLING_THRESHOLD = 0.9;
// Fraction of a slide the pointer must travel for release to commit to the
// next/previous slide (otherwise it smoothly returns). Well under the old
// implicit 50%, so a normal swipe comfortably advances.
const COMMIT_THRESHOLD = 0.3;

export function useCarouselDrag({
  productCount,
  onSettle,
  onDragStart,
}: UseCarouselDragOptions) {
  const state = useRef<DragState>({
    trackPosition: 0,
    targetPosition: 0,
    isDragging: false,
    pointerX: 0,
    pointerY: 0,
    dragEnergy: 0,
    velocityPx: 0,
  });

  const meta = useRef({
    pointerId: -1,
    startClientX: 0,
    startTrack: 0,
    lastClientX: 0,
    lastT: 0,
    velocity: 0, // track-units / second
    velocityPx: 0, // pointer px / second
  });

  const settleTween = useRef<gsap.core.Tween | null>(null);
  const energyTween = useRef<gsap.core.Tween | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const settleTo = useCallback(
    (target: number, velocity: number) => {
      settleTween.current?.kill();
      const distance = Math.abs(target - state.current.trackPosition);
      const duration = gsap.utils.clamp(
        0.55,
        1.2,
        0.85 - Math.min(Math.abs(velocity), 2.2) * 0.16 + distance * 0.1
      );
      settleTween.current = gsap.to(state.current, {
        trackPosition: target,
        duration,
        ease: "expo.out",
        onComplete: () => {
          state.current.trackPosition = target;
          onSettle?.(wrap(Math.round(target), productCount));
        },
      });
    },
    [productCount, onSettle]
  );

  const setEnergy = useCallback((target: number) => {
    energyTween.current?.kill();
    energyTween.current = gsap.to(state.current, {
      dragEnergy: target,
      duration: target > state.current.dragEnergy ? 0.25 : 0.6,
      ease: "power2.out",
    });
  }, []);

  // Frame-rate friendly drag smoothing: while the pointer is down we ease
  // trackPosition toward the pointer-mapped target instead of snapping
  // directly, for a fluid-but-connected feel. Runs on GSAP's ticker (never
  // React state) so it stays at 60fps.
  useEffect(() => {
    const tick = (_time: number, deltaTime: number) => {
      const s = state.current;
      if (!s.isDragging) return;
      const dt = gsap.utils.clamp(0.001, 0.05, deltaTime / 1000);
      const k = 1 - Math.exp(-dt * 16); // responsive, lightly smoothed
      s.trackPosition += (s.targetPosition - s.trackPosition) * k;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const getWidth = () => Math.max(el.clientWidth, 1);

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse")
        return;
      settleTween.current?.kill();
      meta.current.pointerId = e.pointerId;
      meta.current.startClientX = e.clientX;
      meta.current.startTrack = state.current.trackPosition;
      meta.current.lastClientX = e.clientX;
      meta.current.lastT = performance.now();
      meta.current.velocity = 0;
      meta.current.velocityPx = 0;
      state.current.velocityPx = 0;
      state.current.targetPosition = state.current.trackPosition;
      state.current.isDragging = true;
      setEnergy(1);
      onDragStart?.();
      el.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      // Idle parallax tracking, always active.
      const rect = el.getBoundingClientRect();
      state.current.pointerX = gsap.utils.clamp(
        -1,
        1,
        ((e.clientX - rect.left) / rect.width) * 2 - 1
      );
      state.current.pointerY = gsap.utils.clamp(
        -1,
        1,
        ((e.clientY - rect.top) / rect.height) * 2 - 1
      );

      if (!state.current.isDragging || meta.current.pointerId !== e.pointerId)
        return;

      const width = getWidth() * DRAG_SENSITIVITY; // 1px drag = 1px of slide
      const deltaX = e.clientX - meta.current.startClientX;
      // Unbounded: consumers wrap it for the seamless infinite loop.
      state.current.targetPosition = meta.current.startTrack - deltaX / width;

      const now = performance.now();
      const dt = now - meta.current.lastT;
      if (dt > 8) {
        const dx = e.clientX - meta.current.lastClientX;
        const instVelocity = -(dx / width) / (dt / 1000);
        meta.current.velocity =
          meta.current.velocity * 0.7 + instVelocity * 0.3;
        const instVelocityPx = dx / (dt / 1000);
        meta.current.velocityPx =
          meta.current.velocityPx * 0.7 + instVelocityPx * 0.3;
        state.current.velocityPx = meta.current.velocityPx;
        meta.current.lastClientX = e.clientX;
        meta.current.lastT = now;
      }
    };

    const endDrag = (e: PointerEvent) => {
      if (meta.current.pointerId !== e.pointerId || !state.current.isDragging)
        return;
      state.current.isDragging = false;
      setEnergy(0);
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        // no-op: capture may already be released
      }

      const { velocity, startTrack } = meta.current;
      const originSlide = Math.round(startTrack);
      let target = Math.round(state.current.trackPosition);

      if (Math.abs(velocity) > VELOCITY_FLING_THRESHOLD) {
        // Fast flick: always carry through to the neighbouring slide.
        target =
          velocity > 0
            ? Math.ceil(state.current.trackPosition - 0.001)
            : Math.floor(state.current.trackPosition + 0.001);
        if (target === originSlide) {
          target += velocity > 0 ? 1 : -1;
        }
      } else if (target === originSlide) {
        // Slow deliberate drag: commit once it passes the threshold,
        // otherwise return to the current slide.
        const moved = state.current.trackPosition - startTrack;
        if (Math.abs(moved) >= COMMIT_THRESHOLD) {
          target = originSlide + Math.sign(moved);
        }
      }

      settleTo(target, velocity);
    };

    el.addEventListener("pointerdown", handlePointerDown);
    el.addEventListener("pointermove", handlePointerMove);
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    return () => {
      el.removeEventListener("pointerdown", handlePointerDown);
      el.removeEventListener("pointermove", handlePointerMove);
      el.removeEventListener("pointerup", endDrag);
      el.removeEventListener("pointercancel", endDrag);
    };
  }, [settleTo, setEnergy, onDragStart]);

  const goTo = useCallback(
    (index: number) => {
      const cur = Math.round(state.current.trackPosition);
      const curMod = wrap(cur, productCount);
      let diff = index - curMod;
      // shortest way around the loop (supports both directions, forever)
      if (diff > productCount / 2) diff -= productCount;
      if (diff < -productCount / 2) diff += productCount;
      settleTo(cur + diff, 0);
    },
    [productCount, settleTo]
  );

  return { state, containerRef, goTo };
}
