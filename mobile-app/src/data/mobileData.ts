export type MobileLocale = 'zh' | 'en';

export interface MobileAsset {
  readonly serial: string;
  readonly model: string;
  readonly maturityLevel: 'L3' | 'L2' | 'L0';
  readonly has3DModel: boolean;
  readonly hasBom: boolean;
  readonly descEn: string;
  readonly descZh: string;
  readonly site: string;
  readonly tempC: number;
  readonly monthsUsed: number;
  readonly monthsMax: number;
  readonly hoursUsed: number;
  readonly hoursMax: number;
  readonly inWarranty: boolean;
  readonly engineOem: string;
  readonly engineSn: string;
}

export interface CutawayPart {
  readonly id: '01' | '02' | '03' | '04';
  readonly code: string;
  readonly nameEn: string;
  readonly nameZh: string;
  readonly owner: string;
  readonly srtHours: number;
  readonly rmaRequired: boolean;
  readonly rmaNoteEn: string;
  readonly rmaNoteZh: string;
  readonly coldNoteEn: string;
  readonly coldNoteZh: string;
  readonly topPct: number;
  readonly leftPct: number;
  readonly isFault?: boolean;
  readonly isAmber?: boolean;
}

export type SyncItemStatus = 'waiting' | 'conflict' | 'ready' | 'synced';

export interface SyncQueueItem {
  readonly id: string;
  readonly assetSerial: string;
  readonly summaryEn: string;
  readonly summaryZh: string;
  readonly detailEn: string;
  readonly detailZh: string;
  readonly sizeLabel: string;
  readonly status: SyncItemStatus;
  readonly localHours?: number;
  readonly serverHours?: number;
  readonly createdAt: string;
}

export const MOBILE_ASSETS: readonly MobileAsset[] = [
  {
    serial: 'PH-G100-2024-88412',
    model: 'G100-T4F',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    descEn: '100kW Towable Diesel Generator',
    descZh: '100kW 拖车式柴油发电机',
    site: 'Red Deer Pad #14, AB',
    tempC: -28,
    monthsUsed: 18.3,
    monthsMax: 24.0,
    hoursUsed: 1842.4,
    hoursMax: 2000,
    inWarranty: true,
    engineOem: 'Kubota V3800 Tier-4F',
    engineSn: 'KB-V38-992014',
  },
  {
    serial: 'PH-LT20-2023-44109',
    model: 'LT20-LED',
    maturityLevel: 'L2',
    has3DModel: false,
    hasBom: true,
    descEn: '20kW LED Mobile Light Tower',
    descZh: '20kW LED 移动照明灯塔',
    site: 'Grande Prairie Yard, AB',
    tempC: -22,
    monthsUsed: 25.1,
    monthsMax: 24.0,
    hoursUsed: 2104.0,
    hoursMax: 2000,
    inWarranty: false,
    engineOem: 'Kubota D1105',
    engineSn: 'KB-D11-552108',
  },
  {
    serial: 'PH-HT75-2025-11022',
    model: 'LH-750K',
    maturityLevel: 'L0',
    has3DModel: false,
    hasBom: false,
    descEn: '750K BTU Flameless Heater',
    descZh: '75万 BTU 无焰加热器',
    site: 'Fort St. John Site B, BC',
    tempC: -31,
    monthsUsed: 9.4,
    monthsMax: 24.0,
    hoursUsed: 648.2,
    hoursMax: 2000,
    inWarranty: true,
    engineOem: 'Perkins 404J-E22TA',
    engineSn: 'PK-404-778321',
  },
];

export const CUTAWAY_PARTS: readonly CutawayPart[] = [
  {
    id: '01',
    code: 'OEM-KB-V3800',
    nameEn: 'Kubota V3800 Engine Block',
    nameZh: 'Kubota V3800 发动机缸体',
    owner: 'Kubota Tier-4F',
    srtHours: 4.0,
    rmaRequired: true,
    rmaNoteEn: 'Core crate required within 30 days',
    rmaNoteZh: '需在 30 天内木箱退回旧件',
    coldNoteEn: 'Verify block heater continuity before crank test.',
    coldNoteZh: '冷启动测试前须校验缸体加热器通断。',
    topPct: 33,
    leftPct: 38,
  },
  {
    id: '02',
    code: 'FT-ECU-402',
    nameEn: 'Control Panel & ECU',
    nameZh: '控制面板与 ECU 模块',
    owner: 'Host OEM Direct',
    srtHours: 1.0,
    rmaRequired: false,
    rmaNoteEn: 'Field-scrap after photo log',
    rmaNoteZh: '拍照归档后免退旧件',
    coldNoteEn: 'Firmware v4.12 required for -30°C glow-plug timing.',
    coldNoteZh: '-30°C 预热塞时序需升级至 v4.12 固件。',
    topPct: 28,
    leftPct: 76,
  },
  {
    id: '03',
    code: 'ST-4420-12V',
    nameEn: 'Starter Motor Assembly',
    nameZh: '启动马达总成',
    owner: 'Host OEM Direct',
    srtHours: 1.5,
    rmaRequired: true,
    rmaNoteEn: 'Return core within 30 days',
    rmaNoteZh: '需在 30 天内寄回旧件',
    coldNoteEn: 'Seized mount bolt override eligible at ≤ -25°C.',
    coldNoteZh: '环境温度 ≤ -25°C 可申请锈死螺栓覆写工时。',
    topPct: 58,
    leftPct: 49,
    isFault: true,
  },
  {
    id: '04',
    code: 'FT-BH-1500',
    nameEn: 'Block Heater & Cold Kit',
    nameZh: '低温缸体加热套件',
    owner: 'Host OEM Direct',
    srtHours: 0.8,
    rmaRequired: false,
    rmaNoteEn: 'Photo verification only',
    rmaNoteZh: '仅需照片留证',
    coldNoteEn: 'Check GFCI cordset resistance at 120V AC.',
    coldNoteZh: '在 120V AC 下检测漏保线缆阻抗。',
    topPct: 62,
    leftPct: 27,
    isAmber: true,
  },
];

export const LT20_BOM_PARTS: readonly CutawayPart[] = [
  {
    id: '01',
    code: 'LT20-LED-HEAD',
    nameEn: '4x320W LED Floodlight Fixture Array',
    nameZh: '4x320W LED 泛光灯头模组',
    owner: 'Host OEM Direct',
    srtHours: 1.2,
    rmaRequired: true,
    rmaNoteEn: 'Return failed LED driver within 30 days',
    rmaNoteZh: '需在 30 天内退回故障 LED 驱动电源',
    coldNoteEn: 'Inspect silicone gasket seal below -20°C.',
    coldNoteZh: '低温 ≤ -20°C 需检查硅胶防水密封圈。',
    topPct: 20,
    leftPct: 50,
    isFault: true,
  },
  {
    id: '02',
    code: 'LT20-MAST-WINCH',
    nameEn: 'Hydraulic Telescoping Mast Winch',
    nameZh: '液压升降桅杆绞盘总成',
    owner: 'Host OEM Direct',
    srtHours: 2.0,
    rmaRequired: true,
    rmaNoteEn: 'Core return required for hydraulic valve',
    rmaNoteZh: '液压控制阀需退回验真',
    coldNoteEn: 'Switch to arctic ISO VG 15 hydraulic fluid.',
    coldNoteZh: '极寒工况须使用 ISO VG 15 低温液压油。',
    topPct: 45,
    leftPct: 50,
  },
  {
    id: '03',
    code: 'KB-D1105-ALT',
    nameEn: 'Kubota D1105 Charging Alternator',
    nameZh: 'Kubota D1105 充电发电机',
    owner: 'Kubota Tier-4F',
    srtHours: 1.5,
    rmaRequired: true,
    rmaNoteEn: 'Route to Kubota Canada pass-through',
    rmaNoteZh: '触发 Kubota 加拿大原厂穿透追偿',
    coldNoteEn: 'Verify belt tension after -22°C cold soak.',
    coldNoteZh: '-22°C 冷浸后需复核皮带张紧度。',
    topPct: 65,
    leftPct: 45,
  },
  {
    id: '04',
    code: 'LT20-CTRL-P2',
    nameEn: 'DeepSea Dusk-to-Dawn Controller',
    nameZh: '光控自动启停控制器',
    owner: 'Host OEM Direct',
    srtHours: 0.8,
    rmaRequired: false,
    rmaNoteEn: 'Photo log only; no core return',
    rmaNoteZh: '拍照归档即可，免退旧件',
    coldNoteEn: 'Check LCD heater ribbon connector.',
    coldNoteZh: '检查液晶屏低温加热排线接触。',
    topPct: 55,
    leftPct: 70,
  },
];

export const DEFAULT_MEMO_BY_MODEL: Record<string, { readonly en: string; readonly zh: string }> = {
  'G100-T4F': {
    en: '“-28°C mounting bolt seized; propane torch thaw took ~0.6h extra.”',
    zh: '“-28°C 安装螺栓锈死冻住，烤枪解冻额外耗时约 0.6 小时。”',
  },
  'LT20-LED': {
    en: '“Mast LED bank #2 flickering at -22°C; selected LT20-LED-HEAD from 2D BOM list.”',
    zh: '“-22°C 下 2 号灯头闪烁失压，已从 LT20 2D BOM 列表选定灯头模组。”',
  },
  'LH-750K': {
    en: '“Burner ignition lockout at -31°C; no 3D/BOM published — filed L0 direct claim with OCR IGN-MOD-750.”',
    zh: '“-31°C 燃烧器点火锁机；该机型无 3D/BOM，已按 L0 单品直报录入发票料号 IGN-MOD-750。”',
  },
};

export const INITIAL_SYNC_QUEUE: readonly SyncQueueItem[] = [
  {
    id: 'OF-2026-019',
    assetSerial: 'PH-G100-2024-88412',
    summaryEn: 'Starter Motor (-28°C Override Flagged)',
    summaryZh: '启动马达（已标记 -28°C 覆写申请）',
    detailEn: '3 photos + 1 voice memo',
    detailZh: '3 张照片 + 1 条语音手记',
    sizeLabel: '4.8 MB',
    status: 'waiting',
    createdAt: '09:42 AM',
  },
  {
    id: 'OF-2026-018',
    assetSerial: 'PH-LT20-2023-44109',
    summaryEn: 'Hour Meter delta conflict (local 2,104h vs server 2,118h)',
    summaryZh: '小时表读数冲突（本地 2,104h vs 云端 2,118h）',
    detailEn: '2 photos · Needs technician choice',
    detailZh: '2 张照片 · 需确认以哪个读数为准',
    sizeLabel: '3.5 MB',
    status: 'conflict',
    localHours: 2104,
    serverHours: 2118,
    createdAt: '08:15 AM',
  },
  {
    id: 'OF-2026-017',
    assetSerial: 'PH-HT75-2025-11022',
    summaryEn: 'Flameless Heater Burner Sensor',
    summaryZh: '无焰加热器燃烧器传感器',
    detailEn: '2 photos',
    detailZh: '2 张照片',
    sizeLabel: '2.1 MB',
    status: 'ready',
    createdAt: '07:30 AM',
  },
];

export const OFFLINE_PACKS = [
  {
    id: 'bom',
    titleEn: 'G100-T4F 3D Cutaway BOM',
    titleZh: 'G100-T4F 3D 剖面配件包',
    meta: 'v2.4 · 18.2 MB',
  },
  {
    id: 'srt',
    titleEn: 'SRT Standard Repair Times (FY26)',
    titleZh: 'SRT 标准工时基线表（FY26）',
    meta: 'v1.8 · 1.4 MB',
  },
  {
    id: 'fleet',
    titleEn: 'PowerHaus Fleet Warranty Clocks (184 Units)',
    titleZh: 'PowerHaus 在管设备质保时钟（184 台）',
    meta: '420 KB · 06:15 AM',
  },
] as const;
