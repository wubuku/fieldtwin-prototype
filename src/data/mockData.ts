export interface TwinHotspot {
  readonly id: 'starter' | 'engine' | 'hourmeter' | 'alternator';
  readonly label: string;
  readonly componentCode: string;
  readonly xPercent: number;
  readonly yPercent: number;
  readonly status: 'FAULT_ACTIVE' | 'OEM_PASSTHROUGH' | 'TELEMETRY_OK' | 'COVERED';
  readonly badgeText: string;
  readonly summary: string;
  readonly metricLabel: string;
  readonly metricValue: string;
  readonly ruleRef: string;
  readonly routeTo: string;
  readonly ctaLabel: string;
}

export interface SemanticLayerItem {
  readonly id: string;
  readonly step: string;
  readonly title: string;
  readonly subtitle: string;
  readonly routeTo: string;
  readonly schemaKey: string;
  readonly liveSnippet: string;
  readonly badge: string;
}

export interface ActionQueueItem {
  readonly id: string;
  readonly tag: string;
  readonly tone: 'amber' | 'crimson' | 'moss';
  readonly title: string;
  readonly location: string;
  readonly timestamp: string;
  readonly financialImpact: string;
  readonly routeTo: string;
  readonly ctaLabel: string;
}

export interface WarrantyLineItem {
  readonly code: string;
  readonly description: string;
  readonly claimedQty: string;
  readonly approvedQty: string;
  readonly unitRate: number;
  readonly claimedAmount: number;
  readonly approvedAmount: number;
  readonly ruleNote: string;
  readonly status: 'APPROVED' | 'CAPPED' | 'OEM_PASSTHROUGH' | 'REJECTED';
}

export interface ScenarioDispatchNote {
  readonly technician: string;
  readonly truck: string;
  readonly siteEn: string;
  readonly siteZh: string;
  readonly ambientTempEn: string;
  readonly ambientTempZh: string;
  readonly timestamp: string;
  readonly quoteEn: string;
  readonly quoteZh: string;
}

export interface EvidencePhoto {
  readonly id: 'hourmeter' | 'nameplate';
  readonly title: string;
  readonly titleEn?: string;
  readonly titleZh?: string;
  readonly subtitle: string;
  readonly subtitleEn?: string;
  readonly subtitleZh?: string;
  readonly imageSrc: string;
  readonly ocrExtracted: string;
  readonly confidence: string;
  readonly confidenceEn?: string;
  readonly confidenceZh?: string;
  readonly capturedAt: string;
}

export interface WarrantyScenario {
  readonly id: 'starter' | 'engine' | 'filter' | 'heater_l0' | 'lighttower_3d';
  readonly maturityLevel: 'L3' | 'L2' | 'L0';
  readonly has3DModel: boolean;
  readonly hasBom: boolean;
  readonly twinManifestUrl?: string;
  readonly defaultCallout?: string;
  readonly assetSerial: string;
  readonly assetModelEn: string;
  readonly assetModelZh: string;
  readonly productCode: string;
  readonly shippedDate: string;
  readonly commissioningDate: string;
  readonly stockGraceMonths: number;
  readonly stockWaitMonths: number;
  readonly monthsElapsed: number;
  readonly monthsLimit: number;
  readonly hoursLogged: number;
  readonly hoursLimit: number;
  readonly evidencePhotos: readonly EvidencePhoto[];
  readonly dispatchNote: ScenarioDispatchNote;
  readonly catalogMatchStatus: 'BOM_MATCHED' | 'CATALOG_MATCHED' | 'WHOLE_UNIT' | 'UNCATALOGED';
  readonly supportsBomEnrichment?: boolean;
  readonly claimNumber: string;
  readonly pinX: number;
  readonly pinY: number;
  readonly partTitle: string;
  readonly partNumber: string;
  readonly faultCode: string;
  readonly verdictTone: 'moss' | 'amber' | 'crimson';
  readonly verdictLabel: string;
  readonly verdictSummary: string;
  readonly supportsColdWeatherOverride: boolean;
  readonly overrideDelta: number;
  readonly overrideReason: string;
  readonly standardPayout: number;
  readonly actionLabel: string;
  readonly settledMessage: string;
  readonly lineItems: readonly WarrantyLineItem[];
  readonly checklist: readonly {
    readonly ruleId: string;
    readonly label: string;
    readonly detail: string;
    readonly passed: boolean;
  }[];
  readonly custRequestStatuses: readonly {
    readonly statusId: string;
    readonly actor: string;
    readonly timestamp: string;
  }[];
  readonly priceBasisEn: string;
  readonly priceBasisZh: string;
}

export interface RebateTier {
  readonly id: string;
  readonly name: string;
  readonly nameZh: string;
  readonly shortZh: string;
  readonly minCad: number;
  readonly maxCad: number | null;
  readonly rate: number;
  readonly badge: string;
}

export interface LedgerEntry {
  readonly id: string;
  readonly date: string;
  readonly invoiceNo: string;
  readonly model: string;
  readonly modelZh?: string;
  readonly units: number;
  readonly type: 'PURCHASE' | 'CREDIT_RETURN';
  readonly amountCad: number;
  readonly status: 'POSTED' | 'REVERSED' | 'SIMULATED';
}

export const OPERATOR_PROFILE = {
  name: 'Elena Vance',
  role: 'Lead Warranty Adjudicator',
  region: 'Calgary HQ · Western Canada',
  initials: 'EV',
} as const;

export const DEALER_CONTEXT = {
  dealerName: 'PowerHaus Equipment Rentals',
  agreementId: 'AGR-CA-2026-PH01',
  territory: 'Alberta & Northeastern BC',
  activeFleetUnits: 184,
  assetSerial: 'PH-G100-2024-88412',
  assetModel: 'G100-T4F Towable Diesel Generator (100kW)',
  assetModelZh: 'G100-T4F · 100kW 拖车式柴油发电机',
  manufacturedDate: '2024-03-10',
  shippedDate: '2024-03-14',
  commissioningDate: '2024-06-14',
  stockGraceMonths: 6,
  monthsElapsed: 18.3,
  monthsLimit: 24,
  hoursLogged: 1842.4,
  hoursLimit: 2000,
  partsStockRequiredCad: 75_000,
  partsStockCurrentCad: 84_200,
  houseAccountCreditPct: 50,
  houseAccountCommissionPct: 3,
  curePeriodDays: 30,
  autoAdjudicationRate: '98.4%',
} as const;

export const ASSETS = {
  heroGeneratorTwin: '/assets/hero-generator-twin.jpg',
  fieldRedDeerPad: '/assets/field-reddeer-pad.jpg',
  evidenceHourMeter: '/assets/evidence-hour-meter.jpg',
  evidenceSerialPlate: '/assets/evidence-serial-plate.jpg',
} as const;

export const TWIN_HOTSPOTS: readonly TwinHotspot[] = [
  {
    id: 'starter',
    label: '12V-HD Starter Assembly',
    componentCode: 'BOM-ST-4420',
    xPercent: 54,
    yPercent: 54,
    status: 'FAULT_ACTIVE',
    badgeText: 'CLAIM #WC-2026-0891',
    summary:
      'Solenoid binding reported during -28°C cold soak at Red Deer Pad #14. Standard SRT cap applied (1.5 hrs @ $125/hr); Cold-Weather Corrosion Exception available.',
    metricLabel: 'Deterministic Payout',
    metricValue: '$487.50 CAD',
    ruleRef: 'rule://warranty/srts/starter-motor-v2',
    routeTo: '/warranty?scenario=starter',
    ctaLabel: 'Open Claim Workbench',
  },
  {
    id: 'engine',
    label: 'Kubota V3800 Tier-4F Block',
    componentCode: 'OEM-KB-V3800',
    xPercent: 46,
    yPercent: 42,
    status: 'OEM_PASSTHROUGH',
    badgeText: 'OEM SUBROGATION',
    summary:
      'Covered directly under Kubota Canada 36-month / 3,000-hour pass-through engine warranty. FieldTwin auto-generates OEM subrogation packet without hitting dealer margin.',
    metricLabel: 'Pass-Through Coverage',
    metricValue: '36 Mo / 3,000 Hr',
    ruleRef: 'rule://warranty/oem-passthrough/kubota-ca',
    routeTo: '/warranty?scenario=engine',
    ctaLabel: 'Inspect OEM Routing',
  },
  {
    id: 'hourmeter',
    label: 'Quartz Hour Meter & Telemetry',
    componentCode: 'SENS-QM-01842',
    xPercent: 73,
    yPercent: 32,
    status: 'TELEMETRY_OK',
    badgeText: 'OCR 99.4% VERIFIED',
    summary:
      'Analog quartz odometer photo verified at 1,842.4 HRS against CAN-bus heartbeat. Dual-dimension warranty clock passes both Calendar (18.3/24m) and Hours (1,842/2,000h).',
    metricLabel: 'Verified Runtime',
    metricValue: '1,842.4 HRS',
    ruleRef: 'rule://clock/dual-dimension-and-gate',
    routeTo: '/warranty?scenario=starter',
    ctaLabel: 'Inspect Field Evidence',
  },
  {
    id: 'alternator',
    label: 'Stamford Brushless Alternator',
    componentCode: 'BOM-ALT-100KW',
    xPercent: 64,
    yPercent: 45,
    status: 'COVERED',
    badgeText: 'NOMINAL · IN-WARRANTY',
    summary:
      '480/277V 3-phase prime power head operating within thermal tolerance. Tied to PowerHaus FY26 Tiered Distribution Agreement qualifying volume.',
    metricLabel: 'Unit Qualifying Value',
    metricValue: '$68,500 CAD',
    ruleRef: 'rule://rebate/fy26-qualifying-sku',
    routeTo: '/rebates',
    ctaLabel: 'View FY26 Rebate Ledger',
  },
];

export const SEMANTIC_LAYERS: readonly SemanticLayerItem[] = [
  {
    id: 'layer-1',
    step: '01',
    title: 'Serialized Asset Ledger',
    subtitle: 'Physical unit identity, commissioning date & verified hour-meter clock',
    routeTo: '/warranty?scenario=starter',
    schemaKey: 'fixed_assets.serial_number',
    badge: '184 LIVE UNITS',
    liveSnippet:
      '{ "serial_number": "PH-G100-2024-88412", "current_facility_id": "FAC-AB-REDDEER-14", "geo_id": "CA-AB-NEBC", "latest_meter_value": 1842.4, "in_service_at": "2024-06-14" }',
  },
  {
    id: 'layer-2',
    step: '02',
    title: 'Unified Product, PG 3D & Optional BOM',
    subtitle: 'L0→L3 progressive: works without 3D/BOM, or binds PG BYTEA 3D + ProductAssoc',
    routeTo: '/warranty?scenario=starter',
    schemaKey: 'products / good_identifications / product_contents / data_resources / product_assocs',
    badge: 'L0–L3 · PG BYTEA',
    liveSnippet:
      '{ "product_code": "BF-4LTHB7P-ASM04", "storage_provider": "PG_BYTEA", "callout_code": "04", "mesh_binding_json": { "match_mode": "PREFIX", "patterns": ["Engine_", "ColdStart_", "Exhaust_", "Gantry_"] } }',
  },
  {
    id: 'layer-3',
    step: '03',
    title: 'Executable Contract Rules',
    subtitle: 'Turns PDF dealer agreements into deterministic rebate, quota & warranty math',
    routeTo: '/rebates',
    schemaKey: 'agreement_versions.compiled_rule_json',
    badge: 'DETERMINISTIC',
    liveSnippet:
      '{ "agreement_code": "AGR-CA-2026-PH01", "tier_calc_method": "CLIFF_RETROACTIVE", "next_cliff_cad": 1500000, "discount_rate_pct": 6.0 }',
  },
  {
    id: 'layer-4',
    step: '04',
    title: 'Autonomous ERP Settlement',
    subtitle: 'Auditable Credit Memos & OEM subrogation packets with human override trail',
    routeTo: '/warranty?scenario=starter',
    schemaKey: 'settlement_documents.doc_number',
    badge: 'AUDIT-READY',
    liveSnippet:
      '{ "doc_number": "CM-2026-4418", "doc_type": "CREDIT_MEMO", "settlement_amount": 487.50, "erp_sync_status": "PENDING" }',
  },
];

export const ACTION_QUEUE: readonly ActionQueueItem[] = [
  {
    id: 'q-1',
    tag: 'WARRANTY · READY',
    tone: 'amber',
    title: 'Claim #WC-2026-0891 — G100-T4F Starter Assembly',
    location: 'Red Deer Pad #14, AB · Tech Dave Kowalski (-28°C)',
    timestamp: '14 mins ago',
    financialImpact: '$487.50 CAD',
    routeTo: '/warranty?scenario=starter',
    ctaLabel: 'Adjudicate',
  },
  {
    id: 'q-2',
    tag: 'QUOTA CLIFF · $80K AWAY',
    tone: 'moss',
    title: 'PowerHaus FY26 Tier-3 Retroactive Rebate Threshold',
    location: 'Western Canada Exclusive Agreement · $1.42M / $1.50M CAD',
    timestamp: 'Q4 Window Active',
    financialImpact: '+$33,200 CAD',
    routeTo: '/rebates',
    ctaLabel: 'Simulate Cliff',
  },
  {
    id: 'q-3',
    tag: 'OEM SUBROGATION',
    tone: 'crimson',
    title: 'Kubota V3800 Injector Rail — Pass-Through Routing',
    location: 'Fort McMurray Staging Yard · 1,842.4 HRS Logged',
    timestamp: '2 hrs ago',
    financialImpact: '$2,180.00 CAD',
    routeTo: '/warranty?scenario=engine',
    ctaLabel: 'Review Route',
  },
];

export const FIELD_DISPATCH_NOTE = {
  technician: 'Dave Kowalski',
  truck: 'Service Truck #7 · Red Deer Mobile Unit',
  site: 'Red Deer Well Pad #14, Alberta',
  ambientTemp: '-28°C (-18°F) Cold Soak',
  timestamp: 'Dec 23, 2026 · 06:42 MST',
  quote:
    'Arrived at Pad #14 before shift change. Unit sat through 36 hours of blowing snow at -28°C. Starter solenoid housing had ice-salt intrusion at the lower flange—took an extra 45 minutes with a portable propane torch and dielectric prep just to free the rusted mounting bolts safely without stripping the bellhousing.',
} as const;

export const EVIDENCE_PHOTOS: readonly EvidencePhoto[] = [
  {
    id: 'hourmeter',
    title: 'Quartz Hour Meter',
    subtitle: 'Control Panel Photo · Frost Bezel',
    imageSrc: ASSETS.evidenceHourMeter,
    ocrExtracted: '01842.4 HRS',
    confidence: 'OCR 99.4% · PASS (< 2,000 HRS)',
    capturedAt: '2026-12-23 06:48 MST',
  },
  {
    id: 'nameplate',
    title: 'Riveted Serial Nameplate',
    subtitle: 'Chassis Frame Plate · G100-T4F',
    imageSrc: ASSETS.evidenceSerialPlate,
    ocrExtracted: 'PH-G100-2024-88412',
    confidence: 'MATCH · 100% VERIFIED',
    capturedAt: '2026-12-23 06:49 MST',
  },
];

const G100_ASSET_CONTEXT = {
  assetSerial: 'PH-G100-2024-88412',
  assetModelEn: 'G100-T4F Towable Diesel Generator (100kW)',
  assetModelZh: 'G100-T4F 100kW 拖车式柴油发电机',
  productCode: 'G100-T4F',
  shippedDate: DEALER_CONTEXT.shippedDate,
  commissioningDate: DEALER_CONTEXT.commissioningDate,
  stockGraceMonths: DEALER_CONTEXT.stockGraceMonths,
  stockWaitMonths: 3.0,
  monthsElapsed: DEALER_CONTEXT.monthsElapsed,
  monthsLimit: DEALER_CONTEXT.monthsLimit,
  hoursLogged: DEALER_CONTEXT.hoursLogged,
  hoursLimit: DEALER_CONTEXT.hoursLimit,
  evidencePhotos: EVIDENCE_PHOTOS,
  dispatchNote: {
    technician: FIELD_DISPATCH_NOTE.technician,
    truck: FIELD_DISPATCH_NOTE.truck,
    siteEn: FIELD_DISPATCH_NOTE.site,
    siteZh: '阿尔伯塔省红鹿 14 号井场',
    ambientTempEn: FIELD_DISPATCH_NOTE.ambientTemp,
    ambientTempZh: '-28°C (-18°F) 极寒冷浸',
    timestamp: FIELD_DISPATCH_NOTE.timestamp,
    quoteEn: FIELD_DISPATCH_NOTE.quote,
    quoteZh:
      '交接班前抵达 14 号井场。机组在 -28°C 暴风雪中停机静置 36 小时，启动马达电磁开关下法兰处渗入冰雪盐渍，使用便携丙烷喷枪解冻并做绝缘防潮处理，多花了 45 分钟才在免伤飞轮壳前提下安全拆下锈死螺栓。',
  },
} as const;

const HEATER_L0_ASSET_CONTEXT = {
  assetSerial: 'PH-HT75-2025-11022',
  assetModelEn: 'LH-750K Flameless Industrial Heater (750K BTU)',
  assetModelZh: 'LH-750K 75万 BTU 无焰工业加热器',
  productCode: 'LH-750K',
  shippedDate: '2025-01-18',
  commissioningDate: '2025-03-12',
  stockGraceMonths: 6,
  stockWaitMonths: 1.8,
  monthsElapsed: 9.4,
  monthsLimit: 24,
  hoursLogged: 648.2,
  hoursLimit: 2000,
  evidencePhotos: [
    {
      id: 'hourmeter',
      title: 'Quartz Hour Meter',
      titleEn: 'Quartz Hour Meter',
      titleZh: '石英小时表',
      subtitle: 'LH-750K Control Box · Frost Bezel',
      subtitleEn: 'LH-750K Control Box · Frost Bezel',
      subtitleZh: 'LH-750K 控制箱 · 低温结霜表盘',
      imageSrc: ASSETS.evidenceHourMeter,
      ocrExtracted: '00648.2 HRS',
      confidence: 'OCR 99.1% · PASS (< 2,000 HRS)',
      confidenceEn: 'OCR 99.1% · PASS (< 2,000 HRS)',
      confidenceZh: 'OCR 99.1% · 通过（< 2,000 HRS）',
      capturedAt: '2026-12-24 07:15 MST',
    },
    {
      id: 'nameplate',
      title: 'Riveted Serial Nameplate',
      titleEn: 'Riveted Serial Nameplate',
      titleZh: '铆接序列号铭牌',
      subtitle: 'Chassis Frame Plate · LH-750K',
      subtitleEn: 'Chassis Frame Plate · LH-750K',
      subtitleZh: '车架铭牌 · LH-750K',
      imageSrc: ASSETS.evidenceSerialPlate,
      ocrExtracted: 'PH-HT75-2025-11022',
      confidence: 'MATCH · 100% VERIFIED',
      confidenceEn: 'MATCH · 100% VERIFIED',
      confidenceZh: '匹配 · 100% 核验通过',
      capturedAt: '2026-12-24 07:16 MST',
    },
  ] as readonly EvidencePhoto[],
  dispatchNote: {
    technician: 'Dave Kowalski',
    truck: 'Service Truck #7 · Peace River Mobile Unit',
    siteEn: 'Fort St. John Site B, BC',
    siteZh: '不列颠哥伦比亚省 Fort St. John B 站',
    ambientTempEn: '-31°C (-24°F) Cold Soak',
    ambientTempZh: '-31°C (-24°F) 极寒冷浸',
    timestamp: 'Dec 24, 2026 · 07:12 MST',
    quoteEn:
      'Heater LH-750K (PH-HT75-2025-11022) tripped burner ignition lockout at -31°C. Replaced ignition control module (invoice OCR: IGN-MOD-750). Model has no 3D cutaway or BOM tree published yet, so filed directly under L0 Product claim with meter & nameplate photos.',
    quoteZh:
      '加热器 LH-750K（PH-HT75-2025-11022）在 -31°C 极寒下触发燃烧器点火保护锁机。现场更换点火控制模块（发票 OCR 料号 IGN-MOD-750）。该机型尚未发布 3D 剖面或 BOM 树，已按 L0 单品直报路径上传小时表与铭牌证据提交。',
  },
} as const;

const LIGHTTOWER_3D_ASSET_CONTEXT = {
  assetSerial: 'PH-BF4L-2026-00418',
  assetModelEn: 'BlueForce 4LTHB7+ Mobile Hydraulic LED Lighting Tower (18kW)',
  assetModelZh: 'BlueForce 4LTHB7+ 移动液压 LED 照明灯塔 (18kW)',
  productCode: 'BF-4LTHB7P',
  shippedDate: '2026-04-12',
  commissioningDate: '2026-06-18',
  stockGraceMonths: 6,
  stockWaitMonths: 2.2,
  monthsElapsed: 6.2,
  monthsLimit: 12,
  hoursLogged: 486.0,
  hoursLimit: 1500,
  evidencePhotos: [
    {
      id: 'hourmeter',
      title: 'ComAp IL4-AMF25 Runtime Log',
      titleEn: 'ComAp IL4-AMF25 Runtime Log',
      titleZh: 'ComAp IL4-AMF25 控制屏工时读数',
      subtitle: 'Control Cabinet Display · -26°C Night Shift',
      subtitleEn: 'Control Cabinet Display · -26°C Night Shift',
      subtitleZh: '左侧控制柜显示屏 · -26°C 夜班照明现场',
      imageSrc: ASSETS.evidenceHourMeter,
      ocrExtracted: '00486.0 HRS',
      confidence: 'OCR 99.6% · PASS (< 1,500 HRS)',
      confidenceEn: 'OCR 99.6% · PASS (< 1,500 HRS)',
      confidenceZh: 'OCR 99.6% · 通过（< 1,500 HRS）',
      capturedAt: '2026-12-25 04:18 MST',
    },
    {
      id: 'nameplate',
      title: 'Trailer Chassis Serial Plate',
      titleEn: 'Trailer Chassis Serial Plate',
      titleZh: '拖车底盘铆接序列号铭牌',
      subtitle: 'BlueForce 4LTHB7+ · PH-BF4L-2026-00418',
      subtitleEn: 'BlueForce 4LTHB7+ · PH-BF4L-2026-00418',
      subtitleZh: 'BlueForce 4LTHB7+ · PH-BF4L-2026-00418',
      imageSrc: ASSETS.evidenceSerialPlate,
      ocrExtracted: 'PH-BF4L-2026-00418',
      confidence: 'MATCH · 100% VERIFIED',
      confidenceEn: 'MATCH · 100% VERIFIED',
      confidenceZh: '匹配 · 100% 核验通过',
      capturedAt: '2026-12-25 04:19 MST',
    },
  ] as readonly EvidencePhoto[],
  dispatchNote: {
    technician: 'Dave Kowalski',
    truck: 'Service Truck #11 · Grande Prairie Mobile Unit',
    siteEn: 'Grande Prairie Drilling Pad #08, AB',
    siteZh: '阿尔伯塔省 Grande Prairie 8 号钻井平台',
    ambientTempEn: '-26°C (-15°F) Night Shift',
    ambientTempZh: '-26°C (-15°F) 极寒夜班',
    timestamp: 'Dec 25, 2026 · 04:15 MST',
    quoteEn:
      'Tower BF-4LTHB7P tripped ComAp IL4-AMF25 CAN-bus alarm during 10kW anti-wet-stacking load bank cycle at -26°C. Located #07 Control Cabinet & #06 Load Bank directly on the live 3D exploded GLB model; replaced welded contactor and logged ComAp module for pass-through recovery.',
    quoteZh:
      '灯塔 BF-4LTHB7P 在 -26°C 夜间运行 10kW 假负载防湿堆循环时触发 ComAp IL4-AMF25 通信告警。现场直接在 Three.js 3D 爆炸模型中点选 #07 控制柜与 #06 假负载，更换粘连接触器并将 ComAp 主控模块标记原厂穿透追偿。',
  },
} as const;

export const WARRANTY_SCENARIOS: Record<'starter' | 'engine' | 'filter' | 'heater_l0' | 'lighttower_3d', WarrantyScenario> = {
  lighttower_3d: {
    ...LIGHTTOWER_3D_ASSET_CONTEXT,
    id: 'lighttower_3d',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    twinManifestUrl: '/twins/blueforce-4lthb7/blueforce-4lthb7-twin-manifest.json',
    defaultCallout: '#07',
    catalogMatchStatus: 'BOM_MATCHED',
    claimNumber: 'WC-2026-0925',
    pinX: 50,
    pinY: 50,
    partTitle: 'BlueForce 4LTHB7+ ComAp Control & 10kW Load Bank',
    partNumber: 'BF-4LTHB7P-ASM07 / ASM06',
    faultCode: 'COMAP-CAN-07 (Contactor Weld & Controller Alarm)',
    verdictTone: 'moss',
    verdictLabel: 'LIVE 3D BOM MATCHED · SPLIT PAYOUT',
    verdictSummary:
      '1 Year / 1,500 Hours dual clocks passed (6.2m / 486h). Load Bank Contactor (#06) and 1.5h SRT labor approved at $427.50 CAD; ComAp IL4-AMF25 controller (#07) auto-routed to ComAp pass-through subrogation.',
    supportsColdWeatherOverride: false,
    overrideDelta: 0,
    overrideReason: '',
    standardPayout: 427.5,
    actionLabel: 'Issue Credit Memo & ComAp Packet',
    settledMessage: 'Credit Memo CM-2026-4431 ($427.50 CAD) issued; ComAp packet SUB-CA-3108 queued.',
    lineItems: [
      {
        code: 'BF-4LTHB7P-ASM06',
        description: '10kW Load Bank Power Contactor (Callout #06)',
        claimedQty: '1 EA',
        approvedQty: '1 EA',
        unitRate: 240,
        claimedAmount: 240,
        approvedAmount: 240,
        ruleNote: 'Host OEM Direct · 100% Covered',
        status: 'APPROVED',
      },
      {
        code: 'LBR-SRT-BF07',
        description: 'Control Cabinet & Load Bank Diagnostic (SRT #07)',
        claimedQty: '1.50 HRS',
        approvedQty: '1.50 HRS',
        unitRate: 125,
        claimedAmount: 187.5,
        approvedAmount: 187.5,
        ruleNote: 'Within Published SRT Cap (1.5h)',
        status: 'APPROVED',
      },
      {
        code: 'BF-4LTHB7P-ASM07',
        description: 'ComAp IL4-AMF25 Controller Module (Callout #07)',
        claimedQty: '1 EA',
        approvedQty: 'OEM DIRECT',
        unitRate: 680,
        claimedAmount: 680,
        approvedAmount: 0,
        ruleNote: 'Routed to ComAp Pass-Through Subrogation',
        status: 'OEM_PASSTHROUGH',
      },
    ],
    checklist: [
      {
        ruleId: 'CHK-01',
        label: 'Calendar Clock / GeoPoint Pad GPS',
        detail: '6.2 months since PDI (2026-06-18); GeoPoint 55.17° N, 118.79° W',
        passed: true,
      },
      {
        ruleId: 'CHK-02',
        label: 'Engine Hour Clock (1,500 Hours)',
        detail: '486.0 HRS verified via ComAp IL4-AMF25 display OCR (99.6%)',
        passed: true,
      },
      {
        ruleId: 'CHK-03',
        label: 'Live Three.js 3D Mesh → ProductContent / ProductAssoc',
        detail: 'Clicked #07 (Canopy_Left_/ComAp_) & #06 (LoadBank_) matched ProductContent → DataResource (PG BYTEA)',
        passed: true,
      },
      {
        ruleId: 'CHK-04',
        label: 'Mixed OEM Split Routing (Host OEM + ComAp)',
        detail: 'Host OEM contactor paid ($427.50); ComAp controller split to subrogation',
        passed: true,
      },
    ],
    custRequestStatuses: [
      { statusId: 'SUBMITTED', actor: 'P6 Dave Kowalski', timestamp: '12-25 04:22' },
      { statusId: 'AI_PRE_SCREENING', actor: 'AGT OCR', timestamp: '12-25 04:23' },
      { statusId: 'RULE_EVALUATED', actor: 'AGT Engine', timestamp: '12-25 04:23' },
      { statusId: 'PENDING_HUMAN_REVIEW', actor: 'P1 Queue', timestamp: '12-25 04:24' },
    ],
    priceBasisEn: 'ProductPrice (DEALER_NET / CAD · effective 2026-01-01): Load Bank Contactor $240.00',
    priceBasisZh: 'ProductPrice（DEALER_NET / CAD · 生效 2026-01-01）：假负载接触器 $240.00',
  },
  starter: {
    ...G100_ASSET_CONTEXT,
    id: 'starter',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    catalogMatchStatus: 'BOM_MATCHED',
    claimNumber: 'WC-2026-0891',
    pinX: 54,
    pinY: 54,
    partTitle: '12V Heavy-Duty Starter Motor Assembly',
    partNumber: 'ST-4420-12V',
    faultCode: 'DTC-CRK-04 (Solenoid Binding)',
    verdictTone: 'amber',
    verdictLabel: 'APPROVED WITH SRT LABOR CAP',
    verdictSummary:
      'Dual-dimension warranty clocks passed. Parts approved at dealer net ($300.00). Claimed labor (2.5 hrs) truncated to published SRT cap (1.5 hrs @ $125/hr) unless Cold-Weather Corrosion Exception is authorized.',
    supportsColdWeatherOverride: true,
    overrideDelta: 142.5,
    overrideReason:
      'Authorized +0.75 hr rusted-bolt extraction & +$48.75 winter expedite freight under Western Canada Severe Cold Policy (<-25°C).',
    standardPayout: 487.5,
    actionLabel: 'Issue Credit Memo',
    settledMessage: 'Credit Memo CM-2026-4418 issued to PowerHaus ERP Ledger.',
    lineItems: [
      {
        code: 'ST-4420-12V',
        description: 'Starter Motor Assembly (12V Heavy Duty)',
        claimedQty: '1 EA',
        approvedQty: '1 EA',
        unitRate: 300,
        claimedAmount: 300,
        approvedAmount: 300,
        ruleNote: 'Dealer Net Cost · 100% Covered',
        status: 'APPROVED',
      },
      {
        code: 'LBR-SRT-442',
        description: 'Field Replacement Labor (Red Deer Pad #14)',
        claimedQty: '2.50 HRS',
        approvedQty: '1.50 HRS',
        unitRate: 125,
        claimedAmount: 312.5,
        approvedAmount: 187.5,
        ruleNote: 'Truncated to SRT Cap (1.5 hrs max)',
        status: 'CAPPED',
      },
      {
        code: 'TRV-RD-PAD14',
        description: 'Field Travel & Mileage (180 km RT)',
        claimedQty: '180 KM',
        approvedQty: '0 KM',
        unitRate: 0.85,
        claimedAmount: 153,
        approvedAmount: 0,
        ruleNote: 'Schedule B §3: ≤200 km absorbed by retainer (cap $250)',
        status: 'CAPPED',
      },
    ],
    checklist: [
      {
        ruleId: 'CHK-01',
        label: 'Calendar Clock (24 Months)',
        detail: '18.3 months elapsed since PDI (2024-06-14); 3.0m stock ≤ 6m grace',
        passed: true,
      },
      {
        ruleId: 'CHK-02',
        label: 'Engine Hour Clock (2,000 Hours)',
        detail: '1,842.4 HRS verified via Quartz Hour Meter OCR (99.4%)',
        passed: true,
      },
      {
        ruleId: 'CHK-03',
        label: 'Component Exclusion Matrix',
        detail: 'ST-4420-12V is Electrical Core — not a wear-and-tear consumable',
        passed: true,
      },
      {
        ruleId: 'CHK-04',
        label: 'ProductMaint / FixedAssetMaint (250h/500h/1000h)',
        detail: 'FixedAssetMaint logs match ProductMaint templates & >500h PM gate',
        passed: true,
      },
    ],
    custRequestStatuses: [
      { statusId: 'SUBMITTED', actor: 'P6 Dave Kowalski', timestamp: '12-22 09:42' },
      { statusId: 'AI_PRE_SCREENING', actor: 'AGT OCR', timestamp: '12-22 09:44' },
      { statusId: 'RULE_EVALUATED', actor: 'AGT Engine', timestamp: '12-22 09:44' },
      { statusId: 'PENDING_HUMAN_REVIEW', actor: 'P1 Queue', timestamp: '12-22 09:45' },
    ],
    priceBasisEn: 'ProductPrice (DEALER_NET / CAD · effective 2026-01-01): ST-4420-12V $300.00',
    priceBasisZh: 'ProductPrice（DEALER_NET / CAD · 生效 2026-01-01）：ST-4420-12V $300.00',
  },
  engine: {
    ...G100_ASSET_CONTEXT,
    id: 'engine',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    catalogMatchStatus: 'BOM_MATCHED',
    claimNumber: 'WC-2026-0894',
    pinX: 46,
    pinY: 42,
    partTitle: 'Kubota V3800 High-Pressure Fuel Rail',
    partNumber: 'KB-V3800-FR09',
    faultCode: 'SPN-157 FMI-18 (Rail Pressure Low)',
    verdictTone: 'amber',
    verdictLabel: 'OEM PASS-THROUGH SUBROGATION',
    verdictSummary:
      'Powertrain component belongs to Tier-1 Component OEM (Kubota Canada). Dealer payout is $0.00 from distributor reserve; FieldTwin packages claim packet directly for Kubota Warranty Portal recovery.',
    supportsColdWeatherOverride: false,
    overrideDelta: 0,
    overrideReason: '',
    standardPayout: 0,
    actionLabel: 'Dispatch Kubota OEM Packet',
    settledMessage: 'Subrogation Packet SUB-KB-9921 transmitted to Kubota Canada.',
    lineItems: [
      {
        code: 'KB-V3800-FR09',
        description: 'Kubota V3800 Common Rail Assembly',
        claimedQty: '1 EA',
        approvedQty: 'OEM DIRECT',
        unitRate: 1680,
        claimedAmount: 1680,
        approvedAmount: 0,
        ruleNote: 'Routed to Kubota 36m/3000h Pass-Through',
        status: 'OEM_PASSTHROUGH',
      },
      {
        code: 'LBR-ENG-310',
        description: 'Engine Diagnostic & Rail Swap Labor',
        claimedQty: '4.00 HRS',
        approvedQty: 'OEM DIRECT',
        unitRate: 125,
        claimedAmount: 500,
        approvedAmount: 0,
        ruleNote: 'Billed to Kubota OEM Portal ($500)',
        status: 'OEM_PASSTHROUGH',
      },
    ],
    checklist: [
      {
        ruleId: 'CHK-01',
        label: 'Tier-1 Component OEM Coverage (36m / 3,000h)',
        detail: '18.3 months & 1,842.4 HRS — eligible for Kubota direct recovery',
        passed: true,
      },
      {
        ruleId: 'CHK-02',
        label: 'Distributor Margin Shield',
        detail: 'Clause §8.4 prevents double-charging distributor warranty reserve',
        passed: true,
      },
    ],
    custRequestStatuses: [
      { statusId: 'SUBMITTED', actor: 'P6 Dave Kowalski', timestamp: '12-21 15:10' },
      { statusId: 'AI_PRE_SCREENING', actor: 'AGT OCR', timestamp: '12-21 15:11' },
      { statusId: 'RULE_EVALUATED', actor: 'AGT Engine', timestamp: '12-21 15:11' },
      { statusId: 'PENDING_HUMAN_REVIEW', actor: 'P1 / P8', timestamp: '12-21 15:12' },
    ],
    priceBasisEn: 'ProductPrice (WARRANTY_REIMB / CAD): Kubota upstream cost isolated in supplier_products',
    priceBasisZh: 'ProductPrice（WARRANTY_REIMB / CAD）：Kubota 上游追偿成本隔离于 supplier_products',
  },
  filter: {
    ...G100_ASSET_CONTEXT,
    id: 'filter',
    maturityLevel: 'L3',
    has3DModel: true,
    hasBom: true,
    catalogMatchStatus: 'BOM_MATCHED',
    claimNumber: 'WC-2026-0899',
    pinX: 38,
    pinY: 48,
    partTitle: 'Primary Air Intake & Diesel Filter Kit',
    partNumber: 'FLT-G100-PM500',
    faultCode: 'PM-500 (Scheduled Maintenance)',
    verdictTone: 'crimson',
    verdictLabel: 'AUTO-REJECTED · WEAR & TEAR',
    verdictSummary:
      'Filters, belts, and routine 500-hour PM consumables are explicitly excluded under Agreement Schedule C §4.2. Zero payout authorized; dealer notified with clause citation.',
    supportsColdWeatherOverride: false,
    overrideDelta: 0,
    overrideReason: '',
    standardPayout: 0,
    actionLabel: 'Send Clause C§4.2 Rejection',
    settledMessage: 'Rejection notice with Schedule C §4.2 citation logged to PowerHaus.',
    lineItems: [
      {
        code: 'FLT-G100-PM500',
        description: 'Primary Air + Fuel Water Separator Kit',
        claimedQty: '1 KIT',
        approvedQty: '0 KIT',
        unitRate: 185,
        claimedAmount: 185,
        approvedAmount: 0,
        ruleNote: 'Excluded: Wear & Tear Consumable',
        status: 'REJECTED',
      },
      {
        code: 'LBR-PM-050',
        description: 'Routine Filter Swap Labor',
        claimedQty: '0.75 HRS',
        approvedQty: '0.00 HRS',
        unitRate: 125,
        claimedAmount: 93.75,
        approvedAmount: 0,
        ruleNote: 'Excluded: Non-Warrantable PM Service',
        status: 'REJECTED',
      },
    ],
    checklist: [
      {
        ruleId: 'CHK-01',
        label: 'Calendar & Hour Clocks',
        detail: 'Unit is in-warranty, proceeding to exclusion matrix',
        passed: true,
      },
      {
        ruleId: 'CHK-02',
        label: 'Schedule C §4.2 Exclusion Check',
        detail: 'SKU FLT-G100-PM500 matched WEAR_AND_TEAR_BLACKLIST',
        passed: false,
      },
    ],
    custRequestStatuses: [
      { statusId: 'SUBMITTED', actor: 'P5 Tom Kowalski', timestamp: '12-20 11:04' },
      { statusId: 'AI_PRE_SCREENING', actor: 'AGT OCR', timestamp: '12-20 11:05' },
      { statusId: 'RULE_EVALUATED', actor: 'AGT Engine', timestamp: '12-20 11:05' },
      { statusId: 'AUTO_REJECTED', actor: 'AGT Engine', timestamp: '12-20 11:05' },
    ],
    priceBasisEn: 'ProductPrice (LIST_PRICE / CAD): FLT-G100-PM500 $185.00 (Excluded · $0.00 Reimbursed)',
    priceBasisZh: 'ProductPrice（LIST_PRICE / CAD）：FLT-G100-PM500 $185.00（易损排除 · 赔付 $0.00）',
  },
  heater_l0: {
    ...HEATER_L0_ASSET_CONTEXT,
    id: 'heater_l0',
    maturityLevel: 'L0',
    has3DModel: false,
    hasBom: false,
    catalogMatchStatus: 'UNCATALOGED',
    supportsBomEnrichment: true,
    claimNumber: 'WC-2026-0912',
    pinX: 0,
    pinY: 0,
    partTitle: 'LH-750K Direct Product Claim (No 3D / No BOM)',
    partNumber: 'LH-750K · OCR: IGN-MOD-750',
    faultCode: 'WHOLE_UNIT / UNCATALOGED (Burner Ignition Sensor)',
    verdictTone: 'amber',
    verdictLabel: 'FALLBACK HUMAN REVIEW · L0 NO-BOM',
    verdictSummary:
      'Product LH-750K has no 3D model, no BOM tree, and no SRT baseline (L0 cold-start). Dual-dimension warranty clocks and agreement labor rate still pass deterministically; uncataloged part & missing SRT route to P1 review via fallback_policy (2.0h default cap).',
    supportsColdWeatherOverride: false,
    overrideDelta: 0,
    overrideReason: '',
    standardPayout: 460,
    actionLabel: 'Approve L0 Fallback & Issue Memo',
    settledMessage: 'Credit Memo CM-2026-4425 ($460.00 CAD) issued; IGN-MOD-750 queued for P4 BOM enrichment.',
    lineItems: [
      {
        code: 'IGN-MOD-750',
        description: 'Burner Ignition Control Module (Invoice OCR · Uncataloged)',
        claimedQty: '1 EA',
        approvedQty: '1 EA',
        unitRate: 210,
        claimedAmount: 210,
        approvedAmount: 210,
        ruleNote: 'UNCATALOGED · Routed via fallback_policy (AI advisory: non-wear)',
        status: 'APPROVED',
      },
      {
        code: 'LBR-FBK-200',
        description: 'Field Burner Diagnostic & Swap (No SRT Baseline)',
        claimedQty: '2.50 HRS',
        approvedQty: '2.00 HRS',
        unitRate: 125,
        claimedAmount: 312.5,
        approvedAmount: 250,
        ruleNote: 'fallback_policy.default_labor_cap_hours (2.0h) applied pending P1 review',
        status: 'CAPPED',
      },
    ],
    checklist: [
      {
        ruleId: 'CHK-01',
        label: 'Dual Clocks & FixedAssetMaint PM Log',
        detail: '9.4/24 mos & 648.2/2,000 HRS on PH-HT75-2025-11022 — PASS',
        passed: true,
      },
      {
        ruleId: 'CHK-02',
        label: 'fallback_policy.allow_whole_unit_claim',
        detail: 'Direct Product LH-750K claim accepted with zero BOM dependency',
        passed: true,
      },
      {
        ruleId: 'CHK-03',
        label: 'unlisted_part_action = ROUTE_TO_HUMAN_REVIEW',
        detail: 'IGN-MOD-750 marked UNCATALOGED; AI advisory: non-wear electrical module',
        passed: true,
      },
      {
        ruleId: 'CHK-04',
        label: 'missing_srt_action = APPLY_DEFAULT_CAP_THEN_REVIEW',
        detail: 'No SRT published — 2.0h fallback cap ($250 @ $125/hr) applied for P1',
        passed: true,
      },
    ],
    custRequestStatuses: [
      { statusId: 'SUBMITTED', actor: 'P5 Tom Kowalski', timestamp: '12-23 13:18' },
      { statusId: 'AI_PRE_SCREENING', actor: 'AGT OCR', timestamp: '12-23 13:19' },
      { statusId: 'RULE_EVALUATED', actor: 'AGT Fallback', timestamp: '12-23 13:19' },
      { statusId: 'PENDING_HUMAN_REVIEW', actor: 'P1 Queue', timestamp: '12-23 13:20' },
    ],
    priceBasisEn: 'ProductPrice (WARRANTY_REIMB · UNCATALOGED OCR): $210.00 pending P4 SKU pricing',
    priceBasisZh: 'ProductPrice（WARRANTY_REIMB · 未编目发票 OCR）：$210.00，待 P4 补录建档定价',
  },
};

export const REBATE_TIERS: readonly RebateTier[] = [
  { id: 't1', name: 'Tier 1 · Base', nameZh: '第 1 档 · 基础档', shortZh: '第 1 档', minCad: 0, maxCad: 750_000, rate: 0.02, badge: '2.0%' },
  { id: 't2', name: 'Tier 2 · Regional', nameZh: '第 2 档 · 区域档', shortZh: '第 2 档', minCad: 750_000, maxCad: 1_500_000, rate: 0.04, badge: '4.0%' },
  { id: 't3', name: 'Tier 3 · Premier', nameZh: '第 3 档 · 核心档', shortZh: '第 3 档', minCad: 1_500_000, maxCad: null, rate: 0.06, badge: '6.0%' },
];

export const ANNUAL_EXCLUSIVITY_QUOTA_CAD = 1_800_000;

export const INITIAL_LEDGER_ENTRIES: readonly LedgerEntry[] = [
  {
    id: 'inv-1',
    date: '2026-03-18',
    invoiceNo: 'INV-2026-1042',
    model: '6x G100-T4F Towable Diesel Generators',
    modelZh: '6 台 G100-T4F 拖车式柴油发电机',
    units: 6,
    type: 'PURCHASE',
    amountCad: 411_000,
    status: 'POSTED',
  },
  {
    id: 'inv-2',
    date: '2026-06-09',
    invoiceNo: 'INV-2026-1198',
    model: '8x LH-750K Flameless Industrial Heaters',
    modelZh: '8 台 LH-750K 无焰工业加热器',
    units: 8,
    type: 'PURCHASE',
    amountCad: 528_000,
    status: 'POSTED',
  },
  {
    id: 'inv-3',
    date: '2026-09-22',
    invoiceNo: 'INV-2026-1405',
    model: '10x LT-LED-20K Solar-Hybrid Light Towers',
    modelZh: '10 台 LT-LED-20K 光柴混合照明灯塔',
    units: 10,
    type: 'PURCHASE',
    amountCad: 549_500,
    status: 'POSTED',
  },
  {
    id: 'inv-4',
    date: '2026-11-04',
    invoiceNo: 'CR-2026-0087',
    model: '1x G100-T4F Transit Damage Credit Return',
    modelZh: '1 台 G100-T4F 运输受损红字退货',
    units: -1,
    type: 'CREDIT_RETURN',
    amountCad: -68_500,
    status: 'REVERSED',
  },
];
