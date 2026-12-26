import * as React from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, EyeOff, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TwinBomSubPart {
  readonly product_code: string;
  readonly name: string;
  readonly qty: number;
  readonly uom: string;
}

export interface TwinBomGroup {
  readonly callout_code: string;
  readonly product_code: string;
  readonly title: string;
  readonly title_en: string;
  readonly sub: string;
  readonly quantity: number;
  readonly uom_code: string;
  readonly pass_through_oem_name: string | null;
  readonly srt_hours: number;
  readonly specs_json?: {
    readonly model?: string;
    readonly material?: string;
    readonly spec?: string;
    readonly chips?: readonly string[];
  };
  readonly mesh_binding_json: {
    readonly match_mode: string;
    readonly patterns: readonly string[];
    readonly callout_mesh?: string;
    readonly guide_mesh?: string;
  };
  readonly sub_parts?: readonly TwinBomSubPart[];
}

export interface TwinManifest {
  readonly schema_version: string;
  readonly maturity_level: string;
  readonly product: {
    readonly product_code: string;
    readonly product_name: string;
    readonly product_name_en: string;
  };
  readonly primary_3d_media: {
    readonly file_name: string;
    readonly byte_size: number;
    readonly content_sha256: string;
    readonly storage_provider: string;
    readonly content_url: string;
    readonly viewer_config_json?: {
      readonly default_scrub?: number;
      readonly callout_prefix?: string;
      readonly guide_prefix?: string;
      readonly camera_presets?: Record<
        string,
        {
          readonly pos: readonly [number, number, number];
          readonly target: readonly [number, number, number];
        }
      >;
    };
  };
  readonly bom_groups: readonly TwinBomGroup[];
}

export interface BlueForceThreeViewerProps {
  readonly manifestUrl?: string;
  readonly activeCallout?: string | null;
  readonly onSelectCallout?: (callout: string, group?: TwinBomGroup) => void;
  readonly onManifestLoaded?: (manifest: TwinManifest) => void;
  readonly compact?: boolean;
  readonly isZh?: boolean;
  readonly className?: string;
}

const DEFAULT_MANIFEST_URL = '/twins/blueforce-4lthb7/blueforce-4lthb7-twin-manifest.json';

function normalizeCallout(code: string | null | undefined): string | null {
  if (!code) return null;
  return code.replace(/^#/, '').padStart(2, '0');
}

function resolveRelativeUrl(baseUrl: string, rel: string): string {
  if (/^(https?:)?\/\//.test(rel) || rel.startsWith('/')) return rel;
  const idx = baseUrl.lastIndexOf('/');
  const prefix = idx >= 0 ? baseUrl.slice(0, idx + 1) : '/';
  return prefix + rel.replace(/^\.\//, '');
}

interface SavedMatSnapshot {
  readonly mat: THREE.Material;
  readonly emissiveHex: number | null;
  readonly emissiveIntensity: number;
  readonly transparent: boolean;
  readonly opacity: number;
  readonly depthWrite: boolean;
}

interface SavedMeshEntry {
  readonly mesh: THREE.Mesh;
  readonly isGuide: boolean;
  readonly isCallout: boolean;
  readonly snapshots: readonly SavedMatSnapshot[];
}

export const BlueForceThreeViewer: React.FC<BlueForceThreeViewerProps> = ({
  manifestUrl = DEFAULT_MANIFEST_URL,
  activeCallout,
  onSelectCallout,
  onManifestLoaded,
  compact = false,
  isZh = true,
  className,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const onSelectRef = React.useRef(onSelectCallout);
  const onLoadedRef = React.useRef(onManifestLoaded);
  onSelectRef.current = onSelectCallout;
  onLoadedRef.current = onManifestLoaded;

  const [loadingPct, setLoadingPct] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  const [errorCode, setErrorCode] = React.useState<'webgl' | 'manifest' | 'glb' | null>(null);
  const [scrub, setScrub] = React.useState(0.85);
  const [isolate, setIsolate] = React.useState(false);
  const [hoveredGroup, setHoveredGroup] = React.useState<TwinBomGroup | null>(null);
  const [hasAnimation, setHasAnimation] = React.useState(false);
  const [bomGroups, setBomGroups] = React.useState<readonly TwinBomGroup[]>([]);

  const normalizedActive = normalizeCallout(activeCallout);
  const activeGroup = React.useMemo(
    () => (normalizedActive ? (bomGroups.find((g) => g.callout_code === normalizedActive) ?? null) : null),
    [bomGroups, normalizedActive],
  );

  // Sync refs so pointer handlers always see latest isolate/active state without re-mounting WebGL
  const isolateRef = React.useRef(isolate);
  const activeCodeRef = React.useRef(normalizedActive);
  isolateRef.current = isolate;
  activeCodeRef.current = normalizedActive;

  // Mutable Three.js handles shared between effects
  const sceneStateRef = React.useRef<{
    mixer: THREE.AnimationMixer | null;
    action: THREE.AnimationAction | null;
    clipDuration: number;
    meshToGroup: Map<THREE.Mesh, TwinBomGroup>;
    groupMeshes: Map<string, THREE.Mesh[]>;
    allMeshes: SavedMeshEntry[];
    controls: OrbitControls | null;
    camera: THREE.PerspectiveCamera | null;
    defaultCamPos: THREE.Vector3;
    defaultTarget: THREE.Vector3;
    lerpCamPos: THREE.Vector3 | null;
    lerpTarget: THREE.Vector3 | null;
    manifest: TwinManifest | null;
  }>({
    mixer: null,
    action: null,
    clipDuration: 0,
    meshToGroup: new Map(),
    groupMeshes: new Map(),
    allMeshes: [],
    controls: null,
    camera: null,
    defaultCamPos: new THREE.Vector3(6.8, 4.9, 6.9),
    defaultTarget: new THREE.Vector3(0, 2.0, 0),
    lerpCamPos: null,
    lerpTarget: null,
    manifest: null,
  });

  // Apply explode scrub whenever slider changes
  React.useEffect(() => {
    const st = sceneStateRef.current;
    if (st.mixer && st.action && st.clipDuration > 0) {
      st.action.time = Math.max(0, Math.min(st.clipDuration - 0.001, scrub * st.clipDuration));
      st.mixer.update(0);
    }
  }, [scrub, ready]);

  // Apply lossless selection highlight / isolation
  React.useEffect(() => {
    const st = sceneStateRef.current;
    if (!ready || st.allMeshes.length === 0) return;

    const selectedSet = new Set<THREE.Mesh>(
      normalizedActive ? (st.groupMeshes.get(normalizedActive) ?? []) : [],
    );

    for (const entry of st.allMeshes) {
      const isSel = selectedSet.has(entry.mesh);

      for (const snap of entry.snapshots) {
        const std = snap.mat as THREE.MeshStandardMaterial;
        if (!std) continue;

        if (snap.emissiveHex !== null && 'emissive' in std && std.emissive) {
          if (isSel && !entry.isGuide) {
            std.emissive.setHex(0xd97706);
            std.emissiveIntensity = entry.isCallout ? 0.65 : 0.42;
          } else {
            std.emissive.setHex(snap.emissiveHex);
            std.emissiveIntensity = snap.emissiveIntensity;
          }
        }

        if (isolate && normalizedActive) {
          if (isSel) {
            std.transparent = snap.transparent;
            std.opacity = snap.opacity;
            std.depthWrite = snap.depthWrite;
          } else {
            std.transparent = true;
            std.opacity = entry.isGuide ? 0.04 : 0.12;
            std.depthWrite = false;
          }
        } else {
          std.transparent = snap.transparent;
          std.opacity = snap.opacity;
          std.depthWrite = snap.depthWrite;
        }
        std.needsUpdate = true;
      }
    }
  }, [normalizedActive, isolate, ready]);

  // Reset camera handler
  const handleResetCamera = React.useCallback(() => {
    const st = sceneStateRef.current;
    st.lerpCamPos = st.defaultCamPos.clone();
    st.lerpTarget = st.defaultTarget.clone();
  }, []);

  // Main Three.js lifecycle
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    const st = sceneStateRef.current;
    st.meshToGroup.clear();
    st.groupMeshes.clear();
    st.allMeshes = [];
    st.mixer = null;
    st.action = null;
    st.clipDuration = 0;
    setReady(false);
    setErrorCode(null);
    setLoadingPct(5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setErrorCode('webgl');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 220);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x10151d);

    // Industrial studio reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 200);
    camera.position.copy(st.defaultCamPos);
    st.camera = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.0;
    controls.maxDistance = 24;
    controls.target.copy(st.defaultTarget);
    controls.update();
    st.controls = controls;

    // Balanced studio lighting
    const hemi = new THREE.HemisphereLight(0xeef4ff, 0x2a3342, 1.1);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.85);
    keyLight.position.set(8, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ec5ff, 0.9);
    rimLight.position.set(-9, 6, -7);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.45);
    fillLight.position.set(0, -4, 6);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(16, 24, 0x2d3a4b, 0x1c2532);
    grid.position.y = -0.02;
    scene.add(grid);

    // ResizeObserver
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

    // Multi-touch & primary-button safe raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const activePointers = new Set<number>();
    let primaryPointerId: number | null = null;
    let multiTouchGesture = false;
    let downX = 0;
    let downY = 0;

    const pickGroup = (clientX: number, clientY: number): TwinBomGroup | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // When isolated, test the isolated assembly's meshes first so faded foreground parts don't hijack clicks
      if (isolateRef.current && activeCodeRef.current) {
        const isolated = st.groupMeshes.get(activeCodeRef.current);
        if (isolated && isolated.length > 0) {
          const isoHits = raycaster.intersectObjects(isolated, false);
          if (isoHits.length > 0) {
            const grp = st.meshToGroup.get(isoHits[0].object as THREE.Mesh);
            if (grp) return grp;
          }
        }
      }

      const pickables = Array.from(st.meshToGroup.keys());
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        return st.meshToGroup.get(hits[0].object as THREE.Mesh) ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.add(e.pointerId);
      if (activePointers.size > 1) {
        multiTouchGesture = true;
        primaryPointerId = null;
        return;
      }
      // Only primary mouse button or touch starts a pick gesture
      if (e.pointerType === 'mouse' && e.button !== 0) {
        primaryPointerId = null;
        return;
      }
      multiTouchGesture = false;
      primaryPointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      st.lerpCamPos = null;
      st.lerpTarget = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (multiTouchGesture) {
        if (activePointers.size === 0) multiTouchGesture = false;
        return;
      }
      if (primaryPointerId !== e.pointerId) return;
      primaryPointerId = null;

      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;

      const grp = pickGroup(e.clientX, e.clientY);
      if (grp) {
        onSelectRef.current?.(`#${grp.callout_code}`, grp);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (primaryPointerId === e.pointerId) primaryPointerId = null;
      if (activePointers.size === 0) multiTouchGesture = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0 || activePointers.size > 0) return;
      const grp = pickGroup(e.clientX, e.clientY);
      setHoveredGroup(grp);
      renderer.domElement.style.cursor = grp ? 'pointer' : 'grab';
    };

    const onPointerLeave = () => {
      setHoveredGroup(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // Load manifest + GLB dynamically
    (async () => {
      try {
        const res = await fetch(manifestUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const manifest = (await res.json()) as TwinManifest;
        if (disposed) return;

        st.manifest = manifest;
        setBomGroups(manifest.bom_groups);
        onLoadedRef.current?.(manifest);

        const viewerCfg = manifest.primary_3d_media.viewer_config_json;
        const calloutPrefix = viewerCfg?.callout_prefix ?? 'Callout_';
        const guidePrefix = viewerCfg?.guide_prefix ?? 'Guide_';

        const iso = viewerCfg?.camera_presets?.iso;
        if (iso) {
          st.defaultCamPos.set(iso.pos[0], iso.pos[1], iso.pos[2]);
          st.defaultTarget.set(iso.target[0], iso.target[1], iso.target[2]);
          camera.position.copy(st.defaultCamPos);
          controls.target.copy(st.defaultTarget);
          controls.update();
        }

        const initialScrub = viewerCfg?.default_scrub ?? 0.85;
        setScrub(initialScrub);

        const glbUrl = resolveRelativeUrl(manifestUrl, manifest.primary_3d_media.content_url);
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

              // Collect mesh name + ancestor names for reliable matching
              const namesToCheck: string[] = [];
              let cur: THREE.Object3D | null = mesh;
              while (cur && cur !== root) {
                if (cur.name) namesToCheck.push(cur.name);
                cur = cur.parent;
              }

              const isGuide = namesToCheck.some((n) => n.startsWith(guidePrefix));
              const isCallout = namesToCheck.some((n) => n.startsWith(calloutPrefix));

              mesh.castShadow = !isGuide && !isCallout;
              mesh.receiveShadow = !isGuide && !isCallout;

              // Clone materials per mesh and capture lossless snapshot
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map((m) => m.clone());
              } else if (mesh.material) {
                mesh.material = mesh.material.clone();
              }

              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              const snapshots: SavedMatSnapshot[] = mats
                .filter((m): m is THREE.Material => Boolean(m))
                .map((m) => {
                  const std = m as THREE.MeshStandardMaterial;
                  return {
                    mat: m,
                    emissiveHex: 'emissive' in std && std.emissive ? std.emissive.getHex() : null,
                    emissiveIntensity:
                      'emissiveIntensity' in std && typeof std.emissiveIntensity === 'number'
                        ? std.emissiveIntensity
                        : 0,
                    transparent: Boolean(m.transparent),
                    opacity: typeof m.opacity === 'number' ? m.opacity : 1,
                    depthWrite: Boolean(m.depthWrite),
                  };
                });

              st.allMeshes.push({ mesh, isGuide, isCallout, snapshots });

              // Match mesh to its BOM group (Guide_* excluded from pickables)
              for (const grp of manifest.bom_groups) {
                const calloutKey = grp.mesh_binding_json.callout_mesh ?? `${calloutPrefix}${grp.callout_code}`;
                const guideKey = grp.mesh_binding_json.guide_mesh ?? `${guidePrefix}${grp.callout_code}`;

                if (isGuide) {
                  if (namesToCheck.some((n) => n.startsWith(guideKey))) {
                    const arr = st.groupMeshes.get(grp.callout_code) ?? [];
                    arr.push(mesh);
                    st.groupMeshes.set(grp.callout_code, arr);
                    break;
                  }
                  continue;
                }

                const matchedCallout = isCallout && namesToCheck.some((n) => n.startsWith(calloutKey));
                const matchedPattern =
                  !isCallout &&
                  namesToCheck.some((n) => grp.mesh_binding_json.patterns.some((pat) => n.startsWith(pat)));

                if (matchedCallout || matchedPattern) {
                  st.meshToGroup.set(mesh, grp);
                  const arr = st.groupMeshes.get(grp.callout_code) ?? [];
                  arr.push(mesh);
                  st.groupMeshes.set(grp.callout_code, arr);
                  break;
                }
              }
            });

            // Bind exploded animation clip if present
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
          (progress) => {
            if (disposed) return;
            if (progress.total > 0) {
              setLoadingPct(Math.min(98, Math.round((progress.loaded / progress.total) * 100)));
            }
          },
          (err) => {
            if (disposed) return;
            console.error('GLB load error:', err);
            setErrorCode('glb');
          },
        );
      } catch (err) {
        if (disposed) return;
        console.error('Manifest load error:', err);
        setErrorCode('manifest');
      }
    })();

    // Render loop
    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      if (st.lerpCamPos && st.lerpTarget) {
        camera.position.lerp(st.lerpCamPos, 0.12);
        controls.target.lerp(st.lerpTarget, 0.12);
        if (camera.position.distanceTo(st.lerpCamPos) < 0.04) {
          st.lerpCamPos = null;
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
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      envRT.dispose();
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

  const errorText =
    errorCode === 'webgl'
      ? isZh
        ? '当前浏览器环境不支持 WebGL 3D 渲染'
        : 'WebGL is unavailable in this browser'
      : errorCode === 'glb'
        ? isZh
          ? '3D GLB 模型加载失败'
          : 'Failed to load 3D GLB model'
        : errorCode === 'manifest'
          ? isZh
            ? '3D Manifest 加载失败'
            : 'Failed to load Twin Manifest'
          : null;

  const hudGroup = hoveredGroup ?? activeGroup;

  return (
    <div className={cn('relative overflow-hidden bg-[#10151d] select-none', className)}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Loading overlay */}
      {!ready && !errorText && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#10151d]/90 text-white">
          <Sparkles className="h-5 w-5 animate-pulse text-amber-signal" />
          <div className="font-mono text-xs text-zinc-200">
            {isZh ? `正在加载 Three.js 3D 爆炸模型… ${loadingPct}%` : `Loading Three.js 3D GLB… ${loadingPct}%`}
          </div>
          <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-amber-signal transition-all duration-150"
              style={{ width: `${Math.max(8, loadingPct)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error overlay */}
      {errorText && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#10151d] p-4 text-center font-mono text-xs text-amber-signal">
          {errorText}
        </div>
      )}

      {/* Top-left WebGL telemetry badge */}
      {ready && (
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-[6px] border border-white/15 bg-[#10151d]/80 px-2.5 py-1 font-mono text-[10px] text-zinc-200 backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>THREE.JS WEBGL · GLB 1.37 MiB</span>
        </div>
      )}

      {/* Top-right active / hovered part indicator pill */}
      {ready && hudGroup && (
        <div
          className={cn(
            'pointer-events-none absolute right-3 top-3 max-w-[260px] rounded-[6px] border px-2.5 py-1.5 text-white shadow-lg backdrop-blur-sm',
            hoveredGroup
              ? 'border-amber-signal/70 bg-[#10151d]/92'
              : 'border-white/15 bg-[#10151d]/80',
          )}
        >
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-amber-signal">
            <span>{hoveredGroup ? (isZh ? '指向' : 'HOVER') : (isZh ? '已选中' : 'SELECTED')}</span>
            <span>·</span>
            <span>#{hudGroup.callout_code}</span>
            <span>·</span>
            <span>SRT {hudGroup.srt_hours.toFixed(1)}h</span>
          </div>
          <div className="truncate text-[11px] font-semibold">
            {isZh ? hudGroup.title : hudGroup.title_en}
          </div>
        </div>
      )}

      {/* Bottom interactive HUD: Explode scrub + Isolate + Reset */}
      {ready && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2"
        >
          {hasAnimation ? (
            <label className="flex items-center gap-2 rounded-[6px] border border-white/15 bg-[#10151d]/85 px-2.5 py-1.5 font-mono text-[10px] text-zinc-200 backdrop-blur-sm">
              <SlidersHorizontal className="h-3 w-3 text-amber-signal" />
              <span>{isZh ? '爆炸展开' : 'Explode'}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(scrub * 100)}
                onChange={(e) => setScrub(Number(e.target.value) / 100)}
                className={cn('accent-amber-500', compact ? 'w-20' : 'w-28')}
              />
              <span className="w-7 text-right tabular-nums">{Math.round(scrub * 100)}%</span>
            </label>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5">
            {normalizedActive && (
              <button
                type="button"
                onClick={() => setIsolate((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 font-mono text-[10px] font-medium backdrop-blur-sm transition-colors',
                  isolate
                    ? 'border-amber-signal bg-amber-signal text-white'
                    : 'border-white/15 bg-[#10151d]/85 text-zinc-200 hover:bg-white/15',
                )}
              >
                {isolate ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {isZh ? (isolate ? '取消孤立' : '孤立部件') : isolate ? 'Show All' : 'Isolate'}
              </button>
            )}
            <button
              type="button"
              onClick={handleResetCamera}
              className="inline-flex items-center gap-1 rounded-[6px] border border-white/15 bg-[#10151d]/85 px-2 py-1 font-mono text-[10px] font-medium text-zinc-200 backdrop-blur-sm transition-colors hover:bg-white/15"
            >
              <RotateCcw className="h-3 w-3" />
              {isZh ? '重置视角' : 'Reset'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
