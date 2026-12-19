/**
 * SubstationCAD 3D — Parametric Procedural 3D Substation Builder
 * Generates accurate Vietnamese EVN / EVNCPC distribution substations in Three.js
 * based on live engineering calculation results.
 */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// --- PROCEDURAL TEXTURE HELPERS ---
function makeConcreteTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 132 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${v},${v},${v - 2},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle spun concrete mold bands
  ctx.strokeStyle = 'rgba(80,84,88,0.18)';
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 38 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  return tex;
}

function makeYardTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6f7770';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 90 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v},${v + 4},${v - 4},0.32)`;
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function makeSignTexture(type, lines) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 360;
  const ctx = c.getContext('2d');

  if (type === 'tba_name') {
    // EVNCPC blue nameplate (500x350mm per drawing Đ-10)
    ctx.fillStyle = '#0c5da5';
    ctx.fillRect(0, 0, 512, 360);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 484, 332);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText('TRẠM BIẾN ÁP', 256, 95);
    ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
    const name = (lines[0] || 'TRẠM BIẾN ÁP 01').replace(/^TBA\s*/i, '');
    ctx.fillText(name.slice(0, 18), 256, 188);
    ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`ĐT: ${lines[1] || '19001909'}`, 256, 280);
  } else if (type === 'danger') {
    // Biển cấm trèo 360x240mm
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 360);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 332);
    // Lightning bolt
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(95, 55); ctx.lineTo(135, 55); ctx.lineTo(100, 165);
    ctx.lineTo(140, 165); ctx.lineTo(75, 305); ctx.lineTo(95, 195);
    ctx.lineTo(58, 195); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CẤM TRÈO !', 320, 108);
    ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ĐIỆN CAO ÁP', 320, 178);
    ctx.fillText('NGUY HIỂM', 320, 232);
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('CHẾT NGƯỜI', 320, 290);
  } else {
    // Biển tên cột xuất tuyến
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 360);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 12;
    ctx.strokeRect(14, 14, 484, 332);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
    ctx.fillText(lines[0] || '477QPH', 256, 125);
    ctx.fillRect(34, 158, 444, 6);
    ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
    ctx.fillText(lines[1] || '56-1/6/6/1', 256, 240);
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#0c5da5';
    ctx.fillText(`EVNCPC  •  ${lines[2] || '19001909'}`, 256, 310);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMbaLabelTexture(kva, voltageLabel, coreType) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 220;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4f6578';
  ctx.fillRect(0, 0, 512, 220);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(24, 24, 464, 172);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 172);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`MBA ${kva} kVA`, 256, 86);
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText(`${voltageLabel}  •  Dyn11`, 256, 134);
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#b91c1c';
  ctx.fillText(coreType === 'amorphous' ? 'LÕI AMORPHOUS — EVNCPC' : 'TÔN SILIC — EVNCPC', 256, 176);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChainLinkTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  for (let i = -128; i <= 256; i += 24) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 5);
  return tex;
}

// --- SHARED MATERIAL LIBRARY ---
export function createMaterialLibrary() {
  const concreteTex = makeConcreteTexture();
  const asphaltTex = makeAsphaltTexture();
  const yardTex = makeYardTexture();
  const fenceTex = makeChainLinkTexture();

  return {
    concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.04 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x6f757b, roughness: 0.92, metalness: 0.02 }),
    leanConcrete: new THREE.MeshStandardMaterial({ color: 0x9b9282, roughness: 0.95, metalness: 0.0 }),
    galvSteel: new THREE.MeshStandardMaterial({ color: 0xbac4ce, metalness: 0.76, roughness: 0.34 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x3b444f, metalness: 0.65, roughness: 0.44 }),
    rebarSteel: new THREE.MeshStandardMaterial({ color: 0x7c4a32, metalness: 0.72, roughness: 0.48 }),
    mbaBody: new THREE.MeshStandardMaterial({ color: 0x5c748a, metalness: 0.45, roughness: 0.40 }),
    mbaBodyExisting: new THREE.MeshStandardMaterial({ color: 0x6b727a, metalness: 0.35, roughness: 0.56 }),
    porcelain: new THREE.MeshStandardMaterial({ color: 0x612716, metalness: 0.08, roughness: 0.14 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x828e9a, metalness: 0.05, roughness: 0.36 }),
    redCap: new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.05, roughness: 0.42 }),
    orangeConduit: new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.05, roughness: 0.48 }),
    hvCable: new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.15, roughness: 0.55 }),
    bareAlu: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.28 }),
    groundCopper: new THREE.MeshStandardMaterial({ color: 0x16a34a, metalness: 0.25, roughness: 0.45 }),
    copperBar: new THREE.MeshStandardMaterial({ color: 0xd97736, metalness: 0.86, roughness: 0.24 }),
    cabinetShell: new THREE.MeshStandardMaterial({ color: 0xdbe2e8, metalness: 0.14, roughness: 0.38 }),
    cabinetInner: new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.1, roughness: 0.5 }),
    phaseA: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 }),
    phaseB: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 }),
    phaseC: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    phaseN: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }),
    mccbBody: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, roughness: 0.08, metalness: 0.1 }),
    yard: new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.92, metalness: 0.0 }),
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88, metalness: 0.02 }),
    soilCutaway: new THREE.MeshStandardMaterial({ color: 0x5b4634, roughness: 0.95, transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
    safetyZone: new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    safetyEdge: new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }),
    kioskShell: new THREE.MeshStandardMaterial({ color: 0x3f6a58, metalness: 0.32, roughness: 0.45 }),
    kioskRoof: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.85 }),
    fenceWire: new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide, metalness: 0.65, roughness: 0.35 }),
    energyPulse: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  };
}

function tagPart(obj, info) {
  obj.userData.partInfo = info;
  obj.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      c.userData.partInfo = info;
    }
  });
  return obj;
}

function createCatenaryTube(pStart, pEnd, sag, radius, mat, segments = 22) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = new THREE.Vector3().lerpVectors(pStart, pEnd, t);
    p.y -= 4 * sag * t * (1 - t);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geom = new THREE.TubeGeometry(curve, segments, radius, 8, false);
  const mesh = new THREE.Mesh(geom, mat);
  return { mesh, curve };
}

function createSmoothCable(points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, Math.max(16, points.length * 8), radius, 8, false);
  const mesh = new THREE.Mesh(geom, mat);
  return { mesh, curve };
}

// --- DETAILED EQUIPMENT BUILDERS ---

function createRibbedInsulator(height, radius, sheds, mat, topCapMat = null) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.42, radius * 0.46, height, 12), mat);
  core.position.y = height / 2;
  g.add(core);

  for (let i = 0; i < sheds; i++) {
    const t = (i + 0.6) / (sheds + 0.5);
    const shed = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius, height / (sheds * 1.9), 14), mat);
    shed.position.y = t * height;
    g.add(shed);
  }
  if (topCapMat) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.72, 0.09, 12), topCapMat);
    cap.position.y = height + 0.02;
    g.add(cap);
  }
  return g;
}

function createPoleCap3D(x, z, aboveBaseM, capInfo, topR, mats) {
  const g = new THREE.Group();
  const extH = capInfo.height_m || 1.5;
  const sleeveH = capInfo.sleeve_m || 0.55;
  const capR = Math.max(topR + 0.012, (capInfo.dia_m || 0.219) / 2);

  // Đoạn ống thép lồng ôm đầu cột BTLT + 2 cổ dê siết bu-lông
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(capR + 0.008, capR + 0.010, sleeveH, 16),
    mats.galvSteel
  );
  sleeve.position.set(x, aboveBaseM - sleeveH / 2 + 0.04, z);
  g.add(sleeve);

  for (const bandOff of [-sleeveH + 0.12, -0.06]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(capR * 2.35, 0.055, 0.07), mats.darkSteel);
    band.position.set(x, aboveBaseM + bandOff, z);
    g.add(band);
  }

  // Bản bích chuyển tiếp tại đỉnh BTLT
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(capR * 1.25, capR * 1.25, 0.04, 16), mats.galvSteel);
  flange.position.set(x, aboveBaseM + 0.03, z);
  g.add(flange);

  if (capInfo.type === 'truss_u120') {
    for (const sx of [-0.09, 0.09]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, extH, 0.12), mats.galvSteel);
      leg.position.set(x + sx, aboveBaseM + extH / 2 + 0.03, z);
      g.add(leg);
    }
    const tiers = Math.max(2, Math.round(extH / 0.55));
    for (let i = 0; i < tiers; i++) {
      const by = aboveBaseM + 0.06 + (i + 0.5) * (extH / tiers);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.04), mats.galvSteel);
      brace.position.set(x, by, z);
      brace.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.65;
      g.add(brace);
    }
  } else {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(capR * 0.92, capR, extH, 16), mats.galvSteel);
    pipe.position.set(x, aboveBaseM + extH / 2 + 0.03, z);
    g.add(pipe);
  }

  const topPlate = new THREE.Mesh(new THREE.CylinderGeometry(capR * 1.15, capR * 1.15, 0.04, 16), mats.galvSteel);
  topPlate.position.set(x, aboveBaseM + extH + 0.02, z);
  g.add(topPlate);

  return tagPart(g, {
    title: 'Chụp đầu cột thép mạ kẽm nối dài ngọn cột',
    code: `${capInfo.type === 'truss_u120' ? 'CĐC-U120' : 'CĐC-D219'}-${extH}m`,
    specs: `Nối cao thêm +${extH.toFixed(2)}m | Đoạn lồng ôm đỉnh cột ${sleeveH}m + mặt bích siết bu-lông M18`,
    category: 'Nâng cao trình đầu cột BTLT',
  });
}

function createBTLTPole(x, z, aboveBaseM, buriedM, topR, botR, mats, labelInfo, capInfo = null) {
  const g = new THREE.Group();
  const totalH = aboveBaseM + buriedM;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, totalH, 20), mats.concrete);
  shaft.position.set(x, (aboveBaseM - buriedM) / 2, z);
  g.add(shaft);

  // Pole top galvanized weather cap (or full extension hood if enabled)
  if (capInfo && capInfo.enabled && capInfo.height_m > 0) {
    g.add(createPoleCap3D(x, z, aboveBaseM, capInfo, topR, mats));
  } else {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(topR * 1.04, topR * 1.04, 0.05, 20), mats.galvSteel);
    cap.position.set(x, aboveBaseM + 0.02, z);
    g.add(cap);
  }

  return tagPart(g, labelInfo);
}

function createSteelStrut(pA, pB, thick, mat) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), mat);
  mesh.position.copy(pA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function createLatticeSteelTower(x, z, aboveH, botW, topW, mats, labelInfo) {
  const g = new THREE.Group();
  const baseY = 0.25; // Đỉnh cổ móng BTCT nổi +0,25m
  const topY = Math.max(aboveH, 6.0);
  const h = topY - baseY;
  const hb = botW / 2;
  const ht = topW / 2;

  // 1) 4 thanh biên góc thép hình L75-L90 thu dần từ chân (0,95m) lên đỉnh (0,44m)
  const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const cornerAt = (t, sx, sz) => new THREE.Vector3(
    x + sx * THREE.MathUtils.lerp(hb, ht, t),
    baseY + t * h,
    z + sz * THREE.MathUtils.lerp(hb, ht, t)
  );
  signs.forEach(([sx, sz]) => {
    g.add(createSteelStrut(cornerAt(0, sx, sz), cornerAt(1, sx, sz), 0.068, mats.galvSteel));
    // Bản mã góc chân cột (gusset) tại mặt bích
    const gus = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.14), mats.darkSteel);
    gus.position.set(x + sx * hb, baseY + 0.11, z + sz * hb);
    g.add(gus);
  });

  // 2) Các khoang giằng ngang + thanh chéo chữ X trên cả 4 mặt giàn thép
  const nBays = Math.max(8, Math.round(h / 1.05));
  for (let i = 0; i <= nBays; i++) {
    const t = i / nBays;
    // Thanh giằng ngang khung vuông 4 cạnh
    for (let f = 0; f < 4; f++) {
      const [sx1, sz1] = signs[f];
      const [sx2, sz2] = signs[(f + 1) % 4];
      g.add(createSteelStrut(cornerAt(t, sx1, sz1), cornerAt(t, sx2, sz2), 0.036, mats.galvSteel));
    }
    if (i < nBays) {
      const tNext = (i + 1) / nBays;
      for (let f = 0; f < 4; f++) {
        const [sx1, sz1] = signs[f];
        const [sx2, sz2] = signs[(f + 1) % 4];
        const p00 = cornerAt(t, sx1, sz1);
        const p01 = cornerAt(t, sx2, sz2);
        const p10 = cornerAt(tNext, sx1, sz1);
        const p11 = cornerAt(tNext, sx2, sz2);
        // Thanh giằng chéo X kép trên mỗi mặt khoang
        g.add(createSteelStrut(p00, p11, 0.028, mats.galvSteel));
        g.add(createSteelStrut(p01, p10, 0.028, mats.galvSteel));
      }
    }
  }

  // 3) Mặt bích đỉnh cột + bản mã chân cột & 8 bu-lông neo M24
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.08, 0.045, topW + 0.08), mats.galvSteel);
  topCap.position.set(x, topY + 0.02, z);
  g.add(topCap);

  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(botW + 0.22, 0.045, botW + 0.22), mats.darkSteel);
  basePlate.position.set(x, baseY + 0.022, z);
  g.add(basePlate);

  // 8 bu-lông neo M24 có đai ốc nổi trên mặt bích chân cột
  const boltOff = hb + 0.055;
  const boltPts = [
    [-boltOff, -boltOff], [-boltOff * 0.42, -boltOff], [boltOff * 0.42, -boltOff], [boltOff, -boltOff],
    [-boltOff, boltOff], [-boltOff * 0.42, boltOff], [boltOff * 0.42, boltOff], [boltOff, boltOff],
  ];
  boltPts.forEach(([bx, bz]) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), mats.galvSteel);
    bolt.position.set(x + bx, baseY + 0.07, z + bz);
    g.add(bolt);
  });

  // 4) Chốt leo cột dọc thanh biên trái (-X, +Z) từ +2.2m lên tới đỉnh
  for (let yStep = 2.4; yStep < topY - 0.5; yStep += 0.42) {
    const t = (yStep - baseY) / h;
    const pLeg = cornerAt(t, -1, 1);
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), mats.darkSteel);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(pLeg.x - 0.08, yStep, pLeg.z);
    g.add(rung);
  }

  return tagPart(g, labelInfo);
}

function createSteelTowerFoundation(x, z, botW, mats) {
  const g = new THREE.Group();
  const depthM = 1.9;
  const len = 1.8;
  const wid = 1.8;

  // BT lót móng M100 (dày 100mm)
  const lean = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.12, wid + 0.2), mats.leanConcrete);
  lean.position.set(x, -depthM - 0.06, z);
  g.add(lean);

  // Đế móng BTCT M150/B15 (1800×1800×450mm)
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, wid), mats.concreteDark);
  baseBlock.position.set(x, -depthM + 0.225, z);
  g.add(baseBlock);

  // Cổ móng trụ vuông BTCT nổi +0,25m đỡ bản mã chân cột sắt
  const neckW = Math.max(1.22, botW + 0.28);
  const neckH = depthM - 0.45 + 0.25;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(neckW, neckH, neckW), mats.concrete);
  neck.position.set(x, -depthM + 0.45 + neckH / 2, z);
  g.add(neck);

  // Lồng cốt thép móng (hiển thị khi X-Ray)
  for (let i = -3; i <= 3; i++) {
    const barX = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len - 0.18, 6), mats.rebarSteel);
    barX.rotation.z = Math.PI / 2;
    barX.position.set(x, -depthM + 0.14, z + i * (wid / 7.5));
    const barZ = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, wid - 0.18, 6), mats.rebarSteel);
    barZ.rotation.x = Math.PI / 2;
    barZ.position.set(x + i * (len / 7.5), -depthM + 0.17, z);
    g.add(barX, barZ);
  }

  return tagPart(g, {
    title: 'Móng cột sắt BTCT có bu lông neo (M-CS)',
    code: 'M-CS',
    specs: 'KT: 1800×1800×1900mm | BT M150: 2,35m³ | BT lót M100: 0,40m³ | Cốt thép: 165kg | 8×Bulông neo M24×900',
    category: 'Phần Xây dựng — Móng cột sắt',
  });
}

function createSteelTowerMBASupport(towerX, mbaX, yMba, mbaDims, halfWAtMba, halfWAtBrace, mats) {
  // Đúng kết cấu bản vẽ mẫu TBA-130 (XĐMBA-CS): 2×U160 L=2200 ôm mặt trụ sắt + 2×U80 đỡ MBA + 2×L70x70x7 thanh chống xiên vào thân trụ (KHÔNG có TC-MBA đứng xuống đất)
  const g = new THREE.Group();
  const beamLen = 2.20;
  const beamStartX = towerX - halfWAtMba - 0.12;
  const beamCenterX = beamStartX + beamLen / 2;
  const beamHalfZ = Math.max(0.36, halfWAtMba + 0.05);

  for (const s of [-1, 1]) {
    // 2 dầm chính U160x68-5,0 (L=2200)
    const uBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.16, 0.072), mats.galvSteel);
    uBeam.position.set(beamCenterX, yMba - 0.08, s * beamHalfZ);
    g.add(uBeam);

    // 2 thanh chống xiên L70x70x7 (L=2680) chống từ đầu dầm U160 về thân trụ sắt ở cao trình thấp hơn ~1,1m
    const pTop = new THREE.Vector3(beamStartX + beamLen - 0.22, yMba - 0.14, s * beamHalfZ);
    const pBot = new THREE.Vector3(towerX + halfWAtBrace, yMba - 1.15, s * (halfWAtBrace + 0.02));
    g.add(createSteelStrut(pTop, pBot, 0.068, mats.galvSteel));

    // Cùm siết thanh chống vào trụ sắt (L70x70x7)
    const lowerClamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, (halfWAtBrace + 0.12) * 2), mats.darkSteel);
    lowerClamp.position.set(towerX + halfWAtBrace + 0.02, yMba - 1.15, 0);
    g.add(lowerClamp);
  }

  // 2 thanh đỡ chân đế MBA U80x40-4,5 (L=800) đặt ngang trên dầm chính
  for (const dx of [-mbaDims.l * 0.28, mbaDims.l * 0.28]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, beamHalfZ * 2 + 0.12), mats.galvSteel);
    seat.position.set(mbaX + dx, yMba + 0.02, 0);
    g.add(seat);
  }

  // Thanh cùm ôm lưng trụ sắt (L70x70x7 L=260)
  const rearClamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, beamHalfZ * 2 + 0.14), mats.darkSteel);
  rearClamp.position.set(towerX - halfWAtMba - 0.04, yMba - 0.08, 0);
  g.add(rearClamp);

  return tagPart(g, {
    title: 'Xà đỡ MBA cột sắt (XĐMBA-CS — TBA-130)',
    code: 'TBA-130 / XĐMBA-CS',
    specs: '2×U160×68-5,0 (L=2200) + 2×U80 đỡ MBA + 2×L70×70×7 chống xiên vào thân trụ sắt | KL mạ kẽm: 164,50 kg',
    category: 'Phần Xây dựng — Xà đỡ MBA cột sắt',
  });
}

function createPoleFoundation(x, z, fndSpecOrType, buriedM, mats) {
  const g = new THREE.Group();
  const fndSpec = (fndSpecOrType && typeof fndSpecOrType === 'object') ? fndSpecOrType : null;
  const fndCode = fndSpec ? (fndSpec.display_code || fndSpec.code || 'MT-1') : String(fndSpecOrType || 'MT-1');
  const isDouble = fndSpec ? Boolean(fndSpec.is_double) : /^MT[DĐ]/i.test(fndCode);
  const len = fndSpec ? Math.max(1.2, ((fndSpec.body_l_mm || fndSpec.length_mm || (isDouble ? 2200 : 1900)) / 1000)) : (isDouble ? 2.4 : 1.9);
  const wid = fndSpec ? Math.max(1.0, ((fndSpec.body_w_mm || fndSpec.width_mm || (isDouble ? 1800 : 1400)) / 1000)) : (isDouble ? 2.0 : 1.4);
  const depthM = fndSpec && fndSpec.depth_mm ? (fndSpec.depth_mm / 1000) : buriedM;

  // BT lót móng M100 (dày 0.1m, rộng hơn mỗi phía 100mm theo DZTA-36/46C)
  const lean = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.10, wid + 0.2), mats.leanConcrete);
  lean.position.set(x, -depthM - 0.05, z);
  g.add(lean);

  // Bệ móng chính BT M150 đá 20x40
  const baseH = isDouble ? 0.40 : 0.42;
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(len, baseH, wid), mats.concreteDark);
  baseBlock.position.set(x, -depthM + baseH / 2, z);
  g.add(baseBlock);

  // Cổ móng BT chèn M200 đá 10x20
  const neckW = isDouble ? Math.min(len - 0.2, Math.max(1.2, len * 0.68)) : Math.min(len - 0.2, 0.85);
  const neckD = isDouble ? Math.min(wid - 0.2, Math.max(0.8, wid * 0.56)) : Math.min(wid - 0.2, 0.85);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(neckW, 0.60, neckD), mats.concrete);
  neck.position.set(x, -depthM + baseH + 0.30, z);
  g.add(neck);

  // Lưới thép cốt móng (hiển thị khi X-Ray)
  const rebarGroup = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const barX = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, len - 0.14, 6), mats.rebarSteel);
    barX.rotation.z = Math.PI / 2;
    barX.position.set(x, -depthM + 0.12, z + i * (wid / 7.5));
    rebarGroup.add(barX);
  }
  g.add(rebarGroup);

  const specsStr = fndSpec
    ? `KT: ${fndSpec.length_mm}×${fndSpec.width_mm}×${fndSpec.depth_mm}mm | Lót M100: ${fndSpec.bt_lot_m3}m³ · Móng M150: ${fndSpec.bt_mong_m3}m³ · Chèn M200: ${fndSpec.bt_chen_m3}m³ | Thép: ${fndSpec.rebar_kg}kg · VK: ${fndSpec.formwork_m2 ?? 0}m²`
    : `KT: ${(len * 1000).toFixed(0)}×${(wid * 1000).toFixed(0)}×${(depthM * 1000).toFixed(0)}mm`;

  return tagPart(g, {
    title: fndSpec?.name || (isDouble ? `Móng cột BTLT đôi ${fndCode}` : `Móng cột BTLT đơn ${fndCode}`),
    code: fndCode,
    specs: specsStr,
    category: 'Phần Xây dựng — Nền móng',
  });
}

function createTopLineCrossarm(x, y, z, armType, voltageKv, mats, alongZ = true) {
  // alongZ = true: xà vuông góc với tuyến đường dây dọc trục X (chuẩn thực tế đường dây chạy dọc đường!)
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const inner = new THREE.Group();
  if (alongZ) inner.rotation.y = Math.PI / 2;
  g.add(inner);

  const is35 = voltageKv >= 30;
  const insH = is35 ? 0.36 : 0.27;
  const insPts = [];

  const pushWorldPt = (lx, ly, lz) => {
    if (alongZ) {
      // rotation.y = +PI/2 maps local (lx, ly, lz) -> world (lz, ly, -lx)
      insPts.push(new THREE.Vector3(x + lz, y + ly, z - lx));
    } else {
      insPts.push(new THREE.Vector3(x + lx, y + ly, z + lz));
    }
  };

  if (armType === 'XTG-2LTN') {
    const barBot = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.08, 0.24), mats.galvSteel);
    inner.add(barBot);
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.32, 0.16), mats.galvSteel);
    leftLeg.position.set(-0.42, 0.56, 0);
    leftLeg.rotation.z = -0.58;
    inner.add(leftLeg);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.32, 0.16), mats.galvSteel);
    rightLeg.position.set(0.42, 0.56, 0);
    rightLeg.rotation.z = 0.58;
    inner.add(rightLeg);

    const coords = [[0.75, 0.04], [0, 1.12], [-0.75, 0.04]];
    coords.forEach(([ox, oy]) => {
      const ins = createRibbedInsulator(insH, 0.075, is35 ? 5 : 4, mats.porcelain);
      ins.position.set(ox, oy, 0);
      inner.add(ins);
      pushWorldPt(ox, oy + insH, 0);
    });
  } else if (armType === 'NG') {
    const beamF = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.08), mats.galvSteel);
    beamF.position.z = 0.12;
    const beamB = beamF.clone();
    beamB.position.z = -0.12;
    inner.add(beamF, beamB);
    [0.78, 0, -0.78].forEach((ox) => {
      const ins = createRibbedInsulator(insH, 0.075, is35 ? 5 : 4, mats.polymer);
      ins.position.set(ox, 0.04, 0);
      inner.add(ins);
      pushWorldPt(ox, 0.04 + insH, 0);
    });
  } else {
    // ĐT-10T: Xà đỡ thẳng (exact geometry from bv_Xa-Dothang.png)
    const mainBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.07), mats.galvSteel);
    inner.add(mainBar);
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), mats.galvSteel);
    lLeg.position.set(-0.18, 0.34, 0); lLeg.rotation.z = -0.35;
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), mats.galvSteel);
    rLeg.position.set(0.18, 0.34, 0); rLeg.rotation.z = 0.35;
    inner.add(lLeg, rLeg);

    [[0.68, 0.04], [0, 0.66], [-0.68, 0.04]].forEach(([ox, oy]) => {
      const ins = createRibbedInsulator(insH, 0.07, is35 ? 5 : 4, mats.porcelain);
      ins.position.set(ox, oy, 0);
      inner.add(ins);
      pushWorldPt(ox, oy + insH, 0);
    });
  }

  tagPart(g, {
    title: `Xà đường dây đỉnh cột (${armType})`,
    code: armType,
    specs: `Cấp điện áp ${voltageKv}kV | 03 sứ đứng Pinpost/Polymer đặt vuông góc hướng tuyến | Thép mạ kẽm`,
    category: 'Phần Xây dựng — Xà đỉnh cột',
  });
  return { group: g, wirePoints: insPts };
}

function createLACrossarm(x, y, z, elec, mats, opts = {}) {
  // XSĐ-CSV-LT(1.0) — exact from tap1_p80.png, aligned to explicit phaseXs so ZERO wires cross!
  const { phaseXs = null, withPinInsulators = true, spanBeamWidth = null } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const localXs = phaseXs ? phaseXs.map((px) => px - x) : [0.46, 0.96, 1.46];
  const minX = Math.min(-0.22, ...localXs) - 0.14;
  const maxX = Math.max(0.22, ...localXs) + 0.14;
  const barLen = spanBeamWidth || (maxX - minX);
  const barCenter = spanBeamWidth ? 0 : (minX + maxX) / 2;

  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.07, 0.07), mats.galvSteel);
  bar1.position.set(barCenter, 0, 0.13);
  const bar2 = bar1.clone();
  bar2.position.z = -0.13;
  g.add(bar1, bar2);

  // Clamp bolts at pole
  if (!spanBeamWidth) {
    for (const bx of [-0.15, 0.15]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), mats.darkSteel);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(bx, 0, 0);
      g.add(bolt);
    }
  }

  const laTops = [];
  const pinTops = [];
  localXs.forEach((ox) => {
    if (withPinInsulators) {
      const pin = createRibbedInsulator(0.26, 0.062, 4, mats.porcelain);
      pin.position.set(ox, 0.035, -0.13);
      g.add(pin);
      pinTops.push(new THREE.Vector3(x + ox, y + 0.30, z - 0.13));
    }
    const la = createRibbedInsulator(0.36, 0.052, 6, mats.polymer, mats.redCap);
    la.position.set(ox, 0.035, withPinInsulators ? 0.13 : 0.0);
    g.add(la);
    laTops.push(new THREE.Vector3(x + ox, y + 0.40, z + (withPinInsulators ? 0.13 : 0.0)));
  });

  // Thanh tiếp địa nối đáy 3 chống sét van
  const gndSpan = Math.max(1.1, (localXs[2] - localXs[0]) + 0.25);
  const gndMid = (localXs[0] + localXs[2]) / 2;
  const gndBar = new THREE.Mesh(new THREE.BoxGeometry(gndSpan, 0.016, 0.03), mats.groundCopper);
  gndBar.position.set(gndMid, -0.045, withPinInsulators ? 0.13 : 0.0);
  g.add(gndBar);

  tagPart(g, {
    title: `Xà sứ đỡ & Chống sét van (${elec.la_code})`,
    code: 'XSĐ-CSV-LT(1.0)',
    specs: `2×L70x70x7 (mạ kẽm nhúng nóng) | 03 CSV ${elec.la_code} đường rò ≥31mm/kV + nắp chụp silicon`,
    category: 'Thiết bị bảo vệ quá áp',
  });
  return { group: g, laTops, pinTops };
}

function createFCOCrossarm(x, y, z, elec, mats, fcoClosed = true, opts = {}) {
  // XCC-LT(2.0) — exact from tap1_p81.png, aligned vertically right under phaseXs!
  const { phaseXs = null, spanBeamWidth = null } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const localXs = phaseXs ? phaseXs.map((px) => px - x) : [0.46, 0.96, 1.46];
  const minX = Math.min(-0.22, ...localXs) - 0.14;
  const maxX = Math.max(0.22, ...localXs) + 0.14;
  const barLen = spanBeamWidth || (maxX - minX);
  const barCenter = spanBeamWidth ? 0 : (minX + maxX) / 2;

  const bar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.08, 0.08), mats.galvSteel);
  bar.position.set(barCenter, 0, 0.13);
  g.add(bar);

  if (!spanBeamWidth) {
    const clampBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.08), mats.galvSteel);
    clampBack.position.set(0, 0, -0.14);
    g.add(clampBack);
  } else {
    const barBack = bar.clone();
    barBack.position.z = -0.13;
    g.add(barBack);
  }

  const fcoTops = [];
  const fcoBots = [];
  const fusePivots = [];

  localXs.forEach((ox) => {
    const unit = new THREE.Group();
    unit.position.set(ox, 0.02, 0.22);

    const brk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.20), mats.galvSteel);
    brk.position.set(0, 0, -0.05);
    unit.add(brk);

    // Polymer ribbed body (angled slightly forward like real FCO)
    const body = createRibbedInsulator(0.38, 0.045, 7, mats.polymer);
    body.rotation.x = Math.PI / 2 - 0.35;
    body.position.set(0, 0.02, 0.02);
    unit.add(body);

    // Top & bottom red silicone caps
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 10), mats.redCap);
    topCap.position.set(0, 0.24, 0.28);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.07, 10), mats.redCap);
    botCap.position.set(0, -0.16, 0.18);
    unit.add(topCap, botCap);

    // Hinged Fuse Tube (Ống chì tự rơi)
    const pivot = new THREE.Group();
    pivot.position.set(0, -0.14, 0.20);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), mats.cabinetShell);
    tube.position.set(0, 0.20, 0.05);
    tube.rotation.x = 0.22;
    const tipRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 14), mats.copperBar);
    tipRing.position.set(0, 0.40, 0.10);
    pivot.add(tube, tipRing);
    pivot.rotation.x = fcoClosed ? 0 : 1.75;
    unit.add(pivot);
    fusePivots.push(pivot);

    g.add(unit);
    fcoTops.push(new THREE.Vector3(x + ox, y + 0.28, z + 0.50));
    fcoBots.push(new THREE.Vector3(x + ox, y - 0.16, z + 0.40));
  });

  tagPart(g, {
    title: `Xà cầu chì tự rơi ${elec.fco_code}`,
    code: 'XCC-LT(2.0)',
    specs: `L80x8 (mạ kẽm nhúng nóng) | 03 ${elec.fco_code} + Dây chảy ${elec.fuse_code} | Trạng thái: ${fcoClosed ? 'ĐANG ĐÓNG' : 'ĐANG CẮT'}`,
    category: 'Thiết bị đóng cắt trung áp',
  });
  return { group: g, fcoTops, fcoBots, fusePivots };
}

function createTransformer3D(x, y, z, dims, elec, mats, opts = {}) {
  const { isExisting = false, thermalMode = false, loadPct = 68, laMount = 'crossarm' } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const { l, w, h, fin_depth, fin_count } = dims;
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;

  let bodyMat = isExisting ? mats.mbaBodyExisting : mats.mbaBody;
  if (thermalMode && !isExisting) {
    // Thermal color mapping based on oil temp / load %
    const t = Math.min(1, Math.max(0, (elec.oil_temp_c - 45) / 55));
    const col = new THREE.Color().setHSL(0.62 - t * 0.62, 0.85, 0.48);
    bodyMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.22, roughness: 0.38, metalness: 0.3 });
  }

  // Base skid channels (chân đế MBA)
  for (const sx of [-l * 0.34, l * 0.34]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, w + 0.14), mats.darkSteel);
    skid.position.set(sx, 0.04, 0);
    g.add(skid);
  }

  // Main oil tank
  const tank = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), bodyMat);
  tank.position.y = 0.08 + h / 2;
  g.add(tank);

  // Top bolted cover flange
  const lid = new THREE.Mesh(new THREE.BoxGeometry(l + 0.08, 0.055, w + 0.08), bodyMat);
  lid.position.y = 0.08 + h + 0.025;
  g.add(lid);

  // Corrugated cooling radiator fins (front & back + sides)
  const finH = h * 0.78;
  const finThick = 0.022;
  const spanL = l - 0.14;
  for (let i = 0; i < fin_count; i++) {
    const fx = -spanL / 2 + (spanL * i) / Math.max(1, fin_count - 1);
    const finF = new THREE.Mesh(new THREE.BoxGeometry(finThick, finH, fin_depth), bodyMat);
    finF.position.set(fx, 0.08 + h * 0.52, w / 2 + fin_depth / 2);
    const finB = finF.clone();
    finB.position.z = -(w / 2 + fin_depth / 2);
    g.add(finF, finB);
  }
  // End fins
  const endCount = Math.max(4, Math.floor(fin_count / 2.5));
  for (let i = 0; i < endCount; i++) {
    const fz = -(w * 0.35) + (w * 0.70 * i) / Math.max(1, endCount - 1);
    const finR = new THREE.Mesh(new THREE.BoxGeometry(fin_depth * 0.72, finH, finThick), bodyMat);
    finR.position.set(l / 2 + fin_depth * 0.36, 0.08 + h * 0.52, fz);
    const finL = finR.clone();
    finL.position.x = -(l / 2 + fin_depth * 0.36);
    g.add(finR, finL);
  }

  // Oil conservator cylinder (bình dầu phụ) — pushed slightly further back if TĐ-CSV mounts on lid
  const consR = Math.min(0.18, w * 0.22);
  const consL = l * 0.62;
  const consZ = laMount === 'mba_lid' && !isExisting ? -(w * 0.42) : -(w * 0.26);
  const consY = laMount === 'mba_lid' && !isExisting ? (0.08 + h + 0.34) : (0.08 + h + 0.28);
  const cons = new THREE.Mesh(new THREE.CylinderGeometry(consR, consR, consL, 18), bodyMat);
  cons.rotation.z = Math.PI / 2;
  cons.position.set(-l * 0.08, consY, consZ);
  g.add(cons);

  // Oil level gauge disc on conservator end
  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(consR * 0.52, consR * 0.52, 0.03, 14), mats.cabinetShell);
  gauge.rotation.z = Math.PI / 2;
  gauge.position.set(-l * 0.08 + consL / 2 + 0.01, consY, consZ);
  g.add(gauge);

  // Nameplate plaque on front side
  if (!isExisting) {
    const lblTex = makeMbaLabelTexture(elec.mba_kva, vLabel, elec.core_type);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(0.68, l * 0.52), 0.28),
      new THREE.MeshBasicMaterial({ map: lblTex })
    );
    plate.position.set(0, 0.08 + h * 0.56, w / 2 + fin_depth + 0.015);
    g.add(plate);
  }

  // 3 HV Porcelain Bushings (Sứ trung áp) + red caps
  const hvPoints = [];
  const hvH = elec.voltage_hv_kv >= 30 ? 0.52 : 0.40;
  const hvSpread = Math.min(l * 0.30, 0.44);
  const hvZ = laMount === 'mba_lid' && !isExisting ? 0.08 : 0.06;
  [-hvSpread, 0, hvSpread].forEach((bx) => {
    const bush = createRibbedInsulator(hvH, 0.055, elec.voltage_hv_kv >= 30 ? 6 : 5, mats.porcelain, mats.redCap);
    bush.position.set(bx, 0.08 + h + 0.04, hvZ);
    g.add(bush);
    hvPoints.push(new THREE.Vector3(x + bx, y + 0.08 + h + 0.06 + hvH, z + hvZ));
  });

  // Optional: TĐ-CSV (L50x50x5 galvanized steel bracket mounting 3× LA directly on MBA top cover, per BV_P11!)
  const laLidPoints = [];
  if (laMount === 'mba_lid' && !isExisting) {
    const laZ = -0.15;
    const brkY = 0.08 + h + 0.08;
    const laGroup = new THREE.Group();
    // Main horizontal L50x50x5 steel rail bolted to cover flange
    const rail = new THREE.Mesh(new THREE.BoxGeometry(hvSpread * 2 + 0.24, 0.05, 0.05), mats.galvSteel);
    rail.position.set(0, brkY, laZ);
    laGroup.add(rail);
    // 2 vertical standoffs bolted to MBA cover
    for (const sx of [-hvSpread * 0.72, hvSpread * 0.72]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.05), mats.galvSteel);
      leg.position.set(sx, brkY - 0.03, laZ);
      laGroup.add(leg);
    }
    // Common ground copper bar under the 3 LA bases (BV_P12)
    const gndBar = new THREE.Mesh(new THREE.BoxGeometry(hvSpread * 2 + 0.16, 0.015, 0.028), mats.groundCopper);
    gndBar.position.set(0, brkY - 0.035, laZ - 0.02);
    laGroup.add(gndBar);

    const laH = elec.voltage_hv_kv >= 30 ? 0.44 : 0.36;
    [-hvSpread, 0, hvSpread].forEach((bx) => {
      const laUnit = createRibbedInsulator(laH, 0.048, elec.voltage_hv_kv >= 30 ? 7 : 6, mats.polymer, mats.redCap);
      laUnit.position.set(bx, brkY + 0.025, laZ);
      laGroup.add(laUnit);
      laLidPoints.push(new THREE.Vector3(x + bx, y + brkY + 0.045 + laH, z + laZ));

      // Short insulated copper bridge jumper from LA top to HV bushing tip
      const jumper = createSmoothCable([
        new THREE.Vector3(bx, brkY + 0.045 + laH, laZ),
        new THREE.Vector3(bx, Math.max(brkY + 0.045 + laH, 0.08 + h + 0.06 + hvH) + 0.08, (laZ + hvZ) / 2),
        new THREE.Vector3(bx, 0.08 + h + 0.06 + hvH, hvZ),
      ], 0.011, mats.hvCable);
      laGroup.add(jumper.mesh);
    });

    tagPart(laGroup, {
      title: `Giá lắp CSV trên nắp MBA (TĐ-CSV) & 03 ${elec.la_code}`,
      code: 'TĐ-CSV',
      specs: `Thép L50x50x5 mạ kẽm (4,22 kg) bắt trực tiếp trên nắp máy + 03 ${elec.la_code} nối đất chung M35`,
      category: 'Thiết bị bảo vệ quá áp trên MBA',
    });
    g.add(laGroup);
  }

  // 4 LV Bushings (Sứ hạ áp A-B-C-N)
  const lvPoints = [];
  const lvPhaseMats = [mats.phaseA, mats.phaseB, mats.phaseC, mats.phaseN];
  for (let i = 0; i < 4; i++) {
    const bx = -l * 0.27 + (l * 0.54 * i) / 3;
    const lvBush = createRibbedInsulator(0.18, 0.032, 3, mats.porcelain, lvPhaseMats[i]);
    lvBush.position.set(bx, 0.08 + h + 0.04, w * 0.34);
    g.add(lvBush);
    lvPoints.push(new THREE.Vector3(x + bx, y + 0.08 + h + 0.22, z + w * 0.34));
  }

  tagPart(g, {
    title: isExisting ? 'Máy biến áp hiện hữu (trạm cạnh bên)' : `Máy biến áp 3 pha ${elec.mba_kva} kVA (${vLabel})`,
    code: `${vLabel}-${elec.mba_kva}kVA`,
    specs: `Lõi ${elec.core_type === 'amorphous' ? 'Amorphous' : 'Tôn silic'} | Po=${elec.po_w}W, Pk=${elec.pk_w}W, Uk=${elec.uk_pct}% | Khối lượng ${elec.mba_mass_kg}kg | Dầu ${elec.oil_volume_l}L | Nhiệt độ dầu ~${elec.oil_temp_c}°C`,
    category: 'Thiết bị chính — Máy biến áp',
  });

  return { group: g, hvPoints, lvPoints, laLidPoints };
}

function createMBACantileverAndTruss(poleX, mbaX, yMba, mbaDims, mats) {
  // Exact XĐ-MBA-LT(4.0) + TC-MBA (from tap1_p82.png & tap1_p84.png) + Móng thanh chống + TĐMBA-LT
  const g = new THREE.Group();
  const dir = Math.sign(mbaX - poleX) || 1;
  const beamLen = Math.abs(mbaX - poleX) + mbaDims.l * 0.52 + 0.25;
  const midX = poleX + dir * (beamLen / 2 - 0.22);

  // XĐ-MBA-LT(4.0): 2 thanh xà U140x62x4.9
  for (const oz of [-0.24, 0.24]) {
    const uBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.14, 0.065), mats.galvSteel);
    uBeam.position.set(midX, yMba - 0.07, oz);
    g.add(uBeam);

    // Thanh chống xiên L80x8 từ cột ra giữa xà
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.06), mats.galvSteel);
    brace.position.set(poleX + dir * 0.44, yMba - 0.45, oz);
    brace.rotation.z = dir * 0.74;
    g.add(brace);
  }
  // 2 thanh đỡ ngang đặt chân MBA
  for (const rx of [-mbaDims.l * 0.34, mbaDims.l * 0.34]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, mbaDims.w + 0.22), mats.galvSteel);
    rail.position.set(mbaX + rx, yMba - 0.02, 0);
    g.add(rail);
  }

  // TC-MBA: Khung dàn thanh chống máy biến áp (2×U100x50 cao xuống móng + giằng chéo chữ Z L50x5)
  const trussGroup = new THREE.Group();
  const trussW = 0.72;
  const trussTopY = yMba - 0.14;
  const trussBotY = -0.65;
  const trussH = trussTopY - trussBotY;
  const trussX = mbaX + dir * 0.10;

  for (const tz of [-trussW / 2, trussW / 2]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.06, trussH, 0.10), mats.galvSteel);
    upright.position.set(trussX, (trussTopY + trussBotY) / 2, tz);
    trussGroup.add(upright);
  }
  // 5 thanh giằng chéo chữ Z + 2 giằng ngang L50x5
  const bays = 5;
  const bayH = (trussTopY - 0.15) / bays;
  for (let i = 0; i < bays; i++) {
    const y0 = 0.10 + i * bayH;
    const y1 = y0 + bayH;
    const pA = new THREE.Vector3(trussX, y0, i % 2 === 0 ? -trussW / 2 : trussW / 2);
    const pB = new THREE.Vector3(trussX, y1, i % 2 === 0 ? trussW / 2 : -trussW / 2);
    const diagLen = pA.distanceTo(pB);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.045, diagLen, 0.045), mats.galvSteel);
    diag.position.copy(pA).add(pB).multiplyScalar(0.5);
    diag.lookAt(pB);
    diag.rotateX(Math.PI / 2);
    trussGroup.add(diag);
  }
  for (const hy of [0.15, trussTopY - 0.06]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, trussW), mats.galvSteel);
    tie.position.set(trussX, hy, 0);
    trussGroup.add(tie);
  }

  // Móng thanh chống MBA (BT B12.5: 1100×500×900mm + BT lót B3.5)
  const tcPad = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.85, 1.10), mats.concreteDark);
  tcPad.position.set(trussX, -0.40, 0);
  const tcLean = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 1.20), mats.leanConcrete);
  tcLean.position.set(trussX, -0.87, 0);
  trussGroup.add(tcPad, tcLean);

  tagPart(trussGroup, {
    title: 'Thanh chống máy biến áp & Móng BT B12.5',
    code: 'TC-MBA',
    specs: '2×U100x50x4,8 (H=4400mm) + 5 giằng chéo L50x5 | 130,18 kg thép mạ kẽm | Móng 0,34m³ BT B12.5',
    category: 'Phần Xây dựng — Kết cấu đỡ MBA',
  });
  g.add(trussGroup);

  // TĐMBA-LT: Tăng đơ giữ MBA phía trên
  const tdY = yMba + mbaDims.h * 0.72;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 18), mats.galvSteel);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(poleX, tdY, 0);
  g.add(collar);
  for (const oz of [-0.22, 0.22]) {
    const tieRod = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(mbaX - poleX) - mbaDims.l * 0.42, 0.05, 0.025), mats.galvSteel);
    tieRod.position.set(poleX + dir * (Math.abs(mbaX - poleX) - mbaDims.l * 0.42) / 2, tdY, oz);
    g.add(tieRod);
  }

  tagPart(g, {
    title: 'Hệ xà đỡ MBA XĐ-MBA-LT(4.0) & Tăng đơ TĐMBA-LT',
    code: 'XĐ-MBA-LT(4.0)',
    specs: '2×U140x62x4,9 (1690mm) + thanh chống L80x8 | 132,41 kg + Tăng đơ 9,08 kg mạ kẽm nhúng nóng',
    category: 'Phần Xây dựng — Xà đỡ MBA',
  });
  return g;
}

function createPinGuideCrossarm(xAnchor, y, z, phaseXs, code, title, voltageKv, mats, minSpanX = -0.75) {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  const xMin = Math.min(minSpanX, ...phaseXs) - 0.16;
  const xMax = Math.max(xAnchor + 0.24, ...phaseXs) + 0.16;
  const len = xMax - xMin;
  const midX = (xMin + xMax) / 2;

  for (const oz of [-0.14, 0.14]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.075, 0.065), mats.galvSteel);
    bar.position.set(midX, 0, oz);
    g.add(bar);
  }
  const is35 = voltageKv >= 30;
  const pinH = is35 ? 0.34 : 0.26;
  const pinTops = [];
  phaseXs.forEach((px) => {
    const ins = createRibbedInsulator(pinH, 0.068, is35 ? 5 : 4, mats.porcelain);
    ins.position.set(px, 0.038, 0.14);
    g.add(ins);
    pinTops.push(new THREE.Vector3(px, y + 0.038 + pinH, z + 0.14));
  });

  tagPart(g, {
    title,
    code,
    specs: `2×L75x75x7 mạ kẽm nhúng nóng | 03 sứ đứng trung gian ${is35 ? '35kV' : '24kV'} dẫn tuyến thẳng pha`,
    category: 'Phần Xây dựng — Xà sứ trung gian',
  });
  return { group: g, pinTops };
}

function createMBADoublePole16mSupport(poleX1, poleX2, mbaX, yMba, mbaDims, mats) {
  // Exact 2026 EVNCPC 16m double transverse pole MBA support (XĐMBA-2 + single U160 prop + CMBA_16, per BV_P02/P03)
  const g = new THREE.Group();
  const xMin = poleX1 - 0.32;
  const xMax = mbaX + mbaDims.l * 0.52 + 0.22;
  const beamLen = xMax - xMin;
  const midX = (xMin + xMax) / 2;

  // XĐMBA-2: 2×U160x68x5 spanning across both adjacent poles and cantilevering to MBA
  for (const oz of [-0.26, 0.26]) {
    const uBeam = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.16, 0.07), mats.galvSteel);
    uBeam.position.set(midX, yMba - 0.08, oz);
    g.add(uBeam);

    // Diagonal brace from right pole up to cantilever beam
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.075, 0.06), mats.galvSteel);
    brace.position.set(poleX2 + 0.44, yMba - 0.48, oz);
    brace.rotation.z = 0.72;
    g.add(brace);
  }
  // Transverse skid rails under MBA
  for (const rx of [-mbaDims.l * 0.34, mbaDims.l * 0.34]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, mbaDims.w + 0.24), mats.galvSteel);
    rail.position.set(mbaX + rx, yMba - 0.02, 0);
    g.add(rail);
  }

  // Single vertical U160x68x5 steel support prop under MBA center + BT M150 600x600mm pad (0.36m³)
  const propTopY = yMba - 0.16;
  const propBotY = -0.68;
  const propH = propTopY - propBotY;
  const propX = mbaX + 0.08;
  const propCol = new THREE.Mesh(new THREE.BoxGeometry(0.16, propH, 0.16), mats.galvSteel);
  propCol.position.set(propX, (propTopY + propBotY) / 2, 0);
  const propPad = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.65), mats.concreteDark);
  propPad.position.set(propX, -0.42, 0);
  const propLean = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 0.76), mats.leanConcrete);
  propLean.position.set(propX, -0.88, 0);
  g.add(propCol, propPad, propLean);

  // CMBA_16 upper tie-collar clamping right pole to MBA top frame (24.25 kg)
  const cmbaY = yMba + mbaDims.h * 0.72;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 8, 18), mats.galvSteel);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(poleX2, cmbaY, 0);
  g.add(collar);
  for (const oz of [-0.22, 0.22]) {
    const tieL = Math.max(0.2, (mbaX - mbaDims.l * 0.44) - poleX2);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(tieL, 0.055, 0.028), mats.galvSteel);
    tie.position.set(poleX2 + tieL / 2, cmbaY, oz);
    g.add(tie);
  }

  tagPart(g, {
    title: 'Hệ xà đỡ MBA cột đôi ngang 16m (XĐMBA-2 + Chân chống U160 + CMBA_16)',
    code: 'XĐMBA-2 / CMBA_16',
    specs: '2×U160x68x5 (2350mm) + Trụ chống đứng U160 (4000mm) + Móng BT M150 600×600 (0,36m³) | 193,34 + 24,25 kg',
    category: 'Phần Xây dựng — Kết cấu cột đôi 16m',
  });
  return g;
}

function createGian2CotPlatform(poleSpacing, yMba, mbaDims, mats) {
  const g = new THREE.Group();
  const span = poleSpacing + 0.9;

  // 2 dầm chính U160 bắc ngang qua 2 cột
  for (const oz of [-0.36, 0.36]) {
    const girder = new THREE.Mesh(new THREE.BoxGeometry(span, 0.16, 0.08), mats.galvSteel);
    girder.position.set(0, yMba - 0.08, oz);
    g.add(girder);
  }
  // Sàn thao tác thép lưới mở rộng phía trước
  const deck = new THREE.Mesh(new THREE.BoxGeometry(span - 0.1, 0.06, 1.55), mats.darkSteel);
  deck.position.set(0, yMba - 0.16, 0.38);
  g.add(deck);

  // Lan can an toàn quanh sàn thao tác (cao 1.05m)
  const railH = 1.05;
  const postsX = [-span / 2 + 0.1, 0, span / 2 - 0.1];
  postsX.forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, railH, 8), mats.galvSteel);
    post.position.set(px, yMba - 0.16 + railH / 2, 1.12);
    g.add(post);
  });
  for (const ry of [0.52, 1.02]) {
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, span - 0.2, 8), mats.galvSteel);
    topRail.rotation.z = Math.PI / 2;
    topRail.position.set(0, yMba - 0.16 + ry, 1.12);
    g.add(topRail);
  }
  // Thang leo thép lên sàn thao tác
  const ladderX = -span / 2 + 0.35;
  for (const lx of [-0.20, 0.20]) {
    const stile = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, yMba, 8), mats.galvSteel);
    stile.position.set(ladderX + lx, yMba / 2, 1.15);
    g.add(stile);
  }
  const rungs = Math.floor(yMba / 0.32);
  for (let i = 1; i < rungs; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.40, 6), mats.galvSteel);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(ladderX, i * 0.32, 1.15);
    g.add(rung);
  }

  return tagPart(g, {
    title: 'Hệ giàn dầm đỡ MBA 2 cột & Sàn thao tác',
    code: 'XĐ-GIAN-2C',
    specs: `Nhịp cột ${poleSpacing.toFixed(1)}m | 2×U160 + sàn thao tác + lan can bảo vệ + thang thép (362 kg mạ kẽm)`,
    category: 'Phần Xây dựng — Trạm giàn',
  });
}

function createLVCabinet3D(x, y, z, cabDims, elec, outgoingCount, mats, doorOpen = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const { w, h, d } = cabDims;
  const wallT = 0.03;
  const backZ = -d / 2 + wallT + 0.02;

  // Back, sloped rain-hood roof, bottom, left, right shell walls & internal steel divider
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), mats.cabinetShell);
  back.position.set(0, h / 2, -d / 2 + wallT / 2);
  const topRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.05, d + 0.10), mats.cabinetShell);
  topRoof.position.set(0, h + 0.025, 0.015);
  topRoof.rotation.x = 0.05; // Mái dốc chống đọng nước mưa
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(w, wallT, d), mats.cabinetShell);
  bottom.position.set(0, wallT / 2, 0);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), mats.cabinetShell);
  leftW.position.set(-w / 2 + wallT / 2, h / 2, 0);
  const rightW = leftW.clone();
  rightW.position.x = w / 2 - wallT / 2;
  const cabLay = elec?.cabinet_layout || null;
  const meterBayW = cabLay ? cabLay.metering_bay_w_mm / 1000 : w * 0.36;
  const wallLeftM = cabLay ? cabLay.left_wall_mm / 1000 : 0.02;
  const divX = -w / 2 + wallLeftM + meterBayW + 0.0075;
  const midDivider = new THREE.Mesh(new THREE.BoxGeometry(0.015, h - 0.08, d - 0.08), mats.cabinetInner);
  midDivider.position.set(divX, h / 2, -0.02);
  g.add(back, topRoof, bottom, leftW, rightW, midDivider);

  // Slotted gray PVC cable trunking ducts (Máng nhựa đi dây nhị thứ 40×60)
  const ductMat = mats.polymer;
  const ductTop = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.036, 0.042), ductMat);
  ductTop.position.set(0, h - 0.06, backZ + 0.02);
  const ductLeft = new THREE.Mesh(new THREE.BoxGeometry(0.036, h - 0.12, 0.042), ductMat);
  ductLeft.position.set(-w / 2 + 0.055, h / 2, backZ + 0.02);
  const ductMid = new THREE.Mesh(new THREE.BoxGeometry(0.034, h - 0.12, 0.042), ductMat);
  ductMid.position.set(-w * 0.15, h / 2, backZ + 0.02);
  const ductHoriz = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.032, 0.038), ductMat);
  ductHoriz.position.set(-w * 0.32, h * 0.50, backZ + 0.02);
  g.add(ductTop, ductLeft, ductMid, ductHoriz);

  // --- LEFT BAY (NGĂN ĐO ĐẾM ĐIỆN LỰC): Công tơ 3P + Modem RF + 3×CC Áp + Hộp nối dây TN + 3×TI ---
  const meter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.09), mats.mccbBody);
  meter.position.set(-w * 0.34, h * 0.78, backZ + 0.055);
  const meterScreen = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.01), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  meterScreen.position.set(-w * 0.34, h * 0.81, backZ + 0.102);
  const modem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.05), mats.darkSteel);
  modem.position.set(-w * 0.21, h * 0.79, backZ + 0.04);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), mats.darkSteel);
  antenna.position.set(-w * 0.21, h * 0.88, backZ + 0.04);
  g.add(meter, meterScreen, modem, antenna);

  // 3 Voltage fuses + 10-pole Test Terminal Block (Hộp nối dây thí nghiệm)
  const testBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.048), mats.galvSteel);
  testBlock.position.set(-w * 0.28, h * 0.59, backZ + 0.035);
  const fuseBlk = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.045), mats.cabinetShell);
  fuseBlk.position.set(-w * 0.41, h * 0.59, backZ + 0.035);
  g.add(testBlock, fuseBlk);

  // 3 Biến dòng TI + Cáp lực lộ tổng 3 pha đi xuyên tâm TI sang cực trên MCCB tổng!
  const phaseMats = [mats.phaseA, mats.phaseB, mats.phaseC];
  const mccbX = w * 0.18;
  const mccbY = h * 0.74;
  const mccbZ = backZ + 0.075;
  const tiY = h * 0.34;
  const tiRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.30, 0.03, 0.02), mats.galvSteel);
  tiRail.position.set(-w * 0.31, tiY, backZ + 0.018);
  g.add(tiRail);

  for (let i = 0; i < 3; i++) {
    const tix = -w * 0.40 + i * (w * 0.09);
    const ti = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.016, 8, 16), phaseMats[i]);
    ti.rotation.x = Math.PI / 2;
    ti.position.set(tix, tiY, backZ + 0.065);
    g.add(ti);

    // Incoming phase power cable from bottom gland -> vertically through TI core -> across divider -> top of Main MCCB!
    const mccbLugX = mccbX + (i - 1) * 0.062;
    const inCable = createSmoothCable([
      new THREE.Vector3(tix, 0.02, backZ + 0.065),
      new THREE.Vector3(tix, tiY, backZ + 0.065),
      new THREE.Vector3(tix, h * 0.44 + i * 0.015, backZ + 0.065),
      new THREE.Vector3(-w * 0.06 + i * 0.025, h * 0.46 + i * 0.015, backZ + 0.055),
      new THREE.Vector3(-w * 0.06 + i * 0.025, h * 0.90 - i * 0.015, backZ + 0.065),
      new THREE.Vector3(mccbLugX, h * 0.90 - i * 0.015, mccbZ),
      new THREE.Vector3(mccbLugX, mccbY + 0.11, mccbZ),
    ], 0.011, phaseMats[i]);
    g.add(inCable.mesh);

    // Secondary metering wire (2.5mm²) from TI S1/S2 -> Test Terminal Block -> kWh Meter!
    const secWire = createSmoothCable([
      new THREE.Vector3(tix, tiY + 0.04, backZ + 0.04),
      new THREE.Vector3(-w * 0.44, h * 0.50, backZ + 0.035),
      new THREE.Vector3(-w * 0.30 + i * 0.028, h * 0.58, backZ + 0.04),
      new THREE.Vector3(-w * 0.36 + i * 0.022, h * 0.68, backZ + 0.045),
    ], 0.004, phaseMats[i]);
    g.add(secWire.mesh);
  }

  // PE Earth Busbar (Thanh tiếp địa vỏ tủ) at left bottom
  const peBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 0.024, 0.014), mats.groundCopper);
  peBar.position.set(-w * 0.31, h * 0.11, backZ + 0.03);
  g.add(peBar);

  // --- RIGHT BAY (NGĂN PHÂN PHỐI): Main MCCB + Copper Risers + 3 Phase Busbars on SM40 + Branch MCCBs + Outgoing Wires ---
  const mccb = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.25, 0.12), mats.mccbBody);
  mccb.position.set(mccbX, mccbY, mccbZ);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.068, 0.055), mats.redCap);
  handle.position.set(mccbX, mccbY, mccbZ + 0.07);
  g.add(mccb, handle);

  // 3 Horizontal Phase Busbars mounted on 2 Red SM40 Standoff Insulators + Neutral Busbar
  const busW = w * 0.54;
  const busYs = [h * 0.51, h * 0.46, h * 0.41];
  const busZ = backZ + 0.065;
  for (const sx of [mccbX - busW * 0.44, mccbX + busW * 0.44]) {
    const standoff = new THREE.Mesh(new THREE.BoxGeometry(0.024, h * 0.14, 0.05), mats.redCap);
    standoff.position.set(sx, h * 0.46, backZ + 0.03);
    g.add(standoff);
  }
  busYs.forEach((by, i) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(busW, 0.024, 0.014), phaseMats[i]);
    bar.position.set(mccbX, by, busZ);
    g.add(bar);
    // Vertical copper riser bar from MCCB bottom terminal straight to each phase busbar!
    const rx = mccbX + (i - 1) * 0.062;
    const riserH = (mccbY - 0.12) - by;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.018, Math.max(0.04, riserH), 0.012), phaseMats[i]);
    riser.position.set(rx, by + riserH / 2, busZ + 0.012);
    g.add(riser);
  });

  // Neutral Copper Busbar (N)
  const nBar = new THREE.Mesh(new THREE.BoxGeometry(busW * 0.92, 0.024, 0.014), mats.phaseN);
  nBar.position.set(mccbX, h * 0.12, busZ);
  g.add(nBar);

  // Outgoing Branch MCCBs at true physical dimensions (mm -> m)!
  const outN = Math.max(2, Math.min(6, outgoingCount));
  const bwM = cabLay ? cabLay.branch_mccb_w_mm / 1000 : 0.090;
  const bhM = cabLay ? cabLay.branch_mccb_h_mm / 1000 : 0.145;
  const marginM = cabLay ? cabLay.branch_side_margin_mm / 1000 : 0.035;
  const gapM = cabLay ? cabLay.actual_gap_mm / 1000 : 0.030;
  const distStartX = -w / 2 + wallLeftM + meterBayW + 0.015 + marginM;
  for (let i = 0; i < outN; i++) {
    const ox = distStartX + bwM / 2 + i * (bwM + gapM);
    const cbY = Math.max(0.22, h * 0.25);
    const cbMat = (!cabLay || cabLay.fits_width || ox + bwM / 2 <= w / 2 - 0.015) ? mats.mccbBody : mats.redCap;
    const cb = new THREE.Mesh(new THREE.BoxGeometry(bwM, bhM, 0.085), cbMat);
    cb.position.set(ox, cbY, backZ + 0.065);
    g.add(cb);

    for (let ph = 0; ph < 3; ph++) {
      const px = ox + (ph - 1) * (bwM * 0.27);
      const dropH = busYs[ph] - (cbY + bhM / 2);
      const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, Math.max(0.03, dropH), 6), phaseMats[ph]);
      tap.position.set(px, cbY + bhM / 2 + dropH / 2, busZ + 0.008);
      g.add(tap);

      const outLen = cbY - bhM / 2 - 0.02;
      const outWire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, Math.max(0.04, outLen), 6), phaseMats[ph]);
      outWire.position.set(px, outLen / 2 + 0.01, backZ + 0.075);
      g.add(outWire);
    }
  }

  // --- DOUBLE HINGED DOORS (Animated Open/Close) ---
  const doorAngle = doorOpen ? 1.85 : 0;
  // Left Door (hinged at -w/2) with recessed meter window & seal lock
  const leftPivot = new THREE.Group();
  leftPivot.position.set(-w / 2, h / 2, d / 2);
  const leftDoorW = w * 0.49;
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(leftDoorW, h - 0.06, 0.025), mats.cabinetShell);
  leftDoor.position.set(leftDoorW / 2, 0, 0);
  const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.03), mats.glass);
  winGlass.position.set(leftDoorW * 0.48, h * 0.24, 0.004);
  leftPivot.add(leftDoor, winGlass);
  leftPivot.rotation.y = -doorAngle;

  // Right Door (hinged at +w/2) with 3 Phase Pilot Lamps (Yellow-Green-Red) + Rotary Lock
  const rightPivot = new THREE.Group();
  rightPivot.position.set(w / 2, h / 2, d / 2);
  const rightDoorW = w * 0.49;
  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(rightDoorW, h - 0.06, 0.025), mats.cabinetShell);
  rightDoor.position.set(-rightDoorW / 2, 0, 0);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.10, 0.04), mats.darkSteel);
  lock.position.set(-rightDoorW + 0.07, 0, 0.02);
  rightPivot.add(rightDoor, lock);
  for (let i = 0; i < 3; i++) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 10), phaseMats[i]);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(-rightDoorW * 0.65 + i * 0.055, h * 0.34, 0.018);
    rightPivot.add(lamp);
  }
  rightPivot.rotation.y = doorAngle;

  g.add(leftPivot, rightPivot);

  tagPart(g, {
    title: `Tủ điện hạ thế 3 pha ${elec.mba_kva} kVA (IP54)`,
    code: `TĐHT-${elec.mba_kva}kVA`,
    specs: `KT (${elec.cabinet_size_mm})mm | AT tổng ${elec.mccb_a}A | 03 TI ${elec.ti_ratio} + Hộp TN 10 cực + Modem RF | Thanh cái ${elec.busbar_spec} | ${outN} xuất tuyến`,
    category: 'Thiết bị hạ áp & Đo đếm',
  });

  return { group: g, leftPivot, rightPivot };
}

function createKioskEnclosure(x, z, mbaDims, elec, outgoingCount, mats, doorOpen = false) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Bệ móng bê tông trạm bệt / Kiosk
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 2.8), mats.concrete);
  pad.position.y = 0.275;
  const subPad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 3.0), mats.concreteDark);
  subPad.position.y = -0.425;
  g.add(pad, subPad);

  // Khung vỏ Kiosk 3 ngăn (RMU | MBA | Hạ thế)
  const kw = 3.7, kh = 2.35, kd = 2.2;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(kw + 0.25, 0.16, kd + 0.25), mats.kioskRoof);
  roof.position.set(0, 0.55 + kh + 0.08, 0);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(kw, kh, 0.08), mats.kioskShell);
  backW.position.set(0, 0.55 + kh / 2, -kd / 2);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.08, kh, kd), mats.kioskShell);
  leftW.position.set(-kw / 2, 0.55 + kh / 2, 0);
  const rightW = leftW.clone();
  rightW.position.x = kw / 2;
  g.add(roof, backW, leftW, rightW);

  // Ngăn RMU bên trái
  const rmu = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.85), mats.cabinetShell);
  rmu.position.set(-1.25, 0.55 + 0.825, -0.2);
  g.add(rmu);

  // MBA ở ngăn giữa
  const mbaRes = createTransformer3D(0, 0.55, -0.1, mbaDims, elec, mats);
  g.add(mbaRes.group);

  // Tủ hạ thế bên phải
  const lvRes = createLVCabinet3D(1.25, 0.65, 0.15, { w: 0.95, h: 1.55, d: 0.55 }, elec, outgoingCount, mats, doorOpen);
  g.add(lvRes.group);

  // Front shutter doors (open smoothly when doorOpen = true)
  const doorAngle = doorOpen ? 1.85 : 0;
  const dLeft = new THREE.Group();
  dLeft.position.set(-kw / 2, 0.55 + kh / 2, kd / 2);
  const dLeftMesh = new THREE.Mesh(new THREE.BoxGeometry(kw * 0.49, kh - 0.1, 0.06), mats.kioskShell);
  dLeftMesh.position.set(kw * 0.245, 0, 0);
  dLeft.add(dLeftMesh);
  dLeft.rotation.y = -doorAngle;

  const dRight = new THREE.Group();
  dRight.position.set(kw / 2, 0.55 + kh / 2, kd / 2);
  const dRightMesh = new THREE.Mesh(new THREE.BoxGeometry(kw * 0.49, kh - 0.1, 0.06), mats.kioskShell);
  dRightMesh.position.set(-kw * 0.245, 0, 0);
  dRight.add(dRightMesh);
  dRight.rotation.y = doorAngle;
  g.add(dLeft, dRight);

  tagPart(g, {
    title: `Trạm biến áp hợp bộ Kiosk ${elec.mba_kva} kVA`,
    code: `KIOSK-${elec.mba_kva}kVA`,
    specs: `3 ngăn (RMU ${elec.voltage_max_kv}kV + MBA ${elec.mba_kva}kVA + Tủ hạ áp ${elec.mccb_a}A) | Móng BTCT có hố thu dầu`,
    category: 'Trạm hợp bộ Kiosk / Trạm bệt',
  });
  return { group: g, kioskDoors: [dLeft, dRight], lvDoors: [lvRes.leftPivot, lvRes.rightPivot], mbaHv: mbaRes.hvPoints };
}

function createGroundingGrid3D(groundingType, rodCount, originX, mats) {
  const g = new THREE.Group();
  const depth = -0.8;

  if (groundingType === 'RL-40') {
    // 2-row mountainous rocky-terrain earthing grid (40 rods L63x6x2m, 57m x 4m — visually scaled 2×10 rods)
    const rowCols = 10;
    const stepX = 1.55;
    const rodLen = 2.0;
    const rowZs = [-1.4, -3.4];
    const rowPts = [[], []];
    rowZs.forEach((rz, rIdx) => {
      for (let i = 0; i < rowCols; i++) {
        const rx = originX + (i - (rowCols - 1) / 2) * stepX;
        rowPts[rIdx].push(new THREE.Vector3(rx, depth, rz));
        const rod = new THREE.Mesh(new THREE.BoxGeometry(0.065, rodLen, 0.065), mats.groundCopper);
        rod.position.set(rx, depth - rodLen / 2, rz);
        g.add(rod);
      }
      // Longitudinal tie strap along each row
      const pA = rowPts[rIdx][0], pB = rowPts[rIdx][rowCols - 1];
      const strap = new THREE.Mesh(new THREE.BoxGeometry(pA.distanceTo(pB), 0.02, 0.045), mats.copperBar);
      strap.position.copy(pA).add(pB).multiplyScalar(0.5);
      g.add(strap);
    });
    // Cross-ties between row 1 & row 2 + pole lead
    [0, 4, 9].forEach((ci) => {
      const p1 = rowPts[0][ci], p2 = rowPts[1][ci];
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, p1.distanceTo(p2)), mats.copperBar);
      tie.position.copy(p1).add(p2).multiplyScalar(0.5);
      g.add(tie);
    });
    const lead = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, Math.abs(rowZs[0])), mats.copperBar);
    lead.position.set(originX, depth, rowZs[0] / 2);
    g.add(lead);

    return tagPart(g, {
      title: 'Hệ thống tiếp địa 2 hàng vùng núi đá RL-40',
      code: 'RL-40',
      specs: '40 cọc thép góc L63x6×2,0m (2 hàng × 20 cọc, KT 57m×4m) | Thép mạ kẽm 586,32 kg | Đào đất 42,88 m³',
      category: 'Hệ thống nối đất an toàn & chống sét',
    });
  }

  const count = Math.max(rodCount || 4, groundingType === 'SHARED' ? 6 : rodCount);
  const spacing = 2.6; // Scaled for clear visual inspection in yard
  const rodLen = groundingType === 'RL-4C' ? 2.0 : 2.5;

  const pts = [];
  const half = Math.floor(count / 2);
  for (let i = 0; i < count; i++) {
    const rx = originX + (i - (count - 1) / 2) * spacing;
    const rz = (i % 2 === 0 ? -1.4 : -2.6);
    pts.push(new THREE.Vector3(rx, depth, rz));

    // Cọc tiếp địa L63x6
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.065, rodLen, 0.065), mats.groundCopper);
    rod.position.set(rx, depth - rodLen / 2, rz);
    g.add(rod);
  }
  // Dây tiếp địa ngang Φ12 liên kết các cọc
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1];
    const len = p1.distanceTo(p2);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 6), mats.copperBar);
    wire.position.copy(p1).add(p2).multiplyScalar(0.5);
    wire.lookAt(p2);
    wire.rotateX(Math.PI / 2);
    g.add(wire);
  }
  // Dây nối từ chân cột ra hệ cọc
  if (pts.length > 0) {
    const pPole = new THREE.Vector3(originX, depth, 0);
    const pNear = pts[Math.min(half, pts.length - 1)];
    const len = pPole.distanceTo(pNear);
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), mats.copperBar);
    lead.position.copy(pPole).add(pNear).multiplyScalar(0.5);
    lead.lookAt(pNear);
    lead.rotateX(Math.PI / 2);
    g.add(lead);
  }

  return tagPart(g, {
    title: groundingType === 'SHARED' ? 'Hệ thống tiếp địa (Liên kết lưới hiện hữu)' : `Hệ thống tiếp địa ngầm ${groundingType}`,
    code: groundingType,
    specs: `${count} cọc thép góc L63x6×${rodLen}m chôn sâu -0,8m | Dây nối đất Φ12 mạ kẽm | CT-TBA đồng bọc M35`,
    category: 'Hệ thống nối đất an toàn & chống sét',
  });
}

function createSignageSet(poleX, zOff, inp, mats) {
  const g = new THREE.Group();

  // Biển tên TBA (500×350mm ở cao trình +4.0m)
  const tbaSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.36, 0.02),
    [mats.galvSteel, mats.galvSteel, mats.galvSteel, mats.galvSteel,
     new THREE.MeshBasicMaterial({ map: makeSignTexture('tba_name', [inp.substation_name, inp.hotline_phone]) }),
     mats.galvSteel]
  );
  tbaSign.position.set(poleX, 3.65, zOff + 0.22);
  g.add(tbaSign);

  // Biển cấm trèo (360×240mm ở cao trình +2.5m)
  const dangerSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.26, 0.016),
    [mats.galvSteel, mats.galvSteel, mats.galvSteel, mats.galvSteel,
     new THREE.MeshBasicMaterial({ map: makeSignTexture('danger', []) }),
     mats.galvSteel]
  );
  dangerSign.position.set(poleX, 2.55, zOff + 0.23);
  g.add(dangerSign);

  // Biển tên cột xuất tuyến (240×170mm ở cao trình +2.15m)
  const poleSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.20, 0.016),
    [mats.galvSteel, mats.galvSteel, mats.galvSteel, mats.galvSteel,
     new THREE.MeshBasicMaterial({ map: makeSignTexture('pole', [inp.feeder_name, inp.pole_number, inp.hotline_phone]) }),
     mats.galvSteel]
  );
  poleSign.position.set(poleX, 2.15, zOff + 0.23);
  g.add(poleSign);

  return tagPart(g, {
    title: `Biển báo chuẩn EVNCPC — ${inp.substation_name}`,
    code: `${inp.feeder_name} / ${inp.pole_number}`,
    specs: 'Biển tên TBA 500×350mm (xanh da trời) + Biển cấm trèo 360×240mm + Biển tên cột',
    category: 'An toàn điện & Nhận diện EVN',
  });
}

function createElevationMarker(x, y, z, text, colorHex = '#38bdf8') {
  const div = document.createElement('div');
  div.className = 'dim-label';
  div.style.setProperty('--dot-color', colorHex);

  const dot = document.createElement('span');
  dot.className = 'dim-label-dot';
  div.appendChild(dot);

  const str = String(text || '').trim();
  const match = str.match(/^([+±\-]?\d+(?:[.,]\d+)?m)\s+(.+)$/i);
  if (match) {
    const elev = document.createElement('span');
    elev.className = 'dim-label-elev';
    elev.textContent = match[1];
    const desc = document.createElement('span');
    desc.className = 'dim-label-desc';
    desc.textContent = match[2];
    div.appendChild(elev);
    div.appendChild(desc);
  } else {
    const elev = document.createElement('span');
    elev.className = 'dim-label-elev';
    elev.textContent = str;
    div.appendChild(elev);
  }

  const obj = new CSS2DObject(div);
  obj.position.set(x, y, z);
  return obj;
}

function createSiteEnvironment(includeFence, stype, mats, wideForApproach = false) {
  const g = new THREE.Group();
  const siteW = wideForApproach ? 72 : 44;
  const siteD = wideForApproach ? 48 : 34;

  // Ground yard plane (can turn semi-transparent in X-Ray mode)
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(siteW, siteD), mats.yard);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(wideForApproach ? -8 : 0, 0, -4);
  yard.receiveShadow = true;
  yard.name = 'groundSurface';
  g.add(yard);

  // Underground cutaway volume edge (visible in X-Ray)
  const soilBox = new THREE.Mesh(new THREE.BoxGeometry(16, 3.6, 12), mats.soilCutaway);
  soilBox.position.set(0, -1.82, -0.5);
  soilBox.name = 'soilCutaway';
  soilBox.visible = false;
  g.add(soilBox);

  // Asphalt industrial road in front (Đường giao thông)
  const road = new THREE.Mesh(new THREE.PlaneGeometry(siteW, 6.2), mats.asphalt);
  road.rotation.x = -Math.PI / 2;
  road.position.set(wideForApproach ? -8 : 0, 0.015, 6.2);
  road.receiveShadow = true;
  road.name = 'roadSurface';
  g.add(road);

  // Dashed white road centerline
  const roadMinX = wideForApproach ? -38 : -18;
  const roadMaxX = wideForApproach ? 24 : 18;
  for (let rx = roadMinX; rx <= roadMaxX; rx += 3.6) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.14), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, 0.025, 6.2);
    g.add(dash);
  }
  // Concrete road curb
  const curb = new THREE.Mesh(new THREE.BoxGeometry(siteW, 0.14, 0.22), mats.concrete);
  curb.position.set(wideForApproach ? -8 : 0, 0.07, 3.05);
  g.add(curb);

  // Factory perimeter wall behind substation (Tường rào Nhà máy Nhựa Đại Tân)
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(36, 2.3, 0.24), mats.wall);
  wallBack.position.set(0, 1.15, -5.8);
  wallBack.receiveShadow = true;
  wallBack.castShadow = true;
  g.add(wallBack);
  for (let px = -16; px <= 16; px += 4) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.5, 0.36), mats.concrete);
    pillar.position.set(px, 1.25, -5.8);
    g.add(pillar);
  }

  // Optional protective B40 fence around substation
  if (includeFence) {
    const fw = stype === 'bet_kiosk' ? 5.8 : 5.2;
    const fd = stype === 'bet_kiosk' ? 4.4 : 3.8;
    const fh = 1.9;
    const fenceG = new THREE.Group();
    const corners = [[-fw / 2, -fd / 2], [fw / 2, -fd / 2], [fw / 2, fd / 2], [-fw / 2, fd / 2]];
    corners.forEach(([cx, cz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, fh, 8), mats.galvSteel);
      post.position.set(cx, fh / 2, cz);
      fenceG.add(post);
    });
    const panels = [
      { pos: [0, fh / 2, -fd / 2], size: [fw, fh, 0.02] },
      { pos: [0, fh / 2, fd / 2], size: [fw, fh, 0.02] },
      { pos: [-fw / 2, fh / 2, 0], size: [0.02, fh, fd] },
      { pos: [fw / 2, fh / 2, 0], size: [0.02, fh, fd] },
    ];
    panels.forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...p.size), mats.fenceWire);
      m.position.set(...p.pos);
      fenceG.add(m);
    });
    g.add(tagPart(fenceG, {
      title: 'Hàng rào lưới B40 bảo vệ trạm biến áp',
      code: 'HR-TBA',
      specs: `Bao che an toàn cao 1,9m xung quanh phạm vi trạm (${(2 * (fw + fd)).toFixed(0)}m dài)`,
      category: 'Phần Xây dựng — An toàn',
    }));
  }

  return g;
}

// --- MAIN PARAMETRIC BUILDER ENTRYPOINT ---
export function buildSubstationAssembly(result, mats, options = {}) {
  const {
    doorOpen = false,
    fcoClosed = true,
    thermalMode = false,
    showDimensions = true,
    showSafetyZone = false,
    showContext = true,
  } = options;

  const root = new THREE.Group();
  root.name = 'SubstationRoot';

  const g = result.geometry;
  const elec = result.electrical;
  const inp = result.inputs;
  const stype = g.station_type;

  const animRefs = {
    cabinetDoorPivots: [],
    kioskDoorPivots: [],
    fcoFusePivots: [],
    energyCurves: [],
    energyPulses: [],
    dimensionsGroup: new THREE.Group(),
    verticalDimGroup: new THREE.Group(),
    planDimGroup: new THREE.Group(),
    safetyGroup: new THREE.Group(),
    contextGroup: new THREE.Group(),
  };

  // 1. Site Environment
  const poleAboveBase = g.pole_above_base_m ?? g.pole_above_m;
  const capOpts = g.pole_cap_enabled
    ? {
        enabled: true,
        type: g.pole_cap_type || 'pipe_d219',
        height_m: g.pole_cap_height_m || 1.5,
        sleeve_m: g.pole_cap_sleeve_m || 0.55,
        dia_m: g.pole_cap_dia_m || 0.219,
      }
    : null;
  const siteEnv = createSiteEnvironment(g.include_fence, stype, mats, Boolean(g.has_approach_span));
  siteEnv.visible = showContext;
  animRefs.contextGroup = siteEnv;
  root.add(siteEnv);

  // 2. Main Poles, Crossarms, MBA, LV Cabinet according to Station Type
  let mainPoleX = 0;
  let mbaX = 0;
  let hvTargetPoints = [];
  let fcoTopPoints = [];
  let fcoBotPoints = [];
  let laTopPoints = [];
  let pinTopPoints = [];
  let upperPinPoints = [];
  let midPinPoints = [];
  let topWirePoints = [];
  let lvStartPoints = [];
  let cabPos = new THREE.Vector3();
  let gianTopPoints = [];
  const laMount = g.la_mount || 'crossarm';

  if (stype === 'treo_2cot_hinh2') {
    // EXACT LAYOUT FROM tap1_p70.png (Trạm Nhựa Nguyên Đại Tân — 2 cột BTLT 12m hình II)
    const sp = g.pole_spacing_m;
    const leftPoleX = -sp / 2;
    const rightPoleX = sp / 2;
    mainPoleX = rightPoleX;
    mbaX = rightPoleX + 0.96;
    const phaseXs = [mbaX - 0.44, mbaX + 0.02, mbaX + 0.48];

    // 2 Cột BTLT
    root.add(createBTLTPole(leftPoleX, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT trái (${inp.pole_type})`, code: inp.pole_type,
      specs: `Cao ${g.pole_length_m}m (nổi ${poleAboveBase}m${capOpts ? ` + chụp ${capOpts.height_m}m = ${g.pole_above_m}m` : ''}, chôn ${g.pole_buried_m}m) | ĐK ngọn ${Math.round(g.pole_top_r_m * 2000)}mm`,
      category: 'Kết cấu cột BTLT',
    }, capOpts));
    root.add(createBTLTPole(rightPoleX, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT chính lắp MBA mới (${inp.pole_type})`, code: inp.pole_type,
      specs: `Vị trí cột ${inp.pole_number} — XT ${inp.feeder_name} | Cao ${g.pole_length_m}m${capOpts ? ` + Chụp ${capOpts.height_m}m` : ''}`,
      category: 'Kết cấu cột BTLT',
    }, capOpts));

    // Móng cột (đồng bộ theo chủng loại móng đã chọn)
    const activeFndSpec = result.structural?.foundation_spec || { code: g.foundation_code || g.foundation_type, is_double: Boolean(g.foundation_is_double) };
    if (activeFndSpec.is_double) {
      root.add(createPoleFoundation(0, 0, activeFndSpec, g.pole_buried_m, mats));
    } else {
      root.add(createPoleFoundation(leftPoleX, 0, activeFndSpec, g.pole_buried_m, mats));
      root.add(createPoleFoundation(rightPoleX, 0, activeFndSpec, g.pole_buried_m, mats));
    }

    // Xà ngang liên kết 2 cột hình II
    for (const cy of [g.elev_la_m, g.elev_fco_m, g.elev_mba_m - 0.14]) {
      const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(sp + 0.55, 0.10, 0.16), mats.galvSteel);
      tieBeam.position.set(0, cy, 0);
      root.add(tagPart(tieBeam, {
        title: 'Xà ngang liên kết trạm 2 cột hình II',
        code: 'XN-II / XCC-II',
        specs: `Khoảng cách 2 cột ${sp.toFixed(1)}m | Thép mạ kẽm nhúng nóng`,
        category: 'Kết cấu liên kết 2 cột',
      }));
    }

    // Đỉnh cột đường dây 22kV: xà đặt VUÔNG GÓC với đường dây dọc trục X (alongZ = true)
    const topL = createTopLineCrossarm(leftPoleX, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    const topR = createTopLineCrossarm(rightPoleX, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    root.add(topL.group, topR.group);
    topWirePoints = topR.wirePoints;

    // Optional: TBA 400kVA hiện hữu nằm giữa 2 cột (có FCO & dây xuống thực tế!)
    if (g.show_existing_tba) {
      const exMba = createTransformer3D(0, g.elev_mba_m, 0, { ...g.mba_dims_m, l: 1.28, w: 0.76, h: 1.24 }, elec, mats, { isExisting: true });
      root.add(exMba.group);
      const exCab = createLVCabinet3D(0, g.elev_cab_m + 0.7, 0.15, { w: 0.95, h: 1.0, d: 0.36 }, elec, 3, mats, false);
      root.add(exCab.group);
      const exFco = createFCOCrossarm(0, g.elev_fco_m, 0, elec, mats, true, { phaseXs: [-0.42, 0.0, 0.42], spanBeamWidth: sp });
      root.add(exFco.group);
      exFco.fcoBots.forEach((fb, idx) => {
        if (exMba.hvPoints[idx]) {
          const drop = createSmoothCable([
            fb.clone(),
            new THREE.Vector3((fb.x + exMba.hvPoints[idx].x) / 2, fb.y - 1.1, 0.36),
            exMba.hvPoints[idx].clone(),
          ], 0.012, mats.hvCable);
          root.add(drop.mesh);
        }
        if (topL.wirePoints[idx]) {
          const tapX = exFco.fcoTops[idx].x;
          const tapPt = new THREE.Vector3(tapX, topL.wirePoints[idx].y, topL.wirePoints[idx].z);
          const up = createSmoothCable([
            tapPt,
            new THREE.Vector3(tapX, (tapPt.y + exFco.fcoTops[idx].y) / 2, (tapPt.z + exFco.fcoTops[idx].z) / 2 + 0.12),
            exFco.fcoTops[idx].clone(),
          ], 0.012, mats.hvCable);
          root.add(up.mesh);
        }
      });
    }

    // Hệ thiết bị TBA xây dựng mới bên phải cột chính (thẳng hàng dọc pha X = phaseXs!)
    if (laMount === 'mba_lid') {
      const pinRes = createPinGuideCrossarm(rightPoleX, g.elev_la_m, 0, phaseXs, 'XSĐ-LT(1.0)', 'Xà sứ đỡ trung gian dẫn xuống FCO', elec.voltage_hv_kv, mats, rightPoleX - 0.2);
      root.add(pinRes.group);
      laTopPoints = pinRes.pinTops;
      pinTopPoints = pinRes.pinTops;
    } else {
      const laRes = createLACrossarm(rightPoleX, g.elev_la_m, 0, elec, mats, { phaseXs, withPinInsulators: true });
      root.add(laRes.group);
      laTopPoints = laRes.laTops;
      pinTopPoints = laRes.pinTops;
    }

    const fcoRes = createFCOCrossarm(rightPoleX, g.elev_fco_m, 0, elec, mats, fcoClosed, { phaseXs });
    root.add(fcoRes.group);
    fcoTopPoints = fcoRes.fcoTops;
    fcoBotPoints = fcoRes.fcoBots;
    animRefs.fcoFusePivots.push(...fcoRes.fusePivots);

    root.add(createMBACantileverAndTruss(rightPoleX, mbaX, g.elev_mba_m, g.mba_dims_m, mats));

    const mbaRes = createTransformer3D(mbaX, g.elev_mba_m, 0, g.mba_dims_m, elec, mats, { thermalMode, loadPct: result.load_summary.load_pct, laMount });
    root.add(mbaRes.group);
    hvTargetPoints = mbaRes.hvPoints;
    lvStartPoints = mbaRes.lvPoints;

    cabPos.set(mbaX + 0.08, g.elev_cab_m, 0.25);
    const lvCab = createLVCabinet3D(cabPos.x, cabPos.y, cabPos.z, g.cabinet_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    root.add(lvCab.group);
    animRefs.cabinetDoorPivots.push(lvCab.leftPivot, lvCab.rightPivot);

  } else if (stype === 'treo_cot_doi_ngang_16m' || stype === 'treo_cot_doi_doc') {
    // TRẠM TREO CỘT ĐÔI (NGANG / DỌC) BTLT — 22/35(22)/0,4kV
    const sp = g.pole_spacing_m || 0.96;
    const poleX1 = -sp / 2;
    const poleX2 = sp / 2;
    mainPoleX = poleX2;
    mbaX = poleX2 + 1.02;
    const phaseXs = [mbaX - 0.44, mbaX, mbaX + 0.44];

    const twinFndSpec = result.structural?.foundation_spec || { code: g.foundation_code || 'MTĐB-3a', is_double: true };
    root.add(createBTLTPole(poleX1, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT đôi trái (${inp.pole_type})`, code: inp.pole_type,
      specs: `Cao ${g.pole_length_m}m (nổi ${poleAboveBase}m${capOpts ? ` + chụp ${capOpts.height_m}m` : ''}, chôn ${g.pole_buried_m}m) | Khoảng cách tâm ${Math.round(sp * 1000)}mm`,
      category: 'Kết cấu cột đôi',
    }, capOpts));
    root.add(createBTLTPole(poleX2, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT đôi phải (${inp.pole_type})`, code: inp.pole_type,
      specs: `Vị trí cột ${inp.pole_number} — XT ${inp.feeder_name} | Móng ${twinFndSpec.display_code || twinFndSpec.code}`,
      category: 'Kết cấu cột đôi',
    }, capOpts));
    root.add(createPoleFoundation(0, 0, twinFndSpec, g.pole_buried_m, mats));

    // Cổ dê thép ghép 2 cột dọc thân
    for (const cy of [2.4, 5.8, 9.2, 12.6]) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(sp + 0.42, 0.07, 0.22), mats.galvSteel);
      tie.position.set(0, cy, 0);
      root.add(tie);
    }

    // Xà đỉnh cột XNGĐ-N (đặt vuông góc đường dây dọc trục X!)
    const topL = createTopLineCrossarm(poleX1, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    const topR = createTopLineCrossarm(poleX2, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    root.add(topL.group, topR.group);
    topWirePoints = topR.wirePoints;

    // Tầng sứ trung gian trên dẫn dây từ đường dây xuống FCO
    const upPinY = Math.min(g.pole_above_m - 1.25, g.elev_fco_m + 1.45);
    const upPin = createPinGuideCrossarm(poleX2, upPinY, 0, phaseXs, 'XĐSTG-2', 'Xà đỡ sứ trung gian cột đôi', elec.voltage_hv_kv, mats, poleX1 - 0.25);
    root.add(upPin.group);
    upperPinPoints = upPin.pinTops;

    // Tầng xà cầu chì tự rơi FCO bắc qua cả 2 cột vươn thẳng trên MBA
    const fcoTie = new THREE.Mesh(new THREE.BoxGeometry(sp + 0.48, 0.08, 0.26), mats.galvSteel);
    fcoTie.position.set(0, g.elev_fco_m, 0);
    root.add(fcoTie);
    const fcoRes = createFCOCrossarm(poleX2, g.elev_fco_m, 0, elec, mats, fcoClosed, { phaseXs });
    root.add(fcoRes.group);
    fcoTopPoints = fcoRes.fcoTops;
    fcoBotPoints = fcoRes.fcoBots;
    animRefs.fcoFusePivots.push(...fcoRes.fusePivots);

    // Tầng sứ trung gian dưới hoặc xà CSV riêng
    if (laMount === 'mba_lid') {
      const midPin = createPinGuideCrossarm(poleX2, g.elev_la_m, 0, phaseXs, 'XĐSTG-2', 'Xà đỡ sứ trung gian dẫn xuống MBA', elec.voltage_hv_kv, mats, poleX1 - 0.25);
      root.add(midPin.group);
      midPinPoints = midPin.pinTops;
    } else {
      const laRes = createLACrossarm(poleX2, g.elev_la_m, 0, elec, mats, { phaseXs, withPinInsulators: false });
      root.add(laRes.group);
      midPinPoints = laRes.laTops;
      laTopPoints = laRes.laTops;
    }

    // Tầng +4.0m: Xà đỡ MBA + Chân chống đứng U160 + Cùm giữ MBA
    root.add(createMBADoublePole16mSupport(poleX1, poleX2, mbaX, g.elev_mba_m, g.mba_dims_m, mats));

    const mbaRes = createTransformer3D(mbaX, g.elev_mba_m, 0, g.mba_dims_m, elec, mats, { thermalMode, loadPct: result.load_summary.load_pct, laMount });
    root.add(mbaRes.group);
    hvTargetPoints = mbaRes.hvPoints;
    lvStartPoints = mbaRes.lvPoints;

    // Tầng +1.5m: Giá đỡ tủ & Tủ điện hạ thế đặt phía ĐỐI DIỆN cột đôi (-X)
    cabPos.set(poleX1 - (g.cabinet_dims_m.w / 2 + 0.28), g.elev_cab_m, 0.10);
    const xtdBracket = new THREE.Group();
    for (const by of [cabPos.y + 0.12, cabPos.y + g.cabinet_dims_m.h - 0.16]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.18), mats.galvSteel);
      arm.position.set(poleX1 - 0.36, by, -0.04);
      xtdBracket.add(arm);
    }
    root.add(tagPart(xtdBracket, {
      title: 'Xà đỡ tủ điện cột đôi',
      code: stype === 'treo_cot_doi_doc' ? 'XĐTD-2D' : 'XĐTD-2',
      specs: 'Thép L70x70x7 mạ kẽm lắp tủ hạ thế đối diện phía MBA',
      category: 'Phần Xây dựng — Giá đỡ tủ hạ áp',
    }));
    const lvCab = createLVCabinet3D(cabPos.x, cabPos.y, cabPos.z, g.cabinet_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    root.add(lvCab.group);
    animRefs.cabinetDoorPivots.push(lvCab.leftPivot, lvCab.rightPivot);

  } else if (stype === 'treo_cot_sat') {
    // TRẠM TREO TRỤ SẮT HOÀN CHỈNH (ĐÚNG MẪU TBA-127, TBA-130, TBA-131, TBA-132, TBA-133)
    mainPoleX = 0;
    const towerBotW = (g.pole_bot_r_m || 0.475) * 2; // 0.95m (khớp TBA-130)
    const towerTopW = (g.pole_top_r_m || 0.22) * 2;  // 0.44m
    const towerH = Math.max(g.pole_above_m || 10.0, 8.0);
    const halfWAt = (y) => THREE.MathUtils.lerp(towerBotW / 2, towerTopW / 2, THREE.MathUtils.clamp((y - 0.25) / Math.max(1, towerH - 0.25), 0, 1));

    mbaX = 1.18;
    const phaseXs = [mbaX - 0.46, mbaX + 0.0, mbaX + 0.46];

    // 1) Trụ sắt giàn thép mạ kẽm + Móng bu lông neo M-CS (KHÔNG cột BTLT, KHÔNG TC-MBA)
    root.add(createLatticeSteelTower(0, 0, towerH, towerBotW, towerTopW, mats, {
      title: `Trụ sắt giàn thép mạ kẽm (${g.pole_code || inp.pole_type})`,
      code: g.pole_code || inp.pole_type,
      specs: `Cao ${g.pole_length_m}m | Chân ${Math.round(towerBotW * 1000)}mm → Đỉnh ${Math.round(towerTopW * 1000)}mm | 4 thanh biên thép góc + giằng chéo chữ X | Móng M-CS 8×M24`,
      category: 'Kết cấu trụ sắt giàn thép',
    }));
    root.add(createSteelTowerFoundation(0, 0, towerBotW, mats));

    // 2) Đỉnh trụ sắt: Xà đường dây trung áp ĐZ22/35kV
    const topC = createTopLineCrossarm(0, towerH - 0.12, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    root.add(topC.group);
    topWirePoints = topC.wirePoints;

    // 3) Tầng trên (elev_fco_m, mẫu +9,0m): Xà FCO-CS (TBA-133: 2×L70x70x7 L=2500 + 3 tấm bắt FCO-CSV)
    const fcoHw = halfWAt(g.elev_fco_m);
    const fcoClampG = new THREE.Group();
    const fcoClampL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, (fcoHw + 0.14) * 2), mats.galvSteel);
    fcoClampL.position.set(-fcoHw - 0.04, g.elev_fco_m, 0);
    const fcoClampR = fcoClampL.clone();
    fcoClampR.position.x = fcoHw + 0.04;
    fcoClampG.add(fcoClampL, fcoClampR);
    root.add(fcoClampG);

    const fcoRes = createFCOCrossarm(0, g.elev_fco_m, 0, elec, mats, fcoClosed, { phaseXs, spanBeamWidth: 2.50 });
    root.add(fcoRes.group);
    fcoTopPoints = fcoRes.fcoTops;
    fcoBotPoints = fcoRes.fcoBots;
    animRefs.fcoFusePivots.push(...fcoRes.fusePivots);

    // Nếu CSV đặt trên xà (không gắn nắp MBA): gắn 3 chống sét van cạnh FCO trên tấm bắt FCO-CSV (TBA-133)
    if (laMount !== 'mba_lid') {
      const laRes = createLACrossarm(0, g.elev_fco_m - 0.04, -0.34, elec, mats, { phaseXs, withPinInsulators: false, spanBeamWidth: 2.10 });
      root.add(laRes.group);
      laTopPoints = laRes.laTops;
    }

    // 4) Tầng giữa (elev_la_m, mẫu +7,5m): Xà đỡ sứ trung gian XĐSTG-CS (TBA-132: L70x70x7 L=2000 + cùm L=940)
    const stgRes = createPinGuideCrossarm(0, g.elev_la_m, 0, phaseXs, 'TBA-132 / XĐSTG-CS', 'Xà đỡ sứ trung gian cột sắt (L70x70x7 L=2000)', elec.voltage_hv_kv, mats, -halfWAt(g.elev_la_m) - 0.15);
    root.add(stgRes.group);
    midPinPoints = stgRes.pinTops;
    pinTopPoints = stgRes.pinTops;

    // 5) Tầng MBA (+4,0m): Xà đỡ MBA cột sắt XĐMBA-CS (TBA-130) + Máy biến áp 3 pha (+ TĐ-CSV nắp MBA nếu laMount==='mba_lid')
    root.add(createSteelTowerMBASupport(0, mbaX, g.elev_mba_m, g.mba_dims_m, halfWAt(g.elev_mba_m), halfWAt(g.elev_mba_m - 1.15), mats));
    const mbaRes = createTransformer3D(mbaX, g.elev_mba_m, 0, g.mba_dims_m, elec, mats, { thermalMode, loadPct: result.load_summary.load_pct, laMount });
    root.add(mbaRes.group);
    hvTargetPoints = mbaRes.hvPoints;
    lvStartPoints = mbaRes.lvPoints;

    // 6) Tầng tủ hạ thế (+1,5m): Xà đỡ tủ cột sắt (TBA-131: 2×L70x70x7 L=1500 ôm trụ) + Tủ hạ áp đặt mặt đối diện (-X)
    const cabHw = halfWAt(g.elev_cab_m + g.cabinet_dims_m.h * 0.5);
    cabPos.set(-(cabHw + g.cabinet_dims_m.d * 0.5 + 0.18), g.elev_cab_m, 0.0);
    const cabArmG = new THREE.Group();
    for (const by of [cabPos.y + 0.24, cabPos.y + g.cabinet_dims_m.h - 0.34]) {
      const armFront = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 1.48), mats.galvSteel);
      armFront.position.set(-cabHw - 0.06, by, 0);
      const armBack = armFront.clone();
      armBack.position.set(cabHw + 0.06, by, 0);
      const sideClamp1 = new THREE.Mesh(new THREE.BoxGeometry((cabHw + 0.12) * 2, 0.065, 0.065), mats.galvSteel);
      sideClamp1.position.set(0, by, cabHw + 0.05);
      const sideClamp2 = sideClamp1.clone();
      sideClamp2.position.z = -(cabHw + 0.05);
      cabArmG.add(armFront, armBack, sideClamp1, sideClamp2);
    }
    root.add(tagPart(cabArmG, {
      title: 'Xà đỡ tủ điện cột sắt (TBA-131)',
      code: 'TBA-131',
      specs: '2×L70×70×7 (L=1500) + 2×L70×70×7 cùm xà + tấm ốp -6×60 | KL mạ kẽm: 50,53 kg',
      category: 'Phần Xây dựng — Giá đỡ tủ hạ áp cột sắt',
    }));
    const lvCab = createLVCabinet3D(cabPos.x, cabPos.y, cabPos.z, g.cabinet_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    lvCab.group.rotation.y = -Math.PI / 2; // Quay mặt cửa tủ hướng ra ngoài (-X) thuận tiện thao tác
    root.add(lvCab.group);
    animRefs.cabinetDoorPivots.push(lvCab.leftPivot, lvCab.rightPivot);

  } else if (stype === 'treo_1cot') {
    // Trạm treo trên 1 cột đơn BTLT
    mainPoleX = 0;
    mbaX = 0.92;
    const phaseXs = [mbaX - 0.44, mbaX + 0.02, mbaX + 0.48];

    root.add(createBTLTPole(0, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT đơn (${inp.pole_type})`, code: inp.pole_type,
      specs: `Cao ${g.pole_length_m}m (nổi ${poleAboveBase}m${capOpts ? ` + chụp ${capOpts.height_m}m = ${g.pole_above_m}m` : ''}, chôn ${g.pole_buried_m}m)`,
      category: 'Kết cấu cột BTLT',
    }, capOpts));
    root.add(createPoleFoundation(0, 0, result.structural?.foundation_spec || g.foundation_code || 'MT-1', g.pole_buried_m, mats));

    const topC = createTopLineCrossarm(0, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    root.add(topC.group);
    topWirePoints = topC.wirePoints;

    if (laMount === 'mba_lid') {
      const pinRes = createPinGuideCrossarm(0, g.elev_la_m, 0, phaseXs, 'XSĐ-LT(1.0)', 'Xà sứ đỡ trung gian dẫn xuống FCO', elec.voltage_hv_kv, mats, -0.2);
      root.add(pinRes.group);
      laTopPoints = pinRes.pinTops;
      pinTopPoints = pinRes.pinTops;
    } else {
      const laRes = createLACrossarm(0, g.elev_la_m, 0, elec, mats, { phaseXs, withPinInsulators: true });
      root.add(laRes.group);
      laTopPoints = laRes.laTops;
      pinTopPoints = laRes.pinTops;
    }

    const fcoRes = createFCOCrossarm(0, g.elev_fco_m, 0, elec, mats, fcoClosed, { phaseXs });
    root.add(fcoRes.group);
    fcoTopPoints = fcoRes.fcoTops;
    fcoBotPoints = fcoRes.fcoBots;
    animRefs.fcoFusePivots.push(...fcoRes.fusePivots);

    root.add(createMBACantileverAndTruss(0, mbaX, g.elev_mba_m, g.mba_dims_m, mats));

    const mbaRes = createTransformer3D(mbaX, g.elev_mba_m, 0, g.mba_dims_m, elec, mats, { thermalMode, laMount });
    root.add(mbaRes.group);
    hvTargetPoints = mbaRes.hvPoints;
    lvStartPoints = mbaRes.lvPoints;

    cabPos.set(mbaX + 0.08, g.elev_cab_m, 0.24);
    const lvCab = createLVCabinet3D(cabPos.x, cabPos.y, cabPos.z, g.cabinet_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    root.add(lvCab.group);
    animRefs.cabinetDoorPivots.push(lvCab.leftPivot, lvCab.rightPivot);

  } else if (stype === 'gian_2cot') {
    // TRẠM GIÀN 2 CỘT THỰC TẾ (KHỚP 100% ẢNH THỰC TẾ EVN/HAHUCO!)
    // Tầng 1 Đỉnh 2 cột: Xà sứ néo -> Tầng 2: Xà FCO -> Tầng 3: Xà CSV LA-18 -> Tầng 4: Giàn MBA
    const sp = g.pole_spacing_m;
    const lx = -sp / 2, rx = sp / 2;
    mainPoleX = rx;
    mbaX = 0;
    const phaseXs = [-0.78, 0.0, 0.78];
    const spanW = sp + 0.55;

    root.add(createBTLTPole(lx, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT trạm giàn trái (${inp.pole_type})`, code: inp.pole_type,
      specs: `Cao ${g.pole_length_m}m${capOpts ? ` + chụp ${capOpts.height_m}m` : ''} | Khoảng cách 2 cột ${sp}m`, category: 'Kết cấu cột BTLT',
    }, capOpts));
    root.add(createBTLTPole(rx, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột BTLT trạm giàn phải (${inp.pole_type})`, code: inp.pole_type,
      specs: `Cao ${g.pole_length_m}m${capOpts ? ` + chụp ${capOpts.height_m}m` : ''} | Khoảng cách 2 cột ${sp}m`, category: 'Kết cấu cột BTLT',
    }, capOpts));
    const gianFndSpec = result.structural?.foundation_spec || { code: g.foundation_code || 'MT-2', is_double: Boolean(g.foundation_is_double) };
    if (gianFndSpec.is_double) {
      root.add(createPoleFoundation(0, 0, gianFndSpec, g.pole_buried_m, mats));
    } else {
      root.add(createPoleFoundation(lx, 0, gianFndSpec, g.pole_buried_m, mats));
      root.add(createPoleFoundation(rx, 0, gianFndSpec, g.pole_buried_m, mats));
    }

    // Tầng 1: Xà néo/đỡ đầu tuyến bắc ngang đỉnh 2 cột + 3 chuỗi sứ đứng/néo + vòng lèo sáng bóng
    const topY = g.pole_above_m - 0.35;
    const topBeamG = new THREE.Group();
    const tb1 = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.10, 0.08), mats.galvSteel);
    tb1.position.set(0, topY, 0.12);
    const tb2 = tb1.clone();
    tb2.position.z = -0.12;
    topBeamG.add(tb1, tb2);
    phaseXs.forEach((px) => {
      const ins = createRibbedInsulator(0.46, 0.075, 6, mats.porcelain);
      ins.position.set(px, topY + 0.05, 0);
      topBeamG.add(ins);
      // Vòng lèo dây néo ở đỉnh sứ (giống ảnh thực tế HAHUCO)
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 16), mats.bareAlu);
      loop.rotation.y = Math.PI / 2;
      loop.position.set(px, topY + 0.56, -0.05);
      topBeamG.add(loop);
      gianTopPoints.push(new THREE.Vector3(px, topY + 0.52, 0.04));
    });
    root.add(tagPart(topBeamG, {
      title: `Xà sứ néo đỉnh trạm giàn 2 cột (${elec.voltage_hv_kv}kV)`,
      code: g.top_crossarm,
      specs: `2×U100 bắc ngang nhịp ${sp}m | 03 chuỗi sứ cách điện đầu vào trung áp`,
      category: 'Phần Xây dựng — Xà đỉnh trạm giàn',
    }));

    // Tầng 2: Xà FCO nằm dưới xà đỉnh
    const fcoRes = createFCOCrossarm(0, g.elev_fco_m, 0, elec, mats, fcoClosed, { phaseXs, spanBeamWidth: spanW });
    root.add(fcoRes.group);
    fcoTopPoints = fcoRes.fcoTops;
    fcoBotPoints = fcoRes.fcoBots;
    animRefs.fcoFusePivots.push(...fcoRes.fusePivots);

    // Tầng 3: Xà Chống sét van LA-18 nằm ngay dưới FCO & ngay trên MBA (hoặc sứ trung gian nếu CSV đặt trên nắp MBA)
    if (laMount === 'mba_lid') {
      const midPin = createPinGuideCrossarm(0, g.elev_la_m, 0, phaseXs, 'XSĐ-GIAN', 'Xà sứ dẫn trung gian trạm giàn', elec.voltage_hv_kv, mats, -spanW / 2);
      root.add(midPin.group);
      laTopPoints = midPin.pinTops;
    } else {
      const laRes = createLACrossarm(0, g.elev_la_m, 0, elec, mats, { phaseXs, withPinInsulators: false, spanBeamWidth: spanW });
      root.add(laRes.group);
      laTopPoints = laRes.laTops;
    }

    // Tầng 4: Giàn đỡ MBA + sàn thao tác + lan can + thang leo
    root.add(createGian2CotPlatform(sp, g.elev_mba_m, g.mba_dims_m, mats));

    const mbaRes = createTransformer3D(0, g.elev_mba_m, -0.05, g.mba_dims_m, elec, mats, { thermalMode, laMount });
    root.add(mbaRes.group);
    hvTargetPoints = mbaRes.hvPoints;
    lvStartPoints = mbaRes.lvPoints;

    // Tủ hạ thế treo trên thân cột trái (giống ảnh HAHUCO thực tế!)
    cabPos.set(lx - 0.12, Math.max(g.elev_cab_m, 2.2), 0.28);
    const lvCab = createLVCabinet3D(cabPos.x, cabPos.y, cabPos.z, g.cabinet_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    root.add(lvCab.group);
    animRefs.cabinetDoorPivots.push(lvCab.leftPivot, lvCab.rightPivot);

  } else {
    // Trạm bệt / Kiosk hợp bộ (400-2500kVA) + Cột đầu vào cáp ngầm trung thế bên trái
    mainPoleX = -3.8;
    mbaX = 0.2;
    const kioskPhaseXs = [mainPoleX - 0.50, mainPoleX, mainPoleX + 0.50];
    root.add(createBTLTPole(mainPoleX, 0, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
      title: `Cột đầu cáp ngầm trung thế (${inp.pole_type})`, code: inp.pole_type,
      specs: `Chuyển tiếp đường dây trên không ${elec.voltage_hv_kv}kV${capOpts ? ` + Chụp ${capOpts.height_m}m` : ''} xuống cáp ngầm vào ngăn RMU`,
      category: 'Cột đấu nối cáp ngầm',
    }, capOpts));
    root.add(createPoleFoundation(mainPoleX, 0, 'MT-5', g.pole_buried_m, mats));
    const topC = createTopLineCrossarm(mainPoleX, g.pole_above_m - 0.15, 0, g.top_crossarm, elec.voltage_hv_kv, mats, true);
    root.add(topC.group);
    topWirePoints = topC.wirePoints;

    const laRes = createLACrossarm(mainPoleX, g.elev_la_m, 0, elec, mats, { phaseXs: kioskPhaseXs, withPinInsulators: false });
    root.add(laRes.group);
    laTopPoints = laRes.laTops;

    const kiosk = createKioskEnclosure(mbaX, 0, g.mba_dims_m, elec, g.outgoing_feeders, mats, doorOpen);
    root.add(kiosk.group);
    animRefs.kioskDoorPivots.push(...kiosk.kioskDoors);
    animRefs.cabinetDoorPivots.push(...kiosk.lvDoors);
    hvTargetPoints = kiosk.mbaHv;

    // Dây đấu rẽ từ lưới trên không vào 3 CSV trên cột đầu cáp
    topWirePoints.forEach((wp, idx) => {
      if (laTopPoints[idx]) {
        const tapPt = new THREE.Vector3(laTopPoints[idx].x, wp.y, wp.z);
        const drop = createSmoothCable([
          tapPt,
          new THREE.Vector3(laTopPoints[idx].x, (tapPt.y + laTopPoints[idx].y) / 2, (tapPt.z + laTopPoints[idx].z) / 2),
          laTopPoints[idx].clone(),
        ], 0.013, mats.hvCable);
        root.add(drop.mesh);
      }
    });

    // Ống cáp ngầm 24kV từ cột đầu vào đi ngầm vào ngăn RMU
    const ugCable = createSmoothCable([
      new THREE.Vector3(mainPoleX, g.elev_la_m - 0.1, 0.22),
      new THREE.Vector3(mainPoleX, 0.4, 0.26),
      new THREE.Vector3(mainPoleX + 0.2, -0.75, 0.26),
      new THREE.Vector3(mbaX - 1.25, -0.75, -0.1),
      new THREE.Vector3(mbaX - 1.25, 0.85, -0.1),
    ], 0.048, mats.orangeConduit);
    root.add(ugCable.mesh);
    animRefs.energyCurves.push(ugCable.curve);
  }

  // 3. Hệ thống tiếp địa ngầm + dây lên tiếp địa CT-TBA
  root.add(createGroundingGrid3D(g.grounding_type, g.grounding_rods, mainPoleX, mats));
  const gndOffX = stype === 'treo_cot_sat' ? -0.44 : -0.18;
  const gndOffZ = stype === 'treo_cot_sat' ? -0.42 : -0.14;
  const gndPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.6, 8), mats.galvSteel);
  gndPipe.position.set(mainPoleX + gndOffX, 1.25, gndOffZ);
  const gndLead = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, g.elev_la_m, 8), mats.groundCopper);
  gndLead.position.set(mainPoleX + gndOffX, g.elev_la_m / 2, gndOffZ);
  root.add(gndPipe, gndLead);

  // 4. Biển báo EVNCPC trên cột (gắn sát mặt trước khung trụ sắt nếu treo_cot_sat)
  root.add(createSignageSet(mainPoleX, stype === 'treo_cot_sat' ? 0.24 : 0, inp, mats));

  // 5. ĐẤU DÂY TRUNG ÁP THỰC TẾ — HỖ TRỢ NHÁNH RẼ TỪ TRỤ ĐIỆN GẦN NHẤT (DỰNG TRỤ MỚI) HOẶC ĐI THẲNG TRÊN TUYẾN!
  const buildNearestPoleBranch3D = (tbaTargetPts, anchorX, anchorZ, alongZDir) => {
    // alongZDir = true: Trạm giàn 2 cột (trụ gần nhất đặt ở -Z); false: các trạm còn lại (trụ gần nhất đặt ở -X)
    const spanReal = g.approach_span_m || 25.0;
    const spanVis = THREE.MathUtils.clamp(spanReal, 7.5, 19.0);
    const exX = alongZDir ? anchorX : (anchorX - spanVis);
    const exZ = alongZDir ? (anchorZ - spanVis) : anchorZ;
    const exTopY = Math.max(g.pole_above_m, poleAboveBase) + 0.35;
    const is35 = elec.voltage_hv_kv >= 30;
    const wireMat = g.approach_wire_insulated ? mats.hvCable : mats.bareAlu;
    const wireRad = g.approach_wire_insulated ? 0.016 : 0.014;

    // 5a. Trụ điện hiện hữu gần nhất + móng + xà đường dây hiện hữu vuông góc hướng nhánh rẽ
    root.add(createBTLTPole(exX, exZ, exTopY, g.pole_buried_m, 0.095, 0.175, mats, {
      title: `Trụ điện hiện hữu gần nhất (Điểm đấu nối nhánh rẽ)`,
      code: `TRỤ-NR (L=${spanReal}m)`,
      specs: `Khoảng vượt đến TBA: ${spanReal}m | Dây dẫn: 3×${g.approach_wire_code} (${g.approach_wire_total_m}m)`,
      category: 'Đấu nối từ trụ gần nhất',
    }));
    const trunkCross = createTopLineCrossarm(exX, exTopY - 0.15, exZ, 'NG', elec.voltage_hv_kv, mats, !alongZDir);
    root.add(trunkCross.group);
    trunkCross.wirePoints.forEach((wp) => {
      const pA = alongZDir ? new THREE.Vector3(exX - 10, wp.y + 0.15, wp.z) : new THREE.Vector3(wp.x, wp.y + 0.15, exZ - 10);
      const pB = alongZDir ? new THREE.Vector3(exX + 10, wp.y + 0.15, wp.z) : new THREE.Vector3(wp.x, wp.y + 0.15, exZ + 10);
      root.add(createCatenaryTube(pA, wp, 0.32, 0.013, mats.bareAlu).mesh);
      root.add(createCatenaryTube(wp, pB, 0.32, 0.013, mats.bareAlu).mesh);
    });

    // Xà néo nhánh rẽ tại trụ gần nhất (nếu có) & 03 chuỗi cách điện néo
    const branchY = Math.min(g.pole_above_m - 0.15, exTopY - 0.65);
    if (g.approach_tap_crossarm) {
      const armGeo = alongZDir ? new THREE.BoxGeometry(1.75, 0.08, 0.14) : new THREE.BoxGeometry(0.14, 0.08, 1.75);
      const branchArm = new THREE.Mesh(armGeo, mats.galvSteel);
      branchArm.position.set(exX, branchY, exZ);
      root.add(tagPart(branchArm, {
        title: 'Xà thép mạ kẽm néo nhánh rẽ (XNNR)',
        code: 'XNNR-24/35',
        specs: '2×L70x70x7 L=1660mm + cổ dê ôm trụ điện gần nhất',
        category: 'Đấu nối từ trụ gần nhất',
      }));
    }

    // Cột trung gian dọc khoảng vượt (nếu có)
    const nInter = g.approach_intermediate_poles || 0;
    const interPtsList = [];
    for (let k = 1; k <= nInter; k++) {
      const t = k / (nInter + 1);
      const ix = THREE.MathUtils.lerp(exX, anchorX, t);
      const iz = THREE.MathUtils.lerp(exZ, anchorZ, t);
      root.add(createBTLTPole(ix, iz, poleAboveBase, g.pole_buried_m, g.pole_top_r_m, g.pole_bot_r_m, mats, {
        title: `Cột BTLT trung gian #${k}`,
        code: g.pole_code || inp.pole_type,
        specs: `Cột đỡ trung gian khoảng vượt ${spanReal}m`,
        category: 'Đấu nối từ trụ gần nhất',
      }));
      root.add(createPoleFoundation(ix, iz, 'MT-5', g.pole_buried_m, mats));
      const interCross = createTopLineCrossarm(ix, poleAboveBase - 0.15, iz, 'DT-10T', elec.voltage_hv_kv, mats, !alongZDir);
      root.add(interCross.group);
      interPtsList.push(interCross.wirePoints);
    }

    // Dựng chuỗi sứ néo ở 2 đầu + căng dây 3 pha từng chặng
    const addDeadEnd = (pt, towardsPositiveAxis, axisZ) => {
      const ins = createRibbedInsulator(is35 ? 0.56 : 0.42, 0.068, is35 ? 7 : 5, mats.polymer);
      if (axisZ) ins.rotation.x = towardsPositiveAxis ? Math.PI / 2 : -Math.PI / 2;
      else ins.rotation.z = towardsPositiveAxis ? -Math.PI / 2 : Math.PI / 2;
      ins.position.copy(pt);
      root.add(tagPart(ins, {
        title: `Chuỗi cách điện néo Polymer ${is35 ? 35 : 24}kV`,
        code: `CĐN-${is35 ? 35 : 24}kV`,
        specs: '06 chuỗi néo (2 đầu khoảng vượt × 3 pha) + khóa néo dây',
        category: 'Đấu nối từ trụ gần nhất',
      }));
      const len = is35 ? 0.56 : 0.42;
      return new THREE.Vector3(
        pt.x + (axisZ ? 0 : (towardsPositiveAxis ? len : -len)),
        pt.y,
        pt.z + (axisZ ? (towardsPositiveAxis ? len : -len) : 0)
      );
    };

    tbaTargetPts.forEach((tp, idx) => {
      const startBase = alongZDir
        ? new THREE.Vector3(tp.x, branchY + 0.06, exZ + 0.08)
        : new THREE.Vector3(exX + 0.08, branchY + 0.06, tp.z);
      const deStartTip = addDeadEnd(startBase, true, alongZDir);
      const endBase = new THREE.Vector3(tp.x, tp.y - 0.08, tp.z);
      const deEndTip = addDeadEnd(endBase, false, alongZDir);

      // Cò lèo từ chuỗi néo trụ gần nhất lên ĐZ hiện hữu
      if (trunkCross.wirePoints[idx]) {
        const tapW = trunkCross.wirePoints[idx];
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), mats.redCap);
        clamp.position.copy(tapW);
        root.add(clamp);
        root.add(createSmoothCable([tapW.clone(), startBase.clone(), deStartTip.clone()], 0.013, wireMat).mesh);
      }

      // Kéo dây qua các cột trung gian (nếu có) đến đầu chuỗi néo TBA
      const ptsChain = [deStartTip];
      interPtsList.forEach((wps) => { if (wps[idx]) ptsChain.push(wps[idx].clone()); });
      ptsChain.push(deEndTip);
      for (let s = 0; s < ptsChain.length - 1; s++) {
        const seg = createCatenaryTube(ptsChain[s], ptsChain[s + 1], Math.min(0.65, 0.25 + spanVis * 0.025), wireRad, wireMat);
        root.add(seg.mesh);
        animRefs.energyCurves.push(seg.curve);
      }
      // Lèo nhẹ từ chuỗi néo TBA lên đỉnh sứ đứng trạm
      root.add(createSmoothCable([deEndTip.clone(), new THREE.Vector3(tp.x, tp.y + 0.14, tp.z), tp.clone()], 0.013, mats.hvCable).mesh);
    });

    // Nhãn khoảng vượt 3D trực quan
    const midBannerPos = new THREE.Vector3((exX + anchorX) / 2, Math.max(exTopY, g.pole_above_m) + 0.85, (exZ + anchorZ) / 2);
    const guide = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(exX, Math.max(exTopY, g.pole_above_m) + 0.55, exZ),
        new THREE.Vector3(anchorX, Math.max(exTopY, g.pole_above_m) + 0.55, anchorZ),
      ]),
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.75 })
    );
    animRefs.dimensionsGroup.add(
      guide,
      createElevationMarker(midBannerPos.x, midBannerPos.y, midBannerPos.z, `Nhánh rẽ từ trụ gần nhất: L=${spanReal}m | 3×${g.approach_wire_code} (${g.approach_wire_total_m}m)`, '#f59e0b')
    );
  };

  if (stype === 'gian_2cot' && gianTopPoints.length === 3) {
    // Trạm giàn 2 cột: Đường dây 22kV tới từ phía sau (-Z -> 0) vuông góc mặt trạm, thả thẳng qua FCO -> LA -> MBA!
    if (g.has_approach_span) {
      buildNearestPoleBranch3D(gianTopPoints, 0, 0, true);
    }
    gianTopPoints.forEach((tp, idx) => {
      if (!g.has_approach_span) {
        const pFar = new THREE.Vector3(tp.x, tp.y + 0.45, -16.0);
        const lineIn = createCatenaryTube(pFar, tp, 0.45, 0.014, mats.bareAlu);
        root.add(lineIn.mesh);
        animRefs.energyCurves.push(lineIn.curve);
      }

      // 1) Đỉnh sứ -> Đầu trên FCO (thẳng hàng dọc pha X!)
      const topToFco = createSmoothCable([
        new THREE.Vector3(tp.x, tp.y - 0.02, tp.z + 0.06),
        new THREE.Vector3(tp.x, (tp.y + fcoTopPoints[idx].y) / 2, 0.36),
        fcoTopPoints[idx].clone(),
      ], 0.014, mats.hvCable);
      root.add(topToFco.mesh);
      animRefs.energyCurves.push(topToFco.curve);

      // 2) Cực dưới FCO -> Đầu trên Chống sét van LA-18 (thẳng đứng dọc pha X!)
      const fcoToLa = createSmoothCable([
        fcoBotPoints[idx].clone(),
        new THREE.Vector3(tp.x, (fcoBotPoints[idx].y + laTopPoints[idx].y) / 2, 0.24),
        laTopPoints[idx].clone(),
      ], 0.014, mats.hvCable);
      root.add(fcoToLa.mesh);

      // 3) Đầu trên LA-18 -> Sứ trung áp MBA (3 đường cong đối xứng mềm mại như ảnh HAHUCO!)
      if (hvTargetPoints[idx]) {
        const laToMba = createSmoothCable([
          laTopPoints[idx].clone(),
          new THREE.Vector3(
            THREE.MathUtils.lerp(laTopPoints[idx].x, hvTargetPoints[idx].x, 0.38),
            THREE.MathUtils.lerp(laTopPoints[idx].y, hvTargetPoints[idx].y, 0.45) - 0.15,
            0.22
          ),
          hvTargetPoints[idx].clone(),
        ], 0.015, mats.hvCable);
        root.add(laToMba.mesh);
        if (fcoClosed) {
          animRefs.energyCurves.push(fcoToLa.curve, laToMba.curve);
        }
      }
    });
  } else if ((stype === 'treo_cot_doi_ngang_16m' || stype === 'treo_cot_doi_doc') && topWirePoints.length >= 3) {
    // Trạm treo cột đôi ngang 16m — 35(22)/0,4kV: Đường dây chạy dọc X hoặc đấu nhánh rẽ từ trụ gần nhất
    const lineSpan = 16;
    if (g.has_approach_span) {
      buildNearestPoleBranch3D(topWirePoints, topWirePoints[0].x, 0, false);
    }
    topWirePoints.forEach((pMid, idx) => {
      let c2Curve = null;
      if (!g.has_approach_span) {
        const pLeft = new THREE.Vector3(-lineSpan, pMid.y + 0.18, pMid.z);
        const pRight = new THREE.Vector3(lineSpan, pMid.y + 0.18, pMid.z);
        const c1 = createCatenaryTube(pLeft, pMid, 0.48, 0.014, mats.bareAlu);
        const c2 = createCatenaryTube(pMid, pRight, 0.48, 0.014, mats.bareAlu);
        root.add(c1.mesh, c2.mesh);
        animRefs.energyCurves.push(c1.curve);
        c2Curve = c2.curve;
      }

      if (upperPinPoints[idx] && fcoTopPoints[idx] && fcoBotPoints[idx] && midPinPoints[idx] && hvTargetPoints[idx]) {
        const phaseX = upperPinPoints[idx].x;
        let tapPt;
        if (c2Curve) {
          const tSpan = THREE.MathUtils.clamp((phaseX - pMid.x) / (lineSpan - pMid.x), 0.01, 0.5);
          tapPt = c2Curve.getPoint(tSpan);
        } else {
          tapPt = pMid.clone();
        }

        const tapClamp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), mats.redCap);
        tapClamp.position.copy(tapPt);
        root.add(tapClamp);

        const toUpPin = createSmoothCable([
          tapPt.clone(),
          new THREE.Vector3(phaseX, (tapPt.y + upperPinPoints[idx].y) / 2, (tapPt.z + upperPinPoints[idx].z) / 2),
          upperPinPoints[idx].clone(),
        ], 0.013, mats.hvCable);

        const upPinToFco = createSmoothCable([
          upperPinPoints[idx].clone(),
          new THREE.Vector3(phaseX, (upperPinPoints[idx].y + fcoTopPoints[idx].y) / 2, 0.38),
          fcoTopPoints[idx].clone(),
        ], 0.013, mats.hvCable);

        const fcoToMid = createSmoothCable([
          fcoBotPoints[idx].clone(),
          new THREE.Vector3(phaseX, (fcoBotPoints[idx].y + midPinPoints[idx].y) / 2, 0.32),
          midPinPoints[idx].clone(),
        ], 0.014, mats.hvCable);

        const midToMba = createSmoothCable([
          midPinPoints[idx].clone(),
          new THREE.Vector3(
            THREE.MathUtils.lerp(midPinPoints[idx].x, hvTargetPoints[idx].x, 0.5),
            THREE.MathUtils.lerp(midPinPoints[idx].y, hvTargetPoints[idx].y, 0.52),
            0.22
          ),
          hvTargetPoints[idx].clone(),
        ], 0.014, mats.hvCable);

        root.add(toUpPin.mesh, upPinToFco.mesh, fcoToMid.mesh, midToMba.mesh);
        animRefs.energyCurves.push(toUpPin.curve, upPinToFco.curve);
        if (fcoClosed) {
          animRefs.energyCurves.push(fcoToMid.curve, midToMba.curve);
        }
      }
    });
  } else if (stype === 'treo_cot_sat' && topWirePoints.length >= 3) {
    // Trạm treo trụ sắt (TBA-127): ĐZ22/35kV -> Xà FCO-CS (+9,0m) -> Xà XĐSTG-CS (+7,5m) -> Sứ trung áp MBA (+4,0m)
    const lineSpan = 16;
    if (g.has_approach_span) {
      buildNearestPoleBranch3D(topWirePoints, topWirePoints[0].x, 0, false);
    }
    topWirePoints.forEach((pMid, idx) => {
      let c2Curve = null;
      if (!g.has_approach_span) {
        const pLeft = new THREE.Vector3(-lineSpan, pMid.y + 0.18, pMid.z);
        const pRight = new THREE.Vector3(lineSpan, pMid.y + 0.18, pMid.z);
        const c1 = createCatenaryTube(pLeft, pMid, 0.48, 0.014, mats.bareAlu);
        const c2 = createCatenaryTube(pMid, pRight, 0.48, 0.014, mats.bareAlu);
        root.add(c1.mesh, c2.mesh);
        animRefs.energyCurves.push(c1.curve);
        c2Curve = c2.curve;
      }

      if (fcoTopPoints[idx] && fcoBotPoints[idx] && midPinPoints[idx] && hvTargetPoints[idx]) {
        const phaseX = fcoTopPoints[idx].x;
        const tapPt = c2Curve
          ? c2Curve.getPoint(THREE.MathUtils.clamp((phaseX - pMid.x) / (lineSpan - pMid.x), 0.01, 0.5))
          : pMid.clone();
        const tapClamp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), mats.redCap);
        tapClamp.position.copy(tapPt);
        root.add(tapClamp);

        const toFco = createSmoothCable([
          tapPt.clone(),
          new THREE.Vector3(phaseX, (tapPt.y + fcoTopPoints[idx].y) / 2, 0.34),
          fcoTopPoints[idx].clone(),
        ], 0.013, mats.hvCable);
        const fcoToStg = createSmoothCable([
          fcoBotPoints[idx].clone(),
          new THREE.Vector3(phaseX, (fcoBotPoints[idx].y + midPinPoints[idx].y) / 2, 0.30),
          midPinPoints[idx].clone(),
        ], 0.014, mats.hvCable);
        const stgToMba = createSmoothCable([
          midPinPoints[idx].clone(),
          new THREE.Vector3(
            THREE.MathUtils.lerp(midPinPoints[idx].x, hvTargetPoints[idx].x, 0.5),
            THREE.MathUtils.lerp(midPinPoints[idx].y, hvTargetPoints[idx].y, 0.52),
            0.22
          ),
          hvTargetPoints[idx].clone(),
        ], 0.014, mats.hvCable);

        root.add(toFco.mesh, fcoToStg.mesh, stgToMba.mesh);
        animRefs.energyCurves.push(toFco.curve);
        if (fcoClosed) animRefs.energyCurves.push(fcoToStg.curve, stgToMba.curve);

        if (laTopPoints[idx]) {
          const laTap = createSmoothCable([
            fcoBotPoints[idx].clone(),
            new THREE.Vector3(phaseX, fcoBotPoints[idx].y - 0.12, (fcoBotPoints[idx].z + laTopPoints[idx].z) / 2),
            laTopPoints[idx].clone(),
          ], 0.012, mats.hvCable);
          root.add(laTap.mesh);
        }
      }
    });
  } else if (topWirePoints.length >= 3) {
    // Trạm treo 1 cột / 2 cột hình II / Kiosk: Đường dây đi thẳng qua hoặc đấu nhánh rẽ từ trụ gần nhất
    const lineSpan = 16;
    if (g.has_approach_span) {
      buildNearestPoleBranch3D(topWirePoints, topWirePoints[0].x, 0, false);
    }
    topWirePoints.forEach((pMid, idx) => {
      let c2Curve = null;
      if (!g.has_approach_span) {
        const pLeft = new THREE.Vector3(-lineSpan, pMid.y + 0.18, pMid.z);
        const pRight = new THREE.Vector3(lineSpan, pMid.y + 0.18, pMid.z);
        const c1 = createCatenaryTube(pLeft, pMid, 0.48, 0.014, mats.bareAlu);
        const c2 = createCatenaryTube(pMid, pRight, 0.48, 0.014, mats.bareAlu);
        root.add(c1.mesh, c2.mesh);
        animRefs.energyCurves.push(c1.curve);
        c2Curve = c2.curve;
      }

      // Đấu rẽ Hotline từ đúng tọa độ X của từng pha trên đường dây -> Sứ đứng/LA -> FCO -> Sứ MBA
      if (stype !== 'bet_kiosk' && laTopPoints[idx] && fcoTopPoints[idx] && fcoBotPoints[idx] && hvTargetPoints[idx]) {
        const phaseX = laTopPoints[idx].x;
        // Điểm kẹp Hotline CĐRB-50 nằm chính xác trên dây trung áp pha i tại x = phaseX!
        let tapPt;
        if (c2Curve) {
          const tSpan = THREE.MathUtils.clamp((phaseX - pMid.x) / (lineSpan - pMid.x), 0.01, 0.5);
          tapPt = c2Curve.getPoint(tSpan);
        } else {
          tapPt = pMid.clone();
        }

        const tapClamp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), mats.redCap);
        tapClamp.position.copy(tapPt);
        root.add(tapClamp);

        // Đường cong rẽ từ dây pha i -> Sứ Pinpost sau -> Đầu trên LA-18 (mỗi pha 1 mặt phẳng X riêng biệt!)
        const pinPt = pinTopPoints[idx] || new THREE.Vector3(phaseX, laTopPoints[idx].y - 0.06, -0.13);
        const toLA = createSmoothCable([
          tapPt.clone(),
          new THREE.Vector3(phaseX, (tapPt.y + pinPt.y) / 2, (tapPt.z + pinPt.z) / 2),
          pinPt.clone(),
          laTopPoints[idx].clone(),
        ], 0.013, mats.hvCable);

        // Từ đầu trên LA-18 thả thẳng xuống đầu trên FCO cùng tọa độ X!
        const laToFco = createSmoothCable([
          laTopPoints[idx].clone(),
          new THREE.Vector3(phaseX, (laTopPoints[idx].y + fcoTopPoints[idx].y) / 2, 0.40),
          fcoTopPoints[idx].clone(),
        ], 0.013, mats.hvCable);

        // Từ cực dưới FCO thả thẳng cong nhẹ xuống đúng sứ trung áp MBA (A->A, B->B, C->C)
        const fcoToMba = createSmoothCable([
          fcoBotPoints[idx].clone(),
          new THREE.Vector3(
            THREE.MathUtils.lerp(fcoBotPoints[idx].x, hvTargetPoints[idx].x, 0.5),
            THREE.MathUtils.lerp(fcoBotPoints[idx].y, hvTargetPoints[idx].y, 0.55),
            0.34
          ),
          hvTargetPoints[idx].clone(),
        ], 0.014, mats.hvCable);

        root.add(toLA.mesh, laToFco.mesh, fcoToMba.mesh);
        animRefs.energyCurves.push(toLA.curve, laToFco.curve);
        if (fcoClosed) {
          animRefs.energyCurves.push(fcoToMba.curve);
        }
      }
    });
  }

  // 6. Cáp hạ thế lộ tổng luồn trong ống bảo vệ Φ105 từ cực hạ áp MBA vòng ra sau -> vào đáy tủ hạ thế
  if (stype !== 'bet_kiosk' && lvStartPoints.length >= 2) {
    if (stype === 'treo_cot_doi_ngang_16m' || stype === 'treo_cot_doi_doc') {
      // Trạm cột đôi ngang 16m: Cáp hạ thế từ MBA đi vòng gọn phía sau 2 cột BTLT sang tủ hạ thế ở phía đối diện (-X)!
      const lvMid = lvStartPoints[1].clone();
      const rearZ = -0.34;
      const lvConduit = createSmoothCable([
        lvMid,
        new THREE.Vector3(lvMid.x - 0.18, g.elev_mba_m - 0.18, 0.25),
        new THREE.Vector3(0.55, g.elev_mba_m - 0.32, rearZ),
        new THREE.Vector3(-0.55, g.elev_mba_m - 0.48, rearZ),
        new THREE.Vector3(cabPos.x + 0.18, cabPos.y + 0.35, rearZ),
        new THREE.Vector3(cabPos.x + 0.14, cabPos.y - 0.14, rearZ),
        new THREE.Vector3(cabPos.x + 0.12, cabPos.y + 0.06, cabPos.z - 0.05),
      ], 0.044, mats.orangeConduit);
      root.add(tagPart(lvConduit.mesh, {
        title: `Cáp lộ tổng hạ thế đi sau cột đôi sang Tủ hạ áp (XTD-16)`,
        code: `${elec.lv_cable_spec}`,
        specs: `Tổng khả năng mang tải Icp = ${elec.lv_cable_amp_total_a}A | Dòng quá tải Imax = ${elec.i2_max_overload_a}A`,
        category: 'Cáp lực hạ thế',
      }));
      if (fcoClosed) animRefs.energyCurves.push(lvConduit.curve);
    } else if (stype === 'gian_2cot') {
      // Trạm giàn 2 cột: Cáp hạ áp vòng gọn dưới sàn giàn sang tủ hạ áp trên cột trái + xuất tuyến 2 bên (giống ảnh HAHUCO!)
      const lvMid = lvStartPoints[1].clone();
      const lvConduit = createSmoothCable([
        lvMid,
        new THREE.Vector3(lvMid.x - 0.15, g.elev_mba_m - 0.35, 0.35),
        new THREE.Vector3((lvMid.x + cabPos.x) / 2, g.elev_mba_m - 0.72, 0.22),
        new THREE.Vector3(cabPos.x + 0.15, cabPos.y - 0.25, cabPos.z - 0.14),
        new THREE.Vector3(cabPos.x + 0.15, cabPos.y + 0.06, cabPos.z - 0.12),
      ], 0.044, mats.hvCable);
      root.add(tagPart(lvConduit.mesh, {
        title: `Cáp lộ tổng hạ áp đi dưới sàn giàn`,
        code: `${elec.lv_cable_spec}`,
        specs: `Tổng khả năng mang tải Icp = ${elec.lv_cable_amp_total_a}A | Dòng quá tải Imax = ${elec.i2_max_overload_a}A`,
        category: 'Cáp lực hạ thế',
      }));
      // Xuất tuyến cáp vặn xoắn ABC hạ thế đi sang trái từ cột trái
      const lvOut = createCatenaryTube(
        new THREE.Vector3(cabPos.x, cabPos.y + g.cabinet_dims_m.h + 1.4, 0.0),
        new THREE.Vector3(-14.5, cabPos.y + g.cabinet_dims_m.h + 1.8, 0.2),
        0.55, 0.022, mats.hvCable
      );
      root.add(lvOut.mesh);
      if (fcoClosed) animRefs.energyCurves.push(lvConduit.curve);
    } else {
      const lvMid = lvStartPoints[2] ? lvStartPoints[2].clone() : lvStartPoints[1].clone();
      const rearZ = cabPos.z - g.cabinet_dims_m.d / 2 - 0.08;
      const sideX = mbaX + g.mba_dims_m.l * 0.46;
      const lvConduit = createSmoothCable([
        lvMid,
        new THREE.Vector3(sideX + 0.12, lvMid.y - 0.12, lvMid.z),
        new THREE.Vector3(sideX + 0.14, g.elev_mba_m - 0.25, rearZ),
        new THREE.Vector3(cabPos.x + 0.16, cabPos.y + 0.35, rearZ),
        new THREE.Vector3(cabPos.x + 0.16, cabPos.y - 0.12, rearZ),
        new THREE.Vector3(cabPos.x + 0.16, cabPos.y + 0.06, cabPos.z - 0.06),
      ], 0.044, mats.orangeConduit);
      root.add(tagPart(lvConduit.mesh, {
        title: `Cáp lộ tổng hạ áp trong ống nhựa xoắn Φ105`,
        code: `${elec.lv_cable_spec}`,
        specs: `Tổng khả năng mang tải Icp = ${elec.lv_cable_amp_total_a}A | Dòng quá tải Imax = ${elec.i2_max_overload_a}A`,
        category: 'Cáp lực hạ thế',
      }));
      if (fcoClosed) animRefs.energyCurves.push(lvConduit.curve);
    }
  }

  // 7. Animated Power Flow Pulses (hạt dòng năng lượng chạy dọc đường dây -> MBA -> Tủ hạ áp)
  animRefs.energyCurves.forEach((curve, idx) => {
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), mats.energyPulse);
    pulse.userData = { curve, offset: (idx * 0.23) % 1 };
    root.add(pulse);
    animRefs.energyPulses.push(pulse);
  });

  // 8. 3D CAD Elevation & Dimension Labels (Left clean margin -X, zero overlap with poles/conductors!)
  const dimG = animRefs.dimensionsGroup;
  const leftBoundX = Math.min(mainPoleX - (g.pole_spacing_m || 0), mbaX - 1.0, cabPos.x - 0.6);
  const dimX = leftBoundX - 2.35;
  const laDispY = Math.abs(g.pole_above_m - g.elev_la_m) < 0.65 ? g.elev_la_m - 0.55 : g.elev_la_m;
  const elevList = [
    ...(capOpts ? [
      { y: poleAboveBase, label: `+${poleAboveBase.toFixed(2)}m Đỉnh BTLT (${g.pole_code || inp.pole_type})`, col: '#94a3b8' },
      { y: g.pole_above_m + 0.25, label: `+${g.pole_above_m.toFixed(2)}m Đỉnh chụp (+${capOpts.height_m.toFixed(2)}m)`, col: '#38bdf8' },
    ] : [
      { y: g.pole_above_m + 0.25, label: `+${g.pole_above_m.toFixed(2)}m Đỉnh cột ${g.pole_code || inp.pole_type}`, col: '#38bdf8' },
    ]),
    ...(stype !== 'bet_kiosk' ? [
      { y: laDispY, label: laMount === 'mba_lid' ? `+${g.elev_la_m.toFixed(2)}m Xà STG` : `+${g.elev_la_m.toFixed(2)}m XSĐ-CSV (${elec.la_code})`, col: '#f59e0b' },
      { y: g.elev_fco_m, label: `+${g.elev_fco_m.toFixed(2)}m XCC (${elec.fco_code})`, col: '#f97316' },
    ] : []),
    { y: g.elev_mba_m + g.mba_dims_m.h / 2, label: `+${g.elev_mba_m.toFixed(2)}m MBA ${elec.mba_kva}kVA${laMount === 'mba_lid' ? ' + TĐ-CSV' : ''}`, col: '#22c55e' },
    { y: g.elev_cab_m + g.cabinet_dims_m.h / 2, label: `+${g.elev_cab_m.toFixed(2)}m Tủ hạ áp AT-${elec.mccb_a}A`, col: '#a855f7' },
    { y: 0.12, label: `±0.00m Mặt đất tự nhiên`, col: '#cbd5e1' },
    (() => {
      const fndDepthM = g.pole_buried_m > 0 ? g.pole_buried_m : ((result.structural?.foundation_spec?.depth_mm || 1900) / 1000);
      const fndCodeLbl = result.structural?.foundation_spec?.code || g.foundation_type;
      return { y: -fndDepthM, label: `-${fndDepthM.toFixed(2)}m Đáy móng ${fndCodeLbl}`, col: '#94a3b8' };
    })(),
  ];
  const verticalDimG = animRefs.verticalDimGroup;
  const tickAnchorX = stype === 'treo_2cot_hinh2' ? mainPoleX - (g.pole_spacing_m || 0) : mainPoleX;
  const tickMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
  elevList.forEach((ev) => {
    verticalDimG.add(createElevationMarker(dimX, ev.y, 0.2, ev.label, ev.col));
    const tickGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(dimX + 0.15, ev.y, 0.2),
      new THREE.Vector3(tickAnchorX - 0.25, ev.y, 0.1),
    ]);
    verticalDimG.add(new THREE.Line(tickGeom, tickMat));
  });
  // Vertical dimension guide pole on left margin
  const guideGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(dimX + 0.15, -g.pole_buried_m, 0.2),
    new THREE.Vector3(dimX + 0.15, g.pole_above_m + 0.3, 0.2),
  ]);
  verticalDimG.add(new THREE.Line(guideGeom, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })));
  dimG.add(verticalDimG);

  // Plan-view (Mặt bằng) separated X-Z CSS2D callouts so labels NEVER pile up when looking straight down
  const planDimG = animRefs.planDimGroup;
  const planCtrX = stype === 'bet_kiosk' ? (mainPoleX + mbaX) / 2 : (stype === 'gian_2cot' ? 0 : (mainPoleX + mbaX) / 2);
  const vLabel = elec.voltage_label || `${elec.voltage_hv_kv}/${elec.voltage_lv_kv}kV`;
  const planMarkers = [
    { x: mainPoleX - 0.9, y: g.pole_above_m + 0.2, z: -1.65, label: `Cột ${g.pole_code || inp.pole_type}${capOpts ? ` (+Chụp ${capOpts.height_m}m)` : ''}`, col: '#38bdf8' },
    { x: mbaX + 1.05, y: g.elev_mba_m + 0.8, z: -1.35, label: `MBA ${elec.mba_kva}kVA (${vLabel})`, col: '#22c55e' },
    { x: cabPos.x + 0.8, y: g.elev_cab_m + 0.8, z: cabPos.z + 1.55, label: `Tủ hạ áp AT-${elec.mccb_a}A`, col: '#a855f7' },
    { x: mainPoleX - 1.55, y: 0.35, z: 1.75, label: `Tiếp địa ${g.grounding_type}: R=${result.structural.grounding.r_total_ohm}Ω`, col: '#4ade80' },
  ];
  planMarkers.forEach((pm) => {
    planDimG.add(createElevationMarker(pm.x, pm.y, pm.z, pm.label, pm.col));
  });
  planDimG.visible = false;
  dimG.add(planDimG);
  animRefs.corePlanCenter = { x: planCtrX, z: 0 };

  dimG.visible = showDimensions;
  root.add(dimG);

  // 9. Electrical Safety Clearance Envelope (Vùng khoảng cách an toàn điện 22kV=1.0m / 35kV=1.5m)
  const safetyG = animRefs.safetyGroup;
  const rClear = g.safety_clearance_m;
  const hvTopY = stype === 'bet_kiosk' ? g.elev_la_m : (g.elev_la_m + g.elev_fco_m) / 2;
  const envW = (stype === 'gian_2cot' ? g.pole_spacing_m : 2.6) + rClear * 2;
  const envH = (g.pole_above_m - Math.max(g.elev_mba_m + g.mba_dims_m.h, 5.2)) + rClear * 2;
  const envGeom = new THREE.BoxGeometry(envW, Math.max(2.6, envH), 1.6 + rClear * 2);
  const envMesh = new THREE.Mesh(envGeom, mats.safetyZone);
  envMesh.position.set(stype === 'bet_kiosk' ? mainPoleX : (mainPoleX + mbaX) / 2, Math.max(hvTopY, g.elev_mba_m + 2.4), 0.15);
  const envWire = new THREE.LineSegments(new THREE.EdgesGeometry(envGeom), mats.safetyEdge);
  envWire.position.copy(envMesh.position);
  safetyG.add(envMesh, envWire);
  safetyG.visible = showSafetyZone;
  root.add(safetyG);

  return { root, animRefs };
}
