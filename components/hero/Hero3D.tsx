"use client";

import { useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Canvas } from "@react-three/fiber";
import gsap from "gsap";
import { useCarouselDrag, displayPosition } from "./useCarouselDrag";
import { PRODUCTS, PRODUCT_COUNT } from "@/lib/products";
import styles from "./hero.module.css";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// Cloned slide run for a seamless infinite loop (always has neighbours).
const CLONE_COUNT = 2 * PRODUCT_COUNT + 1;
const mod = (v: number, n: number) => ((v % n) + n) % n;

export default function Hero3D() {
  const { state, containerRef, goTo } = useCarouselDrag({
    productCount: PRODUCT_COUNT,
  });

  // Direct DOM refs — the slide transforms are written on GSAP's ticker and
  // never touch React state, so dragging costs zero re-renders.
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const glowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const apply = () => {
      // display stays inside the safe clone band [1, 1+N), so there are always
      // slides on both sides -> seamless infinite loop, no empty space.
      const display = displayPosition(
        state.current.trackPosition,
        PRODUCT_COUNT
      );
      for (let k = 0; k < CLONE_COUNT; k++) {
        const transform = `translate3d(${(k - display) * 100}%, 0, 0)`;
        for (const el of [slideRefs.current[k], glowRefs.current[k]]) {
          if (el) {
            // Percentage of the slide itself (= one viewport width), so this
            // is resolution-independent and can never create page overflow.
            el.style.transform = transform;
          }
        }
      }
    };
    apply();
    gsap.ticker.add(apply);
    return () => gsap.ticker.remove(apply);
  }, [state]);

  const handleSelect = useCallback((index: number) => goTo(index), [goTo]);

  return (
    <div ref={containerRef} className={styles.wrapper}>
      {/* Slider viewport — the ONLY thing that clips; the page never moves. */}
      <div className={styles.viewport}>
        {/* Layer 0 — sliding ambient background. Kept below the canvas so it
            cannot visually overlap the product model. */}
        {Array.from({ length: CLONE_COUNT }, (_, k) => {
          const p = PRODUCTS[mod(k, PRODUCT_COUNT)];
          return (
            <div
              key={`glow-${p.id}-${k}`}
              ref={(el) => {
                glowRefs.current[k] = el;
              }}
              className={styles.slideGlow}
              style={{
                background: `radial-gradient(circle at 50% 46%, ${p.theme.glow} 0%, transparent 62%)`,
                transform: `translate3d(${k * 100}%, 0, 0)`,
              }}
            />
          );
        })}

        {/* Layer 1 — ONE Three.js canvas for the whole hero */}
        <div className={styles.sceneLayer}>
          <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
            <Scene dragState={state} />
          </Canvas>
        </div>

        {/* Layer 2 — full-screen slides (copy + CTA), each
            translated horizontally inside the clipped viewport. */}
        {Array.from({ length: CLONE_COUNT }, (_, k) => {
          const p = PRODUCTS[mod(k, PRODUCT_COUNT)];
          const pIdx = mod(k, PRODUCT_COUNT);
          return (
            <div
              key={`${p.id}-${k}`}
              ref={(el) => {
                slideRefs.current[k] = el;
              }}
              className={styles.slide}
              style={
                {
                  "--accent": p.theme.accent,
                  "--glow": p.theme.glow,
                  transform: `translate3d(${k * 100}%, 0, 0)`,
                } as React.CSSProperties
              }
            >
              <div className={styles.slideTop}>
                <span className={styles.brandMark}>Studio Édition</span>
                <span className={styles.helpText}>Drag to explore</span>
              </div>

              <div className={styles.slideBottom}>
                <div className={styles.copyBlock}>
                  <span className={styles.eyebrow}>
                    {p.numeral} — {p.tagline}
                  </span>
                  <h1 className={styles.title}>{p.name}</h1>
                  <p className={styles.description}>{p.description}</p>
                </div>

                <div className={styles.rightRail}>
                  <div className={styles.ctaBlock}>
                    <span className={styles.price}>{p.price}</span>
                    <button type="button" className={styles.shopNow}>
                      <span className={styles.shopNowText}>Shop Now</span>
                      <span className={styles.shopNowArrow}>→</span>
                    </button>
                  </div>

                  <div className={styles.indicator}>
                    <div className={styles.indicatorNumbers} aria-hidden="true">
                      <span className={styles.indicatorCurrent}>{p.numeral}</span>
                      <span className={styles.indicatorTotal}>
                        / {String(PRODUCT_COUNT).padStart(2, "0")}
                      </span>
                    </div>

                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressFill}
                        style={{
                          transform: `scaleX(${(pIdx + 1) / PRODUCT_COUNT})`,
                        }}
                      />
                    </div>

                    <div className={styles.arrows}>
                      <button
                        type="button"
                        className={styles.arrow}
                        onClick={() => handleSelect(pIdx - 1)}
                        aria-label="Previous product"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className={styles.arrow}
                        onClick={() => handleSelect(pIdx + 1)}
                        aria-label="Next product"
                      >
                        →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Layer 2 — quiet cinematic vignette above everything */}
        <div className={styles.vignette} aria-hidden="true" />
      </div>
    </div>
  );
}
