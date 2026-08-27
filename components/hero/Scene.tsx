"use client";

import { Component, Suspense, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, PerspectiveCamera } from "@react-three/drei";
import type { Group } from "three";
import ProductModel, { TARGET_HEIGHT } from "./ProductModel";
import { PRODUCTS, PRODUCT_COUNT } from "@/lib/products";
import type { DragState } from "./useCarouselDrag";

/**
 * Isolates the remote HDRI (<Environment preset>) so that if its CDN fetch
 * ever fails, only the reflections are lost — the GLB bottle can NEVER be
 * taken down with it.
 */
class SafeEnvironment extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * FIXED-CENTRE ROTATING BOTTLE
 * ----------------------------
 * The DOM layer (Hero3D.tsx) still slides the full-screen background/copy
 * horizontally exactly as before — that part is untouched. This 3D layer no
 * longer travels with it. Instead a SINGLE bottle sits anchored at the
 * centre of the canvas and spins on its Y axis, driven directly and
 * continuously by `trackPosition`:
 *
 *   rotation.y = trackPosition * TURNS_PER_SLIDE
 *
 * One full slide of drag = one full 360° turn. Because a full turn brings
 * the bottle back to face-forward, the swap to the next/previous product
 * model happens exactly at the HALFWAY point of that turn (rotation ≈ 180°,
 * back of the bottle toward the camera) — the moment it's hardest to notice
 * a model swap — timed with a tiny scale dip on top to further mask it.
 *
 * Net effect: background slides past behind it, the bottle itself just
 * keeps turning in place and becomes the next product mid-spin.
 */
const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Radians of bottle rotation per one full slide of drag. 2π = one complete
 * turn per slide, which is what lines the product-swap point up with the
 * bottle's back facing the camera (see note above). */
const TURNS_PER_SLIDE = Math.PI * 2;

/** How much the bottle shrinks right at the swap moment (fraction of base
 * scale), easing back to full size — hides the model swap and doubles as a
 * nice little "pop" flourish. */
const SWAP_SCALE_DIP = 0.16;

function RotatingBottle({
  dragState,
}: {
  dragState: React.MutableRefObject<DragState>;
}) {
  const group = useRef<Group>(null);
  const { viewport } = useThree();
  const elapsed = useRef(0);
  const lastNearest = useRef(Math.round(dragState.current.trackPosition));

  const [productIndex, setProductIndex] = useState(0);

  // Fit the bottle to ~66% of the viewport height so it reads huge + dominant.
  const baseScale = (viewport.height * 0.66) / TARGET_HEIGHT;
  const product = PRODUCTS[productIndex];

  useFrame((_state, delta) => {
    const g = group.current;
    if (!g) return;
    elapsed.current += delta;
    const t = elapsed.current;
    const track = dragState.current.trackPosition;

    // ---- Swap the displayed model exactly when we cross a slide boundary
    // (trackPosition passes X.5), which — with TURNS_PER_SLIDE = 2π — is
    // precisely when the bottle's back is toward the camera.
    const nearest = Math.round(track);
    if (nearest !== lastNearest.current) {
      lastNearest.current = nearest;
      setProductIndex(wrap(nearest, PRODUCT_COUNT));
    }

    // ---- The whole rotation is driven directly off drag position, so
    // dragging always reads as turning the physical bottle in your hand.
    g.rotation.y = track * TURNS_PER_SLIDE;

    // ---- Bottle stays anchored at centre — NO horizontal travel with the
    // background slide. Only an imperceptible idle bob/parallax remain.
    g.position.x = 0;
    g.position.y = 0.12 + Math.sin(t * 0.9) * 0.03 + dragState.current.pointerY * 0.08;
    g.position.z = 0;

    // ---- Scale dip timed to the swap moment: distance-to-nearest-half of
    // trackPosition peaks exactly at the X.5 boundary crossing.
    const frac = track - Math.floor(track);
    const distToHalf = 1 - Math.min(1, Math.abs(frac - 0.5) * 2);
    const dip = SWAP_SCALE_DIP * distToHalf;
    const scale = baseScale * (1 - dip) * (1 + Math.sin(t * 1.3) * 0.004);
    g.scale.setScalar(Math.max(0.0001, scale));
  });

  return (
    <group ref={group}>
      <pointLight
        position={[0.9, 1.4, 2.4]}
        intensity={6}
        distance={6}
        color={product.theme.accent}
      />
      <Suspense fallback={null}>
        <ProductModel modelPath={product.model} />
      </Suspense>
      <ContactShadows
        position={[0, -TARGET_HEIGHT / 2 - 0.1, 0]}
        opacity={0.38}
        scale={8}
        blur={2.4}
        far={2.5}
        resolution={512}
        color="#000000"
      />
    </group>
  );
}

export default function Scene({
  dragState,
}: {
  dragState: React.MutableRefObject<DragState>;
}) {
  const { viewport } = useThree();
  const isNarrow = viewport.width < 3.6;

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={isNarrow ? 34 : 26}
        position={[0, 0.3, isNarrow ? 8.6 : 7]}
        near={0.1}
        far={60}
      />

      {/* Clean, consistent studio lighting shared across all products */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 4.5]} intensity={2.4} />
      <directionalLight position={[-4, 2.5, -4]} intensity={1.1} />
      <Suspense fallback={null}>
        <SafeEnvironment>
          <Environment preset="studio" environmentIntensity={0.5} />
        </SafeEnvironment>
      </Suspense>

      {/* Single fixed-centre bottle — background slides behind it via the
          DOM layer in Hero3D.tsx; this only ever rotates. */}
      <RotatingBottle dragState={dragState} />
    </>
  );
}
