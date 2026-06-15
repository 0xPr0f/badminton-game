import * as THREE from "three";

function createFeatherGeometry() {
  const positions: number[] = [];
  const featherCount = 16;
  const innerRadius = 0.014;
  const outerRadius = 0.057;
  const innerZ = -0.011;
  const outerZ = -0.082;
  const halfWidth = (Math.PI * 2) / featherCount * 0.31;

  for (let index = 0; index < featherCount; index += 1) {
    const angle = index / featherCount * Math.PI * 2;
    const innerLeft = angle - halfWidth * 0.45;
    const innerRight = angle + halfWidth * 0.45;
    const outerLeft = angle - halfWidth;
    const outerRight = angle + halfWidth;
    const vertices = [
      [Math.cos(innerLeft) * innerRadius, Math.sin(innerLeft) * innerRadius, innerZ],
      [Math.cos(outerLeft) * outerRadius, Math.sin(outerLeft) * outerRadius, outerZ],
      [Math.cos(outerRight) * outerRadius, Math.sin(outerRight) * outerRadius, outerZ],
      [Math.cos(innerRight) * innerRadius, Math.sin(innerRight) * innerRadius, innerZ],
    ];

    for (const vertexIndex of [0, 1, 2, 0, 2, 3]) {
      positions.push(...vertices[vertexIndex]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

export function createShuttlecock() {
  const root = new THREE.Group();
  root.name = "Feather shuttlecock";
  const spinningBody = new THREE.Group();
  spinningBody.name = "Spinning shuttle body";
  root.add(spinningBody);

  const corkMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8c5a8,
    roughness: 0.96,
  });
  const corkBandMaterial = new THREE.MeshStandardMaterial({
    color: 0xa88f70,
    roughness: 0.82,
  });
  const featherMaterial = new THREE.MeshStandardMaterial({
    color: 0xf3f0e5,
    roughness: 0.92,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const ribMaterial = new THREE.LineBasicMaterial({
    color: 0xcac5b6,
    transparent: true,
    opacity: 0.72,
  });

  const cork = new THREE.Mesh(
    new THREE.SphereGeometry(0.027, 18, 12),
    corkMaterial,
  );
  cork.position.z = 0.018;
  cork.scale.z = 0.72;
  cork.castShadow = true;
  spinningBody.add(cork);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.027, 0.013, 18),
    corkBandMaterial,
  );
  band.rotation.x = Math.PI / 2;
  band.position.z = -0.006;
  band.castShadow = true;
  spinningBody.add(band);

  const feathers = new THREE.Mesh(createFeatherGeometry(), featherMaterial);
  feathers.castShadow = true;
  spinningBody.add(feathers);

  const ribs: number[] = [];
  for (let index = 0; index < 16; index += 1) {
    const angle = index / 16 * Math.PI * 2;
    ribs.push(
      Math.cos(angle) * 0.014,
      Math.sin(angle) * 0.014,
      -0.01,
      Math.cos(angle) * 0.057,
      Math.sin(angle) * 0.057,
      -0.081,
    );
  }
  const ribGeometry = new THREE.BufferGeometry();
  ribGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(ribs, 3),
  );
  spinningBody.add(new THREE.LineSegments(ribGeometry, ribMaterial));

  for (const [z, radius] of [
    [-0.057, 0.043],
    [-0.078, 0.056],
  ] as Array<[number, number]>) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.0015, 5, 28),
      corkBandMaterial,
    );
    ring.position.z = z;
    spinningBody.add(ring);
  }

  root.userData.spinRoot = spinningBody;
  return root;
}
