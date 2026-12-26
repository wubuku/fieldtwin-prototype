export type MobileLocale = 'zh' | 'en';

export interface MobileAsset {
  readonly serial: string;
  readonly model: string;
  readonly maturityLevel: 'L3' | 'L2' | 'L0';
  readonly has3DModel: boolean;
  readonly hasBom: boolean;
  readonly hasLiveGlb?: boolean;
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
  readonly id: string;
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
    serial: 'PH-BF4L-2026-00418',
    model: 'BF-4LTHB7P',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    hasLiveGlb: true,
    descEn: 'BlueForce 4LTHB7+ Mobile Hydraulic LED Tower',
    descZh: 'BlueForce 4LTHB7+ 移动液压 LED 照明灯塔',
    site: 'Grande Prairie Pad #08, AB',
    tempC: -26,
    monthsUsed: 6.2,
    monthsMax: 12.0,
    hoursUsed: 486.0,
    hoursMax: 1500,
    inWarranty: true,
    engineOem: 'Kohler KDI1903TCR (37kW)',
    engineSn: 'KH-1903-260418',
  },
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

export const BLUEFORCE_BOM_PARTS: readonly CutawayPart[] = [
  {
    id: '01',
    code: 'BF-4LTHB7P-ASM01',
    nameEn: '4× LED Floodlights & T-Crossbar',
    nameZh: '4× LED 泛光灯与 T 型横梁',
    owner: 'Host OEM Direct',
    srtHours: 1.2,
    rmaRequired: true,
    rmaNoteEn: 'Return failed LED driver within 30 days',
    rmaNoteZh: '需在 30 天内退回故障 LED 驱动',
    coldNoteEn: 'Check waterproof gland seals at -26°C.',
    coldNoteZh: '-26°C 极寒工况须检查防水接头密封圈。',
    topPct: 16,
    leftPct: 50,
  },
  {
    id: '02',
    code: 'BF-4LTHB7P-ASM02',
    nameEn: '6-Stage Hydraulic Mast & 359° Rotator',
    nameZh: '6 级液压伸缩桅杆与旋转头',
    owner: 'Host OEM Direct',
    srtHours: 3.5,
    rmaRequired: true,
    rmaNoteEn: 'Return hydraulic lock valve core',
    rmaNoteZh: '液压锁阀旧件需退回验真',
    coldNoteEn: 'Verify arctic ISO VG 15 hydraulic oil level.',
    coldNoteZh: '检查 ISO VG 15 极寒液压油液位。',
    topPct: 35,
    leftPct: 50,
  },
  {
    id: '03',
    code: 'BF-4LTHB7P-ASM03',
    nameEn: 'Canopy Roof, Lifting Eye & E-Stop',
    nameZh: '机罩顶盖、起吊耳与急停',
    owner: 'Host OEM Direct',
    srtHours: 1.0,
    rmaRequired: false,
    rmaNoteEn: 'Photo log of rain cap & roof seal required',
    rmaNoteZh: '拍照留存顶盖密封槽与起吊耳即可，免退旧件',
    coldNoteEn: 'Check roof rain-cap hinge for ice buildup.',
    coldNoteZh: '检查顶部排烟防雨帽铰链无结冰卡滞。',
    topPct: 40,
    leftPct: 50,
  },
  {
    id: '04',
    code: 'BF-4LTHB7P-ASM04',
    nameEn: 'Kohler Diesel Engine Assembly',
    nameZh: 'Kohler 柴油发动机总成',
    owner: 'Kohler Pass-Through',
    srtHours: 4.5,
    rmaRequired: true,
    rmaNoteEn: 'Auto-routes to Kohler pass-through subrogation',
    rmaNoteZh: '自动触发 Kohler 原厂穿透追偿',
    coldNoteEn: 'Check glow plugs and cold-start heater relay.',
    coldNoteZh: '检查预热塞与低温启动继电器。',
    topPct: 58,
    leftPct: 45,
    isAmber: true,
  },
  {
    id: '05',
    code: 'BF-4LTHB7P-ASM05',
    nameEn: 'Leroy-Somer Brushless Alternator',
    nameZh: 'Leroy-Somer 无刷发电机',
    owner: 'Nidec Leroy-Somer',
    srtHours: 3.0,
    rmaRequired: true,
    rmaNoteEn: 'Pass-through recovery via Nidec Leroy-Somer',
    rmaNoteZh: '路由 Nidec Leroy-Somer 原厂追偿',
    coldNoteEn: 'Measure AVR excitation voltage at no-load.',
    coldNoteZh: '空载测量 AVR 励磁电压是否稳定。',
    topPct: 60,
    leftPct: 60,
  },
  {
    id: '06',
    code: 'BF-4LTHB7P-ASM06',
    nameEn: '10 kW Built-In Smart Load Bank',
    nameZh: '10 kW 内置智能假负载',
    owner: 'Host OEM Direct',
    srtHours: 1.5,
    rmaRequired: true,
    rmaNoteEn: 'Return welded contactor within 30 days',
    rmaNoteZh: '粘连接触器需在 30 天内退回验真',
    coldNoteEn: 'Inspect resistor bank contactor coil at -26°C.',
    coldNoteZh: '检查 -26°C 下电阻假负载接触器线圈。',
    topPct: 46,
    leftPct: 56,
    isAmber: true,
  },
  {
    id: '07',
    code: 'BF-4LTHB7P-ASM07',
    nameEn: 'Left Canopy & ComAp Control Cabinet',
    nameZh: '左侧机罩与 ComAp 控制柜',
    owner: 'ComAp Pass-Through',
    srtHours: 1.5,
    rmaRequired: true,
    rmaNoteEn: 'Return ComAp controller for pass-through recovery',
    rmaNoteZh: '退回 ComAp 主控模块走原厂穿透追偿',
    coldNoteEn: 'Check CAN-bus harness pins for frost condensation.',
    coldNoteZh: '排查 CAN 总线插针低温凝露。',
    topPct: 52,
    leftPct: 30,
    isFault: true,
  },
  {
    id: '08',
    code: 'BF-4LTHB7P-ASM08',
    nameEn: 'Right Canopy & Cooling Louver Mesh',
    nameZh: '右侧机罩与散热方格网',
    owner: 'Host OEM Direct',
    srtHours: 1.0,
    rmaRequired: false,
    rmaNoteEn: 'Photo log of acoustic foam & louver damage',
    rmaNoteZh: '拍照留存散热网与吸音棉状态即可，免退旧件',
    coldNoteEn: 'Clear snow/frost pack from radiator intake louver.',
    coldNoteZh: '清理右侧散热进风方格网积雪与霜冻堵塞。',
    topPct: 52,
    leftPct: 70,
  },
  {
    id: '09',
    code: 'BF-4LTHB7P-ASM09',
    nameEn: 'Front Canopy Panel & T-Latches',
    nameZh: '前部机罩面板与锁扣',
    owner: 'Host OEM Direct',
    srtHours: 0.8,
    rmaRequired: false,
    rmaNoteEn: 'Photo log only; field-replace stainless latches',
    rmaNoteZh: '拍照归档即可，现场更换 304 不锈钢 T 型锁扣',
    coldNoteEn: 'Lubricate stainless T-latch cylinders with arctic grease.',
    coldNoteZh: '低温工况为不锈钢锁芯加注极寒防冻润滑脂。',
    topPct: 50,
    leftPct: 48,
  },
  {
    id: '10',
    code: 'BF-4LTHB7P-ASM10',
    nameEn: 'Rear Hinged Access Door & Tail Lamps',
    nameZh: '后部铰链检修门与尾灯',
    owner: 'Host OEM Direct',
    srtHours: 0.8,
    rmaRequired: false,
    rmaNoteEn: 'Photo log of DOT LED tail-lamp wiring',
    rmaNoteZh: '拍照留存 DOT 尾灯与铰链状态即可，免退旧件',
    coldNoteEn: 'Check rear DOT LED harness seals for road salt.',
    coldNoteZh: '检查后部 DOT 尾灯线束接头防融雪盐腐蚀。',
    topPct: 54,
    leftPct: 62,
  },
  {
    id: '11',
    code: 'BF-4LTHB7P-ASM11',
    nameEn: '223 L Fuel Tank & 12V HPU',
    nameZh: '223 L 燃油箱与 12V 液压站',
    owner: 'Host OEM Direct',
    srtHours: 2.0,
    rmaRequired: false,
    rmaNoteEn: 'Photo log of containment pan required',
    rmaNoteZh: '拍照留存防漏盘密封状态即可',
    coldNoteEn: 'Confirm winter #1 diesel anti-gel additive.',
    coldNoteZh: '确认已加注冬季低温防凝柴油。',
    topPct: 72,
    leftPct: 50,
  },
  {
    id: '12',
    code: 'BF-4LTHB7P-ASM12',
    nameEn: '110% Containment Chassis & Outriggers',
    nameZh: '110% 防漏拖车底盘与支腿',
    owner: 'Host OEM Direct',
    srtHours: 2.5,
    rmaRequired: false,
    rmaNoteEn: 'Structural weld photo verification',
    rmaNoteZh: '焊缝与支腿结构拍照核验',
    coldNoteEn: 'Verify outrigger locking pins clear of ice.',
    coldNoteZh: '检查支腿锁销无结冰卡滞。',
    topPct: 82,
    leftPct: 50,
  },
];

export const DEFAULT_MEMO_BY_MODEL: Record<string, { readonly en: string; readonly zh: string }> = {
  'BF-4LTHB7P': {
    en: '“-26°C night shift: ComAp IL4-AMF25 CAN alarm tripped during 10kW load bank cycle; tapped #07 directly on live 3D GLB.”',
    zh: '“-26°C 夜班照明期间 ComAp 控制柜报通信告警，已在 Three.js 3D 爆炸模型中直接点选 #07 控制柜定位。”',
  },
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
    id: 'bf-glb',
    titleEn: 'BF-4LTHB7P Three.js 3D Exploded GLB',
    titleZh: 'BF-4LTHB7P Three.js 3D 爆炸模型包',
    meta: 'PG_BYTEA · 1.37 MiB',
  },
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
