import * as React from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Eye, EyeOff, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';

interface ManifestGroup {
  readonly callout_code: string;
  readonly product_code: string;
  readonly title: string;
  readonly title_en: string;
  readonly srt_hours: number;
  readonly mesh_binding_json: {
    readonly patterns: readonly string[];
    readonly callout_mesh?: string;
  };
}

interface ManifestData {
  readonly primary_3d_media: {
    readonly content_url: string;
    readonly viewer_config_json?: {
      readonly default_scrub?: number;
      readonly camera_presets?: Record<
        string,
        { readonly pos: readonly [number, number, number]; readonly target: readonly [number, number, number] }
      >;
    };
  };
  readonly bom_groups: readonly ManifestGroup[];
}

export interface MobileThreeTwinViewerProps {
  readonly manifestUrl?: string;
  readonly activeCallout: string;
  readonly onSelectCallout: (callout: string) => void;
  readonly isZh: boolean;
}

const DEFAULT_MANIFEST = '/twins/blueforce-4lthb7/blueforce-4lthb7-twin-manifest.json';

function normalizeCode(code: string): string {
  return code.replace(/^#/, '').padStart(2, '0');
}

function resolveRel(base: string, rel: string): string {
  if (/^(https?:)?\/\//.test(rel) || rel.startsWith('/')) return rel;
  const idx = base.lastIndexOf('/');
  return (idx >= 0 ? base.slice(0, idx + 1) : '/') + rel.replace(/^\.\//, '');
}

export const MobileThreeTwinViewer: React.FC<MobileThreeTwinViewerProps> = ({
  manifestUrl = DEFAULT_MANIFEST,
  activeCallout,
  onSelectCallout,
  isZh,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const onSelectRef = React.useRef(onSelectCallout);
  onSelectRef.current = onSelectCallout;

  const [loadingPct, setLoadingPct] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [scrub, setScrub] = React.useState(0.85);
  const [isolate, setIsolate] = React.useState(false);
  const [hasAnimation, setHasAnimation] = React.useState(false);

  const normalizedActive = normalizeCode(activeCallout);

  const stateRef = React.useRef<{
    mixer: THREE.AnimationMixer | null;
    action: THREE.AnimationAction | null;
    clipDuration: number;
    meshToGroup: Map<THREE.Mesh, ManifestGroup>;
    groupMeshes: Map<string, THREE.Mesh[]>;
    allMeshes: THREE.Mesh[];
    controls: OrbitControls | null;
    camera: THREE.PerspectiveCamera | null;
    defaultPos: THREE.Vector3;
    defaultTarget: THREE.Vector3;
    lerpPos: THREE.Vector3 | null;
    lerpTarget: THREE.Vector3 | null;
  }>({
    mixer: null,
    action: null,
    clipDuration: 0,
    meshToGroup: new Map(),
    groupMeshes: new Map(),
    allMeshes: [],
    controls: null,
    camera: null,
    defaultPos: new THREE.Vector3(7.6, 5.2, 7.6),
    defaultTarget: new THREE.Vector3(0, 2.0, 0),
    lerpPos: null,
    lerpTarget: null,
  });

  React.useEffect(() => {
    const st = stateRef.current;
    if (st.mixer && st.action && st.clipDuration > 0) {
      st.action.time = Math.max(0, Math.min(st.clipDuration - 0.001, scrub * st.clipDuration));
      st.mixer.update(0);
    }
  }, [scrub, ready]);

  React.useEffect(() => {
    const st = stateRef.current;
    if (!ready || st.allMeshes.length === 0) return;

    const selectedSet = new Set<THREE.Mesh>(st.groupMeshes.get(normalizedActive) ?? []);
    for (const mesh of st.allMeshes) {
      const isSel = selectedSet.has(mesh);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) continue;
        if ('emissive' in std && std.emissive) {
          if (isSel) {
            std.emissive.setHex(0xd97706);
            std.emissiveIntensity = 0.45;
          } else {
            std.emissive.setHex(0x000000);
            std.emissiveIntensity = 0;
          }
        }
        if (isolate) {
          std.transparent = !isSel;
          std.opacity = isSel ? 1.0 : 0.14;
          std.depthWrite = isSel;
        } else {
          std.transparent = false;
          std.opacity = 1.0;
          std.depthWrite = true;
        }
        std.needsUpdate = true;
      }
    }
  }, [normalizedActive, isolate, ready]);

  const handleReset = React.useCallback(() => {
    const st = stateRef.current;
    st.lerpPos = st.defaultPos.clone();
    st.lerpTarget = st.defaultTarget.clone();
  }, []);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    const st = stateRef.current;
    st.meshToGroup.clear();
    st.groupMeshes.clear();
    st.allMeshes = [];
    st.mixer = null;
    st.action = null;
    st.clipDuration = 0;
    setReady(false);
    setErrorMsg(null);
    setLoadingPct(5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setErrorMsg(isZh ? '当前环境不支持 WebGL' : 'WebGL unavailable');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 260);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x10151d);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.copy(st.defaultPos);
    st.camera = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.4;
    controls.maxDistance = 22;
    controls.target.copy(st.defaultTarget);
    controls.update();
    st.controls = controls;

    scene.add(new THREE.HemisphereLight(0xeef4ff, 0x2a3342, 1.4));
    const key = new THREE.DirectionalLight(0xfff7eb, 2.0);
    key.position.set(8, 12, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec5ff, 0.9);
    rim.position.set(-8, 6, -6);
    scene.add(rim);

    const grid = new THREE.GridHelper(14, 20, 0x2d3a4b, 0x1c2532);
    grid.position.y = -0.02;
    scene.add(grid);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 1);
      const h = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      st.lerpPos = null;
      st.lerpTarget = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      // Allow touch drag without accidentally picking a part
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(Array.from(st.meshToGroup.keys()), false);
      if (hits.length > 0) {
        const grp = st.meshToGroup.get(hits[0].object as THREE.Mesh);
        if (grp) {
          onSelectRef.current(grp.callout_code);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    (async () => {
      try {
        const res = await fetch(manifestUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const manifest = (await res.json()) as ManifestData;
        if (disposed) return;

        const iso = manifest.primary_3d_media.viewer_config_json?.camera_presets?.iso;
        if (iso) {
          st.defaultPos.set(iso.pos[0] * 1.18, iso.pos[1] * 1.1, iso.pos[2] * 1.18);
          st.defaultTarget.set(iso.target[0], iso.target[1], iso.target[2]);
          camera.position.copy(st.defaultPos);
          controls.target.copy(st.defaultTarget);
          controls.update();
        }

        const initialScrub = manifest.primary_3d_media.viewer_config_json?.default_scrub ?? 0.85;
        setScrub(initialScrub);

        const glbUrl = resolveRel(manifestUrl, manifest.primary_3d_media.content_url);
        const loader = new GLTFLoader();
        loader.load(
          glbUrl,
          (gltf) => {
            if (disposed) return;
            const root = gltf.scene;
            scene.add(root);

            root.traverse((obj) => {
              if (!(obj as THREE.Mesh).isMesh) return;
              const mesh = obj as THREE.Mesh;
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map((m) => m.clone());
              } else if (mesh.material) {
                mesh.material = mesh.material.clone();
              }
              st.allMeshes.push(mesh);

              const names: string[] = [];
              let cur: THREE.Object3D | null = mesh;
              while (cur && cur !== root) {
                if (cur.name) names.push(cur.name);
                cur = cur.parent;
              }
              for (const grp of manifest.bom_groups) {
                const matched = names.some(
                  (n) =>
                    grp.mesh_binding_json.patterns.some((pat) => n.startsWith(pat)) ||
                    (grp.mesh_binding_json.callout_mesh && n === grp.mesh_binding_json.callout_mesh),
                );
                if (matched) {
                  st.meshToGroup.set(mesh, grp);
                  const arr = st.groupMeshes.get(grp.callout_code) ?? [];
                  arr.push(mesh);
                  st.groupMeshes.set(grp.callout_code, arr);
                  break;
                }
              }
            });

            if (gltf.animations && gltf.animations.length > 0) {
              const mixer = new THREE.AnimationMixer(root);
              const clip = gltf.animations[0];
              const action = mixer.clipAction(clip);
              action.play();
              action.paused = true;
              action.time = Math.max(0, Math.min(clip.duration - 0.001, initialScrub * clip.duration));
              mixer.update(0);
              st.mixer = mixer;
              st.action = action;
              st.clipDuration = clip.duration;
              setHasAnimation(true);
            }
            setLoadingPct(100);
            setReady(true);
          },
          (p) => {
            if (!disposed && p.total > 0) {
              setLoadingPct(Math.min(98, Math.round((p.loaded / p.total) * 100)));
            }
          },
          () => {
            if (!disposed) setErrorMsg(isZh ? '3D 模型加载失败' : 'Failed to load GLB');
          },
        );
      } catch {
        if (!disposed) setErrorMsg(isZh ? '3D Manifest 加载失败' : 'Failed to load Manifest');
      }
    })();

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      if (st.lerpPos && st.lerpTarget) {
        camera.position.lerp(st.lerpPos, 0.14);
        controls.target.lerp(st.lerpTarget, 0.14);
        if (camera.position.distanceTo(st.lerpPos) < 0.05) {
          st.lerpPos = null;
          st.lerpTarget = null;
        }
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [manifestUrl, isZh]);

  return (
    <div className="relative h-[320px] w-full overflow-hidden rounded-[12px] border border-hairline bg-[#10151d] select-none">
      <div ref={containerRef} className="h-full w-full" />

      {!ready && !errorMsg && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#10151d]/90 text-white">
          <Sparkles className="h-5 w-5 animate-pulse text-amber-signal" />
          <span className="font-mono text-[11px] text-zinc-200">
            {isZh ? `加载 3D 离线模型… ${loadingPct}%` : `Loading 3D GLB… ${loadingPct}%`}
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="absolute inset-0 flex items-center justify-center p-4 font-mono text-xs text-amber-signal">
          {errorMsg}
        </div>
      )}

      {ready && (
        <>
          <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#10151d]/80 px-2 py-0.5 font-mono text-[10px] text-zinc-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            THREE.JS · GLB 1.37 MiB · {isZh ? '单指旋转 / 点选部件' : 'Drag & Tap'}
          </span>

          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-1.5">
            {hasAnimation ? (
              <label className="flex items-center gap-1.5 rounded border border-white/15 bg-[#10151d]/85 px-2 py-1 font-mono text-[10px] text-zinc-200">
                <SlidersHorizontal className="h-3 w-3 text-amber-signal" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(scrub * 100)}
                  onChange={(e) => setScrub(Number(e.target.value) / 100)}
                  className="w-20 accent-amber-500"
                />
                <span className="w-7 text-right tabular-nums">{Math.round(scrub * 100)}%</span>
              </label>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsolate((v) => !v)}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 font-mono text-[10px] font-semibold ${
                  isolate
                    ? 'border-amber-signal bg-amber-signal text-white'
                    : 'border-white/15 bg-[#10151d]/85 text-zinc-200'
                }`}
              >
                {isolate ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {isZh ? (isolate ? '全显' : '孤立') : isolate ? 'All' : 'Solo'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[30px] items-center gap-1 rounded border border-white/15 bg-[#10151d]/85 px-2 font-mono text-[10px] font-semibold text-zinc-200"
              >
                <RotateCcw className="h-3 w-3" />
                {isZh ? '重置' : 'Reset'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
