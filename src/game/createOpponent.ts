import * as THREE from "three";

function addCapsule(
  parent: THREE.Object3D,
  radius: number,
  length: number,
  position: [number, number, number],
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, length, 6, 12),
    material,
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function createOpponentRacket() {
  const root = new THREE.Group();
  root.name = "Opponent racket";
  const headAnchor = new THREE.Object3D();
  headAnchor.name = "Opponent racket sweet spot";
  headAnchor.position.set(0, 0.25, 0);
  root.add(headAnchor);
  root.userData.headAnchor = headAnchor;

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0xff765f,
    roughness: 0.32,
    metalness: 0.55,
    emissive: 0x35110d,
  });
  const darkMaterial = new THREE.MeshStandardMaterial({
    color: 0x171a18,
    roughness: 0.48,
    metalness: 0.62,
  });
  const stringMaterial = new THREE.LineBasicMaterial({
    color: 0xe8e4d9,
    transparent: true,
    opacity: 0.7,
  });

  const head = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.011, 9, 36),
    frameMaterial,
  );
  head.position.y = 0.25;
  head.scale.y = 1.28;
  head.castShadow = true;
  root.add(head);

  const strings: number[] = [];
  for (let x = -0.105; x <= 0.106; x += 0.035) {
    strings.push(x, 0.09, 0, x, 0.41, 0);
  }
  for (let y = 0.12; y <= 0.39; y += 0.045) {
    strings.push(-0.115, y, 0, 0.115, y, 0);
  }
  const stringGeometry = new THREE.BufferGeometry();
  stringGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(strings, 3),
  );
  root.add(new THREE.LineSegments(stringGeometry, stringMaterial));

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.011, 0.28, 9),
    darkMaterial,
  );
  shaft.position.y = -0.02;
  shaft.castShadow = true;
  root.add(shaft);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.029, 0.19, 10),
    darkMaterial,
  );
  grip.position.y = -0.25;
  grip.castShadow = true;
  root.add(grip);
  return root;
}

export function createOpponentPlayer() {
  const root = new THREE.Group();
  root.name = "Local AI opponent";

  const kit = new THREE.MeshStandardMaterial({
    color: 0x29332d,
    roughness: 0.72,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: 0xff765f,
    roughness: 0.6,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0x8f5e43,
    roughness: 0.86,
  });
  const shoe = new THREE.MeshStandardMaterial({
    color: 0xe9e7df,
    roughness: 0.7,
  });

  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.23, 0.46, 7, 14),
    kit,
  );
  torso.position.y = 1.28;
  torso.scale.set(0.82, 1, 0.58);
  torso.castShadow = true;
  root.add(torso);

  const chestStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.07, 0.025),
    accent,
  );
  chestStripe.position.set(0, 1.37, 0.155);
  chestStripe.castShadow = true;
  root.add(chestStripe);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), skin);
  head.position.y = 1.78;
  head.scale.y = 1.08;
  head.castShadow = true;
  root.add(head);

  const leftLeg = addCapsule(root, 0.075, 0.55, [-0.13, 0.55, 0], kit);
  const rightLeg = addCapsule(root, 0.075, 0.55, [0.13, 0.55, 0], kit);
  leftLeg.name = "Opponent left leg";
  rightLeg.name = "Opponent right leg";

  for (const x of [-0.13, 0.13]) {
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.08, 0.27),
      shoe,
    );
    foot.position.set(x, 0.13, 0.08);
    foot.castShadow = true;
    root.add(foot);
  }

  const leftArm = addCapsule(root, 0.055, 0.42, [-0.27, 1.25, 0], skin);
  leftArm.rotation.z = -0.16;
  const rightArm = addCapsule(root, 0.055, 0.42, [0.27, 1.25, 0], skin);
  rightArm.rotation.z = 0.16;

  const racket = createOpponentRacket();
  const racketHeadAnchor = racket.userData.headAnchor as THREE.Object3D;
  root.add(racket);
  root.userData.racket = racket;
  root.userData.racketHeadAnchor = racketHeadAnchor;
  root.userData.leftLeg = leftLeg;
  root.userData.rightLeg = rightLeg;
  return root;
}
