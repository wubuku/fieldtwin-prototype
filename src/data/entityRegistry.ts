/**
 * Centralized neutral entity & multi-tenant registry (V6.0).
 * Replaces real-world company names with clean, demo-safe identifiers
 * suitable for external presentations (including upstream factory visits).
 */

export type TenantId = 'blueforce' | 'distributor_b' | 'oem_direct' | 'dealer_operator';
export type TenantBusinessMode = 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM' | 'DEALER_OPERATOR';

export interface TenantProfile {
  readonly id: TenantId;
  readonly code: string;
  readonly nameZh: string;
  readonly nameEn: string;
  readonly principalPartyId: string;
  readonly businessMode: TenantBusinessMode;
  readonly modeLabelZh: string;
  readonly modeLabelEn: string;
  readonly regionZh: string;
  readonly regionEn: string;
  readonly descriptionZh: string;
  readonly descriptionEn: string;
}

export const TENANT_PROFILES: readonly TenantProfile[] = [
  {
    id: 'blueforce',
    code: 'TENANT-BF-01',
    nameZh: 'BlueForce',
    nameEn: 'BlueForce',
    principalPartyId: 'PARTY_TENANT_BLUEFORCE',
    businessMode: 'MASTER_DISTRIBUTOR',
    modeLabelZh: '总代双盲隔离模式',
    modeLabelEn: 'Master Distributor (Double-Blind)',
    regionZh: '北美 · 阿尔伯塔主运营区',
    regionEn: 'North America · Alberta Ops',
    descriptionZh: '1 号种子总代租户：居中管两头，上游原厂仅见 BlueForce + 脱敏编号 + 小时数/故障码，下游经销商仅见 BlueForce 为供货方。',
    descriptionEn: 'Seed Master Distributor tenant: principal-in-the-middle with double-blind identity, GPS location, and pricing isolation.',
  },
  {
    id: 'distributor_b',
    code: 'TENANT-MD-02',
    nameZh: '示范总代B',
    nameEn: 'Master Distributor B',
    principalPartyId: 'PARTY_TENANT_DIST_B',
    businessMode: 'MASTER_DISTRIBUTOR',
    modeLabelZh: '总代双盲隔离模式（SaaS 客户）',
    modeLabelEn: 'Master Distributor (SaaS Customer)',
    regionZh: '北美 · 萨斯喀彻温/BC 区',
    regionEn: 'North America · SK/BC Region',
    descriptionZh: '横向 SaaS 售卖示范租户：验证平台原生多租户隔离，GPS 账号与代理转报主体自动切换为「示范总代B」。',
    descriptionEn: 'Horizontal SaaS customer demo tenant proving zero-hardcode multi-tenancy, independent GPS ownership, and proxy claim isolation.',
  },
  {
    id: 'oem_direct',
    code: 'TENANT-OEM-03',
    nameZh: '示范原厂（直营）',
    nameEn: 'Direct OEM Tenant',
    principalPartyId: 'PARTY_TENANT_OEM_DIRECT',
    businessMode: 'DIRECT_OEM',
    modeLabelZh: '原厂直营模式',
    modeLabelEn: 'Direct OEM Mode',
    regionZh: '北美 · 原厂直营网络',
    regionEn: 'North America · Direct OEM Network',
    descriptionZh: '横向售卖给直营主机厂租户：默认关闭双盲隔离，可直管经销商与按需开启「原厂直采大客户」策略。',
    descriptionEn: 'Direct OEM SaaS tenant: double-blind masking off by default; supports direct dealer visibility and optional House Account Carve-out.',
  },
  {
    id: 'dealer_operator',
    code: 'TENANT-DLR-04',
    nameZh: '独立租赁商C（自用）',
    nameEn: 'Independent Rental Co. C',
    principalPartyId: 'PARTY_TENANT_DEALER_OP',
    businessMode: 'DEALER_OPERATOR',
    modeLabelZh: '独立经销商/租赁商自用模式',
    modeLabelEn: 'Dealer / Rental Operator Mode',
    regionZh: '北美 · 自持租赁设备池运营',
    regionEn: 'North America · Self-Owned Rental Pool',
    descriptionZh: '横向售卖给独立区域租赁商自用：聚焦自持设备序列号台账、GPS 小时表与质保报修，默认关闭上游双向贸易与多级经销商返利分配。',
    descriptionEn: 'Horizontal SaaS mode for independent rental houses: focuses on own asset SN registry, GPS hours, and warranty claims without upstream trade or multi-tier dealer rebate distribution.',
  },
];

export const NEUTRAL_ENTITIES = {
  dealerA: {
    id: 'PARTY_DLR_001',
    code: 'DLR-001',
    nameZh: '经销商A（设备租赁）',
    shortZh: '经销商A',
    nameEn: 'Dealer A (Equipment Rentals)',
    shortEn: 'Dealer A',
  },
  dealerB: {
    id: 'PARTY_DLR_002',
    code: 'DLR-002',
    nameZh: '经销商B（油服租赁）',
    shortZh: '经销商B',
    nameEn: 'Dealer B (Field Rentals)',
    shortEn: 'Dealer B',
  },
  dealerC: {
    id: 'PARTY_DLR_003',
    code: 'DLR-003',
    nameZh: '经销商C（维保服务）',
    shortZh: '经销商C',
    nameEn: 'Dealer C (Fleet Services)',
    shortEn: 'Dealer C',
  },
  oemFactoryA: {
    id: 'PARTY_OEM_A',
    code: 'OEM-A',
    nameZh: '原厂A（整机制造工厂）',
    shortZh: '原厂A',
    nameEn: 'OEM Factory A (Equipment Mfg)',
    shortEn: 'OEM Factory A',
  },
  oemComponentB: {
    id: 'PARTY_OEM_B',
    code: 'OEM-B',
    nameZh: '原厂B（动力发动机配套）',
    shortZh: '原厂B',
    nameEn: 'OEM B (Powertrain Engine)',
    shortEn: 'OEM B',
  },
  oemComponentC: {
    id: 'PARTY_OEM_C',
    code: 'OEM-C',
    nameZh: '原厂C（发电机头配套）',
    shortZh: '原厂C',
    nameEn: 'OEM C (Alternator)',
    shortEn: 'OEM C',
  },
  oemComponentD: {
    id: 'PARTY_OEM_D',
    code: 'OEM-D',
    nameZh: '原厂D（电控模块配套）',
    shortZh: '原厂D',
    nameEn: 'OEM D (Controller)',
    shortEn: 'OEM D',
  },
  site14B: {
    id: 'SITE_014B',
    code: 'SITE-014B',
    nameZh: '工地-14B（红鹿北区）',
    shortZh: '工地-14B',
    nameEn: 'Site-14B (North Red Deer)',
    shortEn: 'Site-14B',
  },
  site22N: {
    id: 'SITE_022N',
    code: 'SITE-022N',
    nameZh: '工地-22N（北岭作业区）',
    shortZh: '工地-22N',
    nameEn: 'Site-22N (Dealer C)',
    shortEn: 'Site-22N',
  },
  keyAccountX: {
    id: 'PARTY_KEY_01',
    code: 'SITE-KEY-01',
    nameZh: '终端大客户X',
    shortZh: '大客户X',
    nameEn: 'Key Account X',
    shortEn: 'Key Account X',
  },
} as const;

export function getTenantById(id: TenantId): TenantProfile {
  return TENANT_PROFILES.find((t) => t.id === id) ?? TENANT_PROFILES[0];
}
