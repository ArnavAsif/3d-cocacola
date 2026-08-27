# Studio Édition — 3D Hero

A premium, full-screen horizontal product presentation built with Next.js
(App Router), React Three Fiber, drei, and GSAP. Three GLB bottles live in
three complete hero slides; dragging horizontally slides the whole scene
(bottle + copy + background + CTA) as ONE glide.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Requires internet access on first run so
`next/font` can fetch **Instrument Serif** and **Space Grotesk**, and so
`@react-three/drei`'s `<Environment preset="studio">` can fetch its HDRI from
drei's asset CDN. Both are one-time / cached.

## How it's put together

```
app/
  layout.tsx        Fonts (Instrument Serif + Space Grotesk) and metadata
  page.tsx           Renders <Hero3D />
  globals.css        Design tokens (colors, fonts) + reset

lib/
  products.ts        The 3 products: name, tagline, copy, GLB path, theme

components/hero/
  Hero3D.tsx           Orchestrator: full-screen slide track (DOM copy/CTA per
                       slide) + the single <Canvas> + drag container
  useCarouselDrag.ts   Pointer/touch drag -> GSAP-eased inertial snap; clamps to
                       the finite slide track (0..N-1), 1:1 drag-to-slide ratio
  Scene.tsx            R3F horizontal 3D bottle track (one canvas, one bottle
                       per slide), studio lighting, ContactShadows
  ProductModel.tsx     Loads + auto-centers/normalizes one GLB (uniform scale)
  hero.module.css      Slide-track + copy/CTA + indicator styling

public/models/
  product-01.glb .. product-03.glb   Your three source models
```

## The slide transition

There are **three complete hero slides**, each 100vw x 100vh and holding its
own bottle, copy, background glow and CTA. Two layers move on the *same*
value so everything stays glued as one scene:

- **3D layer** (`Scene.tsx`): one Canvas draws one bottle per product, pinned
  to `worldX(i) = (i - track) * viewportWidth`. Dragging left pushes the
  current bottle left while the next bottle enters from the RIGHT edge;
  dragging right is the mirror. Each bottle gets a subtle Y rotation, tiny
  depth and scale change as its slide moves - a real 3D object inside the
  moving scene.
- **DOM layer** (`Hero3D.tsx`): a horizontal track of N slides holds the
  per-product copy, CTA, indicator and background glow, translated by the
  exact same `track` on `gsap.ticker`. So the bottle and its text recede and
  arrive together - there is **no vertical product entry**.

## The interaction, in one place

`useCarouselDrag` tracks a single float, `trackPosition` - the current slide
position (0..N-1). It never touches React state while dragging: pointer
deltas mutate a ref directly (1 slide ~= 100% of a container width), and both
`Scene.tsx` (in `useFrame`) and `Hero3D` (on `gsap.ticker`) read that ref
every frame, so dragging stays at 60fps with zero React re-renders.

On release, velocity decides whether it was a slow drag (snap to nearest) or
a flick (carry through), and GSAP's `expo.out` eases `trackPosition` to the
target integer - the single tween that drives the whole slide glide, momentum
and snap, because every visual property is *derived* from `trackPosition`.
`activeIndex` only updates once the tween completes.

## Swapping in your own models / copy

- Replace the three files in `public/models/` (keep names or update the
  `model` paths in `lib/products.ts`).
- Edit `lib/products.ts` for names, taglines, descriptions and theme colours.
- `ProductModel.tsx` auto-fits each GLB to a shared height via its bounding
  box, preserving proportions (uniform scale only).

## Performance notes

- All three GLBs load once (via `useGLTF`, cached by URL) and stay resident.
- One shared `<Environment>` and a small set of lights; shadows are a baked
  `<ContactShadows>` plane rather than per-object real-time shadow maps.
- `dpr={[1, 2]}` caps device-pixel-ratio cost on high-DPI phones.
