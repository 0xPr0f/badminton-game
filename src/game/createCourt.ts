import * as THREE from "three";

export const COURT = {
  doublesWidth: 6.1,
  singlesWidth: 5.18,
  length: 13.4,
  halfLength: 6.7,
  shortService: 1.98,
  doublesLongService: 5.94,
  netHeight: 1.524,
} as const;

const lineHeight = 0.018;
const lineWidth = 0.045;

function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCanvasLabel(
  text: string,
  subtitle: string,
  foreground: string,
  background: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext("2d");

  if (context) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "rgba(255,255,255,0.12)";
    context.lineWidth = 3;
    context.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    context.fillStyle = foreground;
    context.font = "800 104px Arial Narrow, sans-serif";
    context.letterSpacing = "10px";
    context.fillText(text, 50, 132);
    context.fillStyle = "rgba(255,255,255,0.55)";
    context.font = "600 30px Arial, sans-serif";
    context.letterSpacing = "8px";
    context.fillText(subtitle, 54, 195);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addCourtLine(
  group: THREE.Group,
  material: THREE.Material,
  x: number,
  z: number,
  width: number,
  depth: number,
) {
  addBox(group, [width, lineHeight, depth], [x, 0.071, z], material);
}

function createNet() {
  const group = new THREE.Group();
  group.name = "Regulation net";

  const postMaterial = new THREE.MeshStandardMaterial({
    color: 0x181b19,
    metalness: 0.78,
    roughness: 0.28,
  });
  const tapeMaterial = new THREE.MeshStandardMaterial({
    color: 0xf1eee4,
    roughness: 0.65,
  });
  const netMaterial = new THREE.LineBasicMaterial({
    color: 0xd9ddd4,
    transparent: true,
    opacity: 0.37,
  });

  for (const x of [-3.1, 3.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.65, 12), postMaterial);
    post.position.set(x, 0.825, 0);
    post.castShadow = true;
    group.add(post);

    addBox(group, [0.18, 0.08, 0.18], [x, 0.04, 0], postMaterial);
  }

  addBox(group, [6.16, 0.045, 0.036], [0, COURT.netHeight, 0], tapeMaterial);
  addBox(group, [6.08, 0.025, 0.025], [0, 0.78, 0], postMaterial);

  const points: number[] = [];
  const bottom = 0.78;
  const top = COURT.netHeight - 0.035;

  for (let x = -3.04; x <= 3.041; x += 0.152) {
    points.push(x, bottom, 0, x, top, 0);
  }
  for (let y = bottom; y <= top + 0.001; y += 0.12) {
    points.push(-3.04, y, 0, 3.04, y, 0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  group.add(new THREE.LineSegments(geometry, netMaterial));

  return group;
}

function createArenaArchitecture() {
  const group = new THREE.Group();
  group.name = "Foundry Arena";

  const concrete = new THREE.MeshStandardMaterial({
    color: 0x111512,
    roughness: 0.82,
    metalness: 0.1,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x171b18,
    roughness: 0.38,
    metalness: 0.7,
  });
  const seatMaterial = new THREE.MeshStandardMaterial({
    color: 0x20251f,
    roughness: 0.76,
  });
  const acidMaterial = new THREE.MeshBasicMaterial({ color: 0xbdda3d });
  const warmMaterial = new THREE.MeshBasicMaterial({ color: 0xe4ac63 });

  addBox(group, [30, 0.22, 38], [0, -0.17, 0], concrete);

  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 6; tier += 1) {
      addBox(
        group,
        [3.2, 0.48, 26],
        [side * (6.1 + tier * 0.42), 0.22 + tier * 0.44, 0],
        concrete,
      );
      for (let z = -11.5; z <= 11.5; z += 1.05) {
        addBox(
          group,
          [0.42, 0.34, 0.58],
          [side * (4.85 + tier * 0.42), 0.55 + tier * 0.44, z],
          seatMaterial,
        );
      }
    }
  }

  for (let tier = 0; tier < 5; tier += 1) {
    addBox(group, [17, 0.48, 2.8], [0, 0.2 + tier * 0.46, -9.4 - tier * 0.45], concrete);
    for (let x = -7; x <= 7; x += 1.05) {
      addBox(group, [0.55, 0.34, 0.42], [x, 0.54 + tier * 0.46, -8.55 - tier * 0.45], seatMaterial);
    }
  }

  for (const z of [-7.75, 7.75]) {
    addBox(group, [9.2, 0.72, 0.18], [0, 0.42, z], darkMetal);
  }
  for (const x of [-3.95, 3.95]) {
    addBox(group, [0.18, 0.72, 13.8], [x, 0.42, 0], darkMetal);
  }

  for (const x of [-6.7, 6.7]) {
    addBox(group, [0.13, 8.3, 0.13], [x, 4.15, 0], darkMetal);
  }
  for (const z of [-9, 0, 9]) {
    addBox(group, [15, 0.12, 0.12], [0, 8.15, z], darkMetal);
    for (const x of [-5.4, -1.8, 1.8, 5.4]) {
      addBox(group, [0.68, 0.08, 0.34], [x, 8.02, z], warmMaterial);
    }
  }

  addBox(group, [0.05, 0.18, 24], [-4.06, 1.05, 0], acidMaterial);
  addBox(group, [0.05, 0.18, 24], [4.06, 1.05, 0], acidMaterial);

  const arenaLabel = createCanvasLabel("FOUNDRY", "COURT 01  //  TRAINING FACILITY", "#dfff4f", "#101410");
  const labelMaterial = new THREE.MeshBasicMaterial({ map: arenaLabel, toneMapped: false });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.85), labelMaterial);
  board.position.set(0, 4.2, -12.55);
  group.add(board);

  return group;
}

export function createCourtScene() {
  const root = new THREE.Group();

  const courtMaterial = new THREE.MeshStandardMaterial({
    color: 0x2f6b50,
    roughness: 0.68,
    metalness: 0.02,
  });
  const outerCourtMaterial = new THREE.MeshStandardMaterial({
    color: 0x163b2d,
    roughness: 0.78,
  });
  const lineMaterial = new THREE.MeshStandardMaterial({
    color: 0xf2f0e5,
    roughness: 0.58,
    emissive: 0x11120d,
  });

  addBox(root, [10.2, 0.08, 17.8], [0, 0, 0], outerCourtMaterial);
  addBox(root, [COURT.doublesWidth, 0.08, COURT.length], [0, 0.025, 0], courtMaterial);

  addCourtLine(root, lineMaterial, -COURT.doublesWidth / 2, 0, lineWidth, COURT.length);
  addCourtLine(root, lineMaterial, COURT.doublesWidth / 2, 0, lineWidth, COURT.length);
  addCourtLine(root, lineMaterial, 0, -COURT.halfLength, COURT.doublesWidth, lineWidth);
  addCourtLine(root, lineMaterial, 0, COURT.halfLength, COURT.doublesWidth, lineWidth);

  addCourtLine(root, lineMaterial, -COURT.singlesWidth / 2, 0, lineWidth, COURT.length);
  addCourtLine(root, lineMaterial, COURT.singlesWidth / 2, 0, lineWidth, COURT.length);

  for (const side of [-1, 1]) {
    addCourtLine(root, lineMaterial, 0, side * COURT.shortService, COURT.doublesWidth, lineWidth);
    addCourtLine(root, lineMaterial, 0, side * COURT.doublesLongService, COURT.doublesWidth, lineWidth);
    addCourtLine(
      root,
      lineMaterial,
      0,
      side * ((COURT.shortService + COURT.halfLength) / 2),
      lineWidth,
      COURT.halfLength - COURT.shortService,
    );
  }

  root.add(createNet());
  root.add(createArenaArchitecture());
  return root;
}

