/**
 * SubstationCAD 3D — Three.js Scene Controller
 * PBR lighting, Sky/Studio themes, OrbitControls, smooth camera presets,
 * raycast component inspection, X-Ray subsurface view, animated power flow, GLB export.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createMaterialLibrary, buildSubstationAssembly } from './substationBuilder.js';

export class SubstationScene3D {
  constructor(container, onSelectPart) {
    this.container = container;
    this.onSelectPart = onSelectPart;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 300);
    this.camera.position.set(10.5, 7.6, 16.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.container.appendChild(this.renderer.domElement);

    // CSS2D Renderer for crisp CAD elevation markers (strictly clipped & hidden when 3D tab inactive)
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.className = 'cad3d-label-layer';
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.top = '0';
    this.labelRenderer.domElement.style.left = '0';
    this.labelRenderer.domElement.style.overflow = 'hidden';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    this.container.appendChild(this.labelRenderer.domElement);
    this._isActive = true;

    // Environment reflections for metallic galvanized steel & copper
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4859, 0.82);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 2.35);
    this.sunLight.position.set(14, 22, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 65;
    const d = 16;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.62);
    this.fillLight.position.set(-12, 8, -10);
    this.scene.add(this.fillLight);

    // Crisp architectural daylight Sky dome & subtle horizon fog
    this.sky = new Sky();
    this.sky.scale.setScalar(180);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = 2.1;
    skyUniforms['rayleigh'].value = 2.15;
    skyUniforms['mieCoefficient'].value = 0.003;
    skyUniforms['mieDirectionalG'].value = 0.78;
    const sunPos = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(56), THREE.MathUtils.degToRad(38));
    skyUniforms['sunPosition'].value.copy(sunPos);
    this.scene.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0xd8e6f4, 0.0075);

    // Blueprint grid helper (for CAD Dark Studio mode)
    this.cadGrid = new THREE.GridHelper(32, 32, 0x38bdf8, 0x162033);
    this.cadGrid.position.y = 0.01;
    this.cadGrid.visible = false;
    this.scene.add(this.cadGrid);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0.5, 5.1, 0);
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 46;
    this.controls.update();

    this.mats = createMaterialLibrary();
    this.substationGroup = null;
    this.animRefs = null;
    this.lastResult = null;
    this._hasFittedOnce = false;
    this._lastStationKey = '';
    this._userInteracted = false;
    this._lastFitWidth = 0;

    // Interactive Simulation State
    this.state = {
      theme: 'day',          // 'day' | 'studio'
      xray: false,
      doorOpen: false,
      fcoClosed: true,
      powerFlow: true,
      thermalMode: false,
      showDimensions: true,
      showSafetyZone: false,
      showContext: true,
    };

    // Camera transition state
    this.camAnim = null;

    // Raycaster for click-to-inspect
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };
    this.selectedMeshes = [];
    this.highlightSaved = new Map();

    this._bindEvents();
    this.resize();
    this._startTime = performance.now();
    this.renderer.setAnimationLoop(() => this._animate());
  }

  _bindEvents() {
    this._resizeTimer = null;
    this._ro = new ResizeObserver(() => {
      if (document.body.classList.contains('is-animating-panel')) return;
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => this.resize(), 45);
    });
    this._ro.observe(this.container);
    this.controls.addEventListener('start', () => {
      this._userInteracted = true;
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 6) return; // Dragging OrbitControls, not a click
      this._handleClick(e);
    });
  }

  _handleClick(e) {
    if (!this.substationGroup) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.substationGroup.children, true);
    const hit = hits.find((h) => h.object?.userData?.partInfo && h.object.visible);

    this._clearHighlight();
    if (hit) {
      const info = hit.object.userData.partInfo;
      // Highlight clicked mesh softly
      if (hit.object.material && hit.object.material.emissive) {
        this.highlightSaved.set(hit.object, hit.object.material.emissive.clone());
        hit.object.material = hit.object.material.clone();
        hit.object.material.emissive.setHex(0x38bdf8);
        hit.object.material.emissiveIntensity = 0.45;
        this.selectedMeshes.push(hit.object);
      }
      if (this.onSelectPart) this.onSelectPart(info);
    } else {
      if (this.onSelectPart) this.onSelectPart(null);
    }
  }

  _clearHighlight() {
    this.selectedMeshes.forEach((m) => {
      if (this.highlightSaved.has(m)) {
        m.material.emissive.copy(this.highlightSaved.get(m));
        m.material.emissiveIntensity = 0;
      }
    });
    this.selectedMeshes = [];
    this.highlightSaved.clear();
  }

  resize() {
    const w = Math.max(100, this.container.clientWidth);
    const h = Math.max(100, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
    // Re-fit hero camera once layout settles if user hasn't manually orbited yet
    if (this.substationGroup && !this._userInteracted && w > 220 && Math.abs(w - this._lastFitWidth) > 20) {
      this._lastFitWidth = w;
      this.setCameraPreset(this._activePresetName || 'iso', true);
    }
  }

  updateSubstation(result) {
    this.lastResult = result;
    this._clearHighlight();

    // Remove previous labels cleanly
    if (this.substationGroup) {
      this.substationGroup.traverse((obj) => {
        if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
          obj.element.parentNode.removeChild(obj.element);
        }
        if (obj.geometry) obj.geometry.dispose();
      });
      this.scene.remove(this.substationGroup);
    }

    const built = buildSubstationAssembly(result, this.mats, this.state);
    this.substationGroup = built.root;
    this.animRefs = built.animRefs;
    this.scene.add(this.substationGroup);
    this._applyXRay();
    this.renderer.shadowMap.needsUpdate = true;

    // Auto-center & fit camera ONLY on first load or when station type / pole height changes drastically
    // (preserves manual camera orbit when tweaking electrical/budget params or switching tabs!)
    const g = result?.geometry || {};
    const stationKey = `${g.station_type || ''}|${g.pole_above_m || ''}|${Boolean(g.has_approach_span)}`;
    if (!this._hasFittedOnce || stationKey !== this._lastStationKey) {
      this._hasFittedOnce = true;
      this._lastStationKey = stationKey;
      this._userInteracted = false;
      this._lastFitWidth = Math.max(100, this.container.clientWidth);
      this.setCameraPreset(this._activePresetName || 'iso', true);
    }
  }

  _computeSubstationBox(includeSubsurface = false) {
    const box = new THREE.Box3();
    if (!this.substationGroup) return box;
    this.substationGroup.updateMatrixWorld(true);
    const g = this.lastResult?.geometry || {};
    const skipGroups = new Set([
      this.animRefs?.contextGroup,
      this.animRefs?.dimensionsGroup,
      this.animRefs?.safetyGroup,
    ]);
    const skipNames = new Set(['groundSurface', 'roadSurface', 'soilCutaway']);
    const isUnderSkipped = (obj) => {
      let cur = obj;
      while (cur) {
        if (skipGroups.has(cur) || skipNames.has(cur.name)) return true;
        cur = cur.parent;
      }
      return false;
    };
    const tmp = new THREE.Box3();
    const tsz = new THREE.Vector3();
    const maxWireSpan = g.has_approach_span ? 18.0 : 4.5;
    this.substationGroup.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry) return;
      if (isUnderSkipped(obj)) return;
      if (this.animRefs?.energyPulses?.includes(obj)) return;
      tmp.setFromObject(obj);
      if (tmp.isEmpty()) return;
      tmp.getSize(tsz);
      // Skip long outgoing/incoming overhead line meshes so camera frames the pole/MBA tightly & centered
      if (!g.has_approach_span && (tsz.x > 6.5 || tsz.z > 6.5 || Math.abs(tmp.min.x) > maxWireSpan + 3 || Math.abs(tmp.max.x) > maxWireSpan + 3)) {
        return;
      }
      if (!includeSubsurface && tmp.max.y < -0.05) return;
      if (!includeSubsurface && tmp.min.y < -0.15) {
        tmp.min.y = 0; // Fit above-ground structure cleanly
      }
      box.union(tmp);
    });
    if (box.isEmpty()) {
      box.set(new THREE.Vector3(-1.8, 0, -1.0), new THREE.Vector3(2.8, g.pole_above_m || 10.0, 1.0));
    }
    return box;
  }

  setState(patch) {
    const needsRebuild =
      ('thermalMode' in patch && patch.thermalMode !== this.state.thermalMode) ||
      ('fcoClosed' in patch && patch.fcoClosed !== this.state.fcoClosed);

    Object.assign(this.state, patch);

    if ('theme' in patch) {
      const isStudio = this.state.theme === 'studio';
      this.sky.visible = !isStudio;
      this.cadGrid.visible = isStudio;
      this.scene.background = isStudio ? new THREE.Color(0x080c14) : null;
      this.scene.fog = isStudio
        ? new THREE.FogExp2(0x080c14, 0.011)
        : new THREE.FogExp2(0xd8e6f4, 0.0075);
      this.hemiLight.intensity = isStudio ? 0.96 : 0.82;
    }

    if (needsRebuild && this.lastResult) {
      this.updateSubstation(this.lastResult);
    }

    if (this.animRefs) {
      this.animRefs.dimensionsGroup.visible = this.state.showDimensions;
      this.animRefs.safetyGroup.visible = this.state.showSafetyZone;
      this.animRefs.contextGroup.visible = this.state.showContext;
      this.animRefs.energyPulses.forEach((p) => { p.visible = this.state.powerFlow; });
    }
    this._applyXRay();
    this.renderer.shadowMap.needsUpdate = true;
  }

  _applyXRay() {
    if (!this.substationGroup) return;
    const ground = this.substationGroup.getObjectByName('groundSurface');
    const road = this.substationGroup.getObjectByName('roadSurface');
    const soil = this.substationGroup.getObjectByName('soilCutaway');

    if (ground) {
      ground.material.transparent = this.state.xray;
      ground.material.opacity = this.state.xray ? 0.22 : 1.0;
      ground.material.needsUpdate = true;
    }
    if (road) {
      road.material.transparent = this.state.xray;
      road.material.opacity = this.state.xray ? 0.25 : 1.0;
      road.material.needsUpdate = true;
    }
    if (soil) {
      soil.visible = this.state.xray;
    }
  }

  setCameraPreset(preset, immediate = false) {
    const g = this.lastResult?.geometry;
    const topY = g ? g.pole_above_m : 10;
    const mbaY = g ? g.elev_mba_m : 4;
    const mbaX =
      g && g.station_type === 'treo_cot_doi_ngang_16m' ? 1.50 :
      g && g.station_type === 'treo_2cot_hinh2' ? 2.1 :
      (g && g.station_type === 'treo_1cot' ? 0.9 : 0);
    const cabX = g && g.station_type === 'treo_cot_doi_ngang_16m' ? -1.10 : mbaX;

    // Fit distance & center accurately from actual core substation Box3
    const box = this._computeSubstationBox(preset === 'subsurface');
    const ctr = new THREE.Vector3();
    const sz = new THREE.Vector3();
    box.getCenter(ctr);
    box.getSize(sz);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(0.5, this.camera.aspect || 1.4);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const calcFitDist = (widthSpan, heightSpan, depthSpan, pad = 1.05) => {
      const distV = (heightSpan * 0.5) / Math.tan(vFov / 2);
      const distH = (widthSpan * 0.5) / Math.tan(hFov / 2);
      return Math.max(distV, distH) * pad + depthSpan * 0.22;
    };

    // Dead-center directly on core substation geometric center with clean top headroom
    const isoDir = new THREE.Vector3(0.32, 0.14, 0.937).normalize();
    const isoW = sz.x * 0.94 + sz.z * 0.32;
    const isoH = sz.y * 0.98;
    const isoD = sz.x * 0.32 + sz.z * 0.94;
    const isoDist = calcFitDist(Math.max(isoW, 3.6), Math.max(isoH, 6.2), isoD, 1.12);

    const frontDist = calcFitDist(Math.max(sz.x, 3.4), Math.max(sz.y, 6.0), sz.z, 1.06);
    const sideDist = calcFitDist(Math.max(sz.z, 3.0), Math.max(sz.y, 6.0), sz.x, 1.08);
    const topDist = Math.max(
      (Math.max(sz.x, 4.0) * 0.5) / Math.tan(hFov / 2),
      (Math.max(sz.z, 4.0) * 0.5) / Math.tan(vFov / 2)
    ) * 1.36 + sz.y * 0.45;

    const presets = {
      iso: {
        pos: [ctr.x + isoDir.x * isoDist, ctr.y + isoDir.y * isoDist, ctr.z + isoDir.z * isoDist],
        target: [ctr.x, ctr.y - sz.y * 0.02, ctr.z],
      },
      front: { pos: [ctr.x, ctr.y, ctr.z + frontDist], target: [ctr.x, ctr.y, ctr.z] },
      side: { pos: [ctr.x + sideDist, ctr.y, ctr.z + 0.3], target: [ctr.x, ctr.y, ctr.z] },
      top: { pos: [ctr.x, ctr.y + topDist, ctr.z + 0.08], target: [ctr.x, Math.min(ctr.y, 2.8), ctr.z] },
      hv_top: { pos: [ctr.x + 3.8, topY - 0.3, ctr.z + 5.2], target: [mbaX * 0.6, topY - 1.35, ctr.z] },
      mba: { pos: [mbaX + 2.8, mbaY + 1.4, 3.8], target: [mbaX, mbaY + 0.8, 0] },
      cabinet: { pos: [cabX + (cabX < 0 ? -0.6 : 0.6), (g?.elev_cab_m || 1.2) + 0.75, 2.6], target: [cabX, (g?.elev_cab_m || 1.2) + 0.6, 0.2] },
      subsurface: { pos: [ctr.x + 5.8, 1.9, ctr.z + 8.6], target: [ctr.x, -1.0, ctr.z - 0.3] },
    };

    const p = presets[preset] || presets.iso;
    this._activePresetName = preset;
    if (typeof window !== 'undefined') {
      window.__SCAD_3D_DEBUG__ = {
        preset,
        canvasW: this.container.clientWidth,
        canvasH: this.container.clientHeight,
        boxMin: box.min.toArray().map((n) => +n.toFixed(2)),
        boxMax: box.max.toArray().map((n) => +n.toFixed(2)),
        ctr: ctr.toArray().map((n) => +n.toFixed(2)),
        sz: sz.toArray().map((n) => +n.toFixed(2)),
        camPos: p.pos.map((n) => +n.toFixed(2)),
        target: p.target.map((n) => +n.toFixed(2)),
      };
    }
    if (preset === 'subsurface' && !this.state.xray) {
      this.setState({ xray: true });
    }
    if (preset === 'cabinet' && !this.state.doorOpen) {
      this.setState({ doorOpen: true });
    }

    if (immediate) {
      this.camAnim = null;
      this._targetPreset = null;
      this.camera.position.set(...p.pos);
      this.controls.target.set(...p.target);
      this.controls.update();
      return;
    }

    this._targetPreset = preset;
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      progress: 0,
    };
  }

  exportGLB(filename = 'SubstationCAD_3D.glb') {
    if (!this.substationGroup) return;
    const exporter = new GLTFExporter();
    // Temporarily hide CSS2D labels & safety envelopes during export
    const prevDim = this.animRefs?.dimensionsGroup.visible;
    const prevSafe = this.animRefs?.safetyGroup.visible;
    if (this.animRefs) {
      this.animRefs.dimensionsGroup.visible = false;
      this.animRefs.safetyGroup.visible = false;
    }
    exporter.parse(
      this.substationGroup,
      (glb) => {
        if (this.animRefs) {
          this.animRefs.dimensionsGroup.visible = prevDim;
          this.animRefs.safetyGroup.visible = prevSafe;
        }
        const blob = new Blob([glb], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      },
      (err) => {
        console.error('GLB export error:', err);
        if (this.animRefs) {
          this.animRefs.dimensionsGroup.visible = prevDim;
          this.animRefs.safetyGroup.visible = prevSafe;
        }
      },
      { binary: true }
    );
  }

  capturePNG(filename = 'SubstationCAD_3D.png') {
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }

  setActive(isActive) {
    this._isActive = Boolean(isActive);
    if (this.labelRenderer?.domElement) {
      this.labelRenderer.domElement.style.display = this._isActive ? '' : 'none';
      this.labelRenderer.domElement.style.visibility = this._isActive ? 'visible' : 'hidden';
    }
    if (this._isActive) {
      this.resize();
    }
  }

  _animate() {
    const view3d = document.getElementById('view3d');
    if (!this._isActive || (view3d && !view3d.classList.contains('active'))) {
      if (this.labelRenderer?.domElement && this.labelRenderer.domElement.style.display !== 'none') {
        this.labelRenderer.domElement.style.display = 'none';
      }
      this._lastAnimMs = performance.now();
      return; // Pause GPU & CSS2D label rendering while 3D tab is hidden (keeps canvas & camera intact!)
    }
    if (this.labelRenderer?.domElement && this.labelRenderer.domElement.style.display === 'none') {
      this.labelRenderer.domElement.style.display = '';
    }
    const now = performance.now();
    const dt = this._lastAnimMs ? Math.min(0.12, (now - this._lastAnimMs) * 0.001) : 0.016;
    this._lastAnimMs = now;
    const elapsed = (now - this._startTime) * 0.001;

    // Smooth wall-clock camera preset interpolation (independent of GPU/SwiftShader framerate)
    if (this.camAnim) {
      this.camAnim.progress = Math.min(1, this.camAnim.progress + dt / 0.42);
      const t = 1 - Math.pow(1 - this.camAnim.progress, 3); // Ease out cubic
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, t);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, t);
      if (this.camAnim.progress >= 1) {
        this.camAnim = null;
        this._targetPreset = null;
      }
    }

    // Auto-switch vertical elevation stack vs X-Z plan callouts when looking top-down ("Mặt bằng")
    if (this.animRefs?.verticalDimGroup && this.animRefs?.planDimGroup) {
      const isPlanView = (this.controls.getPolarAngle() < 0.28) || (this._targetPreset === 'top' && (this.camAnim?.progress ?? 0) >= 0.45);
      this.animRefs.verticalDimGroup.visible = !isPlanView;
      this.animRefs.planDimGroup.visible = isPlanView;
    }

    // Smooth cabinet & kiosk door animation
    if (this.animRefs) {
      const targetAngle = this.state.doorOpen ? 1.85 : 0;
      const doors = [...this.animRefs.cabinetDoorPivots, ...this.animRefs.kioskDoorPivots];
      let doorsMoving = false;
      for (let i = 0; i < doors.length; i += 2) {
        const left = doors[i];
        const right = doors[i + 1];
        if (left && Math.abs(-targetAngle - left.rotation.y) > 0.002) {
          left.rotation.y += (-targetAngle - left.rotation.y) * 0.12;
          doorsMoving = true;
        }
        if (right && Math.abs(targetAngle - right.rotation.y) > 0.002) {
          right.rotation.y += (targetAngle - right.rotation.y) * 0.12;
          doorsMoving = true;
        }
      }
      if (doorsMoving) this.renderer.shadowMap.needsUpdate = true;

      // Power flow pulse beads
      if (this.state.powerFlow) {
        this.animRefs.energyPulses.forEach((p) => {
          p.visible = true;
          const u = (elapsed * 0.35 + p.userData.offset) % 1;
          p.userData.curve.getPointAt(u, p.position);
        });
      } else {
        this.animRefs.energyPulses.forEach((p) => { p.visible = false; });
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  }
}
