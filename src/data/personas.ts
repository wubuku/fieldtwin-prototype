export type PersonaId =
  | 'p1'
  | 'p10'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p11'
  | 'p5'
  | 'p6'
  | 'p7'
  | 'p12'
  | 'p9'
  | 'p8'
  | 'eu'
  | 'agt'
  | 'ops';

export type PersonaTier = 'login' | 'external_system' | 'platform';

export type OrgGroup = 'oem' | 'dealer' | 'ecosystem' | 'platform';

export type PortalFormFactor =
  | 'OEM Web Workbench'
  | 'Dealer Portal (Web)'
  | 'Mobile App (Offline)'
  | 'Subrogation Read-Only'
  | 'QR Guest Portal (H5)'
  | 'Async Pipeline (No UI)'
  | 'IT Admin Console'
  | 'Platform Ops Console';

export interface PersonaDef {
  readonly id: PersonaId;
  readonly code: string;
  readonly name: string;
  readonly initials: string;
  readonly tier: PersonaTier;
  readonly orgGroup: OrgGroup;
  readonly roleCode: string;
  readonly orgLabelEn: string;
  readonly orgLabelZh: string;
  readonly roleEn: string;
  readonly roleZh: string;
  readonly portalEn: PortalFormFactor;
  readonly portalZh: string;
  readonly scopeTagEn: string;
  readonly scopeTagZh: string;
  readonly defaultRoute: string;
  readonly accentClass: string;
  readonly dotClass: string;
  readonly canSeePricing: boolean;
  readonly canSeeRebates: boolean;
  readonly canApproveOverride: boolean;
  readonly isReadOnly?: boolean;
  readonly keyConstraintEn: string;
  readonly keyConstraintZh: string;
}

export const TIER_GROUPS: readonly {
  readonly id: PersonaTier;
  readonly labelEn: string;
  readonly labelZh: string;
  readonly descEn: string;
  readonly descZh: string;
}[] = [
  {
    id: 'login',
    labelEn: 'Layer 1 · Phase 1 Login Roles (11)',
    labelZh: '第一层 · Phase 1 真实登录角色（11）',
    descEn: 'Tenant-scoped human users enforced by PostgreSQL FORCE RLS',
    descZh: '租户内真实登录人工角色，受 PostgreSQL FORCE RLS 约束',
  },
  {
    id: 'external_system',
    labelEn: 'Layer 2 · External & System Principals (3)',
    labelZh: '第二层 · 非登录外部协作方与系统主体（3）',
    descEn: 'Export/QR external collaborators & automated AI/rule agent principal',
    descZh: '导出/扫码外部协作方与自动化 AI / 规则引擎主体',
  },
  {
    id: 'platform',
    labelEn: 'Layer 3 · SaaS Platform Governance (1)',
    labelZh: '第三层 · SaaS 平台治理层（1）',
    descEn: 'Cross-tenant ops strictly separated from tenant IT admin',
    descZh: '跨租户平台运维，与单租户 P9 管理员彻底分离',
  },
];

export const ORG_GROUPS: readonly {
  readonly id: OrgGroup;
  readonly labelEn: string;
  readonly labelZh: string;
  readonly dotClass: string;
}[] = [
  {
    id: 'oem',
    labelEn: 'Equipment OEM (Tenant)',
    labelZh: '设备原厂（核心租户）',
    dotClass: 'bg-amber-signal',
  },
  {
    id: 'dealer',
    labelEn: 'Dealer / Rental (PowerHaus)',
    labelZh: '区域经销商（PowerHaus）',
    dotClass: 'bg-emerald-500',
  },
  {
    id: 'ecosystem',
    labelEn: 'External Partners & Agent',
    labelZh: '外部协作方与系统主体',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'platform',
    labelEn: 'Governance & Ops',
    labelZh: '治理与平台运维',
    dotClass: 'bg-violet-500',
  },
];

export const PERSONAS: readonly PersonaDef[] = [
  {
    id: 'p1',
    code: 'P1',
    name: 'Elena Vance',
    initials: 'EV',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_WARRANTY_ADJUDICATOR',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Warranty Adjudicator',
    roleZh: '质保理赔经理',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'West Canada Claims',
    scopeTagZh: '西加区域理赔',
    defaultRoute: '/',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: true,
    keyConstraintEn: 'First-line override cap ≤ $250 CAD; higher amounts trigger P10 four-eyes sign-off.',
    keyConstraintZh: '一线特批上限 ≤ $250 CAD；超额强制触发 P10 二线四眼复核。',
  },
  {
    id: 'p10',
    code: 'P10',
    name: 'Claire Bennett',
    initials: 'CB',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_WARRANTY_DIRECTOR',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Warranty Director (2nd Sign-Off)',
    roleZh: '售后总监 / 二线复核',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'Four-Eyes Escalations',
    scopeTagZh: '四眼复核审批队列',
    defaultRoute: '/role/director',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: true,
    keyConstraintEn: 'Enforces second_approved_by <> approved_by_principal on overrides > $250 CAD.',
    keyConstraintZh: '强制执行四眼原则（second_approved_by <> P1），审批超阈值特批与重大争议。',
  },
  {
    id: 'p2',
    code: 'P2',
    name: 'Marcus Reid',
    initials: 'MR',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_CHANNEL_MANAGER',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Regional Channel Manager',
    roleZh: '渠道销售总监',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'AB / BC Territories',
    scopeTagZh: 'AB / BC 管辖区',
    defaultRoute: '/role/channel',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: false,
    keyConstraintEn: 'SoD note: commercial chasing separated from legal exclusivity revocation approval.',
    keyConstraintZh: 'SoD 提示：销售催单发起与法务/商务取消独家权审批需分离。',
  },
  {
    id: 'p3',
    code: 'P3',
    name: 'Sarah Chen',
    initials: 'SC',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_FINANCE_AR',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Finance / AR Controller',
    roleZh: '财务与应收结算专员',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'AR Ledger & ERP Sync',
    scopeTagZh: '应收账本与 ERP 同步',
    defaultRoute: '/role/finance',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: false,
    keyConstraintEn: 'Append-only settlement ledger; locked FX rate snapshot per memo.',
    keyConstraintZh: '追加式结算账本；每张单据锁定汇率快照，严禁篡改历史。',
  },
  {
    id: 'p4',
    code: 'P4',
    name: 'David Miller',
    initials: 'DM',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_SERVICE_ENG_ADMIN',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Service Eng & BOM Admin',
    roleZh: '售后工程与 BOM 管理员',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'Product × ProductAssoc (L0→L3)',
    scopeTagZh: '统一产品、可选 BOM 与 SRT',
    defaultRoute: '/role/engineering',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Temporal ProductAssoc (from_date/thru_date) + optional 3D mesh; promotes L0 claims to L2 BOM.',
    keyConstraintZh: '按时态 ProductAssoc 生效区间维护可选 BOM 与 3D 热点，支持接收 L0 索赔反哺沉淀。',
  },
  {
    id: 'p11',
    code: 'P11',
    name: 'Hector Alvarez',
    initials: 'HA',
    tier: 'login',
    orgGroup: 'oem',
    roleCode: 'OEM_RMA_INSPECTOR',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Warehouse / RMA Inspector',
    roleZh: '仓库 / RMA 质检员',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'Calgary Core Return Dock',
    scopeTagZh: '卡尔加里旧件收货仓',
    defaultRoute: '/role/rma-inspector',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Logs VERIFIED_DEFECTIVE / NO_FAULT_FOUND / NON_OEM_PART; cannot edit payouts.',
    keyConstraintZh: '仅记录三态质检结论并联动 Debit Memo 扣回，无权直改赔付金额。',
  },
  {
    id: 'p5',
    code: 'P5',
    name: 'Tom Kowalski',
    initials: 'TK',
    tier: 'login',
    orgGroup: 'dealer',
    roleCode: 'DEALER_SERVICE_MANAGER',
    orgLabelEn: 'PowerHaus Rentals',
    orgLabelZh: 'PowerHaus 经销商',
    roleEn: 'Dealer Service Manager',
    roleZh: '经销商服务经理',
    portalEn: 'Dealer Portal (Web)',
    portalZh: '经销商门户（Web）',
    scopeTagEn: 'PowerHaus Only (RLS)',
    scopeTagZh: '仅本经销商数据（RLS）',
    defaultRoute: '/role/dealer-service',
    accentClass: 'text-emerald-400',
    dotClass: 'bg-emerald-500',
    canSeePricing: true,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Isolated to PowerHaus; can submit claims, RMA & SRT disputes.',
    keyConstraintZh: '严格隔离于 PowerHaus；可报修、跟踪 RMA 与申诉工时。',
  },
  {
    id: 'p6',
    code: 'P6',
    name: 'Dave Kowalski',
    initials: 'DK',
    tier: 'login',
    orgGroup: 'dealer',
    roleCode: 'FIELD_SERVICE_TECH',
    orgLabelEn: 'PowerHaus Rentals',
    orgLabelZh: 'PowerHaus 经销商',
    roleEn: 'Field Service Technician',
    roleZh: '现场维修技师',
    portalEn: 'Mobile App (Offline)',
    portalZh: '移动端 App（离线采集）',
    scopeTagEn: 'Red Deer Pad #14 · -28°C',
    scopeTagZh: 'Red Deer 14号井 · -28°C',
    defaultRoute: '/role/field-mobile',
    accentClass: 'text-emerald-400',
    dotClass: 'bg-emerald-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'NO PRICING offline-first; is_subcontractor isolates 3rd-party mechanics.',
    keyConstraintZh: 'NO PRICING 离线优先；is_subcontractor 隔离自有与第三方外协技师。',
  },
  {
    id: 'p7',
    code: 'P7',
    name: 'Robert Hayes',
    initials: 'RH',
    tier: 'login',
    orgGroup: 'dealer',
    roleCode: 'DEALER_PRINCIPAL',
    orgLabelEn: 'PowerHaus Rentals',
    orgLabelZh: 'PowerHaus 经销商',
    roleEn: 'Dealer Principal / VP',
    roleZh: '经销商老板 / 采购总监',
    portalEn: 'Dealer Portal (Web)',
    portalZh: '经销商门户（Web）',
    scopeTagEn: 'FY26 PowerHaus Quota',
    scopeTagZh: 'PowerHaus 年度配额',
    defaultRoute: '/role/dealer-exec',
    accentClass: 'text-emerald-400',
    dotClass: 'bg-emerald-500',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: false,
    keyConstraintEn: 'Sees own YTD net spend & Tier-3 simulator; blind to other dealers.',
    keyConstraintZh: '仅看本公司净采购与返利推演，无法看到其他代理折扣率。',
  },
  {
    id: 'p12',
    code: 'P12',
    name: 'Natalie Brooks',
    initials: 'NB',
    tier: 'login',
    orgGroup: 'dealer',
    roleCode: 'DEALER_FINANCE_PARTS',
    orgLabelEn: 'PowerHaus Rentals',
    orgLabelZh: 'PowerHaus 经销商',
    roleEn: 'Dealer Finance & Parts Mgr',
    roleZh: '经销商财务与配件主管',
    portalEn: 'Dealer Portal (Web)',
    portalZh: '经销商门户（Web）',
    scopeTagEn: 'AR Memos & $75K Stock',
    scopeTagZh: '应收对账与备件库存',
    defaultRoute: '/role/dealer-finance',
    accentClass: 'text-emerald-400',
    dotClass: 'bg-emerald-500',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: false,
    keyConstraintEn: 'Reconciles Credit/Debit Memos & $75K minimum parts stock quota.',
    keyConstraintZh: '负责贷/借项单对账与 $75K 最低备件库存考核，与报修岗分离。',
  },
  {
    id: 'p9',
    code: 'P9',
    name: 'Priya Patel',
    initials: 'PP',
    tier: 'login',
    orgGroup: 'platform',
    roleCode: 'TENANT_IT_ADMIN',
    orgLabelEn: 'Tenant IT Ops',
    orgLabelZh: '租户 IT 运维',
    roleEn: 'Tenant IT Admin',
    roleZh: '租户系统管理员',
    portalEn: 'IT Admin Console',
    portalZh: '系统管理控制台',
    scopeTagEn: 'Single Tenant · SSO · RLS',
    scopeTagZh: '单租户 · SSO · RLS',
    defaultRoute: '/role/it-admin',
    accentClass: 'text-violet-400',
    dotClass: 'bg-violet-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Strictly scoped to one tenant_id; separated from SaaS Platform Ops.',
    keyConstraintZh: '严格限定单一 tenant_id，与 SaaS 跨租户平台运维完全分离。',
  },
  {
    id: 'p8',
    code: 'P8',
    name: 'Kenji Sato',
    initials: 'KS',
    tier: 'external_system',
    orgGroup: 'ecosystem',
    roleCode: 'COMPONENT_OEM_SUBROGATION_RO',
    orgLabelEn: 'Kubota Canada (Tier-1 Component OEM)',
    orgLabelZh: 'Kubota（核心外购件原厂）',
    roleEn: 'Component OEM Subrogation Contact',
    roleZh: '核心外购件原厂质保对接方',
    portalEn: 'Subrogation Read-Only',
    portalZh: '追偿协同（只读/导出）',
    scopeTagEn: 'Pass-Through Packets',
    scopeTagZh: '代位追偿授权包',
    defaultRoute: '/role/oem-subrogation',
    accentClass: 'text-amber-signal',
    dotClass: 'bg-sky-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    isReadOnly: true,
    keyConstraintEn: 'Non-login export/email packet early; read-only API/portal in Phase 2.',
    keyConstraintZh: '早期通过导出包/邮件协作，仅授权查看核心部件追偿明细与小时表证据。',
  },
  {
    id: 'eu',
    code: 'EU',
    name: 'Devon Energy Site',
    initials: 'EU',
    tier: 'external_system',
    orgGroup: 'ecosystem',
    roleCode: 'END_USER_PORTAL_GUEST',
    orgLabelEn: 'End User / House Account',
    orgLabelZh: '终端用户 / 大客户',
    roleEn: 'Site Operator (QR Guest)',
    roleZh: '工地施工方（扫码查保）',
    portalEn: 'QR Guest Portal (H5)',
    portalZh: '免登录扫码端（H5）',
    scopeTagEn: 'PDI & Downtime Report',
    scopeTagZh: 'PDI 签收与停机报修',
    defaultRoute: '/role/end-user-qr',
    accentClass: 'text-sky-400',
    dotClass: 'bg-sky-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    isReadOnly: true,
    keyConstraintEn: 'No login required for QR warranty lookup & PDI sign-off; maps House Accounts.',
    keyConstraintZh: '免登录扫码查保与停机报修，同时映射 House Accounts 大客户直采主数据。',
  },
  {
    id: 'agt',
    code: 'AGT',
    name: 'FieldTwin Rule Agent',
    initials: 'AI',
    tier: 'external_system',
    orgGroup: 'ecosystem',
    roleCode: 'SYSTEM_AGENT',
    orgLabelEn: 'Automated Pipeline',
    orgLabelZh: '自动化引擎主体',
    roleEn: 'AI Pre-Screen & Rule Engine',
    roleZh: 'AI 预审与规则引擎主体',
    portalEn: 'Async Pipeline (No UI)',
    portalZh: '异步流水线（无登录）',
    scopeTagEn: 'OCR · Draft Rules · Audit',
    scopeTagZh: 'OCR · 规则草稿 · 留痕',
    defaultRoute: '/role/system-agent',
    accentClass: 'text-sky-400',
    dotClass: 'bg-sky-500',
    canSeePricing: true,
    canSeeRebates: true,
    canApproveOverride: false,
    isReadOnly: true,
    keyConstraintEn: 'principal_type = SYSTEM_AGENT: parses OCR/clauses; deterministic code calculates payouts.',
    keyConstraintZh: 'principal_type = SYSTEM_AGENT：AI 负责看懂，确定性代码负责算准留痕。',
  },
  {
    id: 'ops',
    code: 'OPS',
    name: 'FieldTwin Cloud Ops',
    initials: 'OP',
    tier: 'platform',
    orgGroup: 'platform',
    roleCode: 'PLATFORM_OPS',
    orgLabelEn: 'SaaS Platform Plane',
    orgLabelZh: 'SaaS 平台方',
    roleEn: 'Platform Ops Admin',
    roleZh: 'SaaS 平台方运维',
    portalEn: 'Platform Ops Console',
    portalZh: '平台运维控制台',
    scopeTagEn: 'Cross-Tenant · Ticket-Scoped',
    scopeTagZh: '跨租户 · 授权工单访问',
    defaultRoute: '/role/platform-ops',
    accentClass: 'text-violet-400',
    dotClass: 'bg-violet-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    isReadOnly: true,
    keyConstraintEn: 'Zero default access to tenant business rows; time-boxed support ticket elevation only.',
    keyConstraintZh: '默认无权读写业务租户明细，仅在授权工单时间窗内跨租户排障。',
  },
];

export const getPersonaById = (id: PersonaId): PersonaDef =>
  PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
