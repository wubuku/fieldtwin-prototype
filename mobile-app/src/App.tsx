import * as React from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  ChevronRight,
  CloudUpload,
  Download,
  Languages,
  Layers,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Package,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  ShieldCheck,
  Snowflake,
  ArrowLeftRight,
  TriangleAlert,
  Wifi,
  WifiOff,
  Box,
  Wrench,
} from 'lucide-react';
import {
  BLUEFORCE_BOM_PARTS,
  CUTAWAY_PARTS,
  DEFAULT_MEMO_BY_MODEL,
  INITIAL_SYNC_QUEUE,
  LT20_BOM_PARTS,
  MOBILE_ASSETS,
  OFFLINE_PACKS,
  type CutawayPart,
  type MobileAsset,
  type MobileLocale,
  type SyncQueueItem,
} from './data/mobileData';
import { MobileThreeTwinViewer } from './components/MobileThreeTwinViewer';
import { mobileApi } from './api/mobileApi';

type TabId = 'capture' | 'twin' | 'queue' | 'assets';
type MobileRoleId = 'p6_inhouse' | 'p6_sub' | 'eu_qr' | 'p11_rma';
type MobileRmaVerdict = 'VERIFIED_DEFECTIVE' | 'INSPECTION_ON_HOLD' | 'NO_FAULT_FOUND' | 'NON_OEM_PART' | 'SN_MISMATCH';

const QUEUE_KEY = 'fieldtwin_mobile_sync_queue_v2';

const App: React.FC = () => {
  const [locale, setLocale] = React.useState<MobileLocale>('zh');
  const isZh = locale === 'zh';

  const [mobileRole, setMobileRole] = React.useState<MobileRoleId>('p6_inhouse');
  const [euScenario, setEuScenario] = React.useState<'IN_WARRANTY' | 'OUT_OF_WARRANTY' | 'HOUSE_ACCOUNT'>('IN_WARRANTY');
  const [euBusinessMode, setEuBusinessMode] = React.useState<'MASTER_DISTRIBUTOR' | 'DIRECT_OEM'>('MASTER_DISTRIBUTOR');
  const [euPdiSigned, setEuPdiSigned] = React.useState(true);
  const [euPdiReceiptSigned, setEuPdiReceiptSigned] = React.useState(false);
  const [euDispatched, setEuDispatched] = React.useState(false);
  const [euTicketStatus, setEuTicketStatus] = React.useState<'DISPATCHED' | 'EN_ROUTE' | 'ON_SITE' | 'QUEUED_OFFLINE' | 'SYNCED_DISPATCHED'>('DISPATCHED');
  const [euOfflineMode, setEuOfflineMode] = React.useState(false);
  const [euGuestMerged, setEuGuestMerged] = React.useState(false);
  const [p6ZeroLoginProxy, setP6ZeroLoginProxy] = React.useState(false);
  const [rmaNo, setRmaNo] = React.useState<string>('RMA-2026-0318');
  const [rmaVerdict, setRmaVerdict] = React.useState<MobileRmaVerdict>('VERIFIED_DEFECTIVE');
  const [tab, setTab] = React.useState<TabId>('capture');
  const [networkMode, setNetworkMode] = React.useState<'offline' | 'lte' | 'wifi'>('offline');
  const [wifiOnly, setWifiOnly] = React.useState(true);
  const isOnline = networkMode !== 'offline';
  const isBrowserOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;
  const [assetIdx, setAssetIdx] = React.useState(0);
  const [partId, setPartId] = React.useState<CutawayPart['id']>('07');
  const [freeformPart, setFreeformPart] = React.useState('IGN-MOD-750');
  const [coldFlag, setColdFlag] = React.useState(true);
  const [issueFromTruck, setIssueFromTruck] = React.useState(true);
  const [recording, setRecording] = React.useState(false);
  const [extraPhotos, setExtraPhotos] = React.useState(0);
  const [geofenceMismatch, setGeofenceMismatch] = React.useState(false);
  const [timeEntriesLogged, setTimeEntriesLogged] = React.useState(false);
  const [pm500hLogged, setPm500hLogged] = React.useState(false);
  const [meterReplacedOpen, setMeterReplacedOpen] = React.useState(false);
  const [truckStockBlocked, setTruckStockBlocked] = React.useState(false);
  const [transferRequested, setTransferRequested] = React.useState(false);
  const [transferDocNo, setTransferDocNo] = React.useState<string | null>(null);
  const [subJobStatus, setSubJobStatus] = React.useState<'PRTYASGN_ACCEPTED' | 'ON_SITE' | 'SUBCONTRACTOR_HANDOVER_READY'>('PRTYASGN_ACCEPTED');
  const [staleVersionStatus, setStaleVersionStatus] = React.useState<'STALE_CONFLICT_412' | 'REBASED_SYNCED'>('STALE_CONFLICT_412');
  const [mobileDockStatus, setMobileDockStatus] = React.useState<'DOCK_SCAN_PENDING' | 'SN_MISMATCH_BLOCKED' | 'HAZMAT_QUARANTINE'>('DOCK_SCAN_PENDING');
  const [mobileProductLine, setMobileProductLine] = React.useState<'light_tower' | 'tire'>('light_tower');
  const maskMobileUpstream = React.useCallback(
    (text: string): string =>
      text
        .replace(/原厂[A-E]\s*原厂穿透/g, 'BlueForce 授权保修通道')
        .replace(/触发\s*原厂[A-E]\s*加拿大原厂穿透追偿/g, '提交至 BlueForce 核赔中心（上游配套厂已脱敏）')
        .replace(/Route to OEM [A-E] Canada pass-through/gi, 'Route to BlueForce Claims Center (upstream OEM masked)')
        .replace(/OEM [A-E] Tier-4F|OEM [A-E] Pass-Through|Host OEM Direct/gi, 'BlueForce Authorized')
        .replace(/整机原厂直保/g, 'BlueForce 总代直保')
        .replace(/原厂[A-E]/g, 'BlueForce 授权')
        .replace(/OEM [A-E]/gi, 'BlueForce Authorized'),
    [],
  );
  const [tireTreadMm, setTireTreadMm] = React.useState<18 | 12 | 6>(18);
  const [photoRedactionEnabled, setPhotoRedactionEnabled] = React.useState(true);
  const [memoCustom, setMemoCustom] = React.useState<{ en: string; zh: string } | null>(null);
  const [toast, setToast] = React.useState<string | null>(null);
  const [exploded, setExploded] = React.useState(false);
  const [rotated, setRotated] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [conflictItem, setConflictItem] = React.useState<SyncQueueItem | null>(null);
  const [conflictChoice, setConflictChoice] = React.useState<'adopt_new' | 'keep_history' | null>(null);

  const [queue, setQueue] = React.useState<SyncQueueItem[]>(() => {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SyncQueueItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [...INITIAL_SYNC_QUEUE];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // ignore storage errors
    }
  }, [queue]);

  const toastTimerRef = React.useRef<number | null>(null);
  const chipRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  React.useEffect(() => {
    let active = true;
    void mobileApi.getHealth();
    void mobileApi.listRmaInspections().then((rmaRes) => {
      if (!active || !rmaRes?.inspections?.length) return;
      const primary = rmaRes.inspections[0];
      if (primary.rmaNo) setRmaNo(primary.rmaNo);
      if (
        primary.labVerdict === 'VERIFIED_DEFECTIVE' ||
        primary.labVerdict === 'INSPECTION_ON_HOLD' ||
        primary.labVerdict === 'NO_FAULT_FOUND' ||
        primary.labVerdict === 'NON_OEM_PART' ||
        primary.labVerdict === 'SN_MISMATCH'
      ) {
        setRmaVerdict(primary.labVerdict);
      }
      if (
        primary.dockStatus === 'SN_MISMATCH_BLOCKED' ||
        primary.dockStatus === 'HAZMAT_QUARANTINE' ||
        primary.dockStatus === 'DOCK_SCAN_PENDING'
      ) {
        setMobileDockStatus(primary.dockStatus);
      }
    });
    void mobileApi.getWorkspaceState().then((state) => {
      if (!active || !state) return;
      if (state.identity?.guestLoginStatus === 'MERGED') {
        setEuGuestMerged(true);
      }
      if (state.rma?.rmaNo) {
        setRmaNo(state.rma.rmaNo);
      }
      const verdict = state.rma?.labVerdict;
      if (
        verdict === 'VERIFIED_DEFECTIVE' ||
        verdict === 'INSPECTION_ON_HOLD' ||
        verdict === 'NO_FAULT_FOUND' ||
        verdict === 'NON_OEM_PART' ||
        verdict === 'SN_MISMATCH'
      ) {
        setRmaVerdict(verdict);
      }
      const dock = state.rma?.dockStatus;
      if (dock === 'SN_MISMATCH_BLOCKED' || dock === 'HAZMAT_QUARANTINE' || dock === 'DOCK_SCAN_PENDING') {
        setMobileDockStatus(dock);
      }
      const eventTypes = state.mobile?.fieldEventTypes ?? [];
      if (eventTypes.includes('EU_PDI_SIGNOFF')) {
        setEuPdiReceiptSigned(true);
      }
      if (eventTypes.includes('CLOCK_IN_OUT')) {
        setTimeEntriesLogged(true);
      }
      if (eventTypes.includes('PM_500H')) {
        setPm500hLogged(true);
      }
      const remoteQueueItems = state.mobile?.queueItems ?? [];
      if (state.mobile?.pendingQueueCount === 0) {
        setQueue((prev) =>
          prev.map((item) => ({
            ...item,
            status: 'synced',
            custRequestStatus: 'SUBMITTED',
          })),
        );
        setStaleVersionStatus('REBASED_SYNCED');
      } else if (remoteQueueItems.length > 0) {
        const remoteStatusById = new Map(
          remoteQueueItems.map((q) => [q.queueId, q.syncStatus ?? q.status ?? '']),
        );
        setQueue((prev) =>
          prev.map((item) => {
            const remoteSt = remoteStatusById.get(item.id);
            if (remoteSt === 'SUBMITTED' || remoteSt === 'REBASED_SYNCED' || remoteSt === 'RESOLVED_SERVER') {
              return { ...item, status: 'synced', custRequestStatus: 'SUBMITTED' };
            }
            return item;
          }),
        );
        if (
          remoteQueueItems.some(
            (q) => q.syncStatus === 'REBASED_SYNCED' || q.status === 'REBASED_SYNCED',
          )
        ) {
          setStaleVersionStatus('REBASED_SYNCED');
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    if (!conflictItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConflictItem(null);
        setConflictChoice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [conflictItem]);

  React.useEffect(() => {
    if (tab !== 'twin') return;
    const el = chipRefs.current[partId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [partId, tab]);

  const visibleAssets: readonly MobileAsset[] = React.useMemo(
    () => (mobileRole === 'p6_sub' ? MOBILE_ASSETS.filter((a) => a.serial === 'PH-G100-2024-88412') : MOBILE_ASSETS),
    [mobileRole],
  );
  const visibleQueue: readonly SyncQueueItem[] = React.useMemo(
    () => (mobileRole === 'p6_sub' ? queue.filter((q) => q.assetSerial === 'PH-G100-2024-88412') : queue),
    [mobileRole, queue],
  );
  const asset: MobileAsset =
    mobileRole === 'p6_sub' ? visibleAssets[0] : MOBILE_ASSETS[assetIdx];
  const activeBomParts: readonly CutawayPart[] =
    asset.model === 'BF-4LTHB7P'
      ? BLUEFORCE_BOM_PARTS
      : asset.model === 'LT20-LED'
        ? LT20_BOM_PARTS
        : CUTAWAY_PARTS;
  const part: CutawayPart =
    activeBomParts.find((p) => p.id === partId) ?? activeBomParts[0];
  const defaultMemo = DEFAULT_MEMO_BY_MODEL[asset.model] ?? DEFAULT_MEMO_BY_MODEL['G100-T4F'];
  const memoText = memoCustom
    ? isZh
      ? memoCustom.zh
      : memoCustom.en
    : isZh
      ? defaultMemo.zh
      : defaultMemo.en;

  const selectAssetByIndex = (nextIdx: number) => {
    const nextAsset = MOBILE_ASSETS[nextIdx];
    setAssetIdx(nextIdx);
    setPartId(nextAsset.model === 'BF-4LTHB7P' ? '07' : nextAsset.model === 'G100-T4F' ? '03' : '01');
    setMemoCustom(null);
  };
  const pendingItems = queue.filter((q) => q.status !== 'synced');
  const pendingCount = pendingItems.length;
  const conflictCount = queue.filter((q) => q.status === 'conflict').length;
  const pendingSizeMb = pendingItems.reduce((sum, item) => {
    const match = item.sizeLabel.match(/([\d.]+)/);
    return sum + (match ? Number.parseFloat(match[1]) : 0);
  }, 0);

  const handleSaveDraft = async () => {
    const nextNum = 20 + queue.length;
    const newId = `OF-2026-0${nextNum}`;
    const l0LabelEn = freeformPart.trim()
      ? `L0 Direct Claim · OCR ${freeformPart.trim()}`
      : `L0 Whole-Unit Claim (${asset.model})`;
    const l0LabelZh = freeformPart.trim()
      ? `L0 单品直报 · 自由/OCR 料号 ${freeformPart.trim()}`
      : `L0 整机直接报修（${asset.model}）`;
    const issuanceSuffixEn = issueFromTruck ? ` · ItemIssuance ${asset.truckBin}` : '';
    const issuanceSuffixZh = issueFromTruck ? ` · 领料 ${asset.truckBin}` : '';
    let persistedOnline = false;
    if (isOnline && isBrowserOnline()) {
      const res = await mobileApi.saveOfflineDraft({
        queueId: newId,
        serialNo: asset.serial,
        partNo: asset.hasBom ? part.code : (freeformPart.trim() || asset.model),
        coldOverride: coldFlag,
      });
      persistedOnline = Boolean(res);
    }
    const newItem: SyncQueueItem = {
      id: newId,
      assetSerial: asset.serial,
      summaryEn: !asset.hasBom
        ? l0LabelEn
        : `${part.nameEn}${coldFlag ? ' (-28°C Override)' : ''}`,
      summaryZh: !asset.hasBom
        ? l0LabelZh
        : `${part.nameZh}${coldFlag ? '（已标记极寒覆写）' : ''}`,
      detailEn: `${3 + extraPhotos} photos + 1 voice memo${issuanceSuffixEn}`,
      detailZh: `${3 + extraPhotos} 张照片 + 1 条语音${issuanceSuffixZh}`,
      sizeLabel: `${(3.8 + extraPhotos * 0.9).toFixed(1)} MB`,
      status: persistedOnline ? 'ready' : 'waiting',
      custRequestStatus: 'DRAFT',
      itemIssuanceBin: issueFromTruck ? asset.truckBin : undefined,
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setQueue((prev) => [newItem, ...prev]);
    showToast(
      isZh
        ? `已存入离线队列 · ${newId} (DRAFT)`
        : `Saved to offline queue · ${newId} (DRAFT)`,
    );
  };

  const handleSyncAll = () => {
    if (networkMode === 'offline') {
      showToast(
        isZh
          ? '当前无信号，已保持本地安全队列'
          : 'No signal — drafts safely queued locally',
      );
      return;
    }
    if (networkMode === 'lte' && wifiOnly) {
      showToast(
        isZh
          ? '已开启“仅 Wi-Fi 上传”，LTE 下已暂停同步（切换至 Wi-Fi 或关闭开关可上传）'
          : 'Wi-Fi Only is enabled — paused over LTE (switch to Wi-Fi or toggle off to sync)',
      );
      return;
    }
    void mobileApi
      .syncAllQueue({
        networkMode,
        wifiOnly,
        itemCount: pendingCount,
      })
      .then((res) => {
        if (!res) {
          showToast(
            isZh
              ? '同步失败：后端暂不可达，已保留本地待同步队列'
              : 'Sync failed: backend unreachable — drafts kept in local queue',
          );
          return;
        }
        const failedIds = new Set(
          (res.failedItems ?? []).map((f) => f.queueId),
        );
        const remoteStatusById = new Map(
          (res.items ?? []).map((it) => [it.queueId, it.syncStatus ?? '']),
        );
        setQueue((prev) =>
          prev.map((item) => {
            if (item.status === 'conflict' || failedIds.has(item.id)) {
              return item;
            }
            const remoteSt = remoteStatusById.get(item.id);
            if (remoteSt === 'CONFLICT_409' || remoteSt === 'STALE_CONFLICT_412') {
              return { ...item, status: 'conflict' };
            }
            return { ...item, status: 'synced', custRequestStatus: 'SUBMITTED' };
          }),
        );
        const skippedCount = failedIds.size;
        showToast(
          skippedCount > 0
            ? isZh
              ? `已同步就绪草稿；${skippedCount} 条冲突项已保留待裁决`
              : `Synced ready drafts; ${skippedCount} conflict item(s) kept pending`
            : networkMode === 'wifi'
              ? isZh
                ? '已通过 Wi-Fi 同步草稿，状态跃迁至 SUBMITTED'
                : 'Synced drafts over Wi-Fi → CustRequestStatus SUBMITTED'
              : isZh
                ? '已通过 LTE 同步草稿，状态跃迁至 SUBMITTED'
                : 'Synced drafts over LTE → CustRequestStatus SUBMITTED',
        );
      });
  };

  const canSyncNow = networkMode === 'wifi' || (networkMode === 'lte' && !wifiOnly);

  const handleResolveConflict = (choice: 'adopt_new' | 'keep_history') => {
    if (!conflictItem) return;
    const adoptNew = choice === 'adopt_new';
    const currentItem = conflictItem;
    const applyLocalResolution = (synced: boolean) => {
      const localH = (currentItem.localHours ?? 2104).toLocaleString('en-US');
      const serverH = (currentItem.serverHours ?? 2118).toLocaleString('en-US');
      setQueue((prev) =>
        prev.map((item) =>
          item.id === currentItem.id
            ? {
                ...item,
                status: synced ? 'synced' : 'ready',
                custRequestStatus: synced ? 'SUBMITTED' : 'DRAFT',
                summaryEn: adoptNew
                  ? synced
                    ? `Adjudicated & Synced · New reading ${localH}h adopted (HOUR_METER_PHOTO attached)`
                    : `Adjudicated · Queued for Upload · New reading ${localH}h adopted (HOUR_METER_PHOTO attached)`
                  : synced
                    ? `Adjudicated & Synced · System historical reading ${serverH}h retained`
                    : `Adjudicated · Queued for Upload · System historical reading ${serverH}h retained`,
                summaryZh: adoptNew
                  ? synced
                    ? `已裁决同步 · 采纳新读数 ${localH}h（已附小时表照片凭证）`
                    : `已裁决·待联网上传 · 采纳新读数 ${localH}h（已附小时表照片凭证）`
                  : synced
                    ? `已裁决同步 · 保留系统历史读数 ${serverH}h`
                    : `已裁决·待联网上传 · 保留系统历史读数 ${serverH}h`,
                detailEn: adoptNew
                  ? `409 conflict resolved · HOUR_METER_PHOTO evidence attached`
                  : `409 conflict resolved · historical reading kept`,
                detailZh: adoptNew
                  ? '409 冲突已裁决 · 已附 HOUR_METER_PHOTO 小时表照片凭证'
                  : '409 冲突已裁决 · 保留系统历史读数',
              }
            : item,
        ),
      );
      setConflictItem(null);
      setConflictChoice(null);
      showToast(
        synced
          ? adoptNew
            ? isZh
              ? '已裁决并同步：采纳新读数并附小时表照片凭证 · SUBMITTED'
              : 'Adjudicated & synced: new reading adopted with photo evidence · SUBMITTED'
            : isZh
              ? '已裁决并同步：保留系统历史读数 · SUBMITTED'
              : 'Adjudicated & synced: system historical reading retained · SUBMITTED'
          : adoptNew
            ? isZh
              ? '已裁决并暂存本地（DRAFT）：采纳新读数，联网后自动上传'
              : 'Adjudicated & queued locally (DRAFT): new reading will upload when online'
            : isZh
              ? '已裁决并暂存本地（DRAFT）：保留历史读数，联网后自动上传'
              : 'Adjudicated & queued locally (DRAFT): historical reading will upload when online',
      );
    };

    if (canSyncNow) {
      const selectedMeterHours = adoptNew
        ? (currentItem.localHours ?? 2104)
        : (currentItem.serverHours ?? 2118);
      void mobileApi
        .resolveQueue409(
          currentItem.id,
          adoptNew ? 'ADOPT_NEW' : 'KEEP_HISTORY',
          selectedMeterHours,
        )
        .then((res) => {
          if (!res) {
            showToast(
              isZh
                ? '冲突裁决同步失败：后端暂不可达，已保留本地待处理'
                : 'Conflict resolution failed: backend unreachable — kept pending',
            );
            return;
          }
          applyLocalResolution(true);
        });
    } else {
      applyLocalResolution(false);
    }
  };

  const filteredAssets = visibleAssets.filter((a) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      a.serial.toLowerCase().includes(q) ||
      a.model.toLowerCase().includes(q) ||
      a.site.toLowerCase().includes(q) ||
      a.siteZh.toLowerCase().includes(q) ||
      a.facilityCode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-[100dvh] bg-well sm:flex sm:items-center sm:justify-center sm:py-6">
      {/* Desktop Showcase Frame */}
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden bg-canvas shadow-[0_24px_60px_rgba(20,20,22,0.22)] sm:min-h-[844px] sm:max-h-[880px] sm:rounded-[34px] sm:border-[8px] sm:border-rail">
        {/* Offline / Online Status Bar */}
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2 text-[11px] font-mono ${
            isOnline ? 'bg-moss text-white' : 'bg-rail text-white'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isOnline ? 'bg-emerald-200' : 'bg-orange-400'
              }`}
            />
            <span className="truncate tabular-nums">
              {networkMode === 'wifi'
                ? isZh
                  ? `Wi-Fi 在线 · ${asset.siteZh} · ${asset.tempC}°C`
                  : `WI-FI ONLINE · ${asset.site} · ${asset.tempC}°C`
                : networkMode === 'lte'
                  ? isZh
                    ? `LTE 在线 · ${asset.siteZh} · ${asset.tempC}°C`
                    : `LTE ONLINE · ${asset.site} · ${asset.tempC}°C`
                  : isZh
                    ? `离线模式 · ${asset.siteZh} · ${asset.tempC}°C · 本地 ${pendingCount} 条`
                    : `OFFLINE · ${asset.site} · ${asset.tempC}°C · ${pendingCount} queued`}
            </span>
          </div>
          <button
            type="button"
            data-testid="mobile-switch-net-btn"
            aria-label={isZh ? '切换模拟网络' : 'Cycle simulated network'}
            onClick={() =>
              setNetworkMode((m) =>
                m === 'offline' ? 'lte' : m === 'lte' ? 'wifi' : 'offline',
              )
            }
            className="inline-flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold transition-colors hover:bg-white/25"
            title={
              isZh
                ? '循环切换模拟网络：离线 / LTE / Wi-Fi'
                : 'Cycle simulated network: Offline / LTE / Wi-Fi'
            }
          >
            {isOnline ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3 text-orange-300" />
            )}{' '}
            {isZh ? '切换网络' : 'Switch Net'}
          </button>
        </div>

        {/* Sticky App Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-hairline bg-paper px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-rail font-display text-xs font-bold text-white">
              FT
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[17px] font-semibold leading-tight tracking-tight text-ink">
                {mobileRole === 'eu_qr'
                  ? isZh
                    ? 'EU 免登录扫码'
                    : 'End-User QR Portal'
                  : mobileRole === 'p11_rma'
                    ? isZh
                      ? '移动 RMA 验真'
                      : 'Mobile RMA Inspection'
                    : tab === 'capture'
                      ? isZh
                        ? '现场离线采集'
                        : 'Field Capture'
                      : tab === 'twin'
                        ? asset.has3DModel
                          ? `3D Twin · ${asset.model}`
                          : asset.hasBom
                            ? `${isZh ? '2D BOM 选件' : 'BOM Picker'} · ${asset.model}`
                            : `${isZh ? 'L0 单品直报' : 'L0 Direct Product'} · ${asset.model}`
                        : tab === 'queue'
                          ? isZh
                            ? '同步队列与离线包'
                            : 'Sync Queue & Packs'
                          : isZh
                            ? '在管设备缓存'
                            : 'Field Assets'}
              </h1>
              <p className="truncate font-mono text-[10px] text-slate-muted">
                {mobileRole === 'p6_inhouse'
                  ? isZh ? '技师 Dave Kowalski · P6 自有 · V5.4' : 'Tech: Dave Kowalski · P6 · V5.4'
                  : mobileRole === 'p6_sub'
                    ? isZh ? '外协技师 · is_subcontractor=true · 仅 1 单' : 'Subcontractor · is_subcontractor=true · 1 Job'
                    : mobileRole === 'eu_qr'
                      ? isZh ? '终端施工方 · EU 免登录扫码 H5' : 'End User · EU Zero-Login QR H5'
                      : isZh ? '仓库质检员 · P11 移动 RMA 验真' : 'Warehouse · P11 Mobile RMA'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded border border-hairline bg-well px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-muted">
              <Lock className="h-2.5 w-2.5" />
              {isZh ? '无价格权限' : 'NO PRICING'}
            </span>
            <button
              type="button"
              aria-label={isZh ? '切换界面语言' : 'Toggle language'}
              onClick={() => setLocale((l) => (l === 'zh' ? 'en' : 'zh'))}
              className="inline-flex h-7 items-center gap-1 rounded border border-hairline bg-canvas px-2 font-mono text-[10px] font-semibold text-ink hover:bg-well"
            >
              <Languages className="h-3 w-3 text-amber-signal" />
              {isZh ? 'EN' : 'ZH'}
            </button>
          </div>
        </header>

        {/* 4-Role Interactive Switcher Strip (NO PRICING across all mobile roles) */}
        <div
          className="grid grid-cols-4 gap-1 border-b border-hairline bg-well/80 px-2.5 py-1.5 font-mono text-[10px]"
          data-testid="mobile-role-switcher"
        >
          {([
            { id: 'p6_inhouse' as const, label: isZh ? 'P6 自有' : 'P6 Staff' },
            { id: 'p6_sub' as const, label: isZh ? 'P6 外协' : 'P6 Sub' },
            { id: 'eu_qr' as const, label: isZh ? 'EU 扫码' : 'EU QR' },
            { id: 'p11_rma' as const, label: isZh ? 'P11 RMA' : 'P11 RMA' },
          ]).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setMobileRole(r.id);
                if (r.id === 'p6_sub') {
                  setAssetIdx(MOBILE_ASSETS.findIndex((a) => a.serial === 'PH-G100-2024-88412'));
                  setPartId('03');
                }
              }}
              data-testid={`mobile-role-${r.id}`}
              className={`rounded-[5px] py-1 font-semibold transition-colors ${
                mobileRole === r.id
                  ? 'bg-rail text-white'
                  : 'bg-paper text-slate-muted hover:text-ink'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto px-3.5 pb-28 pt-3.5">
          {mobileRole === 'eu_qr' ? (
            <div className="space-y-3.5" data-testid="mobile-eu-qr-view">
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'IN_WARRANTY', zh: '在保常规', en: 'In Warranty' },
                  { id: 'OUT_OF_WARRANTY', zh: '超保付费', en: 'Expired' },
                  { id: 'HOUSE_ACCOUNT', zh: '大客户直服', en: 'House Acct' },
                ] as const).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setEuScenario(s.id);
                      setEuDispatched(false);
                      setEuPdiReceiptSigned(false);
                    }}
                    className={`rounded-[7px] border py-1.5 font-mono text-[10px] font-semibold transition-colors ${
                      euScenario === s.id
                        ? 'border-rail bg-rail text-white'
                        : 'border-hairline bg-paper text-slate-muted'
                    }`}
                  >
                    {isZh ? s.zh : s.en}
                  </button>
                ))}
              </div>
              <section className={`space-y-3 rounded-[12px] border bg-paper p-4 ${
                euScenario === 'OUT_OF_WARRANTY'
                  ? 'border-crimson/45'
                  : euScenario === 'HOUSE_ACCOUNT'
                    ? 'border-amber-signal/45'
                    : 'border-hairline'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-slate-muted">
                      {euScenario === 'HOUSE_ACCOUNT'
                        ? isZh ? '大客户直采例外 · HOUSE_ACCOUNT_CARVEOUT' : 'House Account · OEM Direct'
                        : isZh ? '免登录设备铭牌扫码 · FixedAsset' : 'Zero-Login QR Check · FixedAsset'}
                    </span>
                    <div className="mt-0.5 font-mono text-[15px] font-bold text-ink">
                      {euScenario === 'OUT_OF_WARRANTY'
                        ? 'PH-G100-2022-51009'
                        : euScenario === 'HOUSE_ACCOUNT'
                          ? 'Key Account Y-G250-2025-00412'
                          : 'PH-G100-2024-88412'}
                    </div>
                    <p className="text-xs text-slate-muted">
                      {euScenario === 'HOUSE_ACCOUNT'
                        ? isZh
                          ? 'G250-T4F · 终端大客户Y Horizon 油砂矿区'
                          : 'G250-T4F · Key Account Y Horizon Oil Sands'
                        : isZh
                          ? 'G100-T4F · 100kW 拖车式柴油发电机'
                          : 'G100-T4F · 100kW Towed Diesel Generator'}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    euScenario === 'OUT_OF_WARRANTY'
                      ? 'bg-crimson-bg text-crimson'
                      : euScenario === 'HOUSE_ACCOUNT'
                        ? 'bg-amber-tint text-amber-signal'
                        : 'bg-moss-bg text-moss'
                  }`}>
                    {euScenario === 'OUT_OF_WARRANTY'
                      ? isZh ? '已超保·付费' : 'EXPIRED'
                      : euScenario === 'HOUSE_ACCOUNT'
                        ? isZh ? 'OEM 直服' : 'OEM DIRECT'
                        : isZh ? '在保有效' : 'IN WARRANTY'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                  <div className="rounded-[8px] border border-hairline bg-well p-2.5">
                    <span className="text-[10px] text-slate-muted">{isZh ? '日历剩余' : 'Calendar Left'}</span>
                    <div className={`mt-1 font-bold ${euScenario === 'OUT_OF_WARRANTY' ? 'text-crimson' : 'text-ink'}`}>
                      {euScenario === 'OUT_OF_WARRANTY'
                        ? '0.0 / 24.0 MOS'
                        : euScenario === 'HOUSE_ACCOUNT'
                          ? '18.5 / 36.0 MOS'
                          : '5.7 / 24.0 MOS'}
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-hairline bg-well p-2.5">
                    <span className="text-[10px] text-slate-muted">{isZh ? '小时剩余' : 'Hours Left'}</span>
                    <div className={`mt-1 font-bold ${euScenario === 'OUT_OF_WARRANTY' ? 'text-crimson' : 'text-ink'}`}>
                      {euScenario === 'OUT_OF_WARRANTY'
                        ? '2,180 / 2,000 (+180)'
                        : euScenario === 'HOUSE_ACCOUNT'
                          ? '1,840 / 3,000 HRS'
                          : '157.6 / 2,000 HRS'}
                    </div>
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEuPdiSigned((v) => !v);
                      showToast(isZh ? 'PDI 交付启保状态已更新' : 'PDI sign-off updated');
                    }}
                    className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border text-xs font-semibold ${
                      euPdiSigned ? 'border-moss/40 bg-moss-bg text-moss' : 'border-rail bg-rail text-white'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {euPdiSigned
                      ? isZh ? 'PDI 已签收 (PDI_SIGNED · 2024-06-14)' : 'PDI Signed (2024-06-14)'
                      : isZh ? '确认交付并签署 PDI 启保' : 'Sign PDI Handover'}
                  </button>
                  {euScenario === 'HOUSE_ACCOUNT' && euBusinessMode === 'MASTER_DISTRIBUTOR' && (
                    <div
                      data-testid="mobile-eu-house-account-blocked"
                      className="space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg/60 p-3 text-[11px] text-crimson"
                    >
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider">
                        AGENCY_ISOLATION_GUARD · MASTER_DISTRIBUTOR
                      </div>
                      <p className="leading-relaxed">
                        {isZh
                          ? '当前租户（BlueForce 总代模式）已启用双盲隔离（disableHouseAccountCarveout = true）：禁止终端客户绕过总代直连上游原厂，请通过 BlueForce 授权网络报修。'
                          : 'Active tenant (BlueForce Master Distributor) enforces double-blind isolation (disableHouseAccountCarveout = true): direct upstream OEM bypass is blocked.'}
                      </p>
                      <button
                        type="button"
                        data-testid="mobile-eu-switch-oem-direct-btn"
                        onClick={() => {
                          setEuBusinessMode('DIRECT_OEM');
                          showToast(isZh ? '已切换至「示范原厂(直营)」模式，大客户直服已解锁' : 'Switched to Direct OEM mode — House Account unlocked');
                        }}
                        className="w-full rounded-[6px] border border-crimson/40 bg-paper px-2.5 py-1.5 font-mono text-[10px] font-semibold text-crimson"
                      >
                        {isZh ? '切换至「示范原厂(直营)」解锁大客户直服' : 'Switch to Direct OEM Mode to Unlock'}
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid="mobile-eu-dispatch-btn"
                    disabled={euScenario === 'HOUSE_ACCOUNT' && euBusinessMode === 'MASTER_DISTRIBUTOR'}
                    onClick={async () => {
                      if (!euOfflineMode && isBrowserOnline()) {
                        const res = await mobileApi.dispatchEndUserTicket({
                          assetSerial:
                            euScenario === 'OUT_OF_WARRANTY'
                              ? 'PH-G100-2022-51009'
                              : euScenario === 'HOUSE_ACCOUNT'
                                ? 'Key Account Y-G250-2025-00412'
                                : 'PH-G100-2024-88412',
                          scenario: euScenario,
                          businessMode: euBusinessMode,
                          offlineQueued: euOfflineMode,
                        });
                        if (!res) {
                          showToast(isZh ? '派单失败：后端校验未通过或服务不可达' : 'Dispatch failed: backend rejected or unreachable');
                          return;
                        }
                      }
                      setEuDispatched((v) => !v);
                      showToast(
                        euScenario === 'OUT_OF_WARRANTY'
                          ? isZh ? '已生成付费维修报价 #SQ-2026-4108' : 'Created Paid Quote #SQ-2026-4108'
                          : euScenario === 'HOUSE_ACCOUNT'
                            ? isZh ? '已直派 OEM 总部 #WO-OEM-2026-308' : 'Dispatched OEM Direct #WO-OEM-2026-308'
                            : isZh ? '已向 经销商A 发起停机派单 #WO-2026-9914' : 'Dispatched #WO-2026-9914',
                      );
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] text-xs font-semibold text-white ${
                      euScenario === 'HOUSE_ACCOUNT' && euBusinessMode === 'MASTER_DISTRIBUTOR'
                        ? 'cursor-not-allowed bg-zinc-400 opacity-60'
                        : euDispatched
                          ? 'bg-moss'
                          : euScenario === 'OUT_OF_WARRANTY'
                            ? 'bg-crimson'
                            : 'bg-amber-signal'
                    }`}
                  >
                    <Wrench className="h-4 w-4" />
                    {euScenario === 'HOUSE_ACCOUNT' && euBusinessMode === 'MASTER_DISTRIBUTOR'
                      ? isZh ? '总代双盲已拦截（禁止穿透直连原厂）' : 'Blocked by Agency Isolation Guard'
                      : euDispatched
                        ? euScenario === 'OUT_OF_WARRANTY'
                          ? isZh ? '已生成付费报价 #SQ-2026-4108' : 'Paid Quote #SQ-2026-4108'
                          : euScenario === 'HOUSE_ACCOUNT'
                            ? isZh ? '已直派 OEM 总部 #WO-OEM-2026-308' : 'Dispatched OEM #WO-OEM-2026-308'
                            : isZh ? '已派单 #WO-2026-9914（经销商A 响应中）' : 'Dispatched #WO-2026-9914'
                        : euScenario === 'OUT_OF_WARRANTY'
                          ? isZh ? '申请超保付费维保报价（免登录）' : 'Request Paid Service Quote'
                          : euScenario === 'HOUSE_ACCOUNT'
                            ? isZh ? '直连 OEM 总部紧急派单（大客户）' : 'Dispatch OEM Direct Support'
                            : isZh ? '一键停机报修派单（免登录）' : '1-Tap Downtime Dispatch'}
                  </button>
                </div>
                {euScenario === 'IN_WARRANTY' && (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      data-testid="mobile-eu-sign-pdi-btn"
                      disabled={euPdiReceiptSigned}
                      onClick={async () => {
                        if (!euOfflineMode && isBrowserOnline()) {
                          const res = await mobileApi.recordFieldEvent({
                            eventType: 'EU_PDI_SIGNOFF',
                            assetSerial: 'BF-G100-2024-88412',
                            actorRole: 'eu',
                            personaHeader: 'eu',
                            payloadJson: JSON.stringify({ status: 'WE_COMPLETED', warrantyActivated: true }),
                          });
                          if (!res) {
                            showToast(isZh ? 'PDI 签收落库失败，请稍后重试' : 'Failed to persist PDI sign-off');
                            return;
                          }
                        }
                        setEuPdiReceiptSigned(true);
                        showToast(isZh ? 'PDI 交付启保已签署 · WE_COMPLETED' : 'PDI signed · WE_COMPLETED');
                      }}
                      className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border text-xs font-semibold ${
                        euPdiReceiptSigned
                          ? 'border-moss/40 bg-moss-bg text-moss'
                          : 'border-rail bg-rail text-white'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {euPdiReceiptSigned
                        ? isZh ? 'PDI 已签收 · work_effort_statuses: WE_COMPLETED' : 'PDI Signed · work_effort_statuses: WE_COMPLETED'
                        : isZh ? '签署 PDI 交付启保 (PDI_INSPECTION)' : 'Sign PDI Handover (PDI_INSPECTION)'}
                    </button>
                    {euPdiReceiptSigned && (
                      <div
                        className="space-y-1.5 rounded-[8px] border border-moss/40 bg-moss-bg/60 p-3 text-xs"
                        data-testid="mobile-eu-pdi-receipt-card"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-moss">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            {isZh
                              ? 'PDI 已签收 · work_effort_statuses: WE_COMPLETED'
                              : 'PDI Signed · work_effort_statuses: WE_COMPLETED'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 rounded-[6px] border border-moss/25 bg-paper p-2 font-mono text-[10px] text-ink">
                          <div>pdi_date = 2026-12-30</div>
                          <div>warranty_clock_start = 24m / 2,000h</div>
                          <div>work_effort_statuses → WE_COMPLETED · PDI_INSPECTION</div>
                        </div>
                        <p className="font-mono text-[10px] text-slate-muted">
                          NO PRICING · {isZh ? '仅显示启保日期与质保时钟起算，不出现任何金额' : 'shows start date & clock only — zero monetary amounts'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
                <p className="rounded-[6px] bg-well px-3 py-2 font-mono text-[10px] text-slate-muted">
                  {euScenario === 'HOUSE_ACCOUNT'
                    ? isZh
                      ? '服务归口：示范总代B OEM 直服中心（豁免经销商独家区）· NO PRICING：零商业价格暴露。'
                      : 'Servicing: Demo Distributor B OEM Direct (House Account Carve-out). NO PRICING enforced.'
                    : isZh
                      ? 'NO PRICING：仅暴露在保时钟与维保履历，不展示任何经销采购价、返利阶梯或内部核赔规则。'
                      : 'NO PRICING: warranty clock & PM history only; zero commercial pricing exposed.'}
                </p>
              </section>
              <section
                className="space-y-2.5 rounded-[12px] border border-hairline bg-paper p-4"
                data-testid="mobile-eu-ticket-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                      {isZh ? '停机报修工单进度 · 离线井场兜底' : 'Service Ticket Status Timeline · Offline Wellsite Fallback'}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-ink">#WO-2026-9914</div>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                      euTicketStatus === 'SYNCED_DISPATCHED'
                        ? 'bg-moss-bg text-moss'
                        : euTicketStatus === 'QUEUED_OFFLINE'
                          ? 'bg-amber-tint text-amber-signal'
                          : 'bg-well text-ink'
                    }`}
                    data-testid="mobile-eu-ticket-status"
                  >
                    {euTicketStatus}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[9px]">
                  {([
                    { key: 'DISPATCHED' as const, zh: '已派单', en: 'Dispatched' },
                    { key: 'EN_ROUTE' as const, zh: '途中', en: 'En Route' },
                    { key: 'ON_SITE' as const, zh: '到场', en: 'On Site' },
                  ]).map((stage, idx) => {
                    const active =
                      euTicketStatus === 'SYNCED_DISPATCHED' || euTicketStatus === 'QUEUED_OFFLINE'
                        ? stage.key === 'DISPATCHED'
                        : euTicketStatus === stage.key;
                    return (
                      <div
                        key={stage.key}
                        className={`rounded-[6px] border px-2 py-1.5 text-center font-semibold ${
                          active
                            ? 'border-rail bg-rail text-white'
                            : 'border-hairline bg-canvas text-slate-muted'
                        }`}
                      >
                        <div>{idx + 1}. {stage.key}</div>
                        <div className="mt-0.5 font-normal">{isZh ? stage.zh : stage.en}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="rounded-[6px] border border-amber-signal/35 bg-amber-tint/45 px-2.5 py-2 font-mono text-[10px] text-ink">
                  {euOfflineMode
                    ? isZh
                      ? '当前：弱网 / 无信号（离线井场模式）· 工单可本地暂存待联网同步'
                      : 'Now: weak / no signal (offline wellsite mode) — ticket can queue locally for later sync'
                    : euTicketStatus === 'QUEUED_OFFLINE'
                      ? isZh
                        ? '当前：信号已恢复 · 本地离线工单待同步'
                        : 'Now: signal restored — local offline ticket awaiting sync'
                      : euTicketStatus === 'SYNCED_DISPATCHED'
                        ? isZh
                          ? '当前：离线工单已联网同步 · SYNCED_DISPATCHED'
                          : 'Now: offline ticket synced online — SYNCED_DISPATCHED'
                        : isZh
                          ? '当前：在线 · 可模拟弱网/无信号触发离线队列兜底'
                          : 'Now: online — simulate weak/no signal to exercise offline queue fallback'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="mobile-eu-offline-toggle-btn"
                    onClick={() => setEuOfflineMode((v) => !v)}
                    className={`min-h-[40px] rounded-[7px] border px-2 font-mono text-[9.5px] font-semibold transition-colors ${
                      euOfflineMode
                        ? 'border-amber-signal bg-amber-signal text-white'
                        : 'border-hairline bg-canvas text-ink'
                    }`}
                  >
                    {euOfflineMode
                      ? isZh ? '恢复井场信号' : 'Restore Signal'
                      : isZh ? '模拟弱网/无信号' : 'Simulate No Signal'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-eu-queue-btn"
                    disabled={!euOfflineMode || euTicketStatus === 'QUEUED_OFFLINE'}
                    onClick={async () => {
                      if (isBrowserOnline()) {
                        await mobileApi.saveOfflineDraft({
                          queueId: 'EU-OFFLINE-9914',
                          serialNo: 'BF-G100-2024-88412',
                          partNo: 'ST-4420-12V',
                          coldOverride: false,
                        });
                      }
                      setEuTicketStatus('QUEUED_OFFLINE');
                    }}
                    className="min-h-[40px] rounded-[7px] border border-rail bg-rail px-2 font-mono text-[9.5px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {euTicketStatus === 'QUEUED_OFFLINE'
                      ? isZh ? '已离线暂存' : 'Queued Offline'
                      : isZh ? '离线暂存工单' : 'Queue Offline'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-eu-sync-btn"
                    disabled={euOfflineMode || euTicketStatus !== 'QUEUED_OFFLINE'}
                    onClick={async () => {
                      const [dispatchRes, syncRes] = await Promise.all([
                        mobileApi.dispatchEndUserTicket({
                          assetSerial: 'BF-G100-2024-88412',
                          scenario: euScenario,
                          businessMode: euBusinessMode,
                          offlineQueued: false,
                        }),
                        mobileApi.syncAllQueue(),
                      ]);
                      if (!dispatchRes || !syncRes) {
                        showToast(isZh ? '联网同步失败：后端暂不可达，已保留离线队列' : 'Sync failed: backend unreachable — kept queued');
                        return;
                      }
                      setEuTicketStatus('SYNCED_DISPATCHED');
                    }}
                    className="min-h-[40px] rounded-[7px] border border-moss bg-moss px-2 font-mono text-[9.5px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {euTicketStatus === 'SYNCED_DISPATCHED'
                      ? isZh ? '已同步派单' : 'Synced'
                      : isZh ? '联网同步工单' : 'Sync Ticket'}
                  </button>
                </div>
                <p className="font-mono text-[9.5px] text-slate-muted">
                  NO PRICING · {isZh ? '仅显示工单状态、时间线与离线队列状态，不出现任何金额。' : 'ticket status, timeline & offline queue state only — zero monetary amounts.'}
                </p>
              </section>

              {/* Third-Person Identity: Guest QR Session → Formal Account Merge (user_logins.status_id = MERGED) */}
              <section
                className="space-y-2.5 rounded-[12px] border border-hairline bg-paper p-4"
                data-testid="mobile-eu-guest-merge-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                    {isZh ? '游客扫码账号升级合并（user_logins）' : 'Guest QR → Corporate Account Merge'}
                  </span>
                  <span
                    data-testid="mobile-eu-guest-merge-badge"
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                      euGuestMerged
                        ? 'bg-moss/15 text-moss'
                        : 'bg-amber-signal/15 text-amber-signal'
                    }`}
                  >
                    {euGuestMerged ? 'MERGED' : 'GUEST_QR_ACTIVE'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-muted">
                  {isZh
                    ? '免登录扫码报修创建的临时身份（guest_qr_88412）可一键绑定至企业正式账号，原账号标记为 MERGED 并写入 superseded_by_user_login_id，完整保留历史报修记录。'
                    : 'Bind anonymous QR session (guest_qr_88412) into a formal corporate account; sets status_id=MERGED and superseded_by_user_login_id while preserving full ticket history.'}
                </p>
                <div className="rounded-[6px] border border-hairline bg-canvas px-2.5 py-2 font-mono text-[9.5px] text-ink">
                  {euGuestMerged
                    ? 'user_logins · guest_qr_88412 (status_id=MERGED) → superseded_by_user_login_id=fleet_ops_01 · history_preserved=true'
                    : 'user_logins · guest_qr_88412 (status_id=ACTIVE, guest_qr=true) · tickets=2 · awaiting corporate SSO link'}
                </div>
                <button
                  type="button"
                  data-testid="mobile-eu-guest-merge-btn"
                  disabled={euGuestMerged}
                  onClick={async () => {
                    if (euGuestMerged) return;
                    const res = await mobileApi.mergeGuestLogin('UL-EU-GUEST-01', 'UL-EU-CORP-01');
                    if (!res) {
                      showToast(isZh ? '账号合并失败，请检查后端状态' : 'Account merge failed — backend rejected');
                      return;
                    }
                    setEuGuestMerged(true);
                  }}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-[8px] border border-rail bg-rail px-3 font-mono text-[10.5px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {euGuestMerged
                    ? isZh
                      ? '企业账号已合并 · MERGED'
                      : 'Corporate Account Merged · MERGED'
                    : isZh
                      ? '升级绑定正式企业账号（MERGED）'
                      : 'Upgrade & Merge Corporate Login (MERGED)'}
                </button>
                <p className="font-mono text-[9.5px] text-slate-muted">
                  NO PRICING · {isZh ? '仅迁移身份与历史工单归属，移动端零价格展示。' : 'identity & ticket lineage only — strict NO PRICING.'}
                </p>
              </section>
            </div>
          ) : mobileRole === 'p11_rma' ? (
            <div className="space-y-3.5" data-testid="mobile-p11-rma-view">
              <section className="space-y-3 rounded-[12px] border border-hairline bg-paper p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-slate-muted">
                      {isZh ? '移动 RMA 扫码验真 · ReturnItem' : 'Mobile RMA Core Scan · ReturnItem'}
                    </span>
                    <div className="mt-0.5 font-mono text-[15px] font-bold text-ink" data-testid="mobile-p11-rma-no">{rmaNo}</div>
                    <p className="text-xs text-slate-muted">
                      ST-4420-12V · {isZh ? '启动马达总成 · 经销商A' : 'Starter Motor Assembly · Dealer A'}
                    </p>
                  </div>
                  <span className="rounded bg-well px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                    CUSTOMER_RETURN
                  </span>
                </div>
                <div className="rounded-[8px] border border-hairline bg-well px-3 py-2 font-mono text-[10px] text-slate-muted">
                  SHP-2026-4418 · UPS 1Z999AA101 · FAC-OEM-RMA-EDM · NO PRICING
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                  {(['VERIFIED_DEFECTIVE', 'INSPECTION_ON_HOLD', 'NO_FAULT_FOUND', 'NON_OEM_PART', 'SN_MISMATCH'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      data-testid={v === 'SN_MISMATCH' ? 'mobile-p11-verdict-sn-mismatch' : undefined}
                      onClick={async () => {
                        const res = await mobileApi.recordRmaLabVerdict(rmaNo, v);
                        if (!res) {
                          showToast(isZh ? '验真结果提交失败：后端拒绝或不可达' : 'Failed to log lab verdict');
                          return;
                        }
                        setRmaVerdict(v);
                        showToast(isZh ? `已提交验真结果：${v}` : `Verdict logged: ${v}`);
                      }}
                      className={`min-h-[42px] rounded-[8px] border px-2 font-semibold transition-colors ${
                        rmaVerdict === v
                          ? v === 'VERIFIED_DEFECTIVE'
                            ? 'border-moss bg-moss text-white'
                            : v === 'INSPECTION_ON_HOLD'
                              ? 'border-rail bg-rail text-white'
                              : v === 'NO_FAULT_FOUND'
                                ? 'border-amber-signal bg-amber-signal text-white'
                                : 'border-crimson bg-crimson text-white'
                          : 'border-hairline bg-canvas text-ink'
                      }`}
                    >
                      {v === 'SN_MISMATCH' ? isZh ? '序列号调包 / SN Mismatch' : 'SN Mismatch' : v}
                    </button>
                  ))}
                </div>
                {(rmaVerdict === 'NO_FAULT_FOUND' || rmaVerdict === 'NON_OEM_PART') && (
                  <div className="flex items-start gap-2 rounded-[8px] border border-crimson/35 bg-crimson-bg p-3 text-xs text-crimson">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {isZh
                        ? `已自动推送财务（P3）生成 DEBIT_MEMO 扣回队列（原因：${rmaVerdict}）；质检端不可见扣回金额。`
                        : `Auto-queued DEBIT_MEMO clawback to Finance (P3) for ${rmaVerdict}; dollar amount hidden on warehouse device.`}
                    </span>
                  </div>
                )}
                {rmaVerdict === 'SN_MISMATCH' && (
                  <div
                    className="space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson"
                    data-testid="mobile-p11-sn-mismatch-alert"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <TriangleAlert className="h-4 w-4 shrink-0" />
                      <span>
                        {isZh ? 'CORE_SWAP_DETECTED · 序列号调包拦截' : 'CORE_SWAP_DETECTED · Serial Swap Blocked'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1 rounded-[5px] border border-crimson/25 bg-paper/70 p-2 font-mono text-[10px] text-ink">
                      <div>scanned_core_sn: ST-4420-SN-9901</div>
                      <div>work_order_bound_sn: ST-4420-SN-8842</div>
                      <div>match: false · CORE_SWAP_DETECTED</div>
                      <div>return_statuses → SN_MISMATCH_CLAWBACK</div>
                    </div>
                    <p className="leading-relaxed">
                      {isZh
                        ? '扫码旧件条码与工单绑定序列号不一致：已自动生成序列号调包追缴工单并推送 P3 扣回队列（严守 NO PRICING：质检端不显示任何金额）。'
                        : 'Scanned core barcode does not match work-order bound serial: auto-created SN swap clawback work order and routed to P3 (NO PRICING: zero amounts shown).'}
                    </p>
                  </div>
                )}
              </section>
              <section
                className="space-y-2.5 rounded-[12px] border border-hairline bg-paper p-4"
                data-testid="mobile-p11-dock-parity-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                      DOCK-SCAN-2026-0419 · {isZh ? '收货码头 SN 比对与危废隔离' : 'Dock SN-Mismatch & Hazmat Containment'}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] font-bold text-ink">
                      shipment_receipts · quantity_accepted=0 / quantity_rejected=1
                    </div>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                      mobileDockStatus === 'HAZMAT_QUARANTINE'
                        ? 'bg-amber-tint text-amber-signal'
                        : mobileDockStatus === 'SN_MISMATCH_BLOCKED'
                          ? 'bg-crimson-bg text-crimson'
                          : 'bg-well text-ink'
                    }`}
                    data-testid="mobile-p11-dock-status"
                  >
                    {mobileDockStatus}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 font-mono text-[10px] sm:grid-cols-2">
                  <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-ink">
                    manifest = PH-G100-2024-88412
                  </div>
                  <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-crimson">
                    scanned = PH-G100-2023-77105
                  </div>
                  <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-amber-signal">
                    TRANSIT_DAMAGED · BIN-HAZ-04
                  </div>
                  <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-moss">
                    quarantine_record = QR-2026-0118
                  </div>
                </div>
                {mobileDockStatus !== 'DOCK_SCAN_PENDING' && (
                  <div
                    className={`rounded-[6px] border px-2.5 py-2 font-mono text-[10px] ${
                      mobileDockStatus === 'HAZMAT_QUARANTINE'
                        ? 'border-amber-signal/40 bg-amber-tint/45 text-amber-signal'
                        : 'border-crimson/35 bg-crimson-bg/45 text-crimson'
                    }`}
                  >
                    {mobileDockStatus === 'HAZMAT_QUARANTINE'
                      ? isZh
                        ? 'oil_contaminated=true · HAZMAT_QUARANTINE · bin=BIN-HAZ-04 · record=QR-2026-0118'
                        : 'oil_contaminated=true · HAZMAT_QUARANTINE · bin=BIN-HAZ-04 · record=QR-2026-0118'
                      : isZh
                        ? 'serial_match=false · SN_MISMATCH_BLOCKED · dock_receipt=REJECTED'
                        : 'serial_match=false · SN_MISMATCH_BLOCKED · dock_receipt=REJECTED'}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="mobile-p11-sn-mismatch-btn"
                    disabled={mobileDockStatus === 'SN_MISMATCH_BLOCKED'}
                    onClick={async () => {
                      const res = await mobileApi.recordRmaDockScan(rmaNo, 'SN_MISMATCH_BLOCKED');
                      if (!res) {
                        showToast(isZh ? '码头扫码落库失败' : 'Failed to persist dock scan');
                        return;
                      }
                      setMobileDockStatus('SN_MISMATCH_BLOCKED');
                    }}
                    className="min-h-[40px] rounded-[7px] border border-rail bg-rail px-1.5 font-mono text-[9px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isZh ? '拦截 SN 不符' : 'Block SN Mismatch'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-p11-hazmat-btn"
                    disabled={mobileDockStatus === 'HAZMAT_QUARANTINE'}
                    onClick={async () => {
                      const res = await mobileApi.recordRmaDockScan(rmaNo, 'HAZMAT_QUARANTINE');
                      if (!res) {
                        showToast(isZh ? '危废隔离落库失败' : 'Failed to persist hazmat quarantine');
                        return;
                      }
                      setMobileDockStatus('HAZMAT_QUARANTINE');
                    }}
                    className="min-h-[40px] rounded-[7px] border border-amber-signal bg-amber-signal px-1.5 font-mono text-[9px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isZh ? '危废隔离' : 'Quarantine Hazmat'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-p11-dock-reset-btn"
                    disabled={mobileDockStatus === 'DOCK_SCAN_PENDING'}
                    onClick={async () => {
                      const res = await mobileApi.recordRmaDockScan(rmaNo, 'DOCK_SCAN_PENDING');
                      if (!res) {
                        showToast(isZh ? '重置扫码状态失败' : 'Failed to reset dock scan');
                        return;
                      }
                      setMobileDockStatus('DOCK_SCAN_PENDING');
                    }}
                    className="min-h-[40px] rounded-[7px] border border-hairline bg-canvas px-1.5 font-mono text-[9px] font-semibold text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isZh ? '重置扫码' : 'Reset Dock Scan'}
                  </button>
                </div>
                <p className="font-mono text-[9.5px] text-slate-muted">
                  NO PRICING · {isZh ? '仅显示序列号、件数、隔离仓与单据编号，不出现任何金额。' : 'serials, quantities, containment bin & document IDs only — zero monetary amounts.'}
                </p>
              </section>
            </div>
          ) : (
            <>
              {mobileRole === 'p6_sub' && (
                <div
                  className="mb-3 flex items-start gap-2 rounded-[10px] border border-amber-signal/45 bg-amber-tint/70 px-3 py-2 text-[11px] text-ink"
                  data-testid="subcontractor-scope-banner"
                >
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-signal" />
                  <span>
                    {isZh
                      ? '外协技师最小权限（is_subcontractor=true）：仅可见已派发给本人的 1 台设备（PH-G100-2024-88412 / WE-2026-0891），禁止浏览 经销商A 其他在管设备。'
                      : 'Subcontractor least-privilege (is_subcontractor=true): scoped strictly to 1 assigned WorkEffort (PH-G100-2024-88412); fleet browsing blocked.'}
                  </span>
                </div>
              )}
              {mobileRole === 'p6_sub' && (
                <section
                  className="mb-3 space-y-2.5 rounded-[10px] border border-hairline bg-paper p-3 text-[11px]"
                  data-testid="mobile-sub-job-lifecycle-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                        {isZh ? '外协单机工单生命周期' : 'Subcontractor Single-Job Lifecycle'}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] font-bold text-ink">
                        WE-2026-0891 · PH-G100-2024-88412
                      </div>
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        subJobStatus === 'SUBCONTRACTOR_HANDOVER_READY'
                          ? 'bg-moss-bg text-moss'
                          : subJobStatus === 'ON_SITE'
                            ? 'bg-amber-tint text-amber-signal'
                            : 'bg-well text-ink'
                      }`}
                      data-testid="mobile-sub-job-status"
                    >
                      {subJobStatus}
                    </span>
                  </div>
                  <div className="rounded-[6px] border border-amber-signal/35 bg-amber-tint/50 px-2.5 py-1.5 font-mono text-[9.5px] font-semibold text-ink">
                    {isZh ? '禁止中心仓领料 · 无价格权限' : 'NO MAIN WAREHOUSE DRAW · NO PRICING'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="mobile-sub-checkin-btn"
                      disabled={subJobStatus !== 'PRTYASGN_ACCEPTED'}
                      onClick={async () => {
                        if (isBrowserOnline()) {
                          const res = await mobileApi.recordFieldEvent({
                            eventType: 'SUBCONTRACTOR_STATUS',
                            assetSerial: 'BF-G100-2024-88412',
                            actorRole: 'p6_sub',
                            personaHeader: 'p6',
                            payloadJson: JSON.stringify({ subJobStatus: 'ON_SITE' }),
                          });
                          if (!res) {
                            showToast(isZh ? '外协签到落库失败' : 'Failed to record on-site check-in');
                            return;
                          }
                        }
                        setSubJobStatus('ON_SITE');
                      }}
                      className="min-h-[40px] rounded-[7px] border border-rail bg-rail px-2 font-mono text-[10px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {subJobStatus === 'PRTYASGN_ACCEPTED'
                        ? isZh ? '到场签到 (ON_SITE)' : 'Check In On-Site (ON_SITE)'
                        : isZh ? '已到场签到' : 'Checked In'}
                    </button>
                    <button
                      type="button"
                      data-testid="mobile-sub-handover-btn"
                      disabled={subJobStatus !== 'ON_SITE'}
                      onClick={async () => {
                        if (isBrowserOnline()) {
                          const res = await mobileApi.recordFieldEvent({
                            eventType: 'SUBCONTRACTOR_STATUS',
                            assetSerial: 'BF-G100-2024-88412',
                            actorRole: 'p6_sub',
                            personaHeader: 'p6',
                            payloadJson: JSON.stringify({ subJobStatus: 'SUBCONTRACTOR_HANDOVER_READY' }),
                          });
                          if (!res) {
                            showToast(isZh ? '完工移交落库失败' : 'Failed to record handover sign-off');
                            return;
                          }
                        }
                        setSubJobStatus('SUBCONTRACTOR_HANDOVER_READY');
                      }}
                      className="min-h-[40px] rounded-[7px] border border-moss bg-moss px-2 font-mono text-[10px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {subJobStatus === 'SUBCONTRACTOR_HANDOVER_READY'
                        ? isZh ? '移交签收完成' : 'Handover Signed'
                        : isZh ? '完工移交签收' : 'Handover Sign-Off'}
                    </button>
                  </div>
                  <p className="font-mono text-[9.5px] text-slate-muted">
                    {isZh
                      ? '状态流转：PRTYASGN_ACCEPTED → ON_SITE → SUBCONTRACTOR_HANDOVER_READY · 仅限单台设备，禁止领料与价格字段。'
                      : 'Lifecycle: PRTYASGN_ACCEPTED → ON_SITE → SUBCONTRACTOR_HANDOVER_READY · single unit only; warehouse draw & pricing fields blocked.'}
                  </p>
                </section>
              )}
          {tab === 'capture' && (
            <div className="space-y-3.5">
              {/* V6.0 Multi-Tenant Double-Blind Redaction & Product-Line GPS Toggle (NO PRICING) */}
              <section
                className="space-y-2 rounded-[12px] border border-amber-signal/35 bg-amber-tint/35 p-3"
                data-testid="mobile-v6-controls"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-signal">
                    {isZh ? 'V6.0 · 租户 BlueForce · 双盲代理隔离' : 'V6.0 · Tenant BlueForce · Double-Blind'}
                  </span>
                  <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-moss border border-moss/30">
                    {mobileProductLine === 'light_tower'
                      ? isZh ? 'GPS 小时表 ON' : 'GPS Hours ON'
                      : isZh ? '无电纯日历模式' : 'Non-Powered Calendar'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMobileProductLine((v) => (v === 'light_tower' ? 'tire' : 'light_tower'))
                    }
                    data-testid="mobile-v6-preset-toggle"
                    className="rounded-[8px] border border-hairline bg-paper px-2.5 py-2 text-left text-[11px] font-semibold text-ink active:scale-[0.99]"
                  >
                    <div className="font-mono text-[9.5px] text-slate-muted">
                      {isZh ? '品类装配' : 'Category Mode'}
                    </div>
                    <div className="mt-0.5 truncate">
                      {mobileProductLine === 'light_tower'
                        ? isZh ? '照明灯塔 · 含 GPS' : 'Light Tower · GPS'
                        : isZh ? '轮胎 · 无电免 GPS' : 'Tires · No GPS'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !photoRedactionEnabled;
                      if (isBrowserOnline()) {
                        const res = await mobileApi.redactMediaExif('DR-PHOTO-0891', next);
                        if (!res) {
                          showToast(isZh ? '照片脱敏状态同步失败' : 'Failed to sync photo redaction');
                          return;
                        }
                      }
                      setPhotoRedactionEnabled(next);
                    }}
                    data-testid="mobile-v6-redaction-toggle"
                    className={`rounded-[8px] border px-2.5 py-2 text-left text-[11px] font-semibold active:scale-[0.99] ${
                      photoRedactionEnabled
                        ? 'border-moss/40 bg-moss-bg/60 text-moss'
                        : 'border-hairline bg-paper text-slate-muted'
                    }`}
                  >
                    <div className="font-mono text-[9.5px]">
                      {isZh ? '代报原厂照片脱敏' : 'OEM Photo Redaction'}
                    </div>
                    <div className="mt-0.5 truncate">
                      {photoRedactionEnabled
                        ? isZh ? '已开启：打码 + 去 EXIF' : 'ON: Blur + Strip EXIF'
                        : isZh ? '已关闭（仅直营）' : 'OFF (Direct Mode)'}
                    </div>
                  </button>
                </div>
                {mobileProductLine === 'tire' && (
                  <div
                    className="rounded-[8px] border border-hairline bg-paper px-2.5 py-2 text-[11px] text-ink"
                    data-testid="mobile-v6-tire-banner"
                  >
                    <span className="font-mono text-[10px] font-semibold text-amber-signal">
                      {isZh ? '无电品类已生效 · requires_gps_hours = false' : 'Non-Powered Active · requires_gps_hours = false'}
                    </span>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-muted">
                      {isZh
                        ? '已隐藏发动机小时表与 GPS 定位校验；仅采集轮胎序列号 SN、安装日期与花纹深度，按纯日历质保规则核定。'
                        : 'Engine hour-meter and GPS telemetry hidden; capture Tire SN, install date, and tread depth for calendar-only warranty.'}
                    </p>
                  </div>
                )}
                {photoRedactionEnabled && (
                  <div
                    className="rounded-[8px] border border-moss/30 bg-paper px-2.5 py-1.5 font-mono text-[10px] text-moss"
                    data-testid="mobile-v6-redaction-strip"
                  >
                    {isZh
                      ? '外发原厂前自动高斯模糊客户 Logo/车牌并擦除 GPS EXIF · 仅透传 SN + 故障码'
                      : 'Auto-blurs customer logos/plates & strips GPS EXIF before OEM relay · SN + DTC only'}
                  </div>
                )}
              </section>

              {/* Asset Card */}
              <section className="space-y-3 rounded-[12px] border border-hairline bg-paper p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                      {isZh ? '设备识别 · FixedAsset' : 'Asset Identification · FixedAsset'}
                    </span>
                    <div className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-ink">
                      {asset.serial}
                    </div>
                    <p className="text-[13px] font-medium text-slate-muted">
                      {asset.model} · {isZh ? asset.descZh : asset.descEn}
                    </p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-hairline bg-well">
                    <QrCode className="h-5 w-5 text-ink" />
                  </div>
                </div>

                {/* V5.2 PartyFixedAssetAssignment + FacilityContactMech + GeoPoint + ProductCategory + ProductFeature + FacilityAssoc Strip (NO PRICING) */}
                <div className="space-y-1 rounded-[6px] border border-hairline bg-well/70 px-2.5 py-1.5 font-mono text-[10px] text-slate-muted">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-ink">
                    <span>FA_ASGN_ASSIGNED · {isZh ? '托管: Northern Rig Services' : 'Custodian: Northern Rig Services'}</span>
                    <span className="text-moss">RENTAL_HOUSE</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1 text-ink">
                      <MapPin className="h-3 w-3 text-amber-signal" />
                      {asset.facilityCode} · {asset.geoCoords}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Radio className="h-3 w-3 text-slate-muted" />
                      {isZh ? asset.dispatchRadioZh : asset.dispatchRadioEn}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-hairline/70 pt-1 text-[9.5px]">
                    <span className="text-ink">ProductCategory: {asset.productCategory}</span>
                    <span>FacilityAssoc: {asset.facilityAssoc}</span>
                  </div>
                  <div className="border-t border-hairline/70 pt-1 text-[9.5px] text-ink">
                    ProductFeature: {asset.productFeatures}
                  </div>
                </div>

                <div
                  className={`flex items-center gap-2 rounded-[6px] border px-3 py-2 font-mono text-[11px] font-semibold tabular-nums ${
                    asset.inWarranty
                      ? 'border-moss/25 bg-moss-bg text-moss'
                      : 'border-crimson/25 bg-crimson-bg text-crimson'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    {asset.inWarranty
                      ? isZh ? '在保' : 'IN WARRANTY'
                      : isZh ? '已过保' : 'OUT OF WARRANTY'}{' '}
                    · {asset.monthsUsed}/{asset.monthsMax} {isZh ? '月' : 'MOS'} ·{' '}
                    {asset.hoursUsed.toLocaleString()}/{asset.hoursMax.toLocaleString()} {isZh ? '小时' : 'HRS'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        isZh
                          ? `已扫码识别 ${asset.serial}`
                          : `QR Verified: ${asset.serial}`,
                      )
                    }
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] bg-rail px-3 text-xs font-semibold text-white active:scale-[0.98]"
                  >
                    <Camera className="h-4 w-4 text-orange-300" />
                    {isZh ? '扫描铭牌 QR' : 'Scan Nameplate'}
                  </button>
                  <button
                    type="button"
                    disabled={mobileRole === 'p6_sub'}
                    onClick={() =>
                      selectAssetByIndex((assetIdx + 1) % MOBILE_ASSETS.length)
                    }
                    className={`flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] border border-hairline bg-paper px-3 text-xs font-semibold text-ink ${
                      mobileRole === 'p6_sub' ? 'cursor-not-allowed opacity-45' : 'hover:bg-well active:scale-[0.98]'
                    }`}
                  >
                    <ArrowLeftRight className="h-4 w-4 text-slate-muted" />
                    {mobileRole === 'p6_sub' ? (isZh ? '仅 1 台派工' : '1 Assigned') : (isZh ? '切换设备' : 'Switch Asset')}
                  </button>
                </div>
              </section>

              {mobileProductLine !== 'tire' && (
                <>
              <button
                type="button"
                data-testid="mobile-p6-geofence-btn"
                onClick={async () => {
                  if (isOnline && isBrowserOnline()) {
                    const res = await mobileApi.recordFieldEvent({
                      eventType: 'GEOFENCE_OVERRIDE',
                      assetSerial: 'BF-G100-2024-88412',
                      actorRole: 'p6',
                      personaHeader: 'p6',
                      payloadJson: JSON.stringify({ distanceMeters: 420, overrideLogged: true }),
                    });
                    if (!res) {
                      showToast(isZh ? '围栏偏离事件同步失败' : 'Failed to sync geofence override');
                      return;
                    }
                  }
                  setGeofenceMismatch((v) => !v);
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
                  geofenceMismatch ? 'border-crimson/45 bg-crimson-bg' : 'border-amber-signal/40 bg-amber-tint/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    {isZh ? '模拟跨区井场 GPS 围栏偏离' : 'Simulate Out-of-Territory GPS Geofence'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    {geofenceMismatch
                      ? 'GPS_GEOFENCE_MISMATCH · requires_p1_override=true'
                      : 'fixed_asset_geo_points · 50 km authorized radius'}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    geofenceMismatch ? 'justify-end bg-crimson' : 'justify-start bg-zinc-400'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {geofenceMismatch && (
                <div
                  className="space-y-2 rounded-[10px] border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson"
                  data-testid="mobile-p6-geofence-alert"
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <TriangleAlert className="h-4 w-4 shrink-0" />
                    <span>
                      GPS_GEOFENCE_MISMATCH · {isZh ? '跨区井场围栏偏离' : 'Out-of-Territory Geofence'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1 rounded-[6px] border border-crimson/25 bg-paper/80 p-2 font-mono text-[10px] text-ink">
                    <div>current_gps: 56.7267°N, 111.3790°W (Fort McMurray)</div>
                    <div>registered_geo_point: 55.1707°N, 118.7947°W · Grande Prairie</div>
                    <div>
                      distance: 518 km &gt; 50 km {isZh ? '授权半径' : 'authorized radius'}
                    </div>
                    <div>agreement_geographical_appls: OUT_OF_FENCE</div>
                    <div>requires_p1_override = true</div>
                  </div>
                  <label className="block text-[11px] font-medium">
                    {isZh ? '跨区应急派工说明（必填）' : 'Cross-territory emergency dispatch justification (required)'}
                    <textarea
                      rows={2}
                      placeholder={isZh ? '说明紧急派工原因与客户授权…' : 'Describe emergency dispatch reason & customer authorization...'}
                      className="mt-1 w-full rounded-[6px] border border-crimson/30 bg-paper px-2.5 py-2 font-mono text-[11px] text-ink outline-none"
                    />
                  </label>
                  <p className="font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '移动端仅显示定位、围栏与授权状态，不出现任何金额' : 'mobile shows GPS, geofence & authorization only — zero monetary amounts'}
                  </p>
                </div>
              )}
                </>
              )}

              <button
                type="button"
                data-testid="mobile-p6-time-entries-btn"
                onClick={async () => {
                  if (isOnline && isBrowserOnline()) {
                    const res = await mobileApi.recordFieldEvent({
                      eventType: 'CLOCK_IN_OUT',
                      assetSerial: 'BF-G100-2024-88412',
                      actorRole: 'p6',
                      personaHeader: 'p6',
                      payloadJson: JSON.stringify({ laborHours: 2.5, travelHours: 0.75 }),
                    });
                    if (!res) {
                      showToast(isZh ? '实干工时同步失败' : 'Failed to sync labor time entry');
                      return;
                    }
                  }
                  setTimeEntriesLogged((v) => !v);
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
                  timeEntriesLogged ? 'border-moss/45 bg-moss-bg/60' : 'border-hairline bg-paper'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    {isZh ? '记录实干工时 (time_entries)' : 'Log Actual Labor (time_entries)'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    {timeEntriesLogged
                      ? isZh
                        ? 'Clock-In 08:15 → Clock-Out 10:33 · 实干 2.3 HRS'
                        : 'Clock-In 08:15 → Clock-Out 10:33 · ACTUAL 2.3 HRS'
                      : 'time_entries × standard_repair_times · 2.3 HRS'}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    timeEntriesLogged ? 'justify-end bg-moss' : 'justify-start bg-zinc-400'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {timeEntriesLogged && (
                <div
                  className="space-y-2 rounded-[10px] border border-moss/40 bg-moss-bg/45 p-3 text-xs text-ink"
                  data-testid="mobile-p6-time-entries-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-moss">
                      time_entries × standard_repair_times
                    </span>
                    <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] font-semibold text-moss">
                      FIELD_REPAIR · {asset.workEffortId}
                    </span>
                  </div>
                  <div className="rounded-[6px] border border-moss/25 bg-paper px-2.5 py-2 font-mono text-[11px] font-semibold text-ink">
                    Clock-In 08:15 → Clock-Out 10:33 · {isZh ? '实干 2.3 HRS' : 'ACTUAL 2.3 HRS'}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 font-mono text-[10px]">
                    <div className="rounded-[5px] border border-moss/25 bg-paper px-2.5 py-1.5 text-moss">
                      {isZh ? '标准 SRT: 1.5 HRS (AUTO)' : 'Standard SRT: 1.5 HRS (AUTO)'}
                    </div>
                    <div className="rounded-[5px] border border-amber-signal/35 bg-amber-tint/50 px-2.5 py-1.5 text-amber-signal">
                      {isZh
                        ? '极寒超额: +0.8 HRS (EX_COLD_WEATHER_EXTRACTION · 待附件核验)'
                        : 'Cold-Weather Excess: +0.8 HRS (EX_COLD_WEATHER_EXTRACTION · pending evidence review)'}
                    </div>
                  </div>
                  <p className="font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '移动端仅显示工时与 SRT 拆解，不出现任何金额' : 'mobile shows hours & SRT split only — zero monetary amounts'}
                  </p>
                </div>
              )}

              <button
                type="button"
                data-testid="mobile-p6-pm-mode-btn"
                onClick={async () => {
                  if (isOnline && isBrowserOnline()) {
                    const res = await mobileApi.recordFieldEvent({
                      eventType: 'PM_500H',
                      assetSerial: 'BF-G100-2024-88412',
                      actorRole: 'p6',
                      personaHeader: 'p6',
                      payloadJson: JSON.stringify({ intervalHours: 500, filtersReplaced: true }),
                    });
                    if (!res) {
                      showToast(isZh ? '500h 保养记录同步失败' : 'Failed to sync 500h PM record');
                      return;
                    }
                  }
                  setPm500hLogged((v) => !v);
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
                  pm500hLogged ? 'border-moss/45 bg-moss-bg/60' : 'border-hairline bg-paper'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <Wrench className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    {isZh ? '记录 500h 定期保养 (fixed_asset_maints)' : 'Log 500h Preventive Maintenance (fixed_asset_maints)'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    {pm500hLogged
                      ? 'PREVENTIVE_500H · 1,502.0 HRS · LOT-FLT-2026-09'
                      : 'fixed_asset_maints · PREVENTIVE_500H'}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    pm500hLogged ? 'justify-end bg-moss' : 'justify-start bg-zinc-400'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {pm500hLogged && (
                <div
                  className="space-y-2 rounded-[10px] border border-moss/40 bg-moss-bg/45 p-3 text-xs text-ink"
                  data-testid="mobile-p6-pm-500h-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-moss">
                      fixed_asset_maints · PREVENTIVE_500H
                    </span>
                    <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] font-semibold text-moss">
                      PM_500H_COMPLIANT
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                    <div className="rounded-[5px] border border-moss/25 bg-paper px-2.5 py-1.5 text-ink">
                      {isZh ? '表盘读数' : 'Meter Reading'}: 1,502.0 HRS
                    </div>
                    <div className="rounded-[5px] border border-moss/25 bg-paper px-2.5 py-1.5 text-ink">
                      {isZh ? '滤芯批次' : 'Filter Lot'}: LOT-FLT-2026-09
                    </div>
                  </div>
                  <div className="rounded-[5px] border border-moss/25 bg-paper px-2.5 py-1.5 text-[11px] font-medium text-moss">
                    {isZh
                      ? '离线上报后自动点亮 CHK-04 质保保养合规已满足 (PM_500H_COMPLIANT)'
                      : 'Offline upload auto-lights CHK-04 warranty PM compliance satisfied (PM_500H_COMPLIANT)'}
                  </div>
                  <p className="font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '移动端仅显示保养读数与批次，不出现任何金额' : 'mobile shows PM reading & lot only — zero monetary amounts'}
                  </p>
                </div>
              )}

              {mobileProductLine !== 'tire' && (
                <>
              <button
                type="button"
                data-testid="mobile-p6-meter-replaced-btn"
                onClick={async () => {
                  if (isOnline && isBrowserOnline()) {
                    const res = await mobileApi.recordFieldEvent({
                      eventType: 'METER_REPLACED',
                      assetSerial: 'BF-G100-2024-88412',
                      actorRole: 'p6',
                      personaHeader: 'p6',
                      payloadJson: JSON.stringify({ oldMeterHours: 1842, newMeterHours: 0 }),
                    });
                    if (!res) {
                      showToast(isZh ? '换表结转记录同步失败' : 'Failed to sync meter replacement');
                      return;
                    }
                  }
                  setMeterReplacedOpen((v) => !v);
                }}
                className={`flex w-full items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
                  meterReplacedOpen ? 'border-sky-400/50 bg-sky-50' : 'border-hairline bg-paper'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <RefreshCw className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                    {isZh ? '记录小时表更换结转 (METER_REPLACED)' : 'Log Meter Replacement Carry-Over (METER_REPLACED)'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    {meterReplacedOpen
                      ? '1,420.0 + 380.0 = 1,800.0 HRS'
                      : "fixed_asset_meters · event_type='METER_REPLACED'"}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    meterReplacedOpen ? 'justify-end bg-sky-600' : 'justify-start bg-zinc-400'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {meterReplacedOpen && (
                <div
                  className="space-y-2 rounded-[10px] border border-sky-400/45 bg-sky-50 p-3 text-xs text-ink"
                  data-testid="mobile-p6-meter-replaced-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                      fixed_asset_meters (event_type=&apos;METER_REPLACED&apos;)
                    </span>
                    <span className="rounded bg-moss-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-moss">
                      NO_ROLLBACK_FALSE_POSITIVE
                    </span>
                  </div>
                  <div className="rounded-[6px] border border-sky-400/30 bg-paper px-2.5 py-2 font-mono text-[11px] font-semibold text-ink">
                    {isZh
                      ? '旧表终值 1,420.0 HRS + 新表读数 380.0 HRS = 真实累计 1,800.0 HRS'
                      : 'Old meter final 1,420.0 HRS + new meter reading 380.0 HRS = true cumulative 1,800.0 HRS'}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 font-mono text-[10px]">
                    <div className="rounded-[5px] border border-amber-signal/35 bg-amber-tint/50 px-2.5 py-1.5 text-amber-signal">
                      old_gauge_photo = REQUIRED
                    </div>
                    <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">
                      NO_ROLLBACK_FALSE_POSITIVE · {isZh ? '避免误触 METER_ROLLBACK_BLOCKED' : 'avoids false METER_ROLLBACK_BLOCKED'}
                    </div>
                  </div>
                  <p className="font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '移动端仅显示表计读数与结转计算，不出现任何金额' : 'mobile shows meter readings & carry-over math only — zero monetary amounts'}
                  </p>
                </div>
              )}
                </>
              )}

              <button
                type="button"
                data-testid="mobile-p6-truck-stock-btn"
                onClick={() => setTruckStockBlocked((v) => !v)}
                className={`flex w-full items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors ${
                  truckStockBlocked ? 'border-crimson/45 bg-crimson-bg' : 'border-hairline bg-paper'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <Package className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    {isZh ? '模拟服务车缺货拦截 (item_issuances · ATP=0)' : 'Simulate Truck Out-of-Stock (item_issuances · ATP=0)'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    {truckStockBlocked
                      ? 'FAC-PH-TRK04 · ST-4420-12V · QOH=0 / ATP=0'
                      : 'item_issuances · FAC-PH-TRK04 · ST-4420-12V'}
                  </div>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    truckStockBlocked ? 'justify-end bg-crimson' : 'justify-start bg-zinc-400'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {truckStockBlocked && (
                <div
                  className="space-y-2 rounded-[10px] border border-crimson/40 bg-crimson-bg p-3 text-xs text-crimson"
                  data-testid="mobile-p6-truck-stock-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-crimson px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      INSUFFICIENT_TRUCK_STOCK_BLOCKED
                    </span>
                    <span className="font-mono text-[10px] text-crimson">ATP=0</span>
                  </div>
                  <div className="rounded-[6px] border border-crimson/25 bg-paper px-2.5 py-2 font-mono text-[10px] text-ink">
                    item_issuances: FAC-PH-TRK04 · ST-4420-12V · QOH=0 / ATP=0
                    {isZh ? '（禁止负库存出库）' : ' (negative stock issue blocked)'}
                  </div>
                  <button
                    type="button"
                    data-testid="mobile-p6-van-transfer-btn"
                    onClick={async () => {
                      if (isOnline && isBrowserOnline()) {
                        const res = await mobileApi.requestVanTransfer({
                          fromFacilityId: 'FAC-PH-TRK02',
                          toFacilityId: 'FAC-PH-TRK04',
                          productId: 'ST-4420-12V',
                          quantity: 1,
                        });
                        if (!res) {
                          showToast(isZh ? '车对车调拨提交失败' : 'Failed to submit emergency van transfer');
                          return;
                        }
                        if (typeof res.transferId === 'string' && res.transferId.trim()) {
                          setTransferDocNo(res.transferId.trim());
                        }
                      }
                      setTransferRequested(true);
                    }}
                    className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[8px] text-xs font-semibold ${
                      transferRequested ? 'bg-moss text-white' : 'bg-rail text-white'
                    }`}
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    {isZh ? '一键发起车对车紧急调拨 (TRK02 → TRK04)' : '1-Tap Emergency Van Transfer (TRK02 → TRK04)'}
                  </button>
                  {transferRequested && (
                    <div
                      className="rounded-[6px] border border-moss/35 bg-moss-bg/60 px-2.5 py-2 font-mono text-[10px] text-moss"
                      data-testid="mobile-p6-van-transfer-result"
                    >
                      {transferDocNo
                        ? `${transferDocNo} (FAC-PH-TRK02 18 km → FAC-PH-TRK04 · IXF_COMPLETE)`
                        : 'XFER-EMG-2026-0915 (FAC-PH-TRK02 18 km · ATP=2 → FAC-PH-TRK04 · QUEUED_OFFLINE)'}
                    </div>
                  )}
                  <p className="font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '移动端仅显示库存可用量、调拨状态与单据编号，不出现任何金额' : 'mobile shows stock ATP, transfer status & document IDs only — zero monetary amounts'}
                  </p>
                </div>
              )}

              {/* Third-Person Party Attribution: Zero-Login External Contractor Proxy (performed_by_party_id != recorded_by_user_login_id) */}
              <section
                data-testid="mobile-p6-proxy-card"
                className="space-y-2.5 rounded-[12px] border border-hairline bg-paper p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                    {isZh ? '现场执行主体归属（performed_by_party_id）' : 'Field Performer Attribution (performed_by_party_id)'}
                  </span>
                  <span
                    data-testid="mobile-p6-proxy-badge"
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                      p6ZeroLoginProxy
                        ? 'bg-amber-signal/15 text-amber-signal'
                        : 'bg-moss/15 text-moss'
                    }`}
                  >
                    {p6ZeroLoginProxy ? 'ZERO_LOGIN_CONTRACTOR' : 'SELF_TECH'}
                  </span>
                </div>
                <div className="rounded-[6px] border border-hairline bg-canvas px-2.5 py-2 font-mono text-[9.5px] text-ink">
                  {p6ZeroLoginProxy
                    ? 'performed_by_party_id=PARTY_EXT_ELEC_409 (zero user_login) · recorded_by_user_login_id=tech_a_07'
                    : 'performed_by_party_id=PARTY_TECH_A_07 · recorded_by_user_login_id=tech_a_07 (direct)'}
                </div>
                <button
                  type="button"
                  data-testid="mobile-p6-proxy-toggle-btn"
                  onClick={() => setP6ZeroLoginProxy((v) => !v)}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-[8px] border border-hairline bg-canvas px-3 font-mono text-[10px] font-semibold text-ink transition-colors"
                >
                  {p6ZeroLoginProxy
                    ? isZh
                      ? '切回：本人直录（SELF_TECH）'
                      : 'Switch: Self Direct Entry (SELF_TECH)'
                    : isZh
                      ? '切换：无账号外协技师代录（ZERO_LOGIN_CONTRACTOR）'
                      : 'Switch: Zero-Login Contractor Proxy'}
                </button>
                <p className="font-mono text-[9.5px] text-slate-muted">
                  NO PRICING · {isZh ? '解耦物理维修人与系统录入人，全程零价格展示。' : 'separates physical performer from system operator — strict NO PRICING.'}
                </p>
              </section>

              {/* Hour Meter & Photos (Light Tower) vs Tire DOT & Tread Depth (Non-Powered Tire Mode) */}
              {mobileProductLine === 'tire' ? (
                <section
                  data-testid="mobile-v6-tire-capture-card"
                  className="space-y-3 rounded-[12px] border border-amber-signal/35 bg-paper p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                      {isZh ? '无电轮胎 DOT 码与花纹深度采集' : 'Tire DOT Serial & Tread Depth Capture'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-amber-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-signal">
                      NO GPS · CALENDAR ONLY
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-[8px] border border-hairline bg-well p-2.5 text-[11px]">
                    <div>
                      <div className="font-mono text-[9px] uppercase text-slate-muted">DOT SN</div>
                      <div className="font-mono font-semibold text-ink">DOT-BF-24R-2026-0814</div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] uppercase text-slate-muted">
                        {isZh ? '装车日期 / 质保时钟' : 'Install Date / Clock'}
                      </div>
                      <div className="font-mono font-semibold text-ink">
                        {isZh ? '2026-03-15 · 9.5/24 月' : '2026-03-15 · 9.5/24 MOS'}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-ink">
                        {isZh ? '剩余花纹深度实测（mm）' : 'Measured Tread Depth (mm)'}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-moss">
                        {tireTreadMm >= 12
                          ? isZh ? '在保 · 允许异常鼓包理赔' : 'IN-POLICY · BULGE ELIGIBLE'
                          : isZh ? '接近磨损极限 · 需质保复核' : 'NEAR WEAR LIMIT · REVIEW'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([18, 12, 6] as const).map((mm) => (
                        <button
                          key={mm}
                          type="button"
                          data-testid={`mobile-tire-tread-${mm}mm`}
                          onClick={() => setTireTreadMm(mm)}
                          className={`rounded-[8px] border py-2 font-mono text-xs font-semibold transition-colors ${
                            tireTreadMm === mm
                              ? 'border-amber-signal bg-amber-tint text-amber-signal'
                              : 'border-hairline bg-canvas text-slate-muted'
                          }`}
                        >
                          {mm} mm
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-[10px] text-slate-muted">
                    NO PRICING · {isZh ? '无电品类已自动隐藏 GPS 围栏与工时表项' : 'GPS geofence & hour-meter controls hidden for non-powered Tire mode'}
                  </div>
                </section>
              ) : (
                <section className="space-y-3 rounded-[12px] border border-hairline bg-paper p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    {isZh ? '工时表与现场证据' : 'Hour Meter & Evidence'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-moss-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-moss">
                    <CheckCircle2 className="h-3 w-3" /> OCR 99.4%
                  </span>
                </div>

                <div className="flex items-baseline justify-between rounded-[8px] border border-hairline bg-well px-3.5 py-2.5">
                  <span className="text-xs text-slate-muted">
                    {isZh ? '核验工时读数' : 'Verified Meter'}
                  </span>
                  <span className="font-mono text-[22px] font-bold tabular-nums text-ink">
                    {asset.hoursUsed.toLocaleString()}{' '}
                    <span className="text-xs font-medium text-slate-muted">HRS</span>
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { img: '/assets/evidence-serial-plate.jpg', label: isZh ? '1. 铭牌' : '1. Plate' },
                    { img: '/assets/evidence-hour-meter.jpg', label: isZh ? '2. 表盘' : '2. Meter' },
                    { img: '/assets/field-reddeer-pad.jpg', label: isZh ? '3. 井场' : '3. Pad' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="relative aspect-square overflow-hidden rounded-[8px] border border-hairline bg-well"
                    >
                      <img
                        src={item.img}
                        alt={item.label}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-rail/80 px-1 py-0.5 font-mono text-[9px] text-white">
                        {item.label}
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setExtraPhotos((n) => n + 1);
                      showToast(
                        isZh ? '已拍摄并离线暂存新照片' : 'Photo captured locally',
                      );
                    }}
                    className="flex aspect-square flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-zinc-400 bg-canvas text-slate-muted active:scale-[0.98]"
                  >
                    <Camera className="h-5 w-5" />
                    <span className="font-mono text-[10px] font-semibold">
                      +{extraPhotos > 0 ? extraPhotos : isZh ? '拍照' : 'Photo'}
                    </span>
                  </button>
                </div>
              </section>

              )}
              {/* Fault Component, Truck ItemIssuance & Voice Memo */}
              <section className="space-y-3 rounded-[12px] border border-hairline bg-paper p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    {isZh ? '故障部件与语音手记' : 'Fault Component & Memo'}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-amber-signal">
                    {asset.maturityLevel} ·{' '}
                    {asset.has3DModel
                      ? isZh ? '3D 热点' : '3D PINNED'
                      : asset.hasBom
                        ? isZh ? '2D BOM 列表' : 'BOM LIST'
                        : isZh ? '无BOM直报' : 'L0 DIRECT'}
                  </span>
                </div>

                {asset.hasBom ? (
                  <button
                    type="button"
                    onClick={() => setTab('twin')}
                    className="flex min-h-[50px] w-full items-center justify-between gap-2 rounded-[8px] border border-crimson/25 bg-crimson-bg px-3 py-2 text-left active:scale-[0.99]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-crimson" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-ink">
                          #{part.id} {maskMobileUpstream(isZh ? part.nameZh : part.nameEn)}
                        </div>
                        <div className="truncate font-mono text-[10px] text-crimson">
                          {part.code} · SRT {part.srtHours}h
                          {part.supplierSku ? ` · ${part.supplierSku}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-crimson">
                      {asset.has3DModel
                        ? isZh ? '3D 选件' : '3D'
                        : isZh ? 'BOM 列表' : 'BOM'}
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </button>
                ) : (
                  <div className="space-y-2 rounded-[8px] border border-amber-signal/35 bg-amber-tint/50 p-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-ink">
                        {isZh ? '整机/单品直报（无 3D / 无 BOM）' : 'Direct Product Claim (No 3D / No BOM)'}
                      </span>
                      <span className="font-mono text-[9px] font-semibold text-amber-signal">
                        UNCATALOGED
                      </span>
                    </div>
                    <input
                      type="text"
                      value={freeformPart}
                      onChange={(e) => setFreeformPart(e.target.value)}
                      placeholder={isZh ? '手填或拍发票识别配件料号（可留空整机报修）' : 'Manual / OCR part # (leave blank for whole unit)'}
                      className="w-full rounded-[6px] border border-hairline bg-paper px-2.5 py-2 font-mono text-xs text-ink outline-none focus:border-amber-signal"
                    />
                    <p className="font-mono text-[10px] text-slate-muted">
                      {isZh
                        ? '提交后按 fallback_policy 自动走双维在保校验并路由 P1 人工审核'
                        : 'Submits via fallback_policy (dual clocks pass; routes to P1 review)'}
                    </p>
                  </div>
                )}

                {/* V5.1 ItemIssuance + Lot + InventoryTransfer (Truck Stock Bin -> FixedAssetMaint, NO PRICING) */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={issueFromTruck}
                  onClick={() => setIssueFromTruck((v) => !v)}
                  className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-[8px] border border-hairline bg-well/60 px-3 py-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                      <Package className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                      <span className="truncate">
                        {isZh ? '工程车备件领用（ItemIssuance）' : 'Truck Stock Issue (ItemIssuance)'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-slate-muted">
                      {asset.truckBin} · LOT-2026-ST44 · XFER-RD-TRK04 · {isZh ? '数量 1（无价格）' : 'Qty 1 (No Pricing)'}
                    </p>
                  </div>
                  <span
                    className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      issueFromTruck ? 'justify-end bg-moss' : 'justify-start bg-zinc-400'
                    }`}
                  >
                    <span className="h-5 w-5 rounded-full bg-white" />
                  </span>
                </button>

                {/* V5.4 WorkEffort x PartyAssignment x GoodStandard x TimeEntry Field Labor Strip (NO PRICING) */}
                <div className="rounded-[8px] border border-hairline bg-canvas px-3 py-2 font-mono text-[10px] text-slate-muted">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">WorkEffort: {asset.workEffortId} · FIELD_REPAIR</span>
                    <span className="text-moss">PRTYASGN_ACCEPTED</span>
                  </div>
                  <div className="mt-0.5 truncate">
                    WEGS_PROD_NEEDED: {part.code} × 1 · STANDARD_LABOR {part.srtHours}h{coldFlag ? ' + COLD_WEATHER_EXTRACTION 0.6h' : ''} · Comeback 60d/200h · Appeal 15d · {isZh ? '无价格权限' : 'No Pricing'}
                  </div>
                </div>

                <div className="space-y-2 rounded-[8px] border border-hairline bg-well p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-6 items-center gap-1">
                      {[10, 18, 24, 14, 20, 12].map((h, i) => (
                        <span
                          key={i}
                          className={`w-1 rounded-full bg-amber-signal ${
                            recording ? 'wave-bar' : ''
                          }`}
                          style={{ height: `${h}px`, animationDelay: `${i * 0.1}s` }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRecording((r) => !r);
                        if (recording) {
                          setMemoCustom({
                            zh: '“-28°C 启动马达安装螺栓严重锈死，烤枪解冻拆卸额外耗时 0.6 小时。”',
                            en: '“-28°C starter mount bolt seized, torch thaw required ~0.6h extra.”',
                          });
                        }
                      }}
                      className={`flex min-h-[44px] items-center gap-2 rounded-[8px] px-3.5 text-xs font-semibold text-white active:scale-[0.98] ${
                        recording ? 'bg-crimson' : 'bg-amber-signal'
                      }`}
                    >
                      {recording ? (
                        <>
                          <MicOff className="h-4 w-4" />{' '}
                          {isZh ? '停止录音' : 'Stop'}
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4" />{' '}
                          {isZh ? '按住语音录入' : 'Voice Memo'}
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed text-ink">{memoText}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={coldFlag}
                  onClick={() => setColdFlag((v) => !v)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[8px] border border-hairline bg-canvas px-3.5 py-2 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-ink">
                    <Snowflake className="h-4 w-4 text-amber-signal" />
                    {isZh
                      ? '标记极寒腐蚀覆写申请（≤ -25°C）'
                      : 'Flag Cold-Weather Override (≤ -25°C)'}
                  </span>
                  <span
                    className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      coldFlag ? 'justify-end bg-amber-signal' : 'justify-start bg-zinc-400'
                    }`}
                  >
                    <span className="h-5 w-5 rounded-full bg-white" />
                  </span>
                </button>
              </section>

              {/* Inline Primary Save Button */}
              <button
                type="button"
                data-testid="mobile-save-draft-btn"
                onClick={handleSaveDraft}
                className="flex min-h-[52px] w-full flex-col items-center justify-center rounded-[10px] bg-rail px-4 py-2 text-white active:scale-[0.98]"
              >
                <span className="text-[13px] font-semibold">
                  {isZh
                    ? '保存至离线队列（联网自动同步）'
                    : 'Save to Offline Queue'}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {isZh
                    ? '离线写入 CustRequestStatus: DRAFT · 联网跃迁 SUBMITTED'
                    : 'Queues as CustRequestStatus: DRAFT · Auto-syncs on LTE / Wi-Fi'}
                </span>
              </button>
            </div>
          )}

          {tab === 'twin' && mobileProductLine === 'tire' && (
            <div className="space-y-3.5" data-testid="mobile-tire-3d-disabled-fallback">
              <section className="space-y-2.5 rounded-[12px] border border-amber-signal/40 bg-amber-tint/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-signal">
                    parts3dTwin=false · NO GPS · NO PRICING
                  </span>
                  <span className="rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
                    TIRE_MINIMAL
                  </span>
                </div>
                <h2 className="font-display text-base font-semibold text-ink">
                  {isZh ? '2D 轮胎结构与 DOT / 花纹核验模式' : '2D Tire Spec & DOT / Tread Inspection Mode'}
                </h2>
                <p className="text-xs leading-relaxed text-slate-muted">
                  {isZh
                    ? '当前产品线为「轮胎极简（无电）」，3D 备件数字孪生（parts3dTwin）与 GPS 遥测模块均已关闭。系统自动跳过 WebGL 3D 渲染以节省现场电量与离线缓存，请直接核验胎侧 DOT 周号、花纹残余深度与受损区域。'
                    : 'Current product line is Tire Minimal (non-powered) with parts3dTwin=false and gpsTelematics=false. WebGL 3D rendering is skipped to save battery/offline storage; verify DOT week code, tread depth, and damage zone directly.'}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="rounded-[8px] border border-hairline bg-paper p-2.5">
                    <div className="font-mono text-[10px] text-slate-muted">{isZh ? '序列号 / DOT' : 'Serial / DOT'}</div>
                    <div className="mt-0.5 font-mono font-semibold text-ink">DOT-BF26-3425</div>
                  </div>
                  <div className="rounded-[8px] border border-hairline bg-paper p-2.5">
                    <div className="font-mono text-[10px] text-slate-muted">{isZh ? '规格型号' : 'Tire Spec'}</div>
                    <div className="mt-0.5 font-mono font-semibold text-ink">11R22.5 · 16PR</div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab('capture')}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-rail text-xs font-semibold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    {isZh ? '返回 DOT / 花纹离线采集页' : 'Return to DOT / Tread Capture'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileProductLine('light_tower')}
                    data-testid="mobile-switch-light-tower-btn"
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[8px] border border-hairline bg-paper text-xs font-medium text-ink"
                  >
                    {isZh ? '切换回灯塔（含 3D 孪生与 GPS）' : 'Switch to Light Tower (3D + GPS)'}
                  </button>
                </div>
              </section>
            </div>
          )}

          {tab === 'twin' && mobileProductLine !== 'tire' && !asset.has3DModel && (
            <div className="space-y-3.5">
              <section className="space-y-2.5 rounded-[12px] border border-hairline bg-paper p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-signal">
                    {asset.maturityLevel} ·{' '}
                    {asset.hasBom
                      ? isZh ? '无 3D 降级：2D BOM 清单选件' : 'NO 3D FALLBACK · 2D BOM LIST'
                      : isZh ? 'L0 冷启动：无 3D / 无 BOM' : 'L0 COLD-START · NO 3D / NO BOM'}
                  </span>
                </div>
                <h2 className="font-display text-base font-semibold text-ink">
                  {asset.model} · {isZh ? asset.descZh : asset.descEn}
                </h2>
                <p className="text-xs leading-relaxed text-slate-muted">
                  {asset.hasBom
                    ? isZh
                      ? '该机型尚未上传 3D 剖面，系统自动切换为 ProductAssoc BOM 列表选件，在保与 SRT 核定不受任何影响。'
                      : 'No 3D cutaway uploaded for this Product; automatically switched to ProductAssoc BOM list picker.'
                    : isZh
                      ? '该 Product 既无 3D 也无 BOM 树；技师可直接在采集页以整机或自由录入/发票 OCR 料号提交离线草稿，全链路照常运转。'
                      : 'No 3D or BOM tree exists for this Product; submit directly in Capture via Whole-Unit or manual/OCR part entry.'}
                </p>
              </section>

              {asset.hasBom ? (
                <section className="space-y-2">
                  {activeBomParts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPartId(p.id);
                        setTab('capture');
                        showToast(
                          isZh ? `已从 BOM 列表选中 ${p.code}` : `Selected ${p.code} from BOM list`,
                        );
                      }}
                      className={`flex w-full items-center justify-between rounded-[10px] border p-3.5 text-left ${
                        p.id === partId
                          ? 'border-rail bg-paper shadow-sm'
                          : 'border-hairline bg-paper/80'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-ink">
                          {maskMobileUpstream(isZh ? p.nameZh : p.nameEn)}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                          {p.code} · {maskMobileUpstream(isZh ? p.ownerZh : p.owner)} · SRT {p.srtHours}h
                          {p.supplierSku ? ` · ${p.supplierSku}` : ''}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-muted" />
                    </button>
                  ))}
                </section>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('capture')}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] bg-rail text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {isZh ? '返回离线采集页直接报修' : 'Return to Capture for Direct Claim'}
                </button>
              )}
            </div>
          )}

          {tab === 'twin' && mobileProductLine !== 'tire' && asset.has3DModel && (
            <div className="space-y-3.5">
              {/* Native Three.js 3D Exploded Viewer (BF-4LTHB7P) or Static Cutaway (G100-T4F) */}
              {asset.hasLiveGlb ? (
                <MobileThreeTwinViewer
                  activeCallout={partId}
                  onSelectCallout={(c) => {
                    setPartId(c);
                    const picked = activeBomParts.find((p) => p.id === c);
                    if (picked) {
                      showToast(
                        isZh
                          ? `已点选 #${picked.id} ${picked.nameZh}`
                          : `Selected #${picked.id} ${picked.nameEn}`,
                      );
                    }
                  }}
                  isZh={isZh}
                />
              ) : (
                <section className="relative flex h-[310px] items-center justify-center overflow-hidden rounded-[12px] border border-hairline bg-viewport">
                  <img
                    src="/assets/hero-generator-twin.jpg"
                    alt="G100-T4F 3D Cutaway"
                    className="h-full w-full object-contain p-2 transition-transform duration-300"
                    style={{
                      transform: `scale(${exploded ? 1.12 : 1}) rotate(${
                        rotated ? 6 : 0
                      }deg)`,
                    }}
                  />
                  <span className="absolute left-2.5 top-2.5 rounded border border-hairline bg-paper/90 px-2 py-0.5 font-mono text-[10px] text-slate-muted">
                    ISO-CUTAWAY · CACHED V5.4
                  </span>

                  {CUTAWAY_PARTS.map((p) => {
                    const selected = p.id === partId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPartId(p.id)}
                        style={{ top: `${p.topPct}%`, left: `${p.leftPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                      >
                        {selected && p.isFault && (
                          <span className="pin-pulse-ring absolute -inset-1 rounded-full bg-crimson" />
                        )}
                        <span
                          className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-[11px] font-bold shadow ${
                            p.isFault
                              ? 'border-white bg-crimson text-white'
                              : p.isAmber
                                ? 'border-white bg-amber-signal text-white'
                                : selected
                                  ? 'border-amber-signal bg-rail text-white'
                                  : 'border-ink bg-paper text-ink'
                          }`}
                        >
                          {p.id}
                        </span>
                      </button>
                    );
                  })}

                  <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExploded((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] font-semibold ${
                        exploded
                          ? 'border-rail bg-rail text-white'
                          : 'border-hairline bg-paper/95 text-ink'
                      }`}
                    >
                      <Layers className="h-3 w-3" /> {isZh ? '放大' : 'Zoom'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotated((v) => !v)}
                      className="inline-flex items-center gap-1 rounded border border-hairline bg-paper/95 px-2 py-1 font-mono text-[10px] font-semibold text-ink"
                    >
                      <RotateCw className="h-3 w-3" /> {isZh ? '旋转' : 'Rotate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExploded(false);
                        setRotated(false);
                        setPartId('03');
                      }}
                      className="inline-flex items-center gap-1 rounded border border-hairline bg-paper/95 px-2 py-1 font-mono text-[10px] font-semibold text-ink"
                    >
                      <RotateCcw className="h-3 w-3" /> {isZh ? '重置' : 'Reset'}
                    </button>
                  </div>
                </section>
              )}

              {/* Selected Part Detail */}
              <section className="space-y-3 rounded-[12px] border border-hairline bg-paper p-4">
                <div
                  className="flex items-center justify-between rounded-[6px] border border-hairline bg-well/70 px-2.5 py-1 font-mono text-[10px] text-slate-muted"
                  data-testid="mobile-double-blind-badge"
                >
                  <span>{isZh ? '双盲隔离 · 唯一供货方 BlueForce' : 'AGENCY ISOLATION · SOLE SUPPLIER: BLUEFORCE'}</span>
                  <span className="font-semibold text-ink">NO PRICING</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-ink">
                      #{part.id} {maskMobileUpstream(isZh ? part.nameZh : part.nameEn)}
                    </h2>
                    <p className="font-mono text-[11px] text-slate-muted">
                      {part.code} · {maskMobileUpstream(isZh ? part.ownerZh : part.owner)}
                    </p>
                  </div>
                  {part.isFault && (
                    <span className="rounded bg-crimson-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-crimson">
                      {isZh ? '故障热点' : 'FAULT PIN'}
                    </span>
                  )}
                </div>

                {/* V5.1 SupplierProduct Non-Pricing Reference */}
                {part.supplierSku && (
                  <div className="flex items-center justify-between rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-[10px]">
                    <span className="text-slate-muted">
                      {isZh ? '供应商料号 (SupplierProduct)' : 'SupplierProduct SKU'}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {part.supplierSku}
                      {part.leadTimeDays
                        ? isZh
                          ? ` · 提前期 ${part.leadTimeDays}天`
                          : ` · Lead ${part.leadTimeDays}d`
                        : ''}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[8px] border border-hairline bg-well p-2.5">
                    <span className="font-mono text-[10px] text-slate-muted">
                      {isZh ? '双维在保' : 'Coverage'}
                    </span>
                    <div
                      className={`mt-1 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        asset.inWarranty ? 'bg-moss-bg text-moss' : 'bg-crimson-bg text-crimson'
                      }`}
                    >
                      {asset.inWarranty
                        ? isZh
                          ? `在保 (${asset.monthsUsed}/${asset.monthsMax}月)`
                          : `IN WARRANTY (${asset.monthsUsed}/${asset.monthsMax}m)`
                        : isZh
                          ? `过保 (${asset.monthsUsed}/${asset.monthsMax}月)`
                          : `EXPIRED (${asset.monthsUsed}/${asset.monthsMax}m)`}
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-hairline bg-well p-2.5">
                    <span className="font-mono text-[10px] text-slate-muted">
                      {isZh ? 'SRT 标准工时' : 'SRT Cap'}
                    </span>
                    <div className="mt-1 font-mono text-sm font-bold tabular-nums text-ink">
                      {part.srtHours} HRS
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-hairline pt-2.5 text-xs text-slate-muted">
                  <div className="flex items-center gap-1.5 text-ink">
                    <Package className="h-3.5 w-3.5 shrink-0 text-slate-muted" />
                    <span>
                      {isZh ? 'RMA 退件：' : 'RMA Core: '}
                      {part.rmaRequired
                        ? isZh
                          ? '必退 (RETURN_REQUESTED)'
                          : 'Required (RETURN_REQUESTED)'
                        : isZh
                          ? '免退'
                          : 'Not Required'}{' '}
                      · {maskMobileUpstream(isZh ? part.rmaNoteZh : part.rmaNoteEn)}
                    </span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <Snowflake className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    <span>{isZh ? part.coldNoteZh : part.coldNoteEn}</span>
                  </div>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {activeBomParts.map((p) => (
                    <button
                      key={p.id}
                      ref={(el) => {
                        chipRefs.current[p.id] = el;
                      }}
                      type="button"
                      onClick={() => setPartId(p.id)}
                      className={`shrink-0 rounded border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                        p.id === partId
                          ? 'border-rail bg-rail text-white'
                          : 'border-hairline bg-well text-ink'
                      }`}
                    >
                      #{p.id} {maskMobileUpstream(isZh ? p.nameZh : p.nameEn).slice(0, isZh ? 7 : 10)}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTab('capture');
                    showToast(
                      isZh
                        ? `已选中 #${part.id} ${maskMobileUpstream(part.nameZh)}`
                        : `Selected #${part.id} for claim`,
                    );
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] bg-rail text-xs font-semibold text-white active:scale-[0.98]"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {isZh
                    ? `选定该配件返回报修 (#${part.id})`
                    : `Select for Field Capture (#${part.id})`}
                </button>
              </section>
            </div>
          )}

          {tab === 'queue' && (
            <div className="space-y-4">
              {/* Connection Card */}
              <section className="rounded-[12px] border border-hairline bg-rail p-4 text-white">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isOnline ? 'bg-emerald-400' : 'bg-orange-400'
                      }`}
                    />
                    {networkMode === 'wifi'
                      ? isZh ? 'Wi-Fi 已连接' : 'Wi-Fi Connected'
                      : networkMode === 'lte'
                        ? isZh ? 'LTE 信号正常' : 'LTE Connected'
                        : isZh ? '信号极弱 / 离线' : 'Weak / Offline'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wifiOnly}
                    onClick={() => setWifiOnly((v) => !v)}
                    className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-300"
                  >
                    <span>{isZh ? '仅 Wi-Fi 上传' : 'Wi-Fi Only'}</span>
                    <span
                      className={`flex h-4 w-8 items-center rounded-full p-0.5 ${
                        wifiOnly ? 'justify-end bg-amber-signal' : 'justify-start bg-zinc-600'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full bg-white" />
                    </span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1 pt-3 font-mono text-[10px]">
                  {(['offline', 'lte', 'wifi'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={networkMode === mode}
                      onClick={() => setNetworkMode(mode)}
                      className={`min-h-[36px] rounded border px-1 font-semibold transition-colors ${
                        networkMode === mode
                          ? 'border-amber-signal bg-amber-signal text-white'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                      }`}
                    >
                      {mode === 'offline'
                        ? isZh ? '离线' : 'Offline'
                        : mode === 'lte'
                          ? 'LTE'
                          : 'Wi-Fi'}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-[1.7fr_1fr_0.85fr] gap-2 pt-3 font-mono text-[11px]">
                  <div>
                    {pendingCount === 0 ? (
                      <span
                        data-testid="queue-zero-synced-badge"
                        className="whitespace-nowrap font-semibold text-emerald-300"
                      >
                        {isZh ? '0 待同步 · 全部已同步' : '0 Pending · All Synced'}
                      </span>
                    ) : (
                      <span className="font-semibold text-orange-400">
                        {pendingCount} {isZh ? '待同步' : 'Pending'}
                      </span>
                    )}
                  </div>
                  <div className="border-x border-zinc-800 text-center text-zinc-200 tabular-nums">
                    {pendingSizeMb.toFixed(1)} MB
                  </div>
                  <div className="text-right text-zinc-400">06:15 AM</div>
                </div>
              </section>

              {/* Queue List */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-semibold text-slate-muted">
                      {isZh ? '待上传离线草稿队列' : 'Pending Upload Queue'}
                    </h2>
                    <span
                      data-testid="conflict-count-badge"
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        conflictCount > 0
                          ? 'bg-crimson-bg text-crimson'
                          : 'bg-moss-bg text-moss'
                      }`}
                    >
                      {isZh ? `冲突 ${conflictCount}` : `Conflicts ${conflictCount}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncAll}
                    className="inline-flex items-center gap-1 rounded border border-hairline bg-paper px-2.5 py-1 font-mono text-[10px] font-semibold text-ink hover:bg-well"
                  >
                    <RefreshCw className="h-3 w-3 text-amber-signal" />
                    {isZh ? '立即重试全部' : 'Retry All'}
                  </button>
                </div>

                {visibleQueue.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-[10px] border border-hairline border-l-4 bg-paper p-3.5 ${
                      item.status === 'conflict'
                        ? 'border-l-crimson'
                        : item.status === 'waiting'
                          ? 'border-l-amber-signal'
                          : item.status === 'synced'
                            ? 'border-l-moss'
                            : 'border-l-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-ink">
                        {item.id} · {item.assetSerial}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                          item.status === 'synced' && item.custRequestStatus === 'SUBMITTED'
                            ? 'bg-moss-bg text-moss'
                            : 'bg-well text-slate-muted'
                        }`}
                      >
                        {item.custRequestStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-ink">
                      {isZh ? item.summaryZh : item.summaryEn}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-muted">
                        {isZh ? item.detailZh : item.detailEn} · {item.sizeLabel} · {item.createdAt}
                      </span>
                      {item.status === 'conflict' ? (
                        <button
                          type="button"
                          data-testid={`queue-resolve-${item.id}`}
                          onClick={() => {
                            setConflictChoice(null);
                            setConflictItem(item);
                          }}
                          className="shrink-0 rounded-[6px] border border-crimson bg-crimson-bg px-2.5 py-1 text-[11px] font-semibold text-crimson"
                        >
                          {isZh ? '裁决小时表冲突' : 'Resolve Conflict'}
                        </button>
                      ) : item.status === 'synced' ? (
                        <span
                          data-testid={`queue-status-${item.id}`}
                          className="shrink-0 rounded bg-moss-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-moss"
                        >
                          {item.summaryZh.includes('已裁决') || item.summaryEn.includes('Adjudicated')
                            ? isZh ? '已裁决同步' : 'ADJUDICATED · SYNCED'
                            : isZh ? '已同步' : 'SYNCED'}
                        </span>
                      ) : item.status === 'waiting' ? (
                        <span
                          data-testid={`queue-status-${item.id}`}
                          className="shrink-0 rounded bg-amber-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-signal"
                        >
                          {isZh ? '等待信号' : 'WAITING'}
                        </span>
                      ) : (
                        <span
                          data-testid={`queue-status-${item.id}`}
                          className="shrink-0 rounded bg-well px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-muted"
                        >
                          {isZh ? '就绪待传' : 'READY'}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </section>

              {/* Round 28: Offline Sync 412 STALE_ROW_VERSION Optimistic-Lock Conflict */}
              {mobileRole === 'p6_inhouse' && (
                <section
                  className="space-y-2.5 rounded-[12px] border border-amber-signal/45 bg-paper p-4"
                  data-testid="mobile-p6-stale-version-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                        {isZh ? '离线同步冲突 · 乐观锁' : 'Offline Sync Conflict · Optimistic Lock'}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] font-bold text-ink">
                        WE-2026-0891 · work_efforts · HTTP 412 STALE_ROW_VERSION
                      </div>
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        staleVersionStatus === 'REBASED_SYNCED'
                          ? 'bg-moss-bg text-moss'
                          : 'bg-crimson-bg text-crimson'
                      }`}
                      data-testid="mobile-p6-stale-status"
                    >
                      {staleVersionStatus === 'REBASED_SYNCED' ? 'REBASED_SYNCED (v5)' : staleVersionStatus}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 font-mono text-[10px] sm:grid-cols-2">
                    <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-crimson">
                      expectedVersion: v3 (If-Match) ≠ server row_version: v4
                    </div>
                    <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-ink">
                      local_change = field_notes + parts_used · conflict_type = STALE_ROW_VERSION
                    </div>
                  </div>
                  <div
                    className={`rounded-[6px] border px-2.5 py-2 font-mono text-[10px] ${
                      staleVersionStatus === 'REBASED_SYNCED'
                        ? 'border-moss/35 bg-moss-bg/50 text-moss'
                        : 'border-crimson/35 bg-crimson-bg/45 text-crimson'
                    }`}
                  >
                    {staleVersionStatus === 'REBASED_SYNCED'
                      ? isZh
                        ? 'REBASED_SYNCED (v5) · 已拉取服务端基线 v4，合并本地现场备注，并按 If-Match: v4 重试成功；已追加同步审计。'
                        : 'REBASED_SYNCED (v5) · pulled server baseline v4, merged local field notes, retried with If-Match: v4; append-only sync audit recorded.'
                      : isZh
                        ? 'HTTP 412 STALE_ROW_VERSION：本地草稿基于 v3，服务端 row_version 已升至 v4；同步被阻断，需拉取基线并重基重试。'
                        : 'HTTP 412 STALE_ROW_VERSION: local draft based on v3 while server row_version advanced to v4; sync blocked until baseline rebase.'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="mobile-p6-rebase-btn"
                      disabled={staleVersionStatus === 'REBASED_SYNCED'}
                      onClick={async () => {
                        if (isOnline && isBrowserOnline()) {
                          const res = await mobileApi.rebaseQueue412('OF-2026-021', 3);
                          if (!res) {
                            showToast(isZh ? '412 重基重试失败，请检查后端状态' : '412 rebase retry failed');
                            return;
                          }
                        }
                        setStaleVersionStatus('REBASED_SYNCED');
                      }}
                      className="min-h-[40px] rounded-[7px] border border-rail bg-rail px-2 font-mono text-[9.5px] font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isZh ? '拉取 v4 并重基重试' : 'Rebase & Retry (If-Match: v4)'}
                    </button>
                    <button
                      type="button"
                      data-testid="mobile-p6-stale-reset-btn"
                      disabled={staleVersionStatus === 'STALE_CONFLICT_412'}
                      onClick={() => setStaleVersionStatus('STALE_CONFLICT_412')}
                      className="min-h-[40px] rounded-[7px] border border-hairline bg-canvas px-2 font-mono text-[9.5px] font-semibold text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {isZh ? '重置 412 冲突' : 'Reset 412 Conflict'}
                    </button>
                  </div>
                  <p className="font-mono text-[9.5px] text-slate-muted">
                    NO PRICING · {isZh ? '仅显示工单版本号、字段合并与同步状态，不出现任何金额。' : 'work-order versions, field merge & sync state only — zero monetary amounts.'}
                  </p>
                </section>
              )}

              {/* Offline Packs */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-slate-muted">
                    {isZh ? '本地预缓存离线参考包' : 'Cached Offline Reference Packs'}
                  </h2>
                  <span className="font-mono text-[10px] text-slate-muted">
                    {isZh ? '零信号就绪' : 'Zero-Signal Ready'}
                  </span>
                </div>
                <div className="divide-y divide-hairline rounded-[12px] border border-hairline bg-paper">
                  {OFFLINE_PACKS.map((pk) => (
                    <div
                      key={pk.id}
                      className="flex items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-ink">
                          {isZh ? pk.titleZh : pk.titleEn}
                        </div>
                        <div className="font-mono text-[10px] text-slate-muted">
                          {pk.meta}
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-moss-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-moss">
                        {isZh ? '已缓存' : 'CACHED'}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      isZh
                        ? '已校验全部管辖区域离线包为最新 (V5.4)'
                        : 'All territory packs up to date (V5.4)',
                    )
                  }
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] bg-rail text-xs font-semibold text-white"
                >
                  <Download className="h-4 w-4 text-orange-300" />
                  {isZh
                    ? '更新全部管辖区域离线包'
                    : 'Download Territory Offline Packs'}
                </button>
              </section>
            </div>
          )}

          {tab === 'assets' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-[8px] border border-hairline bg-paper px-3 py-2">
                <Search className="h-4 w-4 text-slate-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isZh ? '搜索序列号、型号、井场或设施编码…' : 'Search serial, model, site, facility...'
                  }
                  className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-slate-muted"
                />
                {searchQuery.trim() !== '' && (
                  <button
                    type="button"
                    aria-label={isZh ? '清除搜索条件' : 'Clear Search'}
                    onClick={() => setSearchQuery('')}
                    className="shrink-0 rounded-[4px] border border-hairline bg-well px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-muted hover:text-ink"
                  >
                    {isZh ? '清除' : 'Clear'}
                  </button>
                )}
              </div>
              {filteredAssets.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-hairline bg-paper px-4 py-8 text-center">
                  <Search className="h-6 w-6 text-slate-muted" />
                  <p className="mt-2 text-xs font-semibold text-ink">
                    {isZh ? '未找到匹配的离线设备' : 'No matching cached assets'}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-muted">
                    {isZh ? `搜索词：“${searchQuery}”` : `Query: "${searchQuery}"`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="mt-3 rounded-[6px] border border-hairline bg-well px-3 py-1.5 font-mono text-[10px] font-semibold text-ink hover:bg-canvas"
                  >
                    {isZh ? '清除搜索条件' : 'Clear Search'}
                  </button>
                </div>
              ) : (
                filteredAssets.map((a, idx) => (
                  <button
                    key={a.serial}
                    type="button"
                    onClick={() => {
                      selectAssetByIndex(MOBILE_ASSETS.findIndex((x) => x.serial === a.serial));
                      setTab('capture');
                      showToast(
                        isZh ? `已切换至 ${a.serial}` : `Switched to ${a.serial}`,
                      );
                    }}
                    className="w-full rounded-[12px] border border-hairline bg-paper p-4 text-left transition-colors hover:bg-well/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-ink">
                          {a.serial}
                        </span>
                        <span className="rounded bg-well px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-muted">
                          {a.maturityLevel}
                        </span>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          a.inWarranty
                            ? 'bg-moss-bg text-moss'
                            : 'bg-crimson-bg text-crimson'
                        }`}
                      >
                        {a.inWarranty
                          ? isZh ? '在保' : 'IN WARRANTY'
                          : isZh ? '过保' : 'EXPIRED'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-ink">
                      {a.model} · {isZh ? a.descZh : a.descEn}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-muted">
                      {a.facilityCode} · {isZh ? a.siteZh : a.site} · {a.tempC}°C
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-muted">
                      {maskMobileUpstream(a.engineOem)} · {isZh ? a.dispatchRadioZh : a.dispatchRadioEn}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between border-t border-hairline pt-2 font-mono text-[10px] text-slate-muted tabular-nums">
                      <span>
                        {a.monthsUsed}/{a.monthsMax} {isZh ? '月' : 'MOS'} · {a.hoursUsed.toLocaleString()}/{a.hoursMax.toLocaleString()} {isZh ? '小时' : 'HRS'}
                      </span>
                      <span className="font-semibold text-amber-signal">
                        #{idx + 1} {isZh ? '去报修 →' : 'Capture →'}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
            </>
          )}
        </main>

        {/* Conflict Resolution Modal */}
        {conflictItem && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isZh ? '裁决小时表读数冲突' : 'Adjudicate Hour Meter Conflict'}
            className="absolute inset-0 z-50 flex items-end bg-rail/70 p-3 sm:items-center"
            onClick={() => {
              setConflictItem(null);
              setConflictChoice(null);
            }}
          >
            <div
              className="w-full rounded-[14px] border border-hairline bg-paper p-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 text-crimson">
                <TriangleAlert className="h-5 w-5" />
                <h3 className="font-display text-base font-semibold">
                  {isZh ? '裁决小时表读数冲突 · 409 Conflict' : 'Adjudicate Hour Meter Conflict · 409'}
                </h3>
              </div>
              <p className="mt-1.5 font-mono text-[11px] text-slate-muted">
                {conflictItem.assetSerial} ({conflictItem.id}) · HTTP 409 CONFLICT
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-muted">
                {isZh
                  ? '离线同步检测到小时表读数冲突：本地 OCR 2,104h vs 云端系统历史 2,118h。请选择裁决口径并确认同步。'
                  : 'Offline sync detected an hour meter delta: local OCR 2,104h vs cloud historical 2,118h. Choose a resolution and confirm.'}
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  data-testid="conflict-choice-new"
                  aria-pressed={conflictChoice === 'adopt_new'}
                  onClick={() => setConflictChoice('adopt_new')}
                  className={`rounded-[8px] border p-3 text-left transition-colors ${
                    conflictChoice === 'adopt_new'
                      ? 'border-amber-signal bg-amber-tint/60'
                      : 'border-hairline bg-canvas hover:border-amber-signal'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-ink">
                      {isZh ? '采纳新读数并附小时表照片凭证' : 'Adopt New Reading + Hour Meter Photo'}
                    </span>
                    <span className="font-mono text-lg font-bold text-ink">
                      {(conflictItem.localHours ?? 2104).toLocaleString('en-US')} HRS
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-muted">
                    {isZh
                      ? '本地 OCR 新读数 · 自动附 HOUR_METER_PHOTO 凭证并提交复核'
                      : 'Local OCR reading · attach HOUR_METER_PHOTO evidence for review'}
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="conflict-choice-history"
                  aria-pressed={conflictChoice === 'keep_history'}
                  onClick={() => setConflictChoice('keep_history')}
                  className={`rounded-[8px] border p-3 text-left transition-colors ${
                    conflictChoice === 'keep_history'
                      ? 'border-amber-signal bg-amber-tint/60'
                      : 'border-hairline bg-canvas hover:border-amber-signal'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-ink">
                      {isZh ? '保留系统历史读数' : 'Keep System Historical Reading'}
                    </span>
                    <span className="font-mono text-lg font-bold text-ink">
                      {(conflictItem.serverHours ?? 2118).toLocaleString('en-US')} HRS
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-muted">
                    {isZh
                      ? '云端资产历史小时表读数 · 不覆盖既有计时基线'
                      : 'Cloud asset historical hour meter · keep existing baseline'}
                  </div>
                </button>
              </div>
              <button
                type="button"
                data-testid="conflict-confirm-btn"
                disabled={!conflictChoice}
                onClick={() => {
                  if (conflictChoice) handleResolveConflict(conflictChoice);
                }}
                className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[8px] bg-rail text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                {canSyncNow
                  ? isZh ? '确认裁决并同步（SUBMITTED）' : 'Confirm & Sync (SUBMITTED)'
                  : isZh ? '确认裁决并暂存待传（DRAFT）' : 'Confirm & Queue Locally (DRAFT)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConflictItem(null);
                  setConflictChoice(null);
                }}
                className="mt-2 w-full rounded-[8px] border border-hairline py-2 text-xs font-medium text-slate-muted"
              >
                {isZh ? '稍后处理' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none absolute bottom-20 left-1/2 z-40 w-[90%] -translate-x-1/2 rounded-[8px] bg-rail px-3 py-2 text-center font-mono text-[11px] font-medium text-white shadow-lg">
            {toast}
          </div>
        )}

        {/* Bottom 4-Tab Navigation (P6 Staff / Subcontractor) */}
        {(mobileRole === 'p6_inhouse' || mobileRole === 'p6_sub') && (
        <nav className="sticky bottom-0 z-30 grid grid-cols-4 border-t border-hairline bg-paper px-1 py-1.5">
          {[
            { id: 'capture' as const, icon: Camera, label: isZh ? '离线采集' : 'Capture' },
            {
              id: 'twin' as const,
              icon: Box,
              label: asset.has3DModel
                ? isZh ? '3D 选件' : '3D Twin'
                : asset.hasBom
                  ? isZh ? 'BOM 选件' : 'BOM List'
                  : isZh ? 'L0 直报' : 'L0 Direct',
            },
            {
              id: 'queue' as const,
              icon: CloudUpload,
              label: isZh ? '同步队列' : 'Sync Queue',
              badge: pendingCount > 0 ? pendingCount : undefined,
            },
            { id: 'assets' as const, icon: Wrench, label: isZh ? '设备台账' : 'Assets' },
          ].map((nav) => {
            const active = tab === nav.id;
            const Icon = nav.icon;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setTab(nav.id)}
                className={`relative flex flex-col items-center justify-center rounded-[8px] py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'bg-well text-amber-signal' : 'text-slate-muted hover:text-ink'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-0.5">{nav.label}</span>
                {nav.badge !== undefined && (
                  <span className="absolute right-3 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-signal px-1 font-mono text-[9px] font-bold text-white tabular-nums">
                    {nav.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        )}

      </div>
    </div>
  );
};

export default App;
