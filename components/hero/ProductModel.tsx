"use client";

import { forwardRef, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import type { Group } from "three";
import { PRODUCTS } from "@/lib/products";

export const TARGET_HEIGHT = 2.15;

interface ProductModelProps {
  modelPath: string;
}

// Warm the asset cache up-front so toggling products never flashes a
// loading frame (the models stay cached, memory is shared across mounts).
PRODUCTS.forEach((p) => useGLTF.preload(p.model));

/**
 * Loads a GLB, centers it on its own bounding box and normalizes its scale
 * to a shared target height so every product reads at a consistent, dominant
 * size regardless of how it was originally modeled — without distorting or
 * stretching the source geometry (uniform scale only, original proportions
 * preserved). Materials are cloned (not shared with the cache) and made
 * transparent so the scene can fade the bottle in/out during transitions.
 */
const ProductModel = forwardRef<Group, ProductModelProps>(
  ({ modelPath }, forwardedRef) => {
    const { scene } = useGLTF(modelPath);

    const { clone, scale, center } = useMemo(() => {
      const cloned = scene.clone(true);
      cloned.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const material = (Array.isArray(child.material)
            ? child.material[0]
            : child.material) as THREE.MeshStandardMaterial;
          if (material) {
            const own =
              material.clone() as THREE.MeshStandardMaterial;
            own.transparent = true;
            own.opacity = 1;
            own.needsUpdate = true;
            if ("envMapIntensity" in own) own.envMapIntensity = 1.15;
            child.material = own;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      const boxCenter = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(boxCenter);

      return {
        clone: cloned,
        scale: TARGET_HEIGHT / Math.max(size.y, 0.0001),
        center: boxCenter,
      };
    }, [scene]);

    return (
      <group ref={forwardedRef}>
        <group scale={scale}>
          <primitive
            object={clone}
            position={[-center.x, -center.y, -center.z]}
          />
        </group>
      </group>
    );
  }
);

ProductModel.displayName = "ProductModel";

export default ProductModel;
