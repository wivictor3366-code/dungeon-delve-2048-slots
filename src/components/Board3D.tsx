import { useEffect, useRef } from "react";
import * as THREE from "three";
import { gameStore, GRID } from "@/game/store";
import { SYMBOL_EMOJI } from "@/game/types";
import type { GameEvent, Tile } from "@/game/types";

const TIER_COLORS: Record<number, number> = {
  2: 0x5b6478, 4: 0x818cf8, 8: 0x38bdf8, 16: 0x34d399, 32: 0xfacc15,
  64: 0xfb923c, 128: 0xf472b6, 256: 0xe879f9, 512: 0xa78bfa, 1024: 0x22d3ee, 2048: 0xfde047,
};

function tierColor(v: number) {
  return TIER_COLORS[v] ?? 0xffffff;
}

function makeTileTexture(tile: Tile): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 72;
  cv.height = 72;
  const g = cv.getContext("2d")!;
  if (tile.monster) {
    g.fillStyle = "#2a1030";
    g.fillRect(0, 0, 72, 72);
    g.strokeStyle = "#ff3355";
    g.lineWidth = 5;
    g.strokeRect(3, 3, 66, 66);
    g.font = "40px serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(tile.monster.kind, 36, 38);
  } else {
    const c = tierColor(tile.value);
    g.fillStyle = "#" + c.toString(16).padStart(6, "0");
    g.fillRect(0, 0, 72, 72);
    // darker edge frame
    g.strokeStyle = "rgba(0,0,0,0.45)";
    g.lineWidth = 6;
    g.strokeRect(3, 3, 66, 66);
    g.strokeStyle = "rgba(255,255,255,0.25)";
    g.lineWidth = 2;
    g.strokeRect(6, 6, 60, 60);
    // symbol
    g.font = "22px serif";
    g.textAlign = "center";
    g.textBaseline = "top";
    g.fillText(SYMBOL_EMOJI[tile.symbol], 36, 5);
    // value
    g.font = "bold 30px monospace";
    g.textAlign = "center";
    g.textBaseline = "bottom";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(0,0,0,0.7)";
    g.strokeText(String(tile.value), 36, 68);
    g.fillStyle = "#ffffff";
    g.fillText(String(tile.value), 36, 68);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeSquareSprite(): THREE.Texture {
  const cv = document.createElement("canvas");
  cv.width = 16;
  cv.height = 16;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(2, 2, 12, 12);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

interface TileObj {
  id: number;
  tile: Tile;
  group: THREE.Group;
  topMat: THREE.MeshLambertMaterial;
  hpBg?: THREE.Mesh;
  hpFg?: THREE.Mesh;
  lastHp: number;
  target: THREE.Vector3;
  bornAt: number;
  dying: boolean;
  dieAt: number;
  flash: number;
}

const CELL = 1.06;

function cellToWorld(r: number, c: number): THREE.Vector3 {
  return new THREE.Vector3((c - (GRID - 1) / 2) * CELL, 0.28, (r - (GRID - 1) / 2) * CELL);
}

interface Particle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

export default function Board3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current!;
    const store = gameStore;

    // ---------- renderer (low-res + pixelated upscale) ----------
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(1);
    mount.appendChild(renderer.domElement);
    renderer.domElement.className = "board-canvas";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0614);
    scene.fog = new THREE.Fog(0x0a0614, 14, 34);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const camBase = new THREE.Vector3(0, 7.6, 8.8);
    camera.position.copy(camBase);
    camera.lookAt(0, 0, 0.3);

    // ---------- lights ----------
    scene.add(new THREE.AmbientLight(0x8899ff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 0.7);
    dir.position.set(5, 12, 4);
    scene.add(dir);
    const torch1 = new THREE.PointLight(0xff9933, 30, 14, 1.8);
    torch1.position.set(-2.8, 1.6, -2.8);
    scene.add(torch1);
    const torch2 = new THREE.PointLight(0xff7733, 30, 14, 1.8);
    torch2.position.set(2.8, 1.6, 2.8);
    scene.add(torch2);

    // ---------- board base ----------
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(GRID * CELL + 0.5, 0.6, GRID * CELL + 0.5),
      new THREE.MeshLambertMaterial({ color: 0x241a38 }),
    );
    base.position.y = -0.3;
    scene.add(base);
    // grid lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x4a3670 });
    for (let i = 0; i <= GRID; i++) {
      const off = (i - GRID / 2) * CELL;
      const lx = new THREE.Mesh(new THREE.BoxGeometry(GRID * CELL + 0.3, 0.04, 0.05), lineMat);
      lx.position.set(0, 0.02, off);
      scene.add(lx);
      const lz = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, GRID * CELL + 0.3), lineMat);
      lz.position.set(off, 0.02, 0);
      scene.add(lz);
    }
    // corner pillars + flames
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0x3a2a55 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.28), pillarMat);
      p.position.set(sx * (GRID * CELL / 2 + 0.25), 0.75, sz * (GRID * CELL / 2 + 0.25));
      scene.add(p);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), flameMat);
      f.position.set(p.position.x, 1.65, p.position.z);
      scene.add(f);
    }

    // ---------- starfield ----------
    const starGeo = new THREE.BufferGeometry();
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 18;
      starPos[i * 3] = Math.cos(a) * r;
      starPos[i * 3 + 1] = 2 + Math.random() * 16;
      starPos[i * 3 + 2] = Math.sin(a) * r;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0x8899ff, size: 0.12, sizeAttenuation: true, transparent: true, opacity: 0.8 }),
    );
    scene.add(stars);

    // ---------- particles ----------
    const MAXP = 700;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(MAXP * 3);
    const pCol = new Float32Array(MAXP * 3);
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.14,
      map: makeSquareSprite(),
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(pGeo, pMat);
    points.frustumCulled = false;
    scene.add(points);
    const particles: Particle[] = [];
    for (let i = 0; i < MAXP; i++) {
      particles.push({
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff),
      });
    }
    let pCursor = 0;
    function burst(world: THREE.Vector3, color: number, count: number, speed = 3, up = 3) {
      const c = new THREE.Color(color);
      for (let i = 0; i < count; i++) {
        const p = particles[pCursor];
        pCursor = (pCursor + 1) % MAXP;
        p.pos.copy(world);
        p.pos.x += (Math.random() - 0.5) * 0.5;
        p.pos.z += (Math.random() - 0.5) * 0.5;
        p.vel.set((Math.random() - 0.5) * speed, Math.random() * up, (Math.random() - 0.5) * speed);
        p.life = p.maxLife = 0.5 + Math.random() * 0.5;
        p.color.copy(c).multiplyScalar(0.7 + Math.random() * 0.6);
      }
    }
    function burstRainbow(world: THREE.Vector3, count: number) {
      for (let i = 0; i < count; i++) {
        const p = particles[pCursor];
        pCursor = (pCursor + 1) % MAXP;
        p.pos.copy(world);
        p.vel.set((Math.random() - 0.5) * 6, 4 + Math.random() * 6, (Math.random() - 0.5) * 6);
        p.life = p.maxLife = 0.8 + Math.random() * 0.8;
        p.color.setHSL(Math.random(), 1, 0.6);
      }
    }

    // ---------- tiles ----------
    const tileGeo = new THREE.BoxGeometry(0.92, 0.56, 0.92);
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x1a1226 });
    const objs = new Map<number, TileObj>();

    function makeTileObj(tile: Tile, at: THREE.Vector3): TileObj {
      const group = new THREE.Group();
      const topMat = new THREE.MeshLambertMaterial({ map: makeTileTexture(tile) });
      const glow = tile.value >= 512 ? 0.7 : tile.value >= 1024 ? 1 : tile.value >= 256 ? 0.45 : 0;
      topMat.emissive = new THREE.Color(tierColor(tile.value));
      topMat.emissiveIntensity = tile.monster ? 0.25 : glow * 0.5;
      const mesh = new THREE.Mesh(tileGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      mesh.userData.tileId = tile.id;
      group.add(mesh);
      // monster hp bar
      let hpBg: THREE.Mesh | undefined;
      let hpFg: THREE.Mesh | undefined;
      if (tile.monster) {
        hpBg = new THREE.Mesh(
          new THREE.PlaneGeometry(0.7, 0.1),
          new THREE.MeshBasicMaterial({ color: 0x330000, side: THREE.DoubleSide }),
        );
        hpFg = new THREE.Mesh(
          new THREE.PlaneGeometry(0.68, 0.07),
          new THREE.MeshBasicMaterial({ color: 0xff3355, side: THREE.DoubleSide }),
        );
        hpBg.position.y = 0.62;
        hpFg.position.set(0, 0.62, 0.001);
        group.add(hpBg, hpFg);
      }
      group.position.copy(at);
      group.position.y = 8; // spawn drop
      scene.add(group);
      return {
        id: tile.id,
        tile,
        group,
        topMat,
        hpBg,
        hpFg,
        lastHp: tile.monster?.hp ?? -1,
        target: at.clone(),
        bornAt: perfNow(),
        dying: false,
        dieAt: 0,
        flash: 0,
      };
    }

    // ---------- interaction ----------
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downCell: [number, number] | null = null;
    let downXY: [number, number] | null = null;
    let dragged = false;
    let lastClick: [number, number] | null = null;
    let hoverId = -1;

    function pick(ev: PointerEvent): [number, number] | null {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const meshes: THREE.Object3D[] = [];
      objs.forEach((o) => meshes.push(o.group.children[0]));
      const hits = raycaster.intersectObjects(meshes, false);
      if (!hits.length) return null;
      const id = hits[0].object.userData.tileId as number;
      const obj = objs.get(id);
      if (!obj) return null;
      const t = obj.tile;
      for (let r = 0; r < GRID; r++)
        for (let c = 0; c < GRID; c++)
          if (store.state.grid[r][c]?.id === t.id) return [r, c];
      return null;
    }

    function onDown(ev: PointerEvent) {
      const cell = pick(ev);
      downCell = cell;
      downXY = [ev.clientX, ev.clientY];
      dragged = false;
    }
    function onMove(ev: PointerEvent) {
      if (hoverId >= 0) {
        const h = objs.get(hoverId);
        if (h) h.flash = Math.max(h.flash, 0.15);
      }
      const cell = pick(ev);
      hoverId = cell ? store.state.grid[cell[0]][cell[1]]?.id ?? -1 : -1;
      if (downCell && downXY && !dragged) {
        const dx = ev.clientX - downXY[0];
        const dy = ev.clientY - downXY[1];
        if (Math.hypot(dx, dy) > 26) {
          dragged = true;
          let dir: [number, number];
          if (Math.abs(dx) > Math.abs(dy)) dir = [0, dx > 0 ? 1 : -1];
          else dir = [dy > 0 ? 1 : -1, 0];
          const nr = downCell[0] + dir[0];
          const nc = downCell[1] + dir[1];
          if (nr >= 0 && nr < GRID && nc >= 0 && nc < GRID) {
            store.trySwap(downCell[0], downCell[1], nr, nc);
          }
          downCell = null;
        }
      }
    }
    function onUp(ev: PointerEvent) {
      if (downCell && !dragged) {
        const cell = pick(ev);
        if (cell && lastClick && Math.abs(cell[0] - lastClick[0]) + Math.abs(cell[1] - lastClick[1]) === 1) {
          store.trySwap(lastClick[0], lastClick[1], cell[0], cell[1]);
          lastClick = null;
        } else {
          lastClick = cell;
        }
      }
      downCell = null;
      downXY = null;
    }
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    // ---------- FX projector ----------
    store.project = (r, c) => {
      const rect = mount.getBoundingClientRect();
      const v = cellToWorld(r, c).clone();
      v.y += 0.6;
      v.project(camera);
      return {
        x: ((v.x + 1) / 2) * rect.width,
        y: ((1 - v.y) / 2) * rect.height,
      };
    };

    // ---------- resize ----------
    function resize() {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w === 0 || h === 0) return;
      renderer.setSize(Math.max(1, Math.floor(w / 3)), Math.max(1, Math.floor(h / 3)), false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // ---------- event handling for particles ----------
    let evCursor = 0;
    function handleEvents(evs: GameEvent[]) {
      for (const e of evs) {
        switch (e.t) {
          case "merge": {
            const w = cellToWorld(e.cell[0], e.cell[1]);
            burst(w, tierColor(e.value), 26, 3.5, 4);
            if (e.value >= 256) burstRainbow(w, 30);
            break;
          }
          case "match":
            for (const cell of e.cells) burst(cellToWorld(cell[0], cell[1]), 0xffd700, 14, 3, 4);
            break;
          case "kill":
            burst(cellToWorld(e.cell[0], e.cell[1]), 0xff3355, 30, 4, 5);
            break;
          case "bomb":
            for (const cell of e.cells) burst(cellToWorld(cell[0], cell[1]), 0xff8833, 20, 5, 6);
            break;
          case "jackpot": {
            const c = cellToWorld(1.5, 1.5);
            c.y = 2;
            burstRainbow(c, 120);
            break;
          }
          case "levelup":
            burstRainbow(new THREE.Vector3(0, 1, 0), 80);
            break;
          case "monsterSpawn": {
            const w = cellToWorld(e.cell[0], e.cell[1]);
            burst(w, 0xff3355, 18, 2.5, 3);
            break;
          }
          case "heal":
            burst(new THREE.Vector3(0, 1.5, 0), 0x44ff88, 30, 2, 4);
            break;
          default:
            break;
        }
      }
    }

    // ---------- main loop ----------
    let raf = 0;
    let last = performance.now();
    const clock = new THREE.Clock();

    function frame() {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = clock.getElapsedTime();
      const s = store.state;

      // reconcile tiles with grid
      const seen = new Set<number>();
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const tile = s.grid[r][c];
          if (!tile) continue;
          seen.add(tile.id);
          let obj = objs.get(tile.id);
          const target = cellToWorld(r, c);
          if (!obj) {
            obj = makeTileObj(tile, target);
            objs.set(tile.id, obj);
          }
          obj.tile = tile;
          obj.target.copy(target);
          // monster hp bar / texture refresh
          if (tile.monster) {
            if (obj.lastHp !== tile.monster.hp) {
              obj.lastHp = tile.monster.hp;
              const old = obj.topMat.map;
              obj.topMat.map = makeTileTexture(tile);
              obj.topMat.needsUpdate = true;
              old?.dispose();
            }
            if (obj.hpFg) {
              const frac = Math.max(0, tile.monster.hp / tile.monster.maxHp);
              obj.hpFg.scale.x = Math.max(0.001, frac);
              obj.hpFg.position.x = -0.34 * (1 - frac);
            }
          }
        }
      }
      // remove dead
      for (const [id, obj] of objs) {
        if (!seen.has(id) && !obj.dying) {
          obj.dying = true;
          obj.dieAt = now;
        }
        if (obj.dying && now - obj.dieAt > 0.4) {
          scene.remove(obj.group);
          obj.topMat.map?.dispose();
          obj.topMat.dispose();
          objs.delete(id);
        }
      }

      // animate tiles
      for (const obj of objs.values()) {
        const g = obj.group;
        if (obj.dying) {
          const k = (now - obj.dieAt) / 0.4;
          const sc = Math.max(0.001, 1 - k);
          g.scale.setScalar(sc);
          g.position.y += dt * 2;
          obj.topMat.transparent = true;
          obj.topMat.opacity = 1 - k;
          continue;
        }
        // pop-in
        const age = (now - obj.bornAt) / 1000;
        let pop = 1;
        if (age < 0.28) {
          const k = age / 0.28;
          // easeOutBack-ish: overshoot then settle exactly at 1
          const c1 = 1.2;
          const c3 = c1 + 1;
          pop = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
          pop = Math.max(0.01, pop);
        }
        g.scale.setScalar(pop);
        // move toward target (fall fast when spawned above)
        const lerpK = 1 - Math.exp(-dt * (g.position.y > obj.target.y + 0.5 ? 18 : 14));
        g.position.lerp(obj.target, lerpK);
        if (g.position.y < obj.target.y) g.position.y = obj.target.y;
        // bob
        g.position.y = obj.target.y + Math.sin(t * 2 + obj.id) * 0.02;
        // flash decay
        obj.flash = Math.max(0, obj.flash - dt * 3);
        const isHover = obj.id === hoverId;
        const isSel = lastClick !== null && s.grid[lastClick[0]]?.[lastClick[1]]?.id === obj.id;
        const glowBase = obj.tile.value >= 2048 ? 1.2 : obj.tile.value >= 1024 ? 0.9 : obj.tile.value >= 512 ? 0.6 : obj.tile.value >= 256 ? 0.35 : 0;
        obj.topMat.emissiveIntensity =
          (obj.tile.monster ? 0.3 : glowBase) +
          obj.flash * 1.6 +
          (isHover || isSel ? 0.7 + Math.sin(t * 6) * 0.2 : 0);
      }

      // events → particles
      const peek = store.peekFrom(evCursor);
      evCursor = peek.cursor;
      handleEvents(peek.events);

      // particles update
      for (let i = 0; i < MAXP; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life -= dt;
          p.pos.addScaledVector(p.vel, dt);
          p.vel.y -= dt * 6;
          const f = Math.max(0, p.life / p.maxLife);
          pPos[i * 3] = p.pos.x;
          pPos[i * 3 + 1] = p.pos.y;
          pPos[i * 3 + 2] = p.pos.z;
          pCol[i * 3] = p.color.r * f;
          pCol[i * 3 + 1] = p.color.g * f;
          pCol[i * 3 + 2] = p.color.b * f;
        } else {
          pPos[i * 3 + 1] = -999;
          pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;

      // torch flicker + camera shake + sway
      torch1.intensity = 26 + Math.sin(t * 13) * 5 + Math.random() * 4;
      torch2.intensity = 26 + Math.sin(t * 11 + 2) * 5 + Math.random() * 4;
      const shk = store.state.shake;
      camera.position.set(
        camBase.x + (Math.random() - 0.5) * shk * 0.5 + Math.sin(t * 0.5) * 0.15,
        camBase.y + (Math.random() - 0.5) * shk * 0.4,
        camBase.z + (Math.random() - 0.5) * shk * 0.5,
      );
      camera.lookAt(0, 0, 0.3);
      stars.rotation.y = t * 0.01;

      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      store.project = null;
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="relative h-full w-full touch-none select-none" />;
}

function perfNow() {
  return performance.now();
}
