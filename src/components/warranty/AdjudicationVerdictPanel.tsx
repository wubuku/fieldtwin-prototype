import * as React from 'react';
import {
  CheckCircle2,
  XCircle,
  Snowflake,
  FileCheck2,
  ShieldAlert,
  Lock,
  Sparkles,
  Scale,
  Upload,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatCad, redactMonetaryText } from '@/lib/utils';
import type { WarrantyScenario } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import {
  SAMPLE_AGREEMENT_RULE,
  evaluateAppealEligibility,
  evaluateExceptionPolicy,
  evaluateWarrantyAdjudication,
  type WarrantyLineInput,
} from '@/domain/rule-engine';

function formatPassThroughOemLabel(oem: string, isZh: boolean): string {
  const lower = oem.toLowerCase();
  if (lower.includes('kubota') || lower.includes('kohler')) return isZh ? '原厂B' : 'OEM B';
  if (lower.includes('stamford') || lower.includes('leroy') || lower.includes('nidec')) return isZh ? '原厂C' : 'OEM C';
  if (lower.includes('comap')) return isZh ? '原厂D' : 'OEM D';
  return oem;
}

function parseLeadingQty(qtyLabel: string, fallback = 1): number {
  const match = qtyLabel.match(/[\d.]+/);
  return match ? Number.parseFloat(match[0]) : fallback;
}

function buildScenarioEngineLines(
  scenario: WarrantyScenario,
  options?: {
    readonly emergencyTravelKm?: number;
    readonly highValuePartRate?: number;
    readonly manualSplitAlternator?: boolean;
    readonly missingSrtLabor?: boolean;
  },
): WarrantyLineInput[] {
  return scenario.lineItems.map((line) => {
    const qty = parseLeadingQty(line.claimedQty, 1);

    if (line.code.startsWith('TRV-')) {
      const travelKm = options?.emergencyTravelKm ?? qty;
      return {
        line_code: line.code,
        line_type: 'TRAVEL',
        claimed_qty: travelKm,
        claimed_unit_rate: line.unitRate,
        round_trip_km: travelKm,
      };
    }

    if (line.code.startsWith('LBR-')) {
      const srtStandardHours = options?.missingSrtLabor
        ? null
        : line.code === 'LBR-FBK-200'
          ? null
          : line.code === 'LBR-SRT-442' || line.code === 'LBR-SRT-BF07'
            ? 1.5
            : undefined;
      return {
        line_code: line.code,
        line_type: 'LABOR',
        claimed_qty: qty,
        claimed_unit_rate: line.unitRate,
        srt_standard_hours: srtStandardHours,
        component_group: line.code === 'LBR-ENG-310' ? 'DIESEL_ENGINE' : undefined,
        pass_through_oem_name: line.code === 'LBR-ENG-310' ? 'Kubota' : undefined,
        part_category: line.code === 'LBR-PM-050' ? 'FILTERS' : undefined,
      };
    }

    if (options?.manualSplitAlternator) {
      return {
        line_code: line.code,
        line_type: 'PART',
        claimed_qty: qty,
        claimed_unit_rate: 1280,
        catalog_match_status: 'CATALOG_MATCHED',
        component_group: 'ALTERNATOR',
        pass_through_oem_name: 'Stamford',
      };
    }

    const componentGroup =
      line.code === 'KB-V3800-FR09'
        ? 'DIESEL_ENGINE'
        : line.code === 'BF-4LTHB7P-ASM07'
          ? 'CONTROLLER_ECU'
          : undefined;
    const passThroughOemName =
      line.code === 'KB-V3800-FR09'
        ? 'Kubota'
        : line.code === 'BF-4LTHB7P-ASM07'
          ? 'ComAp'
          : undefined;
    const partCategory = line.code === 'FLT-G100-PM500' ? 'FILTERS' : undefined;

    return {
      line_code: line.code,
      line_type: 'PART',
      claimed_qty: qty,
      claimed_unit_rate: options?.highValuePartRate ?? line.unitRate,
      catalog_match_status: scenario.catalogMatchStatus,
      component_group: componentGroup,
      pass_through_oem_name: passThroughOemName,
      part_category: partCategory,
    };
  });
}

export interface AdjudicationVerdictPanelProps {
  readonly scenario: WarrantyScenario;
  readonly coldWeatherOverride: boolean;
  readonly onToggleOverride: () => void;
  readonly isSettled: boolean;
  readonly onSettle: () => void;
  readonly isAppealed?: boolean;
  readonly onSubmitAppeal?: () => void;
  readonly canApproveOverride?: boolean;
  readonly canSeePricing?: boolean;
  readonly onRuleProbe?: (payload: { readonly mode: string; readonly partialApproved: boolean }) => void;
}

const CHECKLIST_ZH: Record<string, { readonly label: string; readonly detail: string }> = {
  'starter:CHK-01': {
    label: '日历质保时钟（24 个月）',
    detail: '自 PDI（2024-06-14）起已运行 18.3 个月；在库 3.0 月 ≤ 6 月宽限',
  },
  'starter:CHK-02': {
    label: '运行小时时钟（2,000 小时）',
    detail: '石英小时表 OCR 核验 1,842.4 HRS（置信度 99.4%）',
  },
  'starter:CHK-03': {
    label: '部件免责矩阵校验',
    detail: 'ST-4420-12V 属电气核心件，非易损件耗材',
  },
  'starter:CHK-04': {
    label: 'ProductMaint / FixedAssetMaint 保养核验',
    detail: '250h/500h/1000h 模板与 FixedAssetMaint 维保日志已归档通过',
  },
  'engine:CHK-01': {
    label: '核心外购件原厂质保（36 月 / 3,000 小时）',
    detail: '18.3 个月且 1,842.4 HRS，符合 原厂B 直赔追偿条件',
  },
  'engine:CHK-02': {
    label: '主机厂利润防火墙',
    detail: '条款 §8.4 防止重复扣减主机厂质保准备金',
  },
  'filter:CHK-01': {
    label: '日历与小时双时钟校验',
    detail: '整机在保，进入免责清单判定',
  },
  'filter:CHK-02': {
    label: '附件 C §4.2 易损件排除校验',
    detail: '料号 FLT-G100-PM500 命中 WEAR_AND_TEAR_BLACKLIST',
  },
  'heater_l0:CHK-01': {
    label: '双维在保时钟与 FixedAssetMaint 记录',
    detail: 'PH-HT75-2025-11022 已运行 9.4/24 月且 648.2/2,000 HRS — 通过',
  },
  'heater_l0:CHK-02': {
    label: 'fallback_policy.allow_whole_unit_claim',
    detail: '允许无 BOM 情况下直接针对 Product LH-750K 发起理赔',
  },
  'heater_l0:CHK-03': {
    label: 'unlisted_part_action = ROUTE_TO_HUMAN_REVIEW',
    detail: 'IGN-MOD-750 标记 UNCATALOGED；AI 辅助判定非易损耗材，路由 P1 人工审核',
  },
  'heater_l0:CHK-04': {
    label: 'missing_srt_action = APPLY_DEFAULT_CAP_THEN_REVIEW',
    detail: '无 SRT 基线 — 按默认 2.0h 兜底封顶（$250 @ $125/h）并转 P1 核定',
  },
  'lighttower_3d:CHK-01': {
    label: '日历时钟与 GeoPoint 井场坐标',
    detail: '自 PDI（2026-06-18）起 6.2 月；GeoPoint 55.17° N, 118.79° W',
  },
  'lighttower_3d:CHK-02': {
    label: '运行小时时钟（1,500 小时）',
    detail: '原厂D IL4-AMF25 控制屏 OCR 核验 486.0 HRS（置信度 99.6%）',
  },
  'lighttower_3d:CHK-03': {
    label: '实时 Three.js 3D 网格 → ProductContent / ProductAssoc 绑定',
    detail: '点选 #07 (Canopy_Left_/OEMD_) 与 #06 (LoadBank_) 已命中 ProductContent → DataResource (PG BYTEA)',
  },
  'lighttower_3d:CHK-04': {
    label: '混合原厂拆单路由（主机厂直保 + 原厂D 穿透）',
    detail: '假负载接触器与工时核定 $427.50；原厂D 主控模块自动拆单至原厂追偿',
  },
};

const LINE_ITEM_ZH: Record<string, { readonly description: string; readonly ruleNote: string }> = {
  'ST-4420-12V': {
    description: '启动马达总成（12V 重载型）',
    ruleNote: '经销商净价 · 100% 赔付',
  },
  'LBR-SRT-442': {
    description: '现场更换工时（红鹿 14 号井场）',
    ruleNote: '按 SRT 上限截断（最高 1.5 小时）',
  },
  'TRV-RD-PAD14': {
    description: '现场出车里程费（往返 180 km）',
    ruleNote: '附件 B §3：≤200 km 由区域保留金承担（封顶 $250）',
  },
  'KB-V3800-FR09': {
    description: '原厂B V3800 高压共轨总成',
    ruleNote: '路由至 原厂B 36月/3000h 直赔追偿',
  },
  'LBR-ENG-310': {
    description: '发动机诊断与油轨更换工时',
    ruleNote: '计入 原厂B 原厂追偿门户（$500）',
  },
  'FLT-G100-PM500': {
    description: '空气主滤与油水分离滤芯套件',
    ruleNote: '拒赔：易损保养耗材',
  },
  'LBR-PM-050': {
    description: '常规滤芯更换工时',
    ruleNote: '拒赔：非质保范围定期保养',
  },
  'IGN-MOD-750': {
    description: '燃烧器点火控制模块（发票 OCR · 未编目）',
    ruleNote: 'UNCATALOGED · 按 fallback_policy 转人工核定（AI 提示非易损件）',
  },
  'LBR-FBK-200': {
    description: '现场燃烧器诊断与更换工时（无 SRT 基线）',
    ruleNote: '命中 fallback_policy.default_labor_cap_hours（2.0h 封顶）',
  },
  'BF-4LTHB7P-ASM06': {
    description: '10kW 假负载主功率接触器（3D 标号 #06）',
    ruleNote: '主机厂直保 · 100% 赔付',
  },
  'LBR-SRT-BF07': {
    description: '控制柜与假负载诊断更换工时（SRT #07）',
    ruleNote: '未超标准工时上限（SRT 1.5h）',
  },
  'BF-4LTHB7P-ASM07': {
    description: '原厂D IL4-AMF25 智能主控模块（3D 标号 #07）',
    ruleNote: '自动路由 原厂D 原厂穿透追偿',
  },
};

export const AdjudicationVerdictPanel: React.FC<AdjudicationVerdictPanelProps> = ({
  scenario,
  coldWeatherOverride,
  onToggleOverride,
  isSettled,
  onSettle,
  isAppealed = false,
  onSubmitAppeal,
  canApproveOverride = true,
  canSeePricing = true,
  onRuleProbe,
}) => {
  const { locale, t } = useLocale();
  const isZh = locale === 'zh';
  const copy = t.scenarios[scenario.id];
  type SimMode =
    | 'normal'
    | 'missing_weather'
    | 'stock_expired'
    | 'hours_expired'
    | 'comeback'
    | 'late_submission'
    | 'appeal_limit'
    | 'appeal_window_expired'
    | 'no_maintenance_log'
    | 'low_ocr_confidence'
    | 'emergency_four_eyes'
    | 'high_value_cap'
    | 'manual_split_alternator'
    | 'missing_srt';
  const [enrichBomOptIn, setEnrichBomOptIn] = React.useState(true);
  const [mixedPartialApproved, setMixedPartialApproved] = React.useState(false);
  const [simMode, setSimMode] = React.useState<SimMode>('normal');
  const simulateComeback = simMode === 'comeback';

  React.useEffect(() => {
    setSimMode('normal');
  }, [scenario.id]);

  // Prototype scenario-derived evidence list; production API reads claim_contents.evidence_type from PostgreSQL
  const scenarioEvidenceTypes = React.useMemo(() => {
    const evidence: string[] = ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'FAILED_PART_PHOTO'];
    if (scenario.supportsColdWeatherOverride && simMode !== 'missing_weather') {
      evidence.push('WEATHER_LOG');
    }
    if (scenario.id !== 'filter' || isAppealed) {
      evidence.push('MAINTENANCE_LOG');
    }
    return evidence;
  }, [scenario.id, scenario.supportsColdWeatherOverride, isAppealed, simMode]);

  const effectiveStockWaitMonths = simMode === 'stock_expired' ? 12 : scenario.stockWaitMonths;

  // Single Source of Truth: pass full PART / LABOR (SRT) / TRAVEL (km) / PASS_THROUGH lines into deterministic rule engine
  const engineEval = React.useMemo(
    () =>
      evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
        claim_number: scenario.claimNumber,
        months_elapsed: scenario.monthsElapsed,
        hours_logged:
          simMode === 'hours_expired'
            ? 2140
            : simMode === 'no_maintenance_log'
              ? 1842
              : scenario.hoursLogged,
        stock_wait_months: effectiveStockWaitMonths,
        days_since_repair_completion: simMode === 'late_submission' ? 45 : 7,
        has_maintenance_log: simMode === 'no_maintenance_log' ? false : undefined,
        ocr_min_confidence: simMode === 'low_ocr_confidence' ? 0.78 : 0.994,
        attached_evidence_types: scenarioEvidenceTypes,
        lines: buildScenarioEngineLines(scenario, {
          emergencyTravelKm: simMode === 'emergency_four_eyes' ? 480 : undefined,
          highValuePartRate: simMode === 'high_value_cap' ? 1680 : undefined,
          manualSplitAlternator: simMode === 'manual_split_alternator',
          missingSrtLabor: simMode === 'missing_srt',
        }),
        prior_same_part_claim: simulateComeback
          ? { claim_number: 'WC-2026-0712', days_since_prior_claim: 38, hours_since_prior_claim: 145 }
          : null,
        exception_request:
          simMode === 'emergency_four_eyes'
            ? {
                reason_code: 'EX_EMERGENCY_NO_PREAUTH',
                requested_overage_hours: 2.0,
                requested_delta_amount: 600,
              }
            : scenario.supportsColdWeatherOverride && coldWeatherOverride
              ? {
                  reason_code: 'EX_COLD_WEATHER_EXTRACTION',
                  ambient_temp_celsius: -28,
                  requested_overage_hours: 0.6,
                  requested_delta_amount: scenario.overrideDelta,
                }
              : null,
      }),
    [scenario, effectiveStockWaitMonths, simMode, scenarioEvidenceTypes, simulateComeback, coldWeatherOverride],
  );

  const appealLimitEval = React.useMemo(
    () =>
      simMode === 'appeal_limit'
        ? evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
            current_status: 'AUTO_REJECTED',
            days_since_rejection: 4,
            current_appeal_count: 1,
            supplemental_evidence_types: ['MAINTENANCE_LOG'],
          })
        : simMode === 'appeal_window_expired'
          ? evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
              current_status: 'AUTO_REJECTED',
              days_since_rejection: 21,
              current_appeal_count: 0,
              supplemental_evidence_types: ['MAINTENANCE_LOG'],
            })
          : null,
    [simMode],
  );

  // Gate preview for EX_COLD_WEATHER_EXTRACTION (always visible on starter scenario regardless of toggle)
  const coldGatePreview = React.useMemo(
    () =>
      scenario.supportsColdWeatherOverride
        ? evaluateExceptionPolicy(
            SAMPLE_AGREEMENT_RULE,
            {
              reason_code: 'EX_COLD_WEATHER_EXTRACTION',
              ambient_temp_celsius: -28,
              requested_overage_hours: 0.6,
              requested_delta_amount: scenario.overrideDelta,
            },
            scenarioEvidenceTypes,
          )
        : null,
    [scenario, scenarioEvidenceTypes],
  );

  const engineLineByCode = React.useMemo(
    () => new Map(engineEval.lines.map((l) => [l.line_code, l])),
    [engineEval],
  );

  const srtDeduction = React.useMemo(
    () =>
      engineEval.lines
        .filter((l) => l.line_type === 'LABOR' && l.status === 'TRUNCATED')
        .reduce((sum, l) => sum + (l.claimed_amount - l.approved_amount), 0),
    [engineEval],
  );

  const travelRetainerDeduction = React.useMemo(
    () =>
      engineEval.lines
        .filter((l) => l.line_type === 'TRAVEL' && l.status === 'TRUNCATED')
        .reduce((sum, l) => sum + (l.claimed_amount - l.approved_amount), 0),
    [engineEval],
  );

  const passThroughTotal = React.useMemo(
    () =>
      engineEval.lines
        .filter((l) => l.status === 'PASS_THROUGH')
        .reduce((sum, l) => sum + l.claimed_amount, 0),
    [engineEval],
  );

  const engineFinalPayout = engineEval.total_approved_amount;

  const coldPolicy = SAMPLE_AGREEMENT_RULE.warranty_policy.exception_policies.find(
    (p) => p.reason_code === 'EX_COLD_WEATHER_EXTRACTION',
  );
  const minOcrConfidence =
    SAMPLE_AGREEMENT_RULE.warranty_policy.approval_thresholds.min_ocr_confidence;
  const autoApproveMaxAmount =
    SAMPLE_AGREEMENT_RULE.warranty_policy.approval_thresholds.auto_approve_max_amount;
  const rmaThresholdAmount =
    SAMPLE_AGREEMENT_RULE.warranty_policy.approval_thresholds.rma_required_above_part_cost;
  const firstLineOverrideCap =
    SAMPLE_AGREEMENT_RULE.warranty_policy.approval_thresholds.first_line_override_cap_amount;
  const travelPolicy = SAMPLE_AGREEMENT_RULE.warranty_policy.travel_reimbursement;
  const defaultLaborCapHours =
    SAMPLE_AGREEMENT_RULE.warranty_policy.fallback_policy.default_labor_cap_hours;
  const firstLaborEngineLine = engineEval.lines.find((l) => l.line_type === 'LABOR');
  const emergencyTravelLine = engineEval.lines.find((l) => l.line_type === 'TRAVEL');
  const firstPartEngineLine = engineEval.lines.find((l) => l.line_type === 'PART');
  const fmtMoney = (value: number) =>
    canSeePricing ? formatCad(value) : isZh ? '金额已屏蔽' : 'MASKED';

  const lifecycleEvents = [
    ...scenario.custRequestStatuses,
    ...(isAppealed
      ? [
          {
            statusId: 'APPEALED',
            actor: 'P5 / Dealer',
            timestamp: isZh ? '刚刚 · appeal_count=1/1' : 'Now · appeal_count=1/1',
          },
          {
            statusId: 'PENDING_HUMAN_REVIEW',
            actor: 'Rule Engine → P1',
            timestamp: isZh ? '补传 500h 日志后重审' : 'Re-queued w/ 500h PM log',
          },
        ]
      : []),
    ...(isSettled
      ? [{ statusId: 'SETTLED', actor: 'P1 / ERP', timestamp: isZh ? '刚刚' : 'Now' }]
      : []),
  ];

  const exceptionGates = (coldGatePreview?.gates ?? []).map((gate) => {
    if (gate.gate_code === 'AMBIENT_TEMP') {
      return {
        code: gate.gate_code,
        label: isZh ? '环境低温触发条件' : 'Ambient Temp Gate',
        value: `${gate.actual} ${gate.threshold.replace('<=', '≤')}`,
      };
    }
    if (gate.gate_code === 'OVERAGE_HOURS') {
      return {
        code: gate.gate_code,
        label: isZh ? '额外工时上限' : 'Extra Labor Cap',
        value: `${gate.actual} ${gate.threshold.replace('<=', '≤')}`,
      };
    }
    if (gate.gate_code === 'DELTA_AMOUNT') {
      const maxDelta = coldPolicy?.max_delta_amount ?? 250;
      return {
        code: gate.gate_code,
        label: isZh ? '一审覆写授权额度' : 'First-Line Authority Cap',
        value: canSeePricing
          ? `+${gate.actual} ≤ $${maxDelta} (P1)`
          : isZh
            ? 'P1 权限内（金额已屏蔽）'
            : 'Within P1 Cap (MASKED)',
      };
    }
    return {
      code: gate.gate_code,
      label: isZh ? '必备现场佐证' : 'Required Evidence',
      value: gate.passed
        ? 'WEATHER_LOG + FAILED_PART_PHOTO PASS'
        : isZh
          ? '缺失必备佐证 FAIL'
          : 'MISSING EVIDENCE FAIL',
    };
  });

  return (
    <Card className="flex flex-col justify-between p-6">
      <div className="space-y-5">
        <div className="space-y-2 border-b border-hairline pb-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-muted">
              {scenario.claimNumber} · {scenario.partNumber}
            </span>
            <Badge tone={isAppealed ? 'amber' : scenario.verdictTone} data-testid="verdict-status-badge">
              {isAppealed
                ? isZh
                  ? '已申诉重审 · APPEALED'
                  : 'APPEALED · Re-Review'
                : copy.verdictLabel}
            </Badge>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink dark:text-zinc-100">
            {copy.partTitle}
          </h2>
          <p className="font-mono text-xs text-slate-muted">
            {t.warranty.faultCodePrefix} {copy.faultCode}
          </p>
          <p className="pt-1 text-sm leading-relaxed text-slate-muted dark:text-zinc-400">
            {canSeePricing ? copy.verdictSummary : redactMonetaryText(copy.verdictSummary, isZh)}
          </p>
        </div>

        {/* Interactive Exception Path Simulator (Live Zero-LLM Deterministic Rule Engine) */}
        <div
          className="space-y-2 rounded-[8px] border border-hairline bg-well/50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
          data-testid="exception-simulator-bar"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh ? '确定性规则引擎 · 异常路径实时模拟' : 'Deterministic Engine · Live Exception Simulator'}
            </span>
            <Badge
              tone={
                simMode === 'normal'
                  ? 'moss'
                  : simMode === 'emergency_four_eyes' ||
                      simMode === 'high_value_cap' ||
                      simMode === 'manual_split_alternator' ||
                      simMode === 'missing_srt'
                    ? 'amber'
                    : 'crimson'
              }
            >
              {simMode === 'normal'
                ? isZh ? '正常路径 (Happy Path)' : 'Happy Path'
                : engineEval.verdict}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
            {([
              { id: 'normal' as const, label: isZh ? '正常基线' : 'Baseline' },
              { id: 'missing_weather' as const, label: isZh ? '缺气象日志（门禁拦截）' : 'No Weather Log' },
              { id: 'stock_expired' as const, label: isZh ? '超库龄 12m（日历过保）' : '12m Stock Expired' },
              { id: 'hours_expired' as const, label: isZh ? '超工时 2,140h（小时过保）' : '2,140h Clock Expired' },
              { id: 'comeback' as const, label: isZh ? '60d/200h 返修命中' : 'Comeback Hit' },
              { id: 'late_submission' as const, label: isZh ? '迟报 45d > 30d 窗口' : 'Late 45d > 30d' },
              { id: 'appeal_limit' as const, label: isZh ? '二次申诉超限 (1/1)' : '2nd Appeal Blocked' },
              { id: 'appeal_window_expired' as const, label: isZh ? '申诉超期 21d > 15d' : 'Appeal > 15d' },
              { id: 'no_maintenance_log' as const, label: isZh ? '缺保养记录 >500h' : 'No PM Log >500h' },
              { id: 'low_ocr_confidence' as const, label: isZh ? 'OCR 低置信 <0.92' : 'Low OCR <0.92' },
              { id: 'emergency_four_eyes' as const, label: isZh ? '应急四眼 + 480km 封顶' : 'Emergency 4-Eyes + 480km' },
              {
                id: 'high_value_cap' as const,
                label: canSeePricing
                  ? isZh
                    ? '大额超限 >$1,500 + RMA'
                    : 'High-Value >$1,500'
                  : isZh
                    ? '大额超限 + RMA'
                    : 'High-Value + RMA',
              },
              { id: 'manual_split_alternator' as const, label: isZh ? '电机人工拆单 原厂C' : 'OEM C Manual Split' },
              { id: 'missing_srt' as const, label: isZh ? '缺失 SRT 兜底' : 'Missing SRT Fallback' },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSimMode(opt.id);
                  onRuleProbe?.({ mode: opt.id, partialApproved: mixedPartialApproved });
                }}
                data-testid={`sim-mode-${opt.id}`}
                className={cn(
                  'rounded-[5px] border px-2 py-1 font-medium transition-colors',
                  simMode === opt.id
                    ? opt.id === 'normal'
                      ? 'border-rail bg-rail text-white'
                      : opt.id === 'emergency_four_eyes' ||
                          opt.id === 'high_value_cap' ||
                          opt.id === 'manual_split_alternator' ||
                          opt.id === 'missing_srt'
                        ? 'border-amber-signal bg-amber-signal text-white'
                        : 'border-crimson bg-crimson text-white'
                    : 'border-hairline bg-paper text-ink hover:bg-well dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {simMode !== 'normal' && (
            <div
              className={cn(
                'rounded-[6px] border px-3 py-2 font-mono text-[11px]',
                simMode === 'emergency_four_eyes' ||
                  simMode === 'high_value_cap' ||
                  simMode === 'manual_split_alternator' ||
                  simMode === 'missing_srt'
                  ? 'border-amber-signal/45 bg-amber-tint/60 text-amber-signal'
                  : 'border-crimson/35 bg-crimson-bg/70 text-crimson',
              )}
              data-testid="exception-simulator-alert"
            >
              {simMode === 'missing_weather' && (
                <span>
                  {isZh
                    ? '拦截：缺失 WEATHER_LOG，EX_COLD_WEATHER_EXTRACTION 门禁未通过（3/4），禁止开启人工覆写。'
                    : 'BLOCKED: Missing WEATHER_LOG — EX_COLD_WEATHER_EXTRACTION gate failed (3/4); override disabled.'}
                </span>
              )}
              {simMode === 'stock_expired' && (
                <span>
                  {isZh
                    ? `拦截：在库 12.0m 超出 6.0m 宽限期，有效日历时钟 24.3m > 24.0m → ${engineEval.verdict}（核定额 ${fmtMoney(0)}）。`
                    : `BLOCKED: 12.0m stock wait exceeds 6.0m grace → effective clock 24.3m > 24.0m → ${engineEval.verdict} (${fmtMoney(0)}).`}
                </span>
              )}
              {simMode === 'hours_expired' && (
                <span>
                  {isZh
                    ? `小时表时钟先到过保：日历 18.3m ≤ 24.0m 仍在保，但运行小时 2,140.0h > 2,000h（whichever_comes_first=true）→ ${engineEval.verdict}（核定额 ${fmtMoney(0)}）。`
                    : `HOUR CLOCK EXPIRED FIRST: Calendar 18.3m ≤ 24.0m PASS, but 2,140.0h > 2,000h (whichever_comes_first=true) → ${engineEval.verdict} (${fmtMoney(0)}).`}
                </span>
              )}
              {simMode === 'comeback' && (
                <span>
                  {isZh
                    ? `返修拦截：距上次同部件理赔 WC-2026-0712 仅 38天 / 145h（≤60天/200h）→ ${engineEval.comeback.action}。`
                    : `COMEBACK HIT: Prior claim WC-2026-0712 was 38d / 145h ago (≤60d/200h) → ${engineEval.comeback.action}.`}
                </span>
              )}
              {simMode === 'late_submission' && (
                <span>
                  {isZh
                    ? `迟报窗口拦截：完工后 45 天提交 > claim_submission_window_days (30d) → Fail-Closed 路由 ${engineEval.verdict}（禁止自动直批）。`
                    : `LATE SUBMISSION: Filed 45d post-repair > 30d claim_submission_window_days → Fail-Closed ${engineEval.verdict}.`}
                </span>
              )}
              {simMode === 'appeal_limit' && appealLimitEval && (
                <span>
                  {isZh
                    ? `申诉拦截：eligible=${String(appealLimitEval.eligible)} · ${appealLimitEval.reasons.join(' / ')}（max_appeal_count=1 已耗尽）。`
                    : `APPEAL BLOCKED: eligible=${String(appealLimitEval.eligible)} · ${appealLimitEval.reasons.join(' / ')}`}
                </span>
              )}
              {simMode === 'appeal_window_expired' && appealLimitEval && (
                <span>
                  {isZh
                    ? `申诉超期拦截：首次申诉（appeal_count=0）但距拒赔已过 21 天 > appeal_window_days (15d) → eligible=${String(appealLimitEval.eligible)} · ${appealLimitEval.reasons.join(' / ')}。`
                    : `APPEAL WINDOW EXPIRED: First appeal (0/1) filed 21d post-rejection > 15d → eligible=${String(appealLimitEval.eligible)} · ${appealLimitEval.reasons.join(' / ')}.`}
                </span>
              )}
              {simMode === 'no_maintenance_log' && (
                <span>
                  {isZh
                    ? `保养记录缺失门禁（Fail-Closed）：hours_logged 1,842h > 500h 且 has_maintenance_log=false → WARRANTY_PM_LOG_GATE=MISSING_PM_LOG → ${engineEval.verdict}；须补传 250h/500h/1000h 保养日志或转人工复核。`
                    : `PM LOG GATE (Fail-Closed): hours_logged 1,842h > 500h with has_maintenance_log=false → WARRANTY_PM_LOG_GATE=MISSING_PM_LOG → ${engineEval.verdict}; attach 250h/500h/1000h PM log or route to human review.`}
                </span>
              )}
              {simMode === 'low_ocr_confidence' && (
                <span>
                  {isZh
                    ? `OCR 置信度拦截：ocr_min_confidence 0.78 < ${minOcrConfidence.toFixed(2)} 阈值 → ${engineEval.verdict}；阻断自动通过，须人工核验铭牌 / 小时表原图。`
                    : `OCR GATE: ocr_min_confidence 0.78 < ${minOcrConfidence.toFixed(2)} → ${engineEval.verdict}; auto-approve blocked pending manual nameplate/hour-meter photo verification.`}
                </span>
              )}
              {simMode === 'emergency_four_eyes' && (
                <span>
                  {isZh
                    ? `双触发：EX_EMERGENCY_NO_PREAUTH 门禁通过 → 应急追加 ${fmtMoney(engineEval.override_delta_amount)} 超一线授权上限 ${fmtMoney(firstLineOverrideCap)}，命中 FOUR_EYES_P10 → ${engineEval.verdict}；差旅 480 km 超 ${travelPolicy.max_round_trip_km} km 封顶，截断至 ${emergencyTravelLine ? emergencyTravelLine.approved_qty.toFixed(0) : '200'} km 计费。`
                    : `DUAL TRIGGER: EX_EMERGENCY_NO_PREAUTH passed → override ${fmtMoney(engineEval.override_delta_amount)} exceeds P1 cap ${fmtMoney(firstLineOverrideCap)} → FOUR_EYES_P10 → ${engineEval.verdict}; travel 480 km exceeds ${travelPolicy.max_round_trip_km} km cap, truncated to ${emergencyTravelLine ? emergencyTravelLine.approved_qty.toFixed(0) : '200'} billable km.`}
                </span>
              )}
              {simMode === 'high_value_cap' && (
                <span>
                  {isZh
                    ? `大额直批阈值拦截：所有双时钟/OCR/保养核验均通过，但核定总额 ${fmtMoney(engineEval.total_approved_amount)} > auto_approve_max_amount (${fmtMoney(autoApproveMaxAmount)}) → 阻断自动通过，转 ${engineEval.verdict}（${engineEval.approval_tier_required}）；同时备件单价超 ${fmtMoney(rmaThresholdAmount)} 触发 rma_required=${String(Boolean(firstPartEngineLine?.rma_required))}。`
                    : `AUTO-APPROVE CAP EXCEEDED: Clocks/OCR/PM passed, but total ${fmtMoney(engineEval.total_approved_amount)} > auto_approve_max_amount (${fmtMoney(autoApproveMaxAmount)}) → routed to ${engineEval.verdict} (${engineEval.approval_tier_required}); part cost > ${fmtMoney(rmaThresholdAmount)} triggers rma_required=${String(Boolean(firstPartEngineLine?.rma_required))}.`}
                </span>
              )}
              {simMode === 'manual_split_alternator' && (
                <span>
                  {isZh
                    ? `R41 人工拆单路由（MANUAL_SPLIT_CLAIM）：命中 pass_through_oems[ALTERNATOR · 原厂C]（24 月 / 2,000h）→ 发电机本体行标记 PASS_THROUGH [原厂C · MANUAL_SPLIT_CLAIM]（主机厂承担 ${fmtMoney(0)}，须 P1/P8 线下拆单追偿），主机厂仅核定拆装工时 ${fmtMoney(engineEval.total_approved_amount)}。`
                    : `R41 MANUAL SPLIT CLAIM: Matched pass_through_oems[ALTERNATOR · OEM C] (24m/2,000h) → alternator line marked PASS_THROUGH [OEM C · MANUAL_SPLIT_CLAIM] (${fmtMoney(0)} OEM liability; manual split required), OEM approves labor only (${fmtMoney(engineEval.total_approved_amount)}).`}
                </span>
              )}
              {simMode === 'missing_srt' && (
                <span>
                  {isZh
                    ? `缺失 SRT 兜底：行项无 published standard_repair_times 基线 → fallback_policy.missing_srt_action = APPLY_DEFAULT_CAP_THEN_REVIEW（FALLBACK_MISSING_SRT_REVIEW / FALLBACK_DEFAULT_LABOR_CAP），应用默认工时封顶 ${defaultLaborCapHours.toFixed(1)}h 截断至 ${firstLaborEngineLine ? firstLaborEngineLine.approved_qty.toFixed(1) : '2.0'}h，并强制路由 ${engineEval.verdict} 人工复核。`
                    : `MISSING SRT FALLBACK: line has no published standard_repair_times baseline → fallback_policy.missing_srt_action = APPLY_DEFAULT_CAP_THEN_REVIEW (FALLBACK_MISSING_SRT_REVIEW / FALLBACK_DEFAULT_LABOR_CAP), default labor cap ${defaultLaborCapHours.toFixed(1)}h truncates to ${firstLaborEngineLine ? firstLaborEngineLine.approved_qty.toFixed(1) : '2.0'}h and forces ${engineEval.verdict} human review.`}
                </span>
              )}
            </div>
          )}
        </div>

        {simMode === 'emergency_four_eyes' && engineEval.exception_evaluation && (
          <div
            className="space-y-2.5 rounded-[8px] border border-amber-signal/40 bg-amber-tint/40 p-3.5 dark:bg-amber-signal/10"
            data-testid="emergency-four-eyes-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-signal" />
                <span>exception_policies[1] · EX_EMERGENCY_NO_PREAUTH</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="amber" data-testid="emergency-verdict-badge">{engineEval.verdict}</Badge>
                <Badge tone="crimson">approval_tier_required: {engineEval.approval_tier_required}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {engineEval.exception_evaluation.gates.map((gate) => {
                const gateLabel =
                  gate.gate_code === 'OVERAGE_HOURS'
                    ? isZh ? '应急额外工时上限' : 'Emergency Overage Hours'
                    : gate.gate_code === 'DELTA_AMOUNT'
                      ? isZh ? '应急追加额度上限' : 'Emergency Delta Cap'
                      : gate.gate_code === 'REQUIRED_EVIDENCE'
                        ? isZh ? '必备现场佐证' : 'Required Evidence'
                        : gate.gate_code;
                const maskDelta = !canSeePricing && gate.gate_code === 'DELTA_AMOUNT';
                return (
                  <div
                    key={gate.gate_code}
                    className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <span className="text-slate-muted">{gateLabel}</span>
                    <span className={cn('font-mono font-semibold', gate.passed ? 'text-moss' : 'text-crimson')}>
                      {maskDelta
                        ? isZh ? '金额已屏蔽（P10 权限内）' : 'MASKED (within P10 cap)'
                        : gate.gate_code === 'REQUIRED_EVIDENCE'
                          ? `${gate.passed ? 'PASS' : 'FAIL'} · ${gate.threshold}`
                          : `${gate.actual} ${gate.threshold.replace('<=', '≤')}`}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between gap-2 rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                <span className="text-slate-muted">{isZh ? '一线授权上限 → 四眼二审' : 'P1 Cap → Four-Eyes'}</span>
                <span className="font-mono font-semibold text-amber-signal">
                  {canSeePricing
                    ? `${formatCad(engineEval.override_delta_amount)} > ${formatCad(firstLineOverrideCap)} → FOUR_EYES_P10`
                    : isZh
                      ? '超 P1 上限（金额已屏蔽） → FOUR_EYES_P10'
                      : '> P1 CAP → FOUR_EYES_P10'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                <span className="text-slate-muted">
                  {isZh
                    ? `差旅封顶（${travelPolicy.max_round_trip_km} km）`
                    : `Travel Cap (${travelPolicy.max_round_trip_km} km)`}
                </span>
                <span className="font-mono font-semibold text-crimson">
                  {emergencyTravelLine
                    ? `480 km → ${emergencyTravelLine.approved_qty.toFixed(0)} km · ${emergencyTravelLine.status}`
                    : '480 km → TRUNCATED'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-hairline/70 pt-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
              <span>
                {isZh ? '应急追加' : 'Override'}:{' '}
                <strong className="text-amber-signal">{fmtMoney(engineEval.override_delta_amount)}</strong>
              </span>
              <span>
                {isZh ? '差旅核定' : 'Travel Approved'}:{' '}
                <strong className="text-ink dark:text-zinc-200">
                  {fmtMoney(emergencyTravelLine?.approved_amount ?? 0)}
                </strong>
              </span>
              <span>
                {isZh ? '核定总额' : 'Total Approved'}:{' '}
                <strong className="text-ink dark:text-zinc-200">{fmtMoney(engineEval.total_approved_amount)}</strong>
              </span>
            </div>
          </div>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-well/40 px-3 py-2"
          data-testid="warranty-partial-approve-bar"
        >
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
            {isZh ? 'claim_line_items · 混合行项行级裁决' : 'claim_line_items · Mixed-Line Adjudication'}
          </span>
          <Button
            size="sm"
            variant={mixedPartialApproved ? 'secondary' : 'amber'}
            onClick={() => {
              const nextPartialApproved = !mixedPartialApproved;
              setMixedPartialApproved(nextPartialApproved);
              onRuleProbe?.({ mode: simMode, partialApproved: nextPartialApproved });
            }}
            data-testid="warranty-partial-approve-btn"
          >
            <Scale className="h-3.5 w-3.5" />
            {mixedPartialApproved
              ? isZh ? '收起部分核准演示' : 'Hide Partial Approval'
              : isZh ? '模拟混合行项部分核准 (PARTIALLY_APPROVED)' : 'Simulate Mixed-Line Partial Approval (PARTIALLY_APPROVED)'}
          </Button>
        </div>

        {mixedPartialApproved && (
          <div
            className="space-y-2.5 rounded-[8px] border border-amber-signal/45 bg-amber-tint/40 p-3.5 dark:bg-amber-signal/10"
            data-testid="warranty-partial-approval-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                <Scale className="h-3.5 w-3.5 text-amber-signal" />
                <span>verdict = PARTIALLY_APPROVED · {scenario.claimNumber}</span>
              </div>
              <Badge tone="amber">PARTIALLY_APPROVED</Badge>
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-moss/35 bg-moss-bg/45 px-3 py-2 text-xs">
                <div>
                  <div className="font-mono font-semibold text-ink">ST-4420-12V · {isZh ? '启动马达总成' : 'Starter Motor Assembly'}</div>
                  <div className="font-mono text-[10px] text-moss">LINE_APPROVED · {isZh ? '行级核准' : 'line approved'}</div>
                </div>
                <span className="font-mono text-sm font-semibold text-moss">
                  {canSeePricing ? '+$607.50 CAD' : isZh ? '金额已屏蔽' : 'MASKED'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson/35 bg-crimson-bg/45 px-3 py-2 text-xs">
                <div>
                  <div className="font-mono font-semibold text-ink">FLT-G100-PM500 · {isZh ? '机油滤芯' : 'Oil Filter Element'}</div>
                  <div className="font-mono text-[10px] text-crimson">
                    LINE_REJECTED · WEAR_AND_TEAR_EXCLUDED · {isZh ? '命中易损件黑名单' : 'wear-and-tear blacklist hit'}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold text-crimson">
                  {canSeePricing ? '$0.00 CAD' : isZh ? '金额已屏蔽' : 'MASKED'}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline/70 pt-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
              <span>
                {isZh
                  ? 'claim_line_items 行级独立裁决（互不牵连）'
                  : 'claim_line_items adjudicated independently per line'}
              </span>
              <span>
                {isZh ? '净核定额' : 'Net Approved'}:{' '}
                <strong className="text-sm text-moss">
                  {canSeePricing ? '$607.50 CAD' : isZh ? '金额已屏蔽' : 'MASKED'}
                </strong>
              </span>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {t.warranty.deterministicEval}
            </div>
            <span className="font-mono text-[10px] text-slate-muted">
              {canSeePricing
                ? isZh
                  ? scenario.priceBasisZh
                  : scenario.priceBasisEn
                : redactMonetaryText(isZh ? scenario.priceBasisZh : scenario.priceBasisEn, isZh)}
            </span>
          </div>
          <div className="divide-y divide-hairline rounded-[8px] border border-hairline bg-canvas/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70">
            {scenario.checklist.map((item) => {
              const zhItem = isZh ? CHECKLIST_ZH[`${scenario.id}:${item.ruleId}`] : undefined;
              let itemPassed = item.passed;
              let rawDetail = zhItem ? zhItem.detail : item.detail;
              if (simMode === 'stock_expired' && item.ruleId === 'CHK-01') {
                itemPassed = false;
                rawDetail = isZh
                  ? '在库 12.0 月超出 6.0 月宽限期 → 有效日历时钟 24.3 个月 > 24.0 个月（过保拒赔）'
                  : '12.0m stock wait exceeds 6.0m grace → effective clock 24.3m > 24.0m (EXPIRED)';
              } else if (simMode === 'hours_expired' && item.ruleId === 'CHK-02') {
                itemPassed = false;
                rawDetail = isZh
                  ? '运行小时 2,140.0 HRS > 2,000 HRS 上限（日历 18.3 月仍在保，按先到为准过保拒赔）'
                  : '2,140.0 HRS > 2,000 HRS limit (calendar 18.3m still valid; whichever_comes_first EXPIRED)';
              } else if (simMode === 'low_ocr_confidence' && item.ruleId === 'CHK-02') {
                itemPassed = false;
                rawDetail = isZh
                  ? '石英小时表 OCR 置信度 78.0% < 92.0% 阈值 → 阻断自动通过，须人工核验原图'
                  : 'Hour-meter OCR confidence 78.0% < 92.0% threshold → auto-approve blocked; manual photo review required';
              } else if (simMode === 'no_maintenance_log' && item.ruleId === 'CHK-04') {
                itemPassed = false;
                rawDetail = isZh
                  ? '运行小时 1,842h > 500h 且 has_maintenance_log=false → 缺失 250h/500h/1000h 保养日志（Fail-Closed）'
                  : '1,842h > 500h with has_maintenance_log=false → missing 250h/500h/1000h PM log (Fail-Closed)';
              }
              const displayDetail = canSeePricing ? rawDetail : redactMonetaryText(rawDetail, isZh);
              return (
                <div key={item.ruleId} className="flex items-start gap-3 px-3.5 py-2.5" data-testid={`checklist-${item.ruleId}`}>
                  {itemPassed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-muted">
                        {item.ruleId}
                      </span>
                      <span className="font-medium text-ink dark:text-zinc-100">
                        {zhItem ? zhItem.label : item.label}
                      </span>
                    </div>
                    <p className={cn('mt-0.5', itemPassed ? 'text-slate-muted dark:text-zinc-400' : 'font-medium text-crimson')}>
                      {displayDetail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* OFBiz CustRequestStatus append-only lifecycle audit strip */}
        <div
          className="space-y-2 rounded-[8px] border border-hairline bg-canvas/60 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60"
          data-testid="cust-request-statuses-strip"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh ? '状态审计流水（cust_request_statuses · 只追加）' : 'Lifecycle Audit (cust_request_statuses · Append-Only)'}
            </span>
            <span className="font-mono text-[10px] text-slate-muted">OFBiz CustRequestStatus</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            {lifecycleEvents.map((evt, idx, arr) => (
              <React.Fragment key={`${evt.statusId}-${idx}`}>
                <span
                  className={cn(
                    'rounded-[4px] border px-1.5 py-0.5',
                    evt.statusId === 'SETTLED'
                      ? 'border-moss/40 bg-moss-bg font-semibold text-moss'
                      : evt.statusId === 'AUTO_REJECTED'
                        ? 'border-crimson/40 bg-crimson-bg font-semibold text-crimson'
                        : evt.statusId === 'APPEALED'
                          ? 'border-amber-signal/50 bg-amber-tint font-semibold text-amber-signal'
                          : idx === arr.length - 1
                            ? 'border-amber-signal/40 bg-amber-tint font-semibold text-amber-signal'
                            : 'border-hairline bg-paper text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200',
                  )}
                  title={`${evt.actor} · ${evt.timestamp}`}
                >
                  {evt.statusId}
                </span>
                {idx < arr.length - 1 && <span className="text-slate-muted">→</span>}
              </React.Fragment>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline/70 pt-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
            <span className="uppercase">{isZh ? '责任主体（cust_request_parties）:' : 'Parties (cust_request_parties):'}</span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              P1 · Elena Vance (CLAIM_ADJUDICATOR)
            </span>
            {scenario.supportsColdWeatherOverride && (
              <span className="rounded-[4px] border border-amber-signal/35 bg-amber-tint px-1.5 py-0.5 text-amber-signal">
                P10 · Director (FOUR_EYES_DIRECTOR)
              </span>
            )}
            {(scenario.id === 'engine' || scenario.id === 'lighttower_3d') && (
              <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                P8 · {scenario.id === 'engine' ? (isZh ? '原厂B' : 'OEM B') : (isZh ? '原厂D' : 'OEM D')} (SUBROGATION_CONTACT)
              </span>
            )}
          </div>
          {/* V5.4 OFBiz WorkEffort x PartyAssignment x Status x GoodStandard x TimeEntry non-pricing strip */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-hairline/70 pt-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
            <span className="uppercase">{isZh ? '派工、计划备件与工时（WorkEffort V5.4）:' : 'WorkEffort V5.4:'}</span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              {`WE-${scenario.claimNumber.replace(/^#?WC-/, '')}`} (FIELD_REPAIR · row_version)
            </span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              PRTYASGN_ACCEPTED · Dave Kowalski
            </span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              {scenario.catalogMatchStatus === 'UNCATALOGED'
                ? `WEGS_PROD_NEEDED: ${scenario.partNumber} (UNCATALOGED · L0)`
                : `WEGS_PROD_NEEDED: ${scenario.partNumber} × 1`}
            </span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              WE_SCHEDULED → WE_IN_PROGRESS → WE_COMPLETED
            </span>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              {(() => {
                const laborLine = engineEval.lines.find((l) => l.line_type === 'LABOR');
                const hrs = laborLine ? laborLine.approved_qty : 0;
                const baseLabel = `TimeEntry: STANDARD_LABOR ${hrs.toFixed(1)}h`;
                return scenario.supportsColdWeatherOverride
                  ? `${baseLabel} + COLD_WEATHER_EXTRACTION 0.6h`
                  : baseLabel;
              })()}
            </span>
            <button
              type="button"
              onClick={() => {
                const nextMode = simMode === 'comeback' ? 'normal' : 'comeback';
                setSimMode(nextMode);
                onRuleProbe?.({ mode: nextMode, partialApproved: mixedPartialApproved });
              }}
              data-testid="comeback-status-toggle"
              title={isZh ? '点击切换 60d/200h 返修命中模拟' : 'Click to toggle 60d/200h comeback simulation'}
              className={cn(
                'rounded-[4px] border px-1.5 py-0.5 transition-colors',
                engineEval.comeback.triggered
                  ? 'border-amber-signal/50 bg-amber-tint font-semibold text-amber-signal'
                  : 'border-hairline bg-paper text-moss dark:border-zinc-700 dark:bg-zinc-950',
              )}
            >
              Comeback {engineEval.comeback.window_days}d/{engineEval.comeback.window_hours}h:{' '}
              {engineEval.comeback.triggered ? engineEval.comeback.action : 'CLEAR'}
            </button>
            <span className="rounded-[4px] border border-hairline bg-paper px-1.5 py-0.5 text-amber-signal dark:border-zinc-700 dark:bg-zinc-950">
              Appeal: {SAMPLE_AGREEMENT_RULE.warranty_policy.coverage_clock.appeal_window_days ?? 15}d (max{' '}
              {SAMPLE_AGREEMENT_RULE.warranty_policy.coverage_clock.max_appeal_count ?? 1}) · EX_COLD_WEATHER_EXTRACTION
            </span>
          </div>
        </div>

        {/* V5.4 (U2): Structured exception_policies[] Deterministic Gate Card for starter scenario */}
        {scenario.supportsColdWeatherOverride && (
          <div
            className="space-y-2 rounded-[8px] border border-amber-signal/35 bg-amber-tint/40 p-3.5 dark:bg-amber-signal/10"
            data-testid="exception-policy-gate-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                <Snowflake className="h-3.5 w-3.5 text-amber-signal" />
                <span>exception_policies[0] · EX_COLD_WEATHER_EXTRACTION</span>
              </div>
              <Badge tone={coldGatePreview?.eligible ? 'moss' : 'crimson'}>
                {coldGatePreview?.eligible
                  ? isZh ? '4/4 门禁通过' : '4/4 GATES PASS'
                  : isZh ? '3/4 门禁拦截' : '3/4 GATE BLOCKED'}
              </Badge>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {exceptionGates.map((gate) => {
                const failed = gate.value.includes('FAIL');
                return (
                  <div
                    key={gate.code}
                    className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <span className="text-slate-muted">{gate.label}</span>
                    <span className={cn('font-mono font-semibold', failed ? 'text-crimson' : 'text-moss')}>
                      {gate.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* V5.4 (U2): Interactive Dealer Appeal & Supplemental Evidence Workflow for AUTO_REJECTED (filter) scenario */}
        {scenario.id === 'filter' && (
          <div
            className={cn(
              'space-y-2.5 rounded-[8px] border p-4 transition-colors',
              isAppealed
                ? 'border-amber-signal/45 bg-amber-tint/55 dark:bg-amber-signal/15'
                : 'border-crimson/35 bg-crimson-bg/35',
            )}
            data-testid="dealer-appeal-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ink dark:text-zinc-100">
                <Scale className="h-4 w-4 text-amber-signal" />
                <span>
                  {isZh
                    ? '经销商申诉与补传证据（appeal_window: 15d · 上限 1 次）'
                    : 'Dealer Appeal & Supplemental Evidence (15d Window · Max 1)'}
                </span>
              </div>
              <Badge tone={isAppealed ? 'amber' : 'neutral'} data-testid="appeal-count-badge">
                {isAppealed ? 'appeal_count: 1 / 1' : 'appeal_count: 0 / 1'}
              </Badge>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-400">
              {isAppealed
                ? isZh
                  ? '已提交申诉并将状态由 AUTO_REJECTED 推进至 APPEALED → PENDING_HUMAN_REVIEW；已通过 claim_contents RLS（APPEALED 放行）补传 MAINT-500H-2026-0612.pdf，原索赔明细行（claim_line_items）保持防篡改锁定。'
                  : 'Appeal filed (AUTO_REJECTED → APPEALED → PENDING_HUMAN_REVIEW). Supplemental MAINT-500H-2026-0612.pdf attached under claim_contents APPEALED RLS while claim_line_items remain locked.'
                : isZh
                  ? '若经销商主张该滤芯失效系上游油路异常所致，可在 15 天申诉窗口内补传 500h 保养日志（claim_contents），系统将按确定性规则转入 P1 人工复核。'
                  : 'If the dealer contends premature failure due to upstream contamination, attach the 500h PM log (claim_contents) within 15 days to transition AUTO_REJECTED → APPEALED for P1 review.'}
            </p>
            {!isAppealed && onSubmitAppeal && (
              <Button
                variant="amber"
                size="sm"
                onClick={onSubmitAppeal}
                data-testid="submit-appeal-btn"
              >
                <Upload className="h-3.5 w-3.5" />
                {isZh
                  ? '发起申诉并补传 500h 保养日志'
                  : 'File Appeal & Attach 500h PM Log'}
              </Button>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {t.warranty.partsAndLabor}
          </div>
          <div className="overflow-x-auto rounded-[8px] border border-hairline dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-well font-mono text-[10px] uppercase tracking-wider text-slate-muted dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-3 py-2">{t.warranty.colItem}</th>
                  <th className="px-3 py-2 text-right">{t.warranty.colClaimed}</th>
                  <th className="px-3 py-2 text-right">{t.warranty.colApproved}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline bg-paper dark:divide-zinc-800 dark:bg-zinc-950">
                {scenario.lineItems.map((line) => {
                  const zhLine = isZh ? LINE_ITEM_ZH[line.code] : undefined;
                  const engineLine = engineLineByCode.get(line.code);
                  const resolvedClaimed = engineLine?.claimed_amount ?? line.claimedAmount;
                  const resolvedApproved = engineLine?.approved_amount ?? line.approvedAmount;
                  const isTruncated = engineLine ? engineLine.status === 'TRUNCATED' : line.status === 'CAPPED';
                  const isRejected = engineLine ? engineLine.status === 'REJECTED' : line.status === 'REJECTED';
                  const isPassThrough = engineLine ? engineLine.status === 'PASS_THROUGH' : line.status === 'OEM_PASSTHROUGH';
                  const rawNote =
                    simMode === 'emergency_four_eyes' && line.code.startsWith('TRV-')
                      ? isZh
                        ? '应急出车往返 480 km 超 400 km 封顶，按 200 km 可计费截断'
                        : 'Emergency 480 km RT exceeds 400 km cap; truncated to 200 billable km'
                      : simMode === 'manual_split_alternator' && engineLine?.line_type === 'PART'
                        ? isZh
                          ? '命中 ALTERNATOR · 原厂C（24月/2000h）· 人工拆单追偿（MANUAL_SPLIT_CLAIM）'
                          : 'Matched ALTERNATOR · OEM C (24m/2000h) · MANUAL_SPLIT_CLAIM'
                        : simMode === 'high_value_cap' && engineLine?.line_type === 'PART'
                          ? isZh
                            ? '高价值总成超 $1,500 自动直批上限 · 必退 RMA（>$250）'
                            : 'High-value assembly > $1,500 auto-approve cap · RMA required (>$250)'
                          : zhLine ? zhLine.ruleNote : line.ruleNote;
                  const displayNote = canSeePricing
                    ? rawNote
                    : redactMonetaryText(rawNote, isZh);
                  return (
                    <tr key={line.code}>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-ink dark:text-zinc-100">
                          {zhLine ? zhLine.description : line.description}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                          {line.code} · {displayNote}
                          {engineLine?.pass_through_oem
                            ? ` [${formatPassThroughOemLabel(engineLine.pass_through_oem, isZh)}${
                                engineLine.pass_through_routing_action
                                  ? ` · ${engineLine.pass_through_routing_action}`
                                  : ''
                              }]`
                            : ''}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-muted">
                        <div>{canSeePricing ? formatCad(resolvedClaimed) : isZh ? '金额已屏蔽' : 'MASKED'}</div>
                        <div className="text-[10px]">
                          {simMode === 'emergency_four_eyes' && line.code.startsWith('TRV-')
                            ? '480 KM'
                            : line.claimedQty}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-ink dark:text-zinc-100">
                        <div
                          className={cn(
                            canSeePricing && (isTruncated || isPassThrough) && 'text-amber-signal',
                            canSeePricing && isRejected && 'text-crimson',
                            !canSeePricing && 'text-slate-muted',
                          )}
                        >
                          {canSeePricing ? formatCad(resolvedApproved) : isZh ? '金额已屏蔽' : 'MASKED'}
                        </div>
                        <div className="text-[10px] font-normal text-slate-muted">
                          {line.approvedQty}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {scenario.supportsColdWeatherOverride && canSeePricing && (
          <div
            className={cn(
              'rounded-[8px] border p-4 transition-colors',
              coldWeatherOverride
                ? 'border-amber-signal bg-amber-tint/70 dark:bg-amber-signal/10'
                : 'border-hairline bg-canvas dark:border-zinc-800 dark:bg-zinc-900',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink dark:text-zinc-100">
                  <Snowflake className="h-3.5 w-3.5 text-amber-signal" />
                  {t.warranty.coldOverrideTitle}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-400">
                  {copy.overrideReason}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={coldWeatherOverride && Boolean(coldGatePreview?.eligible)}
                disabled={!canApproveOverride || isSettled || !coldGatePreview?.eligible}
                onClick={onToggleOverride}
                title={
                  isSettled
                    ? isZh
                      ? '贷项单已签发结案（Append-Only），人工覆写已锁定'
                      : 'Credit Memo already issued (Append-Only); override is locked'
                    : !canApproveOverride
                      ? isZh
                        ? '仅主机厂理赔审批人（P1/P10）可操作人工覆写'
                        : 'Only OEM adjudicators (P1/P10) can authorize overrides'
                      : undefined
                }
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal',
                  canApproveOverride && !isSettled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
                  coldWeatherOverride ? 'bg-amber-signal' : 'bg-zinc-300 dark:bg-zinc-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-spring',
                    coldWeatherOverride ? 'translate-x-5' : 'translate-x-0',
                  )}
                />
              </button>
            </div>
          </div>
        )}

        {scenario.supportsBomEnrichment && canApproveOverride && (
          <div className="rounded-[8px] border border-hairline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink dark:text-zinc-100">
                  <Sparkles className="h-3.5 w-3.5 text-moss" />
                  {isZh
                    ? '边理赔、边沉淀 BOM（推送 P4 工程候选）'
                    : 'Claim-Driven BOM Enrichment (Push Candidate to P4)'}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-400">
                  {isZh
                    ? '结案后自动向 P4 工程管理员推送料号 IGN-MOD-750 与实测 2.0h 工时，沉淀为 LH-750K 的 ProductAssoc 与 SRT。'
                    : 'On settlement, queue IGN-MOD-750 and 2.0h actual labor for P4 Engineering to promote into LH-750K ProductAssoc & SRT.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enrichBomOptIn}
                disabled={isSettled}
                onClick={() => setEnrichBomOptIn((v) => !v)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss',
                  !isSettled ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
                  enrichBomOptIn ? 'bg-moss' : 'bg-zinc-300 dark:bg-zinc-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-spring',
                    enrichBomOptIn ? 'translate-x-5' : 'translate-x-0',
                  )}
                />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-4 border-t border-hairline pt-5 dark:border-zinc-800">
        {canSeePricing && (
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[6px] border border-hairline bg-canvas/70 px-3 py-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800 dark:bg-zinc-900/70"
            data-testid="engine-payout-breakdown"
          >
            <span>
              {isZh ? '基础核定' : 'Base'}:{' '}
              <strong className="text-ink dark:text-zinc-200">{formatCad(engineEval.base_approved_amount)}</strong>
            </span>
            {srtDeduction > 0 && (
              <span className="text-amber-signal">
                {isZh ? 'SRT 截断' : 'SRT Cap'}: -{formatCad(srtDeduction)}
              </span>
            )}
            {travelRetainerDeduction > 0 && (
              <span className="text-amber-signal">
                {isZh ? '差旅保留金扣除' : 'Travel Retainer'}: -{formatCad(travelRetainerDeduction)}
              </span>
            )}
            {passThroughTotal > 0 && (
              <span>
                {isZh ? '原厂穿透追偿' : 'OEM Pass-Through'}: {formatCad(passThroughTotal)}
              </span>
            )}
            {engineEval.override_delta_amount > 0 && (
              <span className="text-amber-signal">
                {isZh ? '例外覆写' : 'Override'}: +{formatCad(engineEval.override_delta_amount)}
              </span>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {t.warranty.finalAuthorized}
            </div>
            {coldWeatherOverride && canSeePricing && (
              <div className="mt-0.5 font-mono text-[11px] text-amber-signal">
                {t.warranty.includesOverride}
              </div>
            )}
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-ink dark:text-zinc-100">
            {canSeePricing ? formatCad(engineFinalPayout) : isZh ? '金额已屏蔽' : 'PRICING MASKED'}
          </div>
        </div>

        {!canApproveOverride ? (
          <div className="flex items-center gap-2.5 rounded-[6px] border border-hairline bg-well/70 px-4 py-3 text-xs font-medium text-slate-muted dark:border-zinc-800 dark:bg-zinc-900">
            <Lock className="h-4 w-4 shrink-0 text-amber-signal" />
            <span>
              {isZh
                ? '当前角色仅可核对条款依据与明细；人工覆写与贷项单签发需主机厂 P1/P10 审批。'
                : 'Read-only for current role; overrides and Credit Memo issuance require OEM P1/P10 sign-off.'}
            </span>
          </div>
        ) : isSettled ? (
          <div className="flex items-center gap-2.5 rounded-[6px] border border-moss/30 bg-moss-bg px-4 py-3 text-xs font-medium text-moss">
            <FileCheck2 className="h-4 w-4 shrink-0" />
            <span>
              {(() => {
                const rawMsg =
                  scenario.id === 'heater_l0' && !enrichBomOptIn
                    ? isZh
                      ? '贷项凭证 CM-2026-4425（$460.00 CAD）已签发（未推送 P4 BOM 候选）。'
                      : 'Credit Memo CM-2026-4425 ($460.00 CAD) issued (BOM enrichment skipped).'
                    : copy.settledMessage;
                return canSeePricing ? rawMsg : redactMonetaryText(rawMsg, isZh);
              })()}
            </span>
          </div>
        ) : (
          <Button
            variant={
              scenario.verdictTone === 'crimson'
                ? 'danger'
                : coldWeatherOverride
                  ? 'amber'
                  : 'primary'
            }
            size="lg"
            className="w-full"
            data-testid="warranty-settle-btn"
            onClick={onSettle}
          >
            {scenario.verdictTone === 'crimson' ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <FileCheck2 className="h-4 w-4" />
            )}
            {copy.actionLabel}
          </Button>
        )}
      </div>
    </Card>
  );
};
