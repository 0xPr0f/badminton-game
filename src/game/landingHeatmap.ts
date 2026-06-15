import * as THREE from "three";
import type { StrokeType } from "../simulation/strokeProfiles";

const SHOT_COLORS: Record<StrokeType | "serve", number> = {
  clear: 0x63b3ff,
  drop: 0xffd166,
  drive: 0xf2f4ea,
  lift: 0x9b7dff,
  smash: 0xff604f,
  serve: 0xdbff4d,
};

export function createLandingHeatMarker(
  position: { x: number; y: number; z: number },
  shotType: StrokeType | "serve",
) {
  const material = new THREE.MeshBasicMaterial({
    color: SHOT_COLORS[shotType],
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.19, 24),
    material,
  );
  marker.position.set(position.x, position.y + 0.012, position.z);
  marker.rotation.x = -Math.PI / 2;
  marker.renderOrder = 3;
  marker.userData.shotType = shotType;
  return marker;
}

