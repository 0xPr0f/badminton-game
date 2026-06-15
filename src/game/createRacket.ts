import * as THREE from "three";

export function createFirstPersonRacket(accentColor: string) {
  const root = new THREE.Group();
  root.name = "First-person racket";
  const headAnchor = new THREE.Object3D();
  headAnchor.name = "Racket sweet-spot anchor";
  headAnchor.position.set(0, 0.31, 0);
  root.add(headAnchor);
  root.userData.headAnchor = headAnchor;

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    roughness: 0.3,
    metalness: 0.58,
    emissive: new THREE.Color(accentColor).multiplyScalar(0.08),
  });
  const shaftMaterial = new THREE.MeshStandardMaterial({
    color: 0x252a27,
    roughness: 0.22,
    metalness: 0.83,
  });
  const gripMaterial = new THREE.MeshStandardMaterial({
    color: 0x111312,
    roughness: 0.92,
  });
  const stringMaterial = new THREE.LineBasicMaterial({
    color: 0xe3e6de,
    transparent: true,
    opacity: 0.58,
  });
  const gloveMaterial = new THREE.MeshStandardMaterial({
    color: 0x161917,
    roughness: 0.8,
  });

  const head = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 10, 42), frameMaterial);
  head.position.y = 0.31;
  head.scale.y = 1.3;
  head.castShadow = true;
  root.add(head);

  const strings: number[] = [];
  for (let x = -0.12; x <= 0.121; x += 0.03) {
    const normalized = x / 0.155;
    const halfHeight = Math.sqrt(Math.max(0, 1 - normalized * normalized)) * 0.19;
    strings.push(x, 0.31 - halfHeight, 0, x, 0.31 + halfHeight, 0);
  }
  for (let y = -0.16; y <= 0.161; y += 0.03) {
    const normalized = y / 0.2;
    const halfWidth = Math.sqrt(Math.max(0, 1 - normalized * normalized)) * 0.145;
    strings.push(-halfWidth, 0.31 + y, 0, halfWidth, 0.31 + y, 0);
  }
  const stringGeometry = new THREE.BufferGeometry();
  stringGeometry.setAttribute("position", new THREE.Float32BufferAttribute(strings, 3));
  root.add(new THREE.LineSegments(stringGeometry, stringMaterial));

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.27, 10), shaftMaterial);
  shaft.position.y = -0.03;
  shaft.castShadow = true;
  root.add(shaft);

  const throat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.01, 0.045, 10),
    frameMaterial,
  );
  throat.position.y = 0.087;
  throat.castShadow = true;
  root.add(throat);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.22, 12), gripMaterial);
  grip.position.y = -0.275;
  grip.castShadow = true;
  root.add(grip);

  for (let index = 0; index < 6; index += 1) {
    const wrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.031 + index * 0.0008, 0.002, 5, 18),
      shaftMaterial,
    );
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = -0.205 - index * 0.029;
    root.add(wrap);
  }

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), gloveMaterial);
  hand.position.set(0.005, -0.36, 0.015);
  hand.scale.set(0.78, 1.2, 0.88);
  hand.castShadow = true;
  root.add(hand);

  for (let index = 0; index < 3; index += 1) {
    const finger = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.014, 0.065, 4, 8),
      gloveMaterial,
    );
    finger.position.set(-0.032 + index * 0.032, -0.315, 0.035);
    finger.rotation.x = Math.PI / 2.7;
    finger.rotation.z = -0.12 + index * 0.1;
    finger.castShadow = true;
    root.add(finger);
  }

  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 5, 10), gloveMaterial);
  forearm.position.set(0.08, -0.52, 0.08);
  forearm.rotation.z = -0.38;
  forearm.castShadow = true;
  root.add(forearm);

  root.position.set(0.47, -0.4, -0.77);
  root.rotation.set(-0.08, -0.07, -0.2);
  root.scale.setScalar(1.05);

  return root;
}
