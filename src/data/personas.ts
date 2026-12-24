export type PersonaId =
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'p6'
  | 'p7'
  | 'p8'
  | 'p9';

export type OrgGroup = 'oem' | 'dealer' | 'ecosystem' | 'platform';

export type PortalFormFactor =
  | 'OEM Web Workbench'
  | 'Dealer Portal (Web)'
  | 'Mobile App (Offline)'
  | 'Subrogation Read-Only'
  | 'IT Admin Console';

export interface PersonaDef {
  readonly id: PersonaId;
  readonly code: string;
  readonly name: string;
  readonly initials: string;
  readonly orgGroup: OrgGroup;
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
    labelEn: 'Tier-1 Component OEM',
    labelZh: '一级动力件原厂',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'platform',
    labelEn: 'Platform Governance',
    labelZh: '平台治理与运维',
    dotClass: 'bg-violet-500',
  },
];

export const PERSONAS: readonly PersonaDef[] = [
  {
    id: 'p1',
    code: 'P1',
    name: 'Elena Vance',
    initials: 'EV',
    orgGroup: 'oem',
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
    keyConstraintEn: 'Every manual override requires reason code & audit snapshot.',
    keyConstraintZh: '所有人工覆写必须绑定原因码与规则审计快照。',
  },
  {
    id: 'p2',
    code: 'P2',
    name: 'Marcus Reid',
    initials: 'MR',
    orgGroup: 'oem',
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
    keyConstraintEn: 'Scoped to assigned dealers; manages agreement versions & cure periods.',
    keyConstraintZh: '仅看管辖区域经销商；管理协议版本与宽限期。',
  },
  {
    id: 'p3',
    code: 'P3',
    name: 'Sarah Chen',
    initials: 'SC',
    orgGroup: 'oem',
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
    orgGroup: 'oem',
    orgLabelEn: 'Equipment OEM',
    orgLabelZh: '设备原厂',
    roleEn: 'Service Eng & BOM Admin',
    roleZh: '售后工程与 BOM 管理员',
    portalEn: 'OEM Web Workbench',
    portalZh: 'OEM 桌面工作台',
    scopeTagEn: 'Model 3D Twin & SRT',
    scopeTagZh: '机型 3D 与工时基线',
    defaultRoute: '/role/engineering',
    accentClass: 'text-amber-400',
    dotClass: 'bg-amber-signal',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Changes take effect by model revision; no retrospective drift.',
    keyConstraintZh: '变更按机型批次版本生效，避免历史理赔基线漂移。',
  },
  {
    id: 'p5',
    code: 'P5',
    name: 'Tom Kowalski',
    initials: 'TK',
    orgGroup: 'dealer',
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
    orgGroup: 'dealer',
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
    keyConstraintEn: 'Offline-first capture; commercial rebates & prices strictly hidden.',
    keyConstraintZh: '极寒弱网离线优先；严禁暴露商业返利与整机采购价。',
  },
  {
    id: 'p7',
    code: 'P7',
    name: 'Robert Hayes',
    initials: 'RH',
    orgGroup: 'dealer',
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
    id: 'p8',
    code: 'P8',
    name: 'Kenji Sato',
    initials: 'KS',
    orgGroup: 'ecosystem',
    orgLabelEn: 'Kubota Canada',
    orgLabelZh: 'Kubota 发动机原厂',
    roleEn: 'Subrogation Specialist',
    roleZh: '上游 OEM 质保对接方',
    portalEn: 'Subrogation Read-Only',
    portalZh: '追偿协同（只读）',
    scopeTagEn: 'Pass-Through Packets',
    scopeTagZh: '代位追偿授权包',
    defaultRoute: '/role/oem-subrogation',
    accentClass: 'text-amber-signal',
    dotClass: 'bg-sky-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    isReadOnly: true,
    keyConstraintEn: 'Read-only access to Kubota-tagged claim lines & meter evidence.',
    keyConstraintZh: '仅只读查看被授权的发动机追偿明细与小时表证据。',
  },
  {
    id: 'p9',
    code: 'P9',
    name: 'Priya Patel',
    initials: 'PP',
    orgGroup: 'platform',
    orgLabelEn: 'Tenant IT Ops',
    orgLabelZh: '租户 IT 运维',
    roleEn: 'Tenant IT Admin',
    roleZh: '租户系统管理员',
    portalEn: 'IT Admin Console',
    portalZh: '系统管理控制台',
    scopeTagEn: 'RLS · SSO · Connectors',
    scopeTagZh: 'RLS · SSO · 连接器',
    defaultRoute: '/role/it-admin',
    accentClass: 'text-violet-400',
    dotClass: 'bg-violet-500',
    canSeePricing: false,
    canSeeRebates: false,
    canApproveOverride: false,
    keyConstraintEn: 'Enforces PostgreSQL RLS isolation, SSO & override caps.',
    keyConstraintZh: '维护 PostgreSQL RLS 行级隔离、SSO 与特批金额阈值。',
  },
];

export const getPersonaById = (id: PersonaId): PersonaDef =>
  PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
