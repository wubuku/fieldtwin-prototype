import * as React from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
    readonly guide_mesh?: string;
  };
}

interface ManifestData {
  readonly primary_3d_media: {
    readonly content_url: string;
    readonly viewer_config_json?: {
      readonly default_scrub?: number;
      readonly portrait_distance_scale?: number;
      readonly callout_prefix?: string;
      readonly guide_prefix?: string;
      readonly camera_presets?: Record<
        string,
        { readonly pos: readonly [number, number, number]; readonly target: readonly [number, number, number] }
      >;
    };
  };
  readonly bom_groups: readonly ManifestGroup[];
}

interface OrigMatProps {
  readonly emissive: THREE.Color | null;
  readonly emissiveIntensity: number;
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
}

export interface MobileThreeTwinViewerProps {
  readonly manifestUrl?: string;
  readonly activeCallout: string;
  readonly onSelectCallout: (callout: string) => void;
  readonly isZh: boolean;
}

type ViewerErrorCode = 'webgl' | 'glb' | 'manifest' | null;

const DEFAULT_MANIFEST = '/twins/blueforce-4lthb7/blueforce-4lthb7-twin-manifest.json';

function normalizeCode(code: string): string {
  return code.replace(/^#/, '').padStart(2, '0');
}

function resolveRel(base: string, rel: string): string {
  if (/^(https?:)?\/\//.test(rel) || rel.startsWith('/')) return rel;
  const idx = base.lastIndexOf('/');
  return (idx >= 0 ? base.slice(0, idx + 1) : '/') + rel.replace(/^\.\//, '');
}

function snapshotMaterial(mat: THREE.Material): OrigMatProps {
  const std = mat as THREE.MeshStandardMaterial;
  return {
    emissive: 'emissive' in std && std.emissive ? std.emissive.clone() : null,
    emissiveIntensity: 'emissiveIntensity' in std ? (std.emissiveIntensity ?? 1) : 1,
    transparent: Boolean(mat.transparent),
    opacity: typeof mat.opacity === 'number' ? mat.opacity : 1,
    depthWrite: mat.depthWrite !== false,
  };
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
  const [errorCode, setErrorCode] = React.useState<ViewerErrorCode>(null);
  const [scrub, setScrub] = React.useState(0.85);
  const [isolate, setIsolate] = React.useState(false);
  const [hasAnimation, setHasAnimation] = React.useState(false);
  const [manifestGroups, setManifestGroups] = React.useState<readonly ManifestGroup[]>([]);

  const normalizedActive = normalizeCode(activeCallout);
  const activeGroup = React.useMemo(
    () => manifestGroups.find((g) => g.callout_code === normalizedActive) ?? null,
    [manifestGroups, normalizedActive],
  );

  const activeCalloutRef = React.useRef(normalizedActive);
  activeCalloutRef.current = normalizedActive;
  const isolateRef = React.useRef(isolate);
  isolateRef.current = isolate;

  const stateRef = React.useRef<{
    mixer: THREE.AnimationMixer | null;
    action: THREE.AnimationAction | null;
    clipDuration: number;
    meshToGroup: Map<THREE.Mesh, ManifestGroup>;
    groupMeshes: Map<string, THREE.Mesh[]>;
    partMeshes: THREE.Mesh[];
    calloutMeshes: THREE.Mesh[];
    guideMeshes: THREE.Mesh[];
    origMats: Map<THREE.Material, OrigMatProps>;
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
    partMeshes: [],
    calloutMeshes: [],
    guideMeshes: [],
    origMats: new Map(),
    controls: null,
    camera: null,
    defaultPos: new THREE.Vector3(9.6, 6.6, 9.6),
    defaultTarget: new THREE.Vector3(0, 1.75, 0),
    lerpPos: null,
    lerpTarget: null,
  });

  // Apply explode scrub cleanly
  React.useEffect(() => {
    const st = stateRef.current;
    if (st.mixer && st.action && st.clipDuration > 0) {
      st.action.time = Math.max(0, Math.min(st.clipDuration - 0.001, scrub * st.clipDuration));
      st.mixer.update(0);
    }
  }, [scrub, ready]);

  // Apply selection highlight & isolation without clobbering original transparency/emissive
  React.useEffect(() => {
    const st = stateRef.current;
    if (!ready || st.partMeshes.length === 0) return;

    const selectedSet = new Set<THREE.Mesh>(st.groupMeshes.get(normalizedActive) ?? []);

    for (const mesh of st.partMeshes) {
      const isSel = selectedSet.has(mesh);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        const orig = st.origMats.get(m);
        const std = m as THREE.MeshStandardMaterial;
        if ('emissive' in std && std.emissive) {
          if (isSel) {
            std.emissive.setHex(0xd97706);
            std.emissiveIntensity = 0.55;
          } else if (orig?.emissive) {
            std.emissive.copy(orig.emissive);
            std.emissiveIntensity = orig.emissiveIntensity;
          } else {
            std.emissive.setHex(0x000000);
            std.emissiveIntensity = 0;
          }
        }
        if (isolate) {
          m.transparent = !isSel || (orig?.transparent ?? false);
          m.opacity = isSel ? (orig?.opacity ?? 1.0) : 0.12;
          m.depthWrite = isSel ? (orig?.depthWrite ?? true) : false;
        } else if (orig) {
          m.transparent = orig.transparent;
          m.opacity = orig.opacity;
          m.depthWrite = orig.depthWrite;
        }
        m.needsUpdate = true;
      }
    }

    // Keep guide lines hidden in isolate mode so the selected part stands out clearly
    for (const gMesh of st.guideMeshes) {
      gMesh.visible = !isolate;
    }

    // Highlight active callout badge and fade non-active callouts during isolate
    for (const cMesh of st.calloutMeshes) {
      const grp = st.meshToGroup.get(cMesh);
      const isSel = grp?.callout_code === normalizedActive;
      cMesh.visible = !isolate || isSel;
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
    st.partMeshes = [];
    st.calloutMeshes = [];
    st.guideMeshes = [];
    st.origMats.clear();
    st.mixer = null;
    st.action = null;
    st.clipDuration = 0;
    setReady(false);
    setErrorCode(null);
    setLoadingPct(5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setErrorCode('webgl');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 260);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d131d);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const isPortraitViewport = height >= width * 0.85;
    const camera = new THREE.PerspectiveCamera(isPortraitViewport ? 44 : 40, width / height, 0.08, 200);
    camera.position.copy(st.defaultPos);
    st.camera = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.4;
    controls.maxDistance = 26;
    controls.target.copy(st.defaultTarget);
    controls.update();
    st.controls = controls;

    scene.add(new THREE.HemisphereLight(0xeef4ff, 0x2a3342, 0.9));
    const key = new THREE.DirectionalLight(0xfff7eb, 2.0);
    key.position.set(8, 13, 9);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec5ff, 0.85);
    rim.position.set(-8, 6, -6);
    scene.add(rim);

    const grid = new THREE.GridHelper(16, 24, 0x334155, 0x1e293b);
    grid.position.y = -0.02;
    scene.add(grid);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 1);
      const h = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = w / h;
      camera.fov = h >= w * 0.85 ? 44 : 40;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    // Multi-touch safe pointer picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const activePointers = new Set<number>();
    let downPointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let wasMultiTouch = false;

    const onPointerDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId);
      if (activePointers.size > 1) {
        wasMultiTouch = true;
      } else {
        wasMultiTouch = false;
        downPointerId = e.pointerId;
        downX = e.clientX;
        downY = e.clientY;
      }
      st.lerpPos = null;
      st.lerpTarget = null;
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        downPointerId = null;
        wasMultiTouch = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      const isPrimaryTap = !wasMultiTouch && e.pointerId === downPointerId;
      if (activePointers.size === 0) {
        downPointerId = null;
        wasMultiTouch = false;
      }
      if (!isPrimaryTap) return;

      // Mobile finger tap tolerance (12px) while ignoring orbit drags
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const pickables = Array.from(st.meshToGroup.keys()).filter((m) => m.visible);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length === 0) return;

      // In isolate mode, if the tap ray passes through a faded outer shell onto the isolated part,
      // prefer the isolated part; otherwise allow switching to the tapped part cleanly.
      let chosenHit = hits[0];
      if (isolateRef.current) {
        const isolatedHit = hits.find((h) => {
          const grp = st.meshToGroup.get(h.object as THREE.Mesh);
          return grp?.callout_code === activeCalloutRef.current;
        });
        if (isolatedHit) {
          chosenHit = isolatedHit;
        }
      }

      const grp = st.meshToGroup.get(chosenHit.object as THREE.Mesh);
      if (grp) {
        onSelectRef.current(grp.callout_code);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    (async () => {
      try {
        const res = await fetch(manifestUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const manifest = (await res.json()) as ManifestData;
        if (disposed) return;

        setManifestGroups(manifest.bom_groups);

        const cfg = manifest.primary_3d_media.viewer_config_json;
        const iso = cfg?.camera_presets?.iso;
        const portraitScale = cfg?.portrait_distance_scale ?? 1.48;
        const calloutPrefix = cfg?.callout_prefix ?? 'Callout_';
        const guidePrefix = cfg?.guide_prefix ?? 'Guide_';

        if (iso) {
          const distScale = isPortraitViewport ? portraitScale : 1.15;
          st.defaultPos.set(iso.pos[0] * distScale, iso.pos[1] * (distScale * 0.92), iso.pos[2] * distScale);
          st.defaultTarget.set(iso.target[0], isPortraitViewport ? 1.7 : iso.target[1], iso.target[2]);
          camera.position.copy(st.defaultPos);
          controls.target.copy(st.defaultTarget);
          controls.update();
        }

        const initialScrub = cfg?.default_scrub ?? 0.85;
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

              const names: string[] = [];
              let cur: THREE.Object3D | null = mesh;
              while (cur && cur !== root) {
                if (cur.name) names.push(cur.name);
                cur = cur.parent;
              }

              const isGuide = names.some((n) => n.startsWith(guidePrefix));
              const isCallout = names.some((n) => n.startsWith(calloutPrefix));

              if (isGuide) {
                st.guideMeshes.push(mesh);
                return;
              }

              if (isCallout) {
                st.calloutMeshes.push(mesh);
                for (const grp of manifest.bom_groups) {
                  const calloutName = grp.mesh_binding_json.callout_mesh ?? `${calloutPrefix}${grp.callout_code}`;
                  if (names.some((n) => n === calloutName || n.startsWith(calloutName))) {
                    st.meshToGroup.set(mesh, grp);
                    break;
                  }
                }
                return;
              }

              // Structural part mesh: clone materials and snapshot originals for lossless highlight/isolate
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map((m) => {
                  const cloned = m.clone();
                  st.origMats.set(cloned, snapshotMaterial(cloned));
                  return cloned;
                });
              } else if (mesh.material) {
                const cloned = mesh.material.clone();
                st.origMats.set(cloned, snapshotMaterial(cloned));
                mesh.material = cloned;
              }
              st.partMeshes.push(mesh);

              for (const grp of manifest.bom_groups) {
                const matched = names.some((n) =>
                  grp.mesh_binding_json.patterns.some((pat) => n.startsWith(pat)),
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
            if (!disposed) setErrorCode('glb');
          },
        );
      } catch {
        if (!disposed) setErrorCode('manifest');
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
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      controls.dispose();
      envTarget.dispose();
      pmrem.dispose();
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
  }, [manifestUrl]);

  const errorMessage =
    errorCode === 'webgl'
      ? isZh ? '当前环境不支持 WebGL' : 'WebGL unavailable'
      : errorCode === 'glb'
        ? isZh ? '3D 模型加载失败' : 'Failed to load GLB'
        : errorCode === 'manifest'
          ? isZh ? '3D Manifest 加载失败' : 'Failed to load Manifest'
          : null;

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-[12px] border border-hairline bg-[#0d131d] select-none">
      <div ref={containerRef} className="h-full w-full" />

      {!ready && !errorMessage && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0d131d]/90 text-white">
          <Sparkles className="h-5 w-5 animate-pulse text-amber-signal" />
          <span className="font-mono text-[11px] text-zinc-200">
            {isZh ? `加载 3D 离线模型… ${loadingPct}%` : `Loading 3D GLB… ${loadingPct}%`}
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="absolute inset-0 flex items-center justify-center p-4 font-mono text-xs text-amber-signal">
          {errorMessage}
        </div>
      )}

      {ready && (
        <>
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#0d131d]/85 px-2 py-0.5 font-mono text-[10px] text-zinc-200 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              3D · {isZh ? '拖动旋转 / 点选部件' : 'Drag & Tap'}
            </span>

            {activeGroup && (
              <span className="max-w-[54%] truncate rounded border border-amber-signal/60 bg-[#0d131d]/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 backdrop-blur-sm">
                #{activeGroup.callout_code} {isZh ? activeGroup.title : activeGroup.title_en}
              </span>
            )}
          </div>

          <div
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-1.5"
          >
            {hasAnimation ? (
              <label className="flex items-center gap-1.5 rounded border border-white/15 bg-[#0d131d]/85 px-2 py-1 font-mono text-[10px] text-zinc-200 backdrop-blur-sm">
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
                className={`inline-flex min-h-[30px] items-center gap-1 rounded border px-2 font-mono text-[10px] font-semibold backdrop-blur-sm ${
                  isolate
                    ? 'border-amber-signal bg-amber-signal text-white'
                    : 'border-white/15 bg-[#0d131d]/85 text-zinc-200'
                }`}
              >
                {isolate ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {isZh ? (isolate ? '全显' : '孤立') : isolate ? 'All' : 'Solo'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[30px] items-center gap-1 rounded border border-white/15 bg-[#0d131d]/85 px-2 font-mono text-[10px] font-semibold text-zinc-200 backdrop-blur-sm"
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
