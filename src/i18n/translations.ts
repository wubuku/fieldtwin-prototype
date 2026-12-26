export type Locale = 'en' | 'zh';

export interface TranslationDictionary {
  readonly nav: {
    readonly subtitle: string;
    readonly activeAgreement: string;
    readonly territory: string;
    readonly commandOverview: string;
    readonly commandSub: string;
    readonly warrantyWorkbench: string;
    readonly warrantySub: string;
    readonly rebatesQuota: string;
    readonly rebatesSub: string;
    readonly ruleEngine: string;
    readonly ruleEngineStatus: string;
    readonly operatorRole: string;
  };
  readonly home: {
    readonly liveBadge: string;
    readonly heroTitleLine1: string;
    readonly heroTitleLine2: string;
    readonly openWarrantyBtn: string;
    readonly simulateRebatesBtn: string;
    readonly canBusSynced: string;
    readonly selectedBomNode: string;
    readonly calendarClock: string;
    readonly engineHourClock: string;
    readonly clickPinHint: string;
    readonly coldAdvisory: string;
    readonly dispatchQueueTitle: string;
    readonly dispatchQueueSub: string;
    readonly contractPulseLabel: string;
    readonly activeExclusive: string;
    readonly ytdNetPurchases: string;
    readonly toTier3Cliff: string;
    readonly unlocksRetro: string;
    readonly tier3CliffTitle: string;
    readonly tier3CliffDesc: string;
    readonly serializedFleet: string;
    readonly unitsSuffix: string;
    readonly autoAdjudicated: string;
    readonly openRebatesSimulatorBtn: string;
    readonly archLabel: string;
    readonly archTitle: string;
    readonly archHint: string;
    readonly archXrayLabel: string;
    readonly archXrayActive: string;
  };
  readonly warranty: {
    readonly backToHome: string;
    readonly pageTitle: string;
    readonly dualClockVerified: string;
    readonly faultLocalization: string;
    readonly tabLightTower3D: string;
    readonly tabStarter: string;
    readonly tabEngine: string;
    readonly tabFilter: string;
    readonly tabHeaterL0: string;
    readonly calendarClock: string;
    readonly inWarranty: string;
    readonly engineHourClock: string;
    readonly usedSuffix: string;
    readonly limitPrefix: string;
    readonly inspectOcr: string;
    readonly fieldDispatchNote: string;
    readonly faultCodePrefix: string;
    readonly deterministicEval: string;
    readonly partsAndLabor: string;
    readonly colItem: string;
    readonly colClaimed: string;
    readonly colApproved: string;
    readonly coldOverrideTitle: string;
    readonly finalAuthorized: string;
    readonly includesOverride: string;
    readonly ocrExtracted: string;
  };
  readonly rebates: {
    readonly backToHome: string;
    readonly pageTitle: string;
    readonly subtitleSuffix: string;
    readonly modeIncremental: string;
    readonly modeCliff: string;
    readonly resetSimulated: string;
    readonly simulateOrder: string;
    readonly netYtdLabel: string;
    readonly onlyPrefix: string;
    readonly neededForTier3: string;
    readonly tier3Unlocked: string;
    readonly deltaVsIncremental: string;
    readonly accruedRebate: string;
    readonly fy26Accrual: string;
    readonly exclusivityQuota: string;
    readonly exclusivitySecured: string;
    readonly exclusivityRemainingSuffix: string;
    readonly creditReturnNotice: string;
    readonly ledgerTitle: string;
    readonly postedEventsSuffix: string;
    readonly colDate: string;
    readonly colDoc: string;
    readonly colDesc: string;
    readonly colUnits: string;
    readonly colNet: string;
    readonly colStatus: string;
  };
  readonly hotspots: Record<
    'starter' | 'engine' | 'hourmeter' | 'alternator',
    {
      readonly label: string;
      readonly badgeText: string;
      readonly summary: string;
      readonly metricLabel: string;
      readonly ctaLabel: string;
    }
  >;
  readonly layers: Record<
    'layer-1' | 'layer-2' | 'layer-3' | 'layer-4',
    {
      readonly title: string;
      readonly subtitle: string;
      readonly badge: string;
      readonly field1Label: string;
      readonly field1Value: string;
      readonly field2Label: string;
      readonly field2Value: string;
      readonly outcomeLabel: string;
      readonly outcomeValue: string;
      readonly ctaLabel: string;
    }
  >;
  readonly queue: Record<
    'q-1' | 'q-2' | 'q-3',
    {
      readonly tag: string;
      readonly title: string;
      readonly location: string;
      readonly timestamp: string;
      readonly ctaLabel: string;
    }
  >;
  readonly dispatch: {
    readonly ambientTemp: string;
    readonly quote: string;
  };
  readonly evidence: Record<
    'hourmeter' | 'nameplate',
    {
      readonly title: string;
      readonly subtitle: string;
      readonly confidence: string;
    }
  >;
  readonly scenarios: Record<
    'starter' | 'engine' | 'filter' | 'heater_l0' | 'lighttower_3d',
    {
      readonly partTitle: string;
      readonly faultCode: string;
      readonly verdictLabel: string;
      readonly verdictSummary: string;
      readonly overrideReason: string;
      readonly actionLabel: string;
      readonly settledMessage: string;
    }
  >;
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  en: {
    nav: {
      subtitle: 'Asset & Dealer OS',
      activeAgreement: 'Active Agreement',
      territory: 'Alberta & Northeastern BC',
      commandOverview: 'Command Overview',
      commandSub: 'Fleet & Twin Pulse',
      warrantyWorkbench: 'Warranty Workbench',
      warrantySub: '3D BOM & SRT Claims',
      rebatesQuota: 'Rebates & Quota',
      rebatesSub: 'FY26 Tiered Ledger',
      ruleEngine: 'Rule Engine',
      ruleEngineStatus: 'v1.0.0 LIVE',
      operatorRole: 'Lead Warranty Adjudicator',
    },
    home: {
      liveBadge: 'LIVE ASSET TWIN · WESTERN CANADA',
      heroTitleLine1: 'Every Serialized Machine.',
      heroTitleLine2: 'Bound Directly to Its Contract.',
      openWarrantyBtn: 'Open Warranty Workbench',
      simulateRebatesBtn: 'Simulate FY26 Rebates',
      canBusSynced: 'CAN-BUS SYNCED',
      selectedBomNode: 'Selected BOM Node',
      calendarClock: 'Calendar Warranty Clock',
      engineHourClock: 'Engine Hour Meter Clock',
      clickPinHint: 'Click any pin on the cutaway model',
      coldAdvisory: 'SEVERE COLD ADVISORY · -28°C',
      dispatchQueueTitle: 'Field Dispatch & Adjudication Queue',
      dispatchQueueSub:
        '3 live events linking field service reports directly to PowerHaus warranty reserves and FY26 rebate tiers.',
      contractPulseLabel: 'FY26 Dealer Contract Pulse',
      activeExclusive: 'ACTIVE EXCLUSIVE',
      ytdNetPurchases: 'YTD Net Purchases',
      toTier3Cliff: 'To Tier-3 Cliff',
      unlocksRetro: 'UNLOCKS 6.0% RETRO',
      tier3CliffTitle: 'Tier-3 Retroactive Cliff ($1.50M)',
      tier3CliffDesc:
        'One 2-unit generator order before Dec 31 retroactively lifts all FY26 volume from 4.0% to 6.0% (+$33.2K credit memo).',
      serializedFleet: 'Serialized Fleet',
      unitsSuffix: 'Units',
      autoAdjudicated: 'Auto-Adjudicated',
      openRebatesSimulatorBtn: 'Open FY26 Rebates & Quota Simulator',
      archLabel: 'End-to-End Closed Loop',
      archTitle: 'From Oilfield Machine State to Settled Credit Memo',
      archHint: 'Click any step to inspect how this unit flows through FieldTwin',
      archXrayLabel: 'Architecture X-Ray',
      archXrayActive: 'Schema Binding Exposed',
    },
    warranty: {
      backToHome: 'Back to Command Overview',
      pageTitle: 'Warranty Claim Adjudication Workbench',
      dualClockVerified: 'DUAL-CLOCK VERIFIED',
      faultLocalization: '3D BOM Fault Localization',
      tabLightTower3D: 'BF-4LTHB7P (Live 3D)',
      tabStarter: 'Starter Motor',
      tabEngine: 'Kubota OEM',
      tabFilter: 'Air Filter',
      tabHeaterL0: 'LH-750K (L0 No BOM)',
      calendarClock: 'Calendar Clock',
      inWarranty: 'IN WARRANTY',
      engineHourClock: 'Engine Hour Clock',
      usedSuffix: 'USED',
      limitPrefix: 'Limit',
      inspectOcr: 'INSPECT OCR',
      fieldDispatchNote: 'Field Dispatch Note',
      faultCodePrefix: 'Fault Code:',
      deterministicEval: 'Deterministic Rule Evaluation',
      partsAndLabor: 'Parts & SRT Labor Breakdown',
      colItem: 'Item',
      colClaimed: 'Claimed',
      colApproved: 'Approved',
      coldOverrideTitle: 'Cold-Weather Corrosion Exception (Human Override)',
      finalAuthorized: 'Final Authorized Settlement',
      includesOverride: 'Includes +$142.50 CAD Severe Cold Exception',
      ocrExtracted: 'OCR Extracted:',
    },
    rebates: {
      backToHome: 'Back to Command Overview',
      pageTitle: 'Tiered Rebates & Annual Exclusivity Quota',
      subtitleSuffix: 'FY26 Settlement Window',
      modeIncremental: 'INCREMENTAL',
      modeCliff: 'CLIFF_RETROACTIVE',
      resetSimulated: 'Reset Simulated Invoice',
      simulateOrder: 'Simulate +$400K CAD Order',
      netYtdLabel: 'Net Qualifying YTD Volume (Post Return Reversals)',
      onlyPrefix: 'Only',
      neededForTier3: 'needed to unlock Tier-3 (6.0%) retroactive cliff.',
      tier3Unlocked: 'Tier-3 Premier (6.0%) unlocked — full retroactive catch-up applied!',
      deltaVsIncremental: 'Delta vs Incremental:',
      accruedRebate: 'Accrued Rebate Credit',
      fy26Accrual: 'FY26 ACCRUAL',
      exclusivityQuota: 'Annual Exclusivity Quota',
      exclusivitySecured: 'Western Canada Territorial Exclusivity secured for FY27.',
      exclusivityRemainingSuffix: 'remaining to retain Alberta & BC exclusive rights.',
      creditReturnNotice:
        'Credit return CR-2026-0087 (-$68,500) automatically deducted before tier evaluation.',
      ledgerTitle: 'FY26 Qualifying Purchase & Credit Return Ledger',
      postedEventsSuffix: 'Posted Events',
      colDate: 'Date',
      colDoc: 'Document',
      colDesc: 'Equipment Description',
      colUnits: 'Units',
      colNet: 'Qualifying Net',
      colStatus: 'Status',
    },
    hotspots: {
      starter: {
        label: '12V-HD Starter Assembly',
        badgeText: 'CLAIM #WC-2026-0891',
        summary:
          'Solenoid binding reported during -28°C cold soak at Red Deer Pad #14. Standard SRT cap applied (1.5 hrs @ $125/hr); Cold-Weather Corrosion Exception available.',
        metricLabel: 'Deterministic Payout',
        ctaLabel: 'Open Claim Workbench',
      },
      engine: {
        label: 'Kubota V3800 Tier-4F Block',
        badgeText: 'OEM SUBROGATION',
        summary:
          'Covered directly under Kubota Canada 36-month / 3,000-hour pass-through engine warranty. FieldTwin auto-generates OEM subrogation packet without hitting dealer margin.',
        metricLabel: 'Pass-Through Coverage',
        ctaLabel: 'Inspect OEM Routing',
      },
      hourmeter: {
        label: 'Quartz Hour Meter & Telemetry',
        badgeText: 'OCR 99.4% VERIFIED',
        summary:
          'Analog quartz odometer photo verified at 1,842.4 HRS against CAN-bus heartbeat. Dual-dimension warranty clock passes both Calendar (18.3/24m) and Hours (1,842/2,000h).',
        metricLabel: 'Verified Runtime',
        ctaLabel: 'Inspect Field Evidence',
      },
      alternator: {
        label: 'Stamford Brushless Alternator',
        badgeText: 'NOMINAL · IN-WARRANTY',
        summary:
          '480/277V 3-phase prime power head operating within thermal tolerance. Tied to PowerHaus FY26 Tiered Distribution Agreement qualifying volume.',
        metricLabel: 'Unit Qualifying Value',
        ctaLabel: 'View FY26 Rebate Ledger',
      },
    },
    layers: {
      'layer-1': {
        title: 'Serialized Asset Ledger',
        subtitle: 'Physical unit identity, commissioning date & verified hour-meter clock',
        badge: '184 LIVE UNITS',
        field1Label: 'Live Unit Example',
        field1Value: 'PH-G100-2024-88412 · G100-T4F',
        field2Label: 'Verified Field Clock',
        field2Value: '1,842.4 HRS · Red Deer Pad #14, AB (-28°C)',
        outcomeLabel: 'Why It Matters',
        outcomeValue: 'Ends spreadsheet disputes over when warranty coverage started.',
        ctaLabel: 'Inspect Unit',
      },
      'layer-2': {
        title: 'Unified Product & Optional BOM',
        subtitle: 'L0→L3 progressive: runs with zero 3D/BOM, or binds temporal ProductAssoc & SRT',
        badge: 'L0–L3 FLEXIBLE',
        field1Label: 'ProductAssoc / Direct SKU',
        field1Value: 'ST-4420-12V (L3) · LH-750K (L0 Direct)',
        field2Label: 'Bound Repair Policy',
        field2Value: 'SRT 1.5h Cap or fallback_policy 2.0h Cap',
        outcomeLabel: 'Why It Matters',
        outcomeValue: 'Zero cold-start blocker: ship claims on Day 1 and enrich BOM/3D incrementally.',
        ctaLabel: 'Inspect Product BOM',
      },
      'layer-3': {
        title: 'Executable Contract Rules',
        subtitle: 'Turns PDF dealer agreements into deterministic rebate, quota & warranty math',
        badge: 'DETERMINISTIC',
        field1Label: 'Active Agreement',
        field1Value: 'PowerHaus FY26 · AGR-CA-2026-PH01',
        field2Label: 'Live Triggered Clauses',
        field2Value: 'Dual-Clock PASS + Tier-3 Cliff ($80K away)',
        outcomeLabel: 'Why It Matters',
        outcomeValue: 'Zero manual spreadsheet errors on retroactive rebates or exclusions.',
        ctaLabel: 'Simulate Rules',
      },
      'layer-4': {
        title: 'Autonomous ERP Settlement',
        subtitle: 'Auditable Credit Memos & OEM subrogation packets with human override trail',
        badge: 'AUDIT-READY',
        field1Label: 'Generated Settlement',
        field1Value: 'Credit Memo CM-2026-4418 ($487.50)',
        field2Label: 'Human-in-the-Loop Control',
        field2Value: 'Optional -28°C Cold Override (+$142.50 CAD)',
        outcomeLabel: 'Why It Matters',
        outcomeValue: 'AI computes every dollar; experienced managers still make the final call.',
        ctaLabel: 'Adjudicate',
      },
    },
    queue: {
      'q-1': {
        tag: 'WARRANTY · READY',
        title: 'Claim #WC-2026-0891 — G100-T4F Starter Assembly',
        location: 'Red Deer Pad #14, AB · Tech Dave Kowalski (-28°C)',
        timestamp: '14 mins ago',
        ctaLabel: 'Adjudicate',
      },
      'q-2': {
        tag: 'QUOTA CLIFF · $80K AWAY',
        title: 'PowerHaus FY26 Tier-3 Retroactive Rebate Threshold',
        location: 'Western Canada Exclusive Agreement · $1.42M / $1.50M CAD',
        timestamp: 'Q4 Window Active',
        ctaLabel: 'Simulate Cliff',
      },
      'q-3': {
        tag: 'OEM SUBROGATION',
        title: 'Kubota V3800 Injector Rail — Pass-Through Routing',
        location: 'Fort McMurray Staging Yard · 1,842.4 HRS Logged',
        timestamp: '2 hrs ago',
        ctaLabel: 'Review Route',
      },
    },
    dispatch: {
      ambientTemp: '-28°C (-18°F) Cold Soak',
      quote:
        'Arrived at Pad #14 before shift change. Unit sat through 36 hours of blowing snow at -28°C. Starter solenoid housing had ice-salt intrusion at the lower flange—took an extra 45 minutes with a portable propane torch and dielectric prep just to free the rusted mounting bolts safely without stripping the bellhousing.',
    },
    evidence: {
      hourmeter: {
        title: 'Quartz Hour Meter',
        subtitle: 'Control Panel Photo · Frost Bezel',
        confidence: 'OCR 99.4% · PASS (< 2,000 HRS)',
      },
      nameplate: {
        title: 'Riveted Serial Nameplate',
        subtitle: 'Chassis Frame Plate · G100-T4F',
        confidence: 'MATCH · 100% VERIFIED',
      },
    },
    scenarios: {
      starter: {
        partTitle: '12V Heavy-Duty Starter Motor Assembly',
        faultCode: 'DTC-CRK-04 (Solenoid Binding)',
        verdictLabel: 'APPROVED WITH SRT LABOR CAP',
        verdictSummary:
          'Dual-dimension warranty clocks passed. Parts approved at dealer net ($300.00). Claimed labor (2.5 hrs) truncated to published SRT cap (1.5 hrs @ $125/hr) unless Cold-Weather Corrosion Exception is authorized.',
        overrideReason:
          'Authorized +0.75 hr rusted-bolt extraction & +$48.75 winter expedite freight under Western Canada Severe Cold Policy (<-25°C).',
        actionLabel: 'Issue Credit Memo',
        settledMessage: 'Credit Memo CM-2026-4418 issued to PowerHaus ERP Ledger.',
      },
      engine: {
        partTitle: 'Kubota V3800 High-Pressure Fuel Rail',
        faultCode: 'SPN-157 FMI-18 (Rail Pressure Low)',
        verdictLabel: 'OEM PASS-THROUGH SUBROGATION',
        verdictSummary:
          'Powertrain component belongs to Tier-1 Component OEM (Kubota Canada). Dealer payout is $0.00 from distributor reserve; FieldTwin packages claim packet directly for Kubota Warranty Portal recovery.',
        overrideReason: '',
        actionLabel: 'Dispatch Kubota OEM Packet',
        settledMessage: 'Subrogation Packet SUB-KB-9921 transmitted to Kubota Canada.',
      },
      filter: {
        partTitle: 'Primary Air Intake & Diesel Filter Kit',
        faultCode: 'PM-500 (Scheduled Maintenance)',
        verdictLabel: 'AUTO-REJECTED · WEAR & TEAR',
        verdictSummary:
          'Filters, belts, and routine 500-hour PM consumables are explicitly excluded under Agreement Schedule C §4.2. Zero payout authorized; dealer notified with clause citation.',
        overrideReason: '',
        actionLabel: 'Send Clause C§4.2 Rejection',
        settledMessage: 'Rejection notice with Schedule C §4.2 citation logged to PowerHaus.',
      },
      heater_l0: {
        partTitle: 'LH-750K Direct Product Claim (No 3D / No BOM)',
        faultCode: 'WHOLE_UNIT / UNCATALOGED (Burner Ignition Sensor)',
        verdictLabel: 'FALLBACK REVIEW · L0 NO-BOM',
        verdictSummary:
          'Product LH-750K has no 3D model, no BOM tree, and no SRT baseline (L0 cold-start). Dual-dimension clocks and labor rate pass deterministically; uncataloged part & missing SRT route to P1 via fallback_policy (2.0h cap).',
        overrideReason: '',
        actionLabel: 'Approve L0 Fallback & Issue Memo',
        settledMessage:
          'Credit Memo CM-2026-4425 ($460.00 CAD) issued; IGN-MOD-750 queued for P4 BOM enrichment.',
      },
      lighttower_3d: {
        partTitle: 'BlueForce 4LTHB7+ ComAp Control & 10kW Load Bank',
        faultCode: 'COMAP-CAN-07 (Contactor Weld & Controller Alarm)',
        verdictLabel: 'LIVE 3D BOM MATCHED · SPLIT PAYOUT',
        verdictSummary:
          '1 Year / 1,500 Hours dual clocks passed (6.2m / 486h). Load Bank Contactor (#06) and 1.5h SRT labor approved at $427.50 CAD; ComAp IL4-AMF25 controller (#07) auto-routed to ComAp pass-through subrogation.',
        overrideReason: '',
        actionLabel: 'Issue Credit Memo & ComAp Packet',
        settledMessage:
          'Credit Memo CM-2026-4431 ($427.50 CAD) issued; ComAp packet SUB-CA-3108 queued.',
      },
    },
  },
  zh: {
    nav: {
      subtitle: '设备孪生与经销结算 OS',
      activeAgreement: '当前生效协议',
      territory: '阿尔伯塔 & 不列颠哥伦比亚东北部',
      commandOverview: '总览首页',
      commandSub: '设备孪生与合同脉动',
      warrantyWorkbench: '质保理赔工作台',
      warrantySub: '3D BOM 与 SRT 工时核定',
      rebatesQuota: '阶梯返利与配额',
      rebatesSub: 'FY26 返利台账推演',
      ruleEngine: '规则引擎',
      ruleEngineStatus: 'v1.0.0 运行中',
      operatorRole: '首席质保理赔经理',
    },
    home: {
      liveBadge: '实时设备数字孪生 · 加拿大西部油田',
      heroTitleLine1: '每一台序列号设备，',
      heroTitleLine2: '直连它的经销合同与结算账本。',
      openWarrantyBtn: '进入质保理赔工作台',
      simulateRebatesBtn: '推演 FY26 阶梯返利',
      canBusSynced: 'CAN-BUS 遥测已同步',
      selectedBomNode: '当前选中 BOM 节点',
      calendarClock: '日历质保时钟',
      engineHourClock: '发动机小时表时钟',
      clickPinHint: '点击 3D 剖面模型上的任意部件热点',
      coldAdvisory: '极寒预警 · -28°C',
      dispatchQueueTitle: '现场调度与待办核定队列',
      dispatchQueueSub:
        '3 条实时油田事件，直接关联 PowerHaus 质保准备金与 FY26 阶梯返利门槛。',
      contractPulseLabel: 'FY26 经销商合同脉动',
      activeExclusive: '独家代理生效中',
      ytdNetPurchases: '本财年净采购额',
      toTier3Cliff: '距第 3 档跃迁仅差',
      unlocksRetro: '触发 6.0% 全额追溯',
      tier3CliffTitle: '第 3 档全额追溯门槛（$1.50M CAD）',
      tier3CliffDesc:
        '12 月 31 日前只需再下 2 台发电机订单，即可将全年采购返利从 4.0% 整体追溯提升至 6.0%（额外释放 $33.2K 贷项凭证）。',
      serializedFleet: '在网序列号设备',
      unitsSuffix: '台',
      autoAdjudicated: '规则引擎自动核定率',
      openRebatesSimulatorBtn: '进入 FY26 返利与年度配额推演',
      archLabel: '端到端业务闭环',
      archTitle: '一台油田设备如何从现场状态直达财务结算',
      archHint: '点击任意步骤，查看当前机组在对应环节的实际流转结果',
      archXrayLabel: '架构透视',
      archXrayActive: '底层 Schema 映射已展开',
    },
    warranty: {
      backToHome: '返回总览首页',
      pageTitle: '质保理赔与人工费核定工作台',
      dualClockVerified: '双维度时钟已核验',
      faultLocalization: '3D BOM 故障部件定位',
      tabLightTower3D: 'BF-4LTHB7P (实时 3D)',
      tabStarter: '起动马达',
      tabEngine: '久保田 OEM 发动机',
      tabFilter: '空气滤芯',
      tabHeaterL0: 'LH-750K (无BOM/无3D)',
      calendarClock: '日历质保时钟',
      inWarranty: '在保期内',
      engineHourClock: '小时表质保时钟',
      usedSuffix: '已消耗',
      limitPrefix: '上限',
      inspectOcr: '大图核验 OCR',
      fieldDispatchNote: '现场技师调度手记',
      faultCodePrefix: '故障码：',
      deterministicEval: '确定性规则引擎校验清单',
      partsAndLabor: '配件与 SRT 标准工时明细',
      colItem: '申报项目',
      colClaimed: '经销商申报',
      colApproved: '系统核定',
      coldOverrideTitle: '极寒腐蚀例外（人工覆写放行）',
      finalAuthorized: '最终核定赔付金额',
      includesOverride: '已包含 +$142.50 CAD 极寒例外补贴',
      ocrExtracted: 'OCR 自动识别结果：',
    },
    rebates: {
      backToHome: '返回总览首页',
      pageTitle: '累计阶梯返利与独家代理年度考核',
      subtitleSuffix: 'FY26 年度结算窗口',
      modeIncremental: '超额累进 (INCREMENTAL)',
      modeCliff: '全额追溯 (CLIFF)',
      resetSimulated: '重置模拟订单',
      simulateOrder: '模拟录入 +$400K CAD 订单',
      netYtdLabel: '本财年合格净采购额（已扣除退货红字冲销）',
      onlyPrefix: '仅差',
      neededForTier3: '即可触发第 3 档（6.0%）全额追溯跃迁。',
      tier3Unlocked: '已解锁第 3 档 Premier（6.0%）— 全额追溯补差已生效！',
      deltaVsIncremental: '较超额累进多得返利：',
      accruedRebate: '当前应计返利贷项',
      fy26Accrual: 'FY26 应计',
      exclusivityQuota: '独家代理年度最低考核指标',
      exclusivitySecured: '已达标！成功锁定 FY27 加拿大西部独家代理权。',
      exclusivityRemainingSuffix: '即可保住阿尔伯塔与 BC 省独家代理权。',
      creditReturnNotice:
        '退货红字凭证 CR-2026-0087（-$68,500）已在阶梯定档前自动扣减。',
      ledgerTitle: 'FY26 合格采购发票与退货红字台账',
      postedEventsSuffix: '笔已入账流水',
      colDate: '日期',
      colDoc: '单据号',
      colDesc: '设备明细',
      colUnits: '台数',
      colNet: '合格净额',
      colStatus: '状态',
    },
    hotspots: {
      starter: {
        label: '12V 重载起动马达总成',
        badgeText: '索赔 #WC-2026-0891',
        summary:
          'Red Deer 14 号井场 -28°C 极寒冷浸后报电磁开关卡滞。规则引擎按标准 SRT 上限截断工时（1.5h @ $125/h），支持开启极寒腐蚀人工覆写。',
        metricLabel: '规则引擎核定额',
        ctaLabel: '进入理赔工作台',
      },
      engine: {
        label: '久保田 V3800 Tier-4F 发动机',
        badgeText: 'OEM 穿透转嫁',
        summary:
          '直属久保田加拿大 36 个月 / 3,000 小时原厂穿透质保。FieldTwin 自动打包代位追偿材料直发 OEM 门户，不消耗经销商质保准备金。',
        metricLabel: '原厂穿透保修期',
        ctaLabel: '查看 OEM 转嫁路由',
      },
      hourmeter: {
        label: '石英模拟小时表与遥测模块',
        badgeText: 'OCR 99.4% 已核验',
        summary:
          '现场实拍小时表 OCR 读数 1,842.4 HRS，与 CAN-bus 心跳一致。日历（18.3/24月）与小时（1,842/2,000h）双维度时钟全部通过。',
        metricLabel: '已核验运行时长',
        ctaLabel: '核验现场实拍证据',
      },
      alternator: {
        label: '斯坦福无刷交流发电机头',
        badgeText: '工况正常 · 在保',
        summary:
          '480/277V 三相主用发电机组热工况正常，整机货值已自动计入 PowerHaus FY26 阶梯经销协议合格采购池。',
        metricLabel: '整机合格计档货值',
        ctaLabel: '查看 FY26 返利台账',
      },
    },
    layers: {
      'layer-1': {
        title: '序列号设备数字账本',
        subtitle: '单台设备唯一身份、投运日期与双维度质保时钟',
        badge: '184 台在网',
        field1Label: '当前在网实例',
        field1Value: 'PH-G100-2024-88412 · G100-T4F',
        field2Label: '现场实测时钟',
        field2Value: '1,842.4 小时 · Red Deer 14 号井场 (-28°C)',
        outcomeLabel: '解决什么痛点',
        outcomeValue: '替代手工 Excel 台账，彻底消除质保起算日与小时数扯皮。',
        ctaLabel: '查看机组',
      },
      'layer-2': {
        title: '统一 Product 与可选 BOM（L0→L3）',
        subtitle: '零冷启动阻塞——无 3D/无 BOM 照常直报，有 BOM/3D 自动增强时态关联与热点',
        badge: 'L0–L3 渐进演进',
        field1Label: '时态 BOM / 单品直报',
        field1Value: 'ST-4420-12V (L3) · LH-750K (L0 直报)',
        field2Label: '绑定维修与兜底标准',
        field2Value: 'SRT 1.5h 封顶或 fallback_policy 2.0h 兜底',
        outcomeLabel: '解决什么痛点',
        outcomeValue: '新机型 Day 1 即可流转全链路，随理赔逐步沉淀 ProductAssoc 与 3D 孪生。',
        ctaLabel: '查看产品 BOM',
      },
      'layer-3': {
        title: '可执行合同规则引擎',
        subtitle: '把静态 PDF 经销合同转化为确定性阶梯返利、独家配额与免责算账逻辑',
        badge: '确定性算账',
        field1Label: '当前生效协议',
        field1Value: 'PowerHaus FY26 · AGR-CA-2026-PH01',
        field2Label: '实时命中条款',
        field2Value: '双时钟通过 + 距第 3 档追溯跃迁仅差 $80K',
        outcomeLabel: '解决什么痛点',
        outcomeValue: '全额追溯返利、退货冲销与易损件免责全部自动算清，零歧义。',
        ctaLabel: '推演合同规则',
      },
      'layer-4': {
        title: '自动化 ERP 结算闭环',
        subtitle: '一键生成可审计贷项凭证与原厂追偿包，保留人工覆写审批轨迹',
        badge: '可审计入账',
        field1Label: '自动产出凭证',
        field1Value: '贷项凭证 CM-2026-4418 ($487.50 CAD)',
        field2Label: '人工拍板覆写',
        field2Value: '支持授权 -28°C 极寒例外补贴 (+$142.50 CAD)',
        outcomeLabel: '解决什么痛点',
        outcomeValue: 'AI 负责算清每一分钱，资深经理结合现场人情味做最终拍板。',
        ctaLabel: '进入理赔审批',
      },
    },
    queue: {
      'q-1': {
        tag: '质保理赔 · 待拍板',
        title: '索赔单 #WC-2026-0891 — G100-T4F 起动马达总成',
        location: '阿尔伯塔 Red Deer 14 号井场 · 技师 Dave Kowalski (-28°C)',
        timestamp: '14 分钟前',
        ctaLabel: '立即核定',
      },
      'q-2': {
        tag: '返利跃迁 · 仅差 $80K',
        title: 'PowerHaus FY26 第 3 档全额追溯返利临界预警',
        location: '加拿大西部独家协议 · $1.42M / $1.50M CAD',
        timestamp: 'Q4 结算窗口',
        ctaLabel: '推演跃迁',
      },
      'q-3': {
        tag: 'OEM 穿透追偿',
        title: '久保田 V3800 高压共轨油轨 — 原厂质保转嫁路由',
        location: '麦克默里堡设备站场 · 累计 1,842.4 小时',
        timestamp: '2 小时前',
        ctaLabel: '查看路由',
      },
    },
    dispatch: {
      ambientTemp: '-28°C (-18°F) 极寒冷浸',
      quote:
        '早班交接前赶到 14 号井场。机组在 -28°C 暴雪里连续冷浸了 36 小时，起动马达电磁阀下法兰结了融雪盐冰壳——我拿便携丙烷喷枪配合绝缘除锈剂多花了 45 分钟，才在不滑丝伤及飞轮壳的前提下把锈死螺栓安全拆下来。',
    },
    evidence: {
      hourmeter: {
        title: '石英模拟小时表实拍',
        subtitle: '控制面板表盘 · 边缘结霜',
        confidence: 'OCR 99.4% · 通过（< 2,000 小时）',
      },
      nameplate: {
        title: '铆接金属序列号铭牌',
        subtitle: '底盘大梁铭牌 · G100-T4F',
        confidence: '序列号 100% 匹配',
      },
    },
    scenarios: {
      starter: {
        partTitle: '12V 重载起动马达总成',
        faultCode: 'DTC-CRK-04（电磁开关卡滞）',
        verdictLabel: '核准赔付（触发 SRT 工时封顶）',
        verdictSummary:
          '日历与小时表双维度时钟全部通过。配件按经销商净价（$300.00）全额核准；申报工时 2.5 小时按标准 SRT 上限截断为 1.5 小时（$125/h），除非人工授权开启极寒腐蚀例外。',
        overrideReason:
          '依据加拿大西部极寒工况政策（<-25°C），批准追加 +0.75 小时锈死螺栓拆装工时及 +$48.75 冬季加急件运费。',
        actionLabel: '签发贷项凭证 (Credit Memo)',
        settledMessage: '贷项凭证 CM-2026-4418 已签发并同步至 PowerHaus ERP 台账。',
      },
      engine: {
        partTitle: '久保田 V3800 高压共轨油轨',
        faultCode: 'SPN-157 FMI-18（油轨压力偏低）',
        verdictLabel: 'OEM 穿透转嫁（不扣经销储备金）',
        verdictSummary:
          '该部件属于核心外购件原厂（Kubota Canada）穿透质保范围。经销商准备金支出 $0.00，FieldTwin 自动打包证据链直推对应外购件原厂质保门户完成代位追偿。',
        overrideReason: '',
        actionLabel: '发送久保田 OEM 追偿包',
        settledMessage: '代位追偿数据包 SUB-KB-9921 已发送至 Kubota Canada 质保门户。',
      },
      filter: {
        partTitle: '主空滤与柴油油水分离滤芯套装',
        faultCode: 'PM-500（例行 500 小时保养）',
        verdictLabel: '规则引擎自动拒赔 · 易损件免责',
        verdictSummary:
          '滤芯、皮带及例行 500 小时保养耗材在《经销协议附件 C §4.2》中明确列为非保修易损件。核定金额 $0.00，已自动附带条款引用通知经销商。',
        overrideReason: '',
        actionLabel: '发送附件 C§4.2 拒赔通知',
        settledMessage: '已向 PowerHaus 发送附带条款附件 C §4.2 引用的正式拒赔通知。',
      },
      heater_l0: {
        partTitle: 'LH-750K 单品直接报修（无 3D / 无 BOM）',
        faultCode: 'WHOLE_UNIT / UNCATALOGED（燃烧器点火传感器）',
        verdictLabel: '按 fallback_policy 转人工核定 · L0 无BOM',
        verdictSummary:
          '产品 LH-750K 尚未建 3D 模型、无 BOM 树且无 SRT 工时基线（L0 冷启动）。双维在保时钟、500h 保养与协议人工费率仍 100% 自动通过；未编目配件与缺省工时按 fallback_policy（默认 2.0h 封顶）路由 P1 人工核定。',
        overrideReason: '',
        actionLabel: '核准 L0 兜底赔付并签发贷项单',
        settledMessage:
          '贷项凭证 CM-2026-4425（$460.00 CAD）已签发，并将 IGN-MOD-750 推送给 P4 沉淀为 ProductAssoc / SRT 候选。',
      },
      lighttower_3d: {
        partTitle: 'BlueForce 4LTHB7+ ComAp 控制柜与 10kW 假负载',
        faultCode: 'COMAP-CAN-07（接触器粘连与主控通信告警）',
        verdictLabel: '实时 3D BOM 命中 · 混合拆单核定',
        verdictSummary:
          '1 年 / 1,500 小时双维质保时钟全部通过（6.2 月 / 486 小时）。假负载接触器（#06）与 1.5h SRT 工时核准赔付 $427.50 CAD；ComAp IL4-AMF25 主控模块（#07）自动拆分路由 ComAp 原厂穿透追偿。',
        overrideReason: '',
        actionLabel: '签发贷项单并生成 ComAp 追偿包',
        settledMessage:
          '贷项凭证 CM-2026-4431（$427.50 CAD）已签发，ComAp 追偿包 SUB-CA-3108 已入队。',
      },
    },
  },
};
