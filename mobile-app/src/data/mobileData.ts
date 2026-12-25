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
