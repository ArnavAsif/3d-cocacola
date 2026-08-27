export interface ProductTheme {
  /**
   * Primary brand accent. Used as the UI accent colour and the key-light
   * tint, so the studio lighting softly matches the product's own colour.
   * (hex)
   */
  accent: string;
  /**
   * Softer glow colour — the gentle halo shown behind the bottle and the
   * rim-light tint. Kept low contrast so it never competes with the bottle.
   * (hex)
   */
  glow: string;
  /**
   * Background underlay — the cool/warm base tone the hero gradient fades
   * to. (hex)
   */
  base: string;
}

export interface Product {
  id: string;
  name: string;
  tagline: string;
  description: string;
  model: string;
  numeral: string;
  price: string;
  theme: ProductTheme;
}

// Three collectible cans, presented as a small studio-edition line.
// Each product carries its own distinct 3D "world" — a dedicated color
// identity so the background complements (never competes with) the bottle.
export const PRODUCTS: Product[] = [
  {
    id: "edition-francaise",
    name: "Édition Française",
    tagline: "Classic, reimagined",
    description:
      "A limited pour finished in deep glass red — cast for collectors who notice the details others walk past.",
    model: "/models/product-01.glb",
    numeral: "01",
    price: "€240",
    theme: {
      accent: "#ffb26b",
      glow: "#ff8a4d",
      base: "#170d07",
    },
  },
  {
    id: "edition-lapin",
    name: "Édition Lapin",
    tagline: "Playful precision",
    description:
      "A soft-touch shell wrapped around a sculpted motif, tuned to feel effortless in the hand and on the shelf.",
    model: "/models/product-02.glb",
    numeral: "02",
    price: "€180",
    theme: {
      accent: "#6ea8ff",
      glow: "#5f8cff",
      base: "#0a1120",
    },
  },
  {
    id: "edition-studio",
    name: "Édition Studio",
    tagline: "The original, refined",
    description:
      "Brushed aluminium and a single accent line — the silhouette the rest of the line was built around.",
    model: "/models/product-03.glb",
    numeral: "03",
    price: "€160",
    theme: {
      accent: "#2dd4bf",
      glow: "#38d9c8",
      base: "#07221b",
    },
  },
];

export const PRODUCT_COUNT = PRODUCTS.length;
