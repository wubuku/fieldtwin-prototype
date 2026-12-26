import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// Decoupled Backend API endpoint (overrideable via ?api=http://host:port/api)
const params = new URLSearchParams(window.location.search);
const API_BASE = (params.get("api") || `${window.location.protocol}//${window.location.hostname || "localhost"}:18701/api`).replace(/\/$/, "");

// ==================== THREE.JS SCENE INIT ====================
const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090e1a);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.05, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
dirLight.position.set(8, 14, 9);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0xdbeafe, 0.45));

const grid = new THREE.GridHelper(18, 36, 0x38bdf8, 0x1e293b);
grid.material.opacity = 0.28;
grid.material.transparent = true;
scene.add(grid);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.5;
controls.maxDistance = 30.0;

// ==================== APPLICATION STATE ====================
let products = [];
let activeProductId = null;
let activeDetail = null;
let activeBomItems = [];
let activeGroup = null;
let activeMeshName = null;

let currentModelRoot = null;
let mixer = null;
let action = null;
let animDuration = 0;
let isPlaying = false;
let allMeshes = [];
let calloutMeshes = [];
let guideMeshes = [];
let highlighted = [];

const layerState = { callouts: true, guides: true, wire: false, rot: false };
const loader = new GLTFLoader();

// ==================== UI HELPERS ====================
const els = {
  emptyStudio: document.getElementById("emptyStudio"),
  dropzone: document.getElementById("dropzone"),
  fileInput: document.getElementById("pkgFileInput"),
  loading: document.getElementById("loading"),
  loadingText: document.getElementById("loadingText"),
  toast: document.getElementById("toast"),
  apiDot: document.getElementById("apiDot"),
  apiStatusText: document.getElementById("apiStatusText"),
  headerTitle: document.getElementById("headerTitle"),
  headerSub: document.getElementById("headerSub"),
  headerPills: document.getElementById("headerPills"),
  modelSwitcherWrap: document.getElementById("modelSwitcherWrap"),
  modelSelect: document.getElementById("modelSelect"),
  viewerTopActions: document.getElementById("viewerTopActions"),
  bomRail: document.getElementById("bomRail"),
  bomCountBadge: document.getElementById("bomCountBadge"),
  bomSearch: document.getElementById("bomSearch"),
  desktopBomList: document.getElementById("desktopBomList"),
  desktopInspector: document.getElementById("desktopInspector"),
  desktopInsBody: document.getElementById("desktopInsBody"),
  gestureHint: document.getElementById("gestureHint"),
  scrubberDock: document.getElementById("scrubberDock"),
  btnPlay: document.getElementById("btnPlay"),
  playIcon: document.getElementById("playIcon"),
  scrub: document.getElementById("scrub"),
  pctLabel: document.getElementById("pctLabel"),
  mobileSheet: document.getElementById("mobileSheet"),
  mobileBomTabBtn: document.getElementById("mobileBomTabBtn"),
  mobileDetailPane: document.getElementById("mobileDetailPane"),
  mobileBomPane: document.getElementById("mobileBomPane"),
  popCam: document.getElementById("popCam"),
  popLayers: document.getElementById("popLayers"),
};

let toastTimer = null;
function showToast(msg, type = "ok") {
  els.toast.textContent = msg;
  els.toast.className = `toast glass ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 3600);
}

function setLoading(show, text = "正在加载...") {
  els.loadingText.textContent = text;
  els.loading.classList.toggle("hidden", !show);
}

function setViewerMode(hasModels) {
  els.emptyStudio.classList.toggle("hidden", hasModels);
  els.modelSwitcherWrap.classList.toggle("hidden", !hasModels);
  els.viewerTopActions.classList.toggle("hidden", !hasModels);
  els.bomRail.classList.toggle("hidden", !hasModels);
  els.desktopInspector.classList.toggle("hidden", !hasModels);
  els.gestureHint.classList.toggle("hidden", !hasModels);
  els.scrubberDock.classList.toggle("hidden", !hasModels);
  els.mobileSheet.classList.toggle("active-viewer", hasModels);
  if (!hasModels) {
    els.headerTitle.textContent = "FieldTwin 3D 孪生工作台";
    els.headerSub.textContent = "前后端分离 PoC · 动态模型与 BOM";
    els.headerPills.innerHTML = "";
    disposeCurrentModel();
  }
}

function disposeCurrentModel() {
  clearHighlight();
  if (mixer) {
    mixer.stopAllAction();
    mixer = null;
    action = null;
  }
  if (currentModelRoot) {
    scene.remove(currentModelRoot);
    currentModelRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    currentModelRoot = null;
  }
  allMeshes = [];
  calloutMeshes = [];
  guideMeshes = [];
}

// ==================== CAMERA PRESETS ====================
function applyCamera(presetName = "iso") {
  const portrait = window.innerHeight > window.innerWidth;
  const scale = portrait ? 1.48 : 1.0;
  const cfgPresets = activeDetail?.viewerConfig?.cameraPresets || {
    iso: { pos: [6.4, 4.3, 6.4], tgt: [0, 1.9, 0] },
    front: { pos: [8.4, 2.4, 0.0], tgt: [0, 1.9, 0] },
    left: { pos: [0.0, 2.4, 8.6], tgt: [0, 1.9, 0] },
    right: { pos: [0.0, 2.4, -8.6], tgt: [0, 1.9, 0] },
  };
  const p = cfgPresets[presetName] || cfgPresets.iso || { pos: [6.4, 4.3, 6.4], tgt: [0, 1.9, 0] };
  camera.fov = portrait ? 44 : 38;
  camera.updateProjectionMatrix();
  camera.position.set(p.pos[0] * scale, p.pos[1] * scale, p.pos[2] * scale);
  controls.target.set(p.tgt[0], portrait ? p.tgt[1] * 0.9 : p.tgt[1], p.tgt[2]);
  controls.update();
  document.querySelectorAll("[data-cam]").forEach((b) => {
    b.classList.toggle("active", b.dataset.cam === presetName);
  });
}

// ==================== BOM & INSPECTOR RENDERING ====================
function matchBomItem(meshName) {
  for (const item of activeBomItems) {
    if (Array.isArray(item.meshPrefixes) && item.meshPrefixes.some((p) => meshName.startsWith(p))) {
      return item;
    }
  }
  return null;
}

function clearHighlight() {
  highlighted.forEach(({ mesh, origEmissive, origIntensity }) => {
    if (mesh.material?.emissive) {
      mesh.material.emissive.copy(origEmissive);
      mesh.material.emissiveIntensity = origIntensity;
    }
  });
  highlighted = [];
}

function renderBomLists(filterText = "") {
  const q = filterText.trim().toLowerCase();
  els.desktopBomList.innerHTML = "";
  els.mobileBomPane.innerHTML = "";
  els.bomCountBadge.textContent = `${activeBomItems.length} 项`;
  els.mobileBomTabBtn.textContent = `BOM 总成 (${activeBomItems.length})`;

  activeBomItems.forEach((g) => {
    const hay = `${g.calloutNum} ${g.name} ${g.model || ""} ${g.bomCode || ""}`.toLowerCase();
    if (q && !hay.includes(q)) return;

    const buildCard = (isMobile) => {
      const el = document.createElement("div");
      el.className = "bom-item" + (activeGroup?.calloutNum === g.calloutNum ? " selected" : "");
      el.innerHTML = `
        <span class="bom-badge">${g.calloutNum}</span>
        <div style="min-width:0;flex:1;">
          <div class="bom-item-title">${g.name}</div>
          <div class="bom-item-code">${g.model || g.childProductId || ""} · ${g.bomCode || ""}</div>
        </div>
      `;
      el.addEventListener("click", () => {
        selectGroup(g, null);
        if (isMobile) {
          setMobileTab("detail");
          setSheetExpanded(false);
        }
      });
      return el;
    };
    els.desktopBomList.appendChild(buildCard(false));
    els.mobileBomPane.appendChild(buildCard(true));
  });
}

function renderInspector() {
  const g = activeGroup;
  if (!g) {
    els.desktopInsBody.innerHTML = `<div style="font-size:12px;color:var(--text-secondary);">点击左侧 BOM 目录或 3D 模型任意部件查看详情。</div>`;
    els.mobileDetailPane.innerHTML = "";
    return;
  }
  const chips = Array.isArray(g.chips) ? g.chips : [];
  const chipsHtml = chips.map((c, i) => `<span class="ins-chip${i === 0 ? " accent" : ""}">${c}</span>`).join("");
  const fullKvHtml = `
    <div class="ins-kv">
      <div class="ins-k">BOM 编码</div><div class="ins-v mono">${g.bomCode || g.childProductId || "-"}</div>
      <div class="ins-k">配置数量</div><div class="ins-v">${g.quantity != null ? `${g.quantity} ${g.uom || ""}` : "-"}</div>
      <div class="ins-k">材质工艺</div><div class="ins-v">${g.material || "-"}</div>
      <div class="ins-k">技术规格</div><div class="ins-v">${g.specs || "-"}</div>
    </div>
  `;

  els.desktopInsBody.innerHTML = `
    <div class="ins-hero">
      <span class="ins-num-pill">#${g.calloutNum}</span>
      <div>
        <div class="ins-title">${g.name}</div>
        <div class="ins-sub">${g.model || ""}${activeMeshName ? ` · ${activeMeshName}` : ""}</div>
      </div>
    </div>
    <div class="ins-chips">${chipsHtml}</div>
    ${fullKvHtml}
  `;

  els.mobileDetailPane.innerHTML = `
    <div class="sheet-peek-card">
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="ins-num-pill" style="padding:2px 7px;font-size:11px;">#${g.calloutNum}</span>
          <span class="ins-title" style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${g.name}</span>
        </div>
        <div class="ins-sub" style="margin-top:3px;">${g.model || ""} · ${g.bomCode || ""}</div>
        <div class="ins-chips" style="margin:6px 0 0;">${chipsHtml}</div>
      </div>
      <button class="sheet-expand-btn" id="mExpandBtn" aria-label="展开或收起详情">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="18 15 12 9 6 15"/></svg>
      </button>
    </div>
    <div style="padding:8px 4px 4px;">${fullKvHtml}</div>
  `;
  document.getElementById("mExpandBtn")?.addEventListener("click", () => {
    setSheetExpanded(!els.mobileSheet.classList.contains("expanded"));
  });
}

function selectGroup(group, clickedMeshName = null) {
  clearHighlight();
  activeGroup = group;
  activeMeshName = clickedMeshName;
  if (group && Array.isArray(group.meshPrefixes)) {
    allMeshes.forEach((m) => {
      if (group.meshPrefixes.some((p) => m.name.startsWith(p))) {
        if (m.material?.emissive) {
          if (!m.userData._clonedMat) {
            m.material = m.material.clone();
            m.userData._clonedMat = true;
          }
          highlighted.push({
            mesh: m,
            origEmissive: m.material.emissive.clone(),
            origIntensity: m.material.emissiveIntensity ?? 1.0,
          });
          m.material.emissive.setHex(0x38bdf8);
          m.material.emissiveIntensity = 0.52;
        }
      }
    });
  }
  els.desktopInspector.classList.remove("collapsed");
  renderBomLists(els.bomSearch.value);
  renderInspector();
}

// ==================== BACKEND API INTEGRATION ====================
async function checkHealth() {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    els.apiDot.className = "dot ok";
    els.apiStatusText.textContent = `后端已连接 (${API_BASE}) · 已存储 ${data.productCount} 个产品包`;
    return true;
  } catch (err) {
    els.apiDot.className = "dot err";
    els.apiStatusText.textContent = `未连接到 Node 后端 (${API_BASE})，请先启动 backend/server.mjs`;
    return false;
  }
}

async function refreshProductList(preferredProductId = null) {
  try {
    const res = await fetch(`${API_BASE}/products`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { items } = await res.json();
    products = items || [];

    els.modelSelect.innerHTML = "";
    products.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.productId;
      opt.textContent = `${p.productName} (${p.bomCount} BOM)`;
      els.modelSelect.appendChild(opt);
    });

    if (products.length === 0) {
      activeProductId = null;
      setViewerMode(false);
      await checkHealth();
      return;
    }

    setViewerMode(true);
    const targetId =
      preferredProductId && products.some((p) => p.productId === preferredProductId)
        ? preferredProductId
        : activeProductId && products.some((p) => p.productId === activeProductId)
          ? activeProductId
          : products[0].productId;

    els.modelSelect.value = targetId;
    await loadProduct(targetId);
  } catch (err) {
    console.error(err);
    setViewerMode(false);
    await checkHealth();
  }
}

async function loadProduct(productId) {
  setLoading(true, "正在从后端拉取产品定义、BOM 与三维模型...");
  try {
    const [detailRes, bomRes] = await Promise.all([
      fetch(`${API_BASE}/products/${encodeURIComponent(productId)}`),
      fetch(`${API_BASE}/products/${encodeURIComponent(productId)}/bom`),
    ]);
    if (!detailRes.ok || !bomRes.ok) throw new Error("无法拉取产品详情或 BOM 数据");

    activeDetail = await detailRes.json();
    const bomData = await bomRes.json();
    activeProductId = productId;
    activeBomItems = bomData.associations || [];

    // Update Header dynamically from product.json
    const prod = activeDetail.product || {};
    els.headerTitle.textContent = prod.productName || activeDetail.productName;
    els.headerSub.textContent = prod.subtitle || `${prod.brand || ""} ${prod.modelNumber || ""}`.trim() || "3D 爆炸视图 · 数字孪生";
    els.headerPills.innerHTML = (prod.summaryPills || [])
      .slice(0, 3)
      .map((t) => `<span class="spec-pill">${t}</span>`)
      .join("");

    const vcfg = activeDetail.viewerConfig || {};
    renderer.toneMappingExposure = vcfg.environmentExposure ?? 1.15;
    applyCamera("iso");

    // Pick default selected BOM item
    const defNum = vcfg.defaultSelectedCallout || activeBomItems[0]?.calloutNum;
    activeGroup = activeBomItems.find((b) => b.calloutNum === defNum) || activeBomItems[0] || null;
    activeMeshName = null;
    els.bomSearch.value = "";
    renderBomLists();
    renderInspector();

    // Load GLB from Backend Asset API
    disposeCurrentModel();
    const modelUrl = `${API_BASE}/products/${encodeURIComponent(productId)}/assets/${encodeURIComponent(activeDetail.modelAsset)}?t=${Date.now()}`;
    const calloutPrefix = vcfg.calloutPrefix || "Callout_";
    const guidePrefix = vcfg.guidePrefix || "Guide_";

    await new Promise((resolve, reject) => {
      loader.load(
        modelUrl,
        (gltf) => {
          currentModelRoot = gltf.scene;
          currentModelRoot.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.name.startsWith(calloutPrefix)) calloutMeshes.push(obj);
              else if (obj.name.startsWith(guidePrefix)) guideMeshes.push(obj);
              else allMeshes.push(obj);
            }
          });
          scene.add(currentModelRoot);

          // Setup Animation if present
          const hasAnim = gltf.animations && gltf.animations.length > 0;
          els.scrubberDock.classList.toggle("hidden", !hasAnim);
          if (hasAnim) {
            mixer = new THREE.AnimationMixer(currentModelRoot);
            const clip = gltf.animations[0];
            animDuration = clip.duration || 6.0;
            action = mixer.clipAction(clip);
            action.play();
            action.paused = true;
            const defaultPct = vcfg.defaultExplosionPct ?? 85;
            els.scrub.value = defaultPct;
            updateScrubVisual(defaultPct);
            mixer.setTime((defaultPct / 100) * animDuration);
            setPlaying(false);
          }

          syncLayerButtons();
          if (activeGroup) selectGroup(activeGroup, null);
          resolve();
        },
        undefined,
        reject
      );
    });
  } catch (err) {
    console.error(err);
    showToast(`加载失败：${err.message}`, "err");
  } finally {
    setLoading(false);
  }
}

async function uploadPackageFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".zip")) {
    showToast("请上传 .zip 格式的产品孪生包", "err");
    return;
  }
  setLoading(true, `正在上传并解析 ${file.name} ...`);
  try {
    const form = new FormData();
    form.append("package", file, file.name);
    const res = await fetch(`${API_BASE}/packages/upload`, {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    showToast(`上传成功：${data.product.productName}（共 ${data.product.bomCount} 项 BOM）`, "ok");
    await refreshProductList(data.product.productId);
  } catch (err) {
    console.error(err);
    showToast(`上传失败：${err.message}`, "err");
  } finally {
    setLoading(false);
    els.fileInput.value = "";
  }
}

async function deleteActiveProduct() {
  if (!activeProductId) return;
  const name = activeDetail?.productName || activeProductId;
  if (!window.confirm(`确定从后端移除产品包「${name}」吗？`)) return;
  setLoading(true, "正在移除产品包...");
  try {
    const res = await fetch(`${API_BASE}/products/${encodeURIComponent(activeProductId)}`, { method: "DELETE" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    showToast(`已移除：${name}`, "ok");
    activeProductId = null;
    await refreshProductList();
  } catch (err) {
    showToast(`移除失败：${err.message}`, "err");
  } finally {
    setLoading(false);
  }
}

// ==================== EVENT BINDINGS ====================
// Upload triggers (Empty state + Top bar + Drag & Drop)
document.getElementById("btnUploadEmpty").addEventListener("click", (e) => {
  e.stopPropagation();
  els.fileInput.click();
});
els.dropzone.addEventListener("click", () => els.fileInput.click());
document.getElementById("btnUploadTop").addEventListener("click", () => els.fileInput.click());
els.fileInput.addEventListener("change", (e) => uploadPackageFile(e.target.files?.[0]));

["dragenter", "dragover"].forEach((ev) => {
  els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.add("dragover");
  });
});
["dragleave", "drop"].forEach((ev) => {
  els.dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove("dragover");
  });
});
els.dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) uploadPackageFile(file);
});

// Model switcher & delete
els.modelSelect.addEventListener("change", (e) => loadProduct(e.target.value));
document.getElementById("btnDeleteModel").addEventListener("click", deleteActiveProduct);
document.getElementById("mBtnDeleteModel").addEventListener("click", () => {
  closePopovers();
  deleteActiveProduct();
});

// Raycasting pick
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = { x: 0, y: 0 };
renderer.domElement.addEventListener("pointerdown", (e) => {
  downPos = { x: e.clientX, y: e.clientY };
  closePopovers();
});
renderer.domElement.addEventListener("pointerup", (e) => {
  if (!currentModelRoot || Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(allMeshes, false);
  if (hits.length > 0) {
    const mesh = hits[0].object;
    const item = matchBomItem(mesh.name);
    if (item) selectGroup(item, mesh.name);
  }
});

// Explosion Scrubber
function updateScrubVisual(pct) {
  els.scrub.style.setProperty("--val", `${pct}%`);
  els.pctLabel.textContent = `${Math.round(pct)}%`;
}
function setPlaying(val) {
  isPlaying = val;
  if (action) action.paused = !isPlaying;
  els.playIcon.innerHTML = isPlaying
    ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
    : '<polygon points="6 4 20 12 6 20 6 4"/>';
}
els.btnPlay.addEventListener("click", () => {
  if (!action) return;
  if (!isPlaying && action.time >= animDuration * 0.96) mixer.setTime(0);
  setPlaying(!isPlaying);
});
els.scrub.addEventListener("input", () => {
  if (!mixer || !action) return;
  setPlaying(false);
  const pct = parseFloat(els.scrub.value);
  updateScrubVisual(pct);
  mixer.setTime((pct / 100) * animDuration);
});

// Layers, Camera & Panels
function syncLayerButtons() {
  calloutMeshes.forEach((m) => (m.visible = layerState.callouts));
  guideMeshes.forEach((m) => (m.visible = layerState.guides));
  allMeshes.forEach((m) => { if (m.material) m.material.wireframe = layerState.wire; });
  controls.autoRotate = layerState.rot;
  controls.autoRotateSpeed = 1.5;

  [["dBtnCallouts", "mToggleCallouts", "callouts"],
   ["dBtnGuides", "mToggleGuides", "guides"],
   ["dBtnWire", "mToggleWire", "wire"],
   ["dBtnRot", "mToggleRot", "rot"]].forEach(([d, m, k]) => {
    document.getElementById(d)?.classList.toggle("active", layerState[k]);
    document.getElementById(m)?.classList.toggle("active", layerState[k]);
  });
}

[["dBtnCallouts", "mToggleCallouts", "callouts"],
 ["dBtnGuides", "mToggleGuides", "guides"],
 ["dBtnWire", "mToggleWire", "wire"],
 ["dBtnRot", "mToggleRot", "rot"]].forEach(([d, m, k]) => {
  [d, m].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => {
      layerState[k] = !layerState[k];
      syncLayerButtons();
    });
  });
});

document.getElementById("dBtnRail").addEventListener("click", (e) => {
  const hidden = els.bomRail.classList.toggle("collapsed");
  e.currentTarget.classList.toggle("active", !hidden);
});
document.getElementById("closeIns").addEventListener("click", () => els.desktopInspector.classList.add("collapsed"));
els.bomSearch.addEventListener("input", (e) => renderBomLists(e.target.value));

document.querySelectorAll("[data-cam]").forEach((btn) => {
  btn.addEventListener("click", () => { applyCamera(btn.dataset.cam); closePopovers(); });
});
document.getElementById("mBtnReset").addEventListener("click", () => { applyCamera("iso"); closePopovers(); });

function closePopovers() {
  els.popCam.classList.remove("open");
  els.popLayers.classList.remove("open");
  document.getElementById("mBtnCam").classList.remove("active");
  document.getElementById("mBtnLayers").classList.remove("active");
}
document.getElementById("mBtnCam").addEventListener("click", (e) => {
  const open = !els.popCam.classList.contains("open");
  closePopovers();
  if (open) { els.popCam.classList.add("open"); e.currentTarget.classList.add("active"); }
});
document.getElementById("mBtnLayers").addEventListener("click", (e) => {
  const open = !els.popLayers.classList.contains("open");
  closePopovers();
  if (open) { els.popLayers.classList.add("open"); e.currentTarget.classList.add("active"); }
});

// Mobile Sheet
function setSheetExpanded(exp) {
  els.mobileSheet.classList.toggle("expanded", exp);
  document.body.classList.toggle("sheet-expanded", exp);
}
function setMobileTab(tab) {
  document.querySelectorAll(".sheet-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab));
  els.mobileDetailPane.style.display = tab === "detail" ? "block" : "none";
  els.mobileBomPane.style.display = tab === "bom" ? "flex" : "none";
  els.mobileBomPane.style.flexDirection = "column";
  els.mobileBomPane.style.gap = "6px";
  if (tab === "bom") setSheetExpanded(true);
}
document.querySelectorAll(".sheet-tab").forEach((b) => b.addEventListener("click", () => setMobileTab(b.dataset.tab)));
document.getElementById("sheetHandle").addEventListener("click", () => setSheetExpanded(!els.mobileSheet.classList.contains("expanded")));
let touchStartY = 0;
document.getElementById("sheetHandle").addEventListener("touchstart", (e) => { touchStartY = e.touches[0].clientY; }, { passive: true });
document.getElementById("sheetHandle").addEventListener("touchend", (e) => {
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (dy < -25) setSheetExpanded(true);
  else if (dy > 25) setSheetExpanded(false);
}, { passive: true });

// Resize & Animation Loop
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = window.innerHeight > window.innerWidth ? 44 : 38;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (mixer && isPlaying && animDuration > 0) {
    mixer.update(dt);
    const pct = Math.min(100, (action.time / animDuration) * 100);
    els.scrub.value = pct.toFixed(1);
    updateScrubVisual(pct);
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();

// Boot: connect to backend & load existing models (starts empty if none uploaded yet)
refreshProductList();
