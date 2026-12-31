# 第 05 章 · 经销商门户、离线移动外勤与扫码报修

> **适用角色**：桌面端 P5（经销商服务经理）、P7（经销商总经理）、P12（经销商财务与备件主管）；移动端 P6（自有技师 / 外协技师）、EU（终端工地操作员，零登录）、P11（移动仓库扫码质检员）。
> **核心场景**：经销商理赔与 RMA 发运跟踪、Q4 返利补货决策、`< $75K` 常备备件违约预警、油田无网井场离线工单采证、外协技师单机最小权限隔离、小时表同步冲突裁决以及零登录扫码报修。

## 5.1 经销商桌面门户（P5 / P7 / P12）

### 5.1.1 P5 经销商服务经理：理赔追踪与 RMA 发运
P5 登录 `/role/dealer-service` 后，仅可查看本经销商（例如 *经销商A Equipment Rentals*）名下的在管设备池（`FixedAsset`）与理赔单据：
- **Happy Path**：查看待补证或已核赔单据，针对要求旧件返厂的理赔单点击 **「登记 RMA 发运」**，回填承运商与运单号（`Shipment`），系统实时将物流状态同步至原厂 P11 仓库收货队列。
- **Exception Path（防越权保护）**：数据库触发器 `guard_warranty_claim_dealer_mutation()` 硬性禁止经销商直接篡改 `approved_amount` 或跳过审校流转状态；仅允许在 `AUTO_REJECTED` 后 15 天内发起一次 `APPEALED` 并追加证据。

![P5 经销商服务经理工作台基线态（RMA 待寄回）](./assets/09-desktop-p5-dealer-service.png)
*图 5-1a：P5 经销商服务经理工作台基线态，展示本经销商在管设备理赔状态与 `#WC-2026-0891` 的 `RETURN_REQUESTED · 30 天内寄回` 待发运入口。*

![P5 经销商服务经理登记 RMA 发运后进入 RETURN_IN_TRANSIT 运单追踪态](./assets/89-desktop-p5-rma-shipped-dispatched.png)
*图 5-1a2：点击「登记 RMA 发运」后，`#WC-2026-0891` 实时跃迁为 `RETURN_IN_TRANSIT · UPS 1Z999AA101`（按钮切换为 `已登记运单`），同步通知原厂 P11 仓库收货台。*

- **新建索赔草稿：标准部件正向提交（Happy Path）与 R41 整机报修硬拦截（Exception Path）**：点击右上角 **「+ 新建索赔草稿（确定性预审）」**，P5 可在提交前实时预演零 LLM 确定性核定结果：
  - **标准部件索赔（`BOM_MATCHED` Happy Path）**：选用在保设备 `PH-G100-2024-88412` 下的 `ST-4420-12V` 配件行，引擎实时预审通过（`PRE-SCREEN PASS · verdict: AUTO_APPROVED`），展示精确预估核定额 **`$607.50 CAD`**（`$420 × 1.15` 加价 + `SRT 1.5h $187.50`），点击 **「提交至原厂预审」** 即生成 `#WC-2026-0935`；
  - **整机报修测试（`WHOLE_UNIT` Exception Path）**：切换至整机报修模式后，引擎依据协议 `allow_whole_unit_claim = false` 立即触发 `AUTO_REJECTED · WHOLE_UNIT_FORBIDDEN` 硬拦截（核定 `$0.00 CAD`）并禁用提交按钮，强制拆分为部件级 SKU。

![P5 新建索赔草稿：标准部件 BOM_MATCHED 预审通过并提交 #WC-2026-0935](./assets/53-desktop-p5-new-claim-component-submitted.png)
*图 5-1b：P5 标准部件索赔 Happy Path——确定性引擎返回 `PRE-SCREEN PASS`（`$607.50 CAD`），点击提交后生成草稿 `#WC-2026-0935` 进入原厂审理队列。*

![P5 新建索赔草稿：整机报修触发 allow_whole_unit_claim=false 硬拦截](./assets/43-desktop-p5-new-claim-wholeunit-blocked.png)
*图 5-1c：P5 整机报修 Exception Path——切换至「整机报修测试 (`WHOLE_UNIT`)」后，确定性引擎实时返回 `AUTO_REJECTED · WHOLE_UNIT_FORBIDDEN` 并阻断提交。*

- **在库设备转入自持租赁池（`IN_DEALER_STOCK → IN_RENTAL_FLEET`）立即锁死质保时钟**：当经销商决定将在库样机（如 `SN-2026-BF-0921`）转入自持租赁设备池对外出租时，点击 **「转入自持租赁池并锁死质保时钟」**，依据协议 `rental_fleet_auto_start = true`，设备状态立即跃迁为 `IN_RENTAL_FLEET`，锁定起保日 `2026-12-30`、冻结 6.0 个月库存宽限期并写入 `party_fixed_asset_assignments`（`role_type_id = 'RENTAL_HOUSE'`）审计流水，防止压库套利推迟启保。

![P5 在库设备转入自持租赁池 IN_RENTAL_FLEET 锁死质保时钟](./assets/66-desktop-p5-rental-fleet-clock-locked.png)
*图 5-1d：P5 在库设备转入自持租赁池——点击转入后状态切换为绿色 `IN_RENTAL_FLEET`，自动锁定起保日 `2026-12-30` 并写入 `party_fixed_asset_assignments` 审计记录。*

- **外协技师单机派工与 48h TTL 作用域授权/一键撤销（`work_effort_party_assignments` × `party_fixed_asset_assignments`）**：当经销商需要临时委派第三方外协承包商（`sub_tech_09 · 经销商B Field Contractors`）抢修单台设备（`PH-G100-2024-88412 / WE-2026-0891`）时，P5 点击 **「派工并授予单机作用域」**，系统以 `is_subcontractor=true`、`thru_date=2027-01-02 (48h TTL)` 与 `warehouse_draw=FORBIDDEN` 签发最小权限授权（`ASSIGNED_SCOPED`），并与移动端 P6 外协执行及 P9 一键熔断形成完整外协闭环；任务结束或异常时可随时点击 **「立即撤销作用域授权」**（`REVOKED`）实时回收。

![P5 经销商服务经理外协技师单机派工与 48h TTL 作用域授权](./assets/165-desktop-p5-subcontractor-scoped-dispatch.png)
*图 5-1d1：P5 外协单机派工上游授权态——展示 `sub_tech_09` 绑定单台设备 `PH-G100-2024-88412`、`48h TTL` 自动回收、`warehouse_draw=FORBIDDEN` 与一键撤销按钮。*

- **二手转售过户触发原厂质保自动终止（`WARRANTY_VOID_RESALE` Exception Path）**：当设备被转售过户至二手买方（如 `PH-G100-2024-88412 → Northern Basin Rentals`）时，系统依据协议 `warranty_transferable = false` 自动将 `asset_warranty_coverages.status` 置为 `TERMINATED_ON_RESALE (WARRANTY_VOID_RESALE)`，并向 `fixed_asset_registrations`（`REG-2026-1201`）与 `party_fixed_asset_assignments`（`PRTY_FXD_ASGN_RESALE`）写入只追加过户审计链。

![P5 二手转售过户触发原厂质保自动终止 WARRANTY_VOID_RESALE](./assets/126-desktop-p5-resale-ownership-void.png)
*图 5-1d2：P5 二手过户 Exception Path——展示 `PH-G100-2024-88412` 过户后依据 `warranty_transferable=false` 终止原厂质保并落盘 `fixed_asset_registrations` 与 `party_fixed_asset_assignments` 审计轨迹。*

- **15 天首次申诉与经销商越权改价触发器拦截（`guard_warranty_claim_dealer_mutation()`）**：P5 可在门户内对驳回单（`#WC-2026-0874`）合法发起 `REJECTED → APPEALED` 首次申诉并只追加证据附件；若经销商试图越权篡改 `warranty_claims.approved_amount` 或已提交行项，PostgreSQL 触发器直接返回 `SQLSTATE P0001 / HTTP 403` 硬拦截。

![P5 经销商门户越权改价被 guard_warranty_claim_dealer_mutation 触发器 403 拦截](./assets/113-desktop-p5-dealer-tamper-blocked.png)
*图 5-1e：P5 安全异常路径——尝试越权修改核定金额时被 PostgreSQL `guard_warranty_claim_dealer_mutation()` 触发器返回 `TRIGGER BLOCKED 403` 硬拦截。*

![P5 经销商门户在 15 天窗口内合法发起首次申诉 APPEALED](./assets/116-desktop-p5-15d-appeal-filed.png)
*图 5-1f：P5 合法申诉 Happy Path——点击「发起 15 天申诉 (#WC-0874)」后，状态由 `REJECTED` 合法跃迁为 `APPEALED (1/1)`，只追加上传 `CLAIM_APPEAL_EVIDENCE` 暴雪封路通讯中断证明并自动推入 P10 仲裁队列。*

- **PostgreSQL `BYTEA` 50 MiB 单对象硬上限拦截（`HTTP 413 PAYLOAD_TOO_LARGE` Exception Path）**：FieldTwin 严守零 S3 的 PostgreSQL-First 二进制存储架构（`data_resource_blobs`）。当经销商尝试上传超限原始 4K 井场视频（`pad14_4k_raw.mp4 · 68.4 MiB > 50 MiB`）时，门户立即返回红色 **`HTTP 413 PAYLOAD_TOO_LARGE`** 拦截，并自动提示走关键帧抽帧压缩与 `SHA256` 去重存储（`KEYFRAME_EXTRACT + SHA256_DEDUP`），保障数据库吞吐与存储可控。

![P5 经销商门户上传 68.4 MiB 视频触发 PostgreSQL data_resource_blobs 50 MiB 上限 413 拦截](./assets/134-desktop-p5-blob-50mb-cap-blocked.png)
*图 5-1g：P5 存储边界异常态——展示 `68.4 MiB > PG BYTEA single-object limit 50 MiB` 触发 `HTTP 413 PAYLOAD_TOO_LARGE` 硬拦截与 `KEYFRAME_EXTRACT + SHA256_DEDUP` 降载指引（严守零 S3 架构）。*

- **重复索赔幂等防重拦截与工单干系人链路（`UNIQUE (tenant_id, client_submission_id)` × `cust_request_parties`）**：当弱网重试或人工双击导致同一客户端幂等键（`SUB-PH-2026-0891-DUP`）重复提交时，系统直接返回 **`HTTP 409 IDEMPOTENT_DUPLICATE_BLOCKED`** 并复用既有理赔单 `#WC-2026-0891`（`0 duplicate claims created`），同时在卡片下方清晰呈现 `cust_request_parties` 五方完整干系人链（`SUBMITTER: P5_DCHEN → FIELD_TECH: P6_MJONES → ADJUDICATOR: P1_EVANCE → FOUR_EYES: P10_RDIRECTOR → CO_OEM: P8_OEM_B`）。

![P5 重复索赔幂等防重 HTTP 409 拦截与 cust_request_parties 干系人链路](./assets/151-desktop-p5-duplicate-claim-guard-parties.png)
*图 5-1h：P5 幂等防重异常态——展示 `UNIQUE (tenant_id, client_submission_id)` 拦截重复提交并复用 `#WC-2026-0891`，附 `cust_request_parties` 五方干系人协作链。*

### 5.1.2 P7 经销商总经理：Q4 返利悬崖快速补货测算
P7 在 `/role/dealer-exec` 中无需复杂财务表格，直接通过 **「当前基线 / +2 台 / +4 台」** 一键补货模拟器验证 Q4 采购决策：
- **基线态**：显示距第 3 档（`6.0%`）追溯悬崖仅差 `$80,000 CAD`（当前 YTD 净采购额 `$1.42M CAD`，进度 `94.7%`）。
- **补单解锁态（Happy Path）**：点击 **「+2 台」** 后，YTD 净采购额实时跃升至 `$1.505M CAD`，悬崖差额归零（`$0 CAD`），进度条由琥珀色转为绿色 `100.0%`，即时锁定第 3 档全额追溯返利杠杆。

![P7 经销商总经理返利悬崖基线态](./assets/10-desktop-p7-dealer-exec.png)
*图 5-2a：P7 经销商总经理工作台基线态，清晰提示距第 3 档追溯悬崖差额 `$80,000 CAD`。*

![P7 经销商总经理点击 +2 台补单后解锁第 3 档 6.0% 返利](./assets/48-desktop-p7-dealer-exec-tier3-unlocked.png)
*图 5-2b：P7 点击「+2 台」补单试算后，YTD 净额跨过 `$1.50M CAD` 门槛，悬崖差额归零且进度条转为绿色 `100.0%`。*

- **高管合规与风控联动条**：页面下方同步汇总三大经营护栏——「独家代理保级与 30 天整改风险」（联动 `$1.80M CAD` 年度配额）、「最低备件库存考核（联动 P12 `$84,200 / $75,000 CAD`）」与「未核销贷项单 / 借项单净额（`CM +$630 · DM -$68,500`）」，帮助老板在一屏内权衡补单与保级决策。

![P7 经销商总经理 +4 台补单与独家保级/备件库存/贷项单联动简报](./assets/101-p7-exec-covenant-summary.png)
*图 5-2c：P7 补单 `+4 台` 后（YTD 净采购 `$1.59M CAD`）的高管三栏风控联动视图，明确提示距 `$1.80M CAD` 独家配额尚差 `$210,000 CAD`（30 天整改预警）、P12 备件库存 `+12.3% BUFFER` 合规及未核销凭证净额。*

- **FY27 续签协议审阅与经销商双边会签（`AGR-CA-2027-PH01 DRAFT` → `DEALER_COUNTERSIGNED` / `AMENDMENT_REQUESTED`）**：面对原厂 P2 推送的下一财年续签协议草案，P7 点击顶部 **「审阅 FY27 续签协议草案」** 即可在一屏内逐条核对核心商业条款（`annual_quotas $1,800,000 CAD · 20 台`、`minimum_parts_stock $75,000 CAD`、`DEALER_NET $42,500 vs LIST_PRICE $52,000 CAD` 及第 3 档 `6.0%` 追溯阶梯），并可执行 **「确认会签 (`DEALER_COUNTERSIGNED`)」**（回传 P2 触发最终生效激活）或 **「退回修订 (`AMENDMENT_REQUESTED`)」**，补齐经销商高管侧双边签约闭环。

![P7 经销商总经理审阅 FY27 续签协议草案并确认会签 DEALER_COUNTERSIGNED](./assets/155-desktop-p7-fy27-renewal-countersign.png)
*图 5-2d：P7 续签协议会签态——展示 `AGR-CA-2027-PH01 DRAFT` 核心配额/价目/返利条款核验及点击确认后进入绿色 `DEALER_COUNTERSIGNED` 双边会签状态。*

- **OEM 批次召回通告签收与在管设备池整改排期（`FSB-2026-014 · LOT-KB-2026-Q3-088`）**：当原厂 P4 发布批次召回通告后，P7 在经销商高管看板顶部即时收到本经销在管设备池受影响清单（`14 台` 机组，含 `3 台` 已超保仍按 `recall_bypass_warranty_expiry=true` 纳入免费整改的机组）；点击 **「确认签收并排期整改」** 后状态跃迁为 **`ACKNOWLEDGED_SCHEDULED`**，以 Append-Only 方式落盘 `dealer_acknowledged_by=P7_DEALER_A` 与 `field_campaign_scheduled=2027-01-05`，完成 `P10 → P4 → P7` 跨组织召回协同闭环。

![P7 经销商总经理签收 OEM 批次召回通告 FSB-2026-014 与在管设备池整改排期](./assets/168-desktop-p7-fsb-recall-ack-tracker.png)
*图 5-2e：P7 召回通告签收与在管设备池整改排期态——展示 `FSB-2026-014` 命中 14 台受影响机组（含 3 台超保豁免）并完成 `ACKNOWLEDGED_SCHEDULED` 签收留痕。*

### 5.1.3 P12 经销商财务与备件主管：合规对账与 `< $75K` 备件违约预警
P12 在 `/role/dealer-finance` 中管理应收返利/理赔 Credit Memo 与扣回 Debit Memo 对账，同时监控经销协议中的 **最低常备备件库存条款（`minimum_parts_stock = $75,000 CAD`）**：
- **Happy Path（达标基线 + 凭证核销）**：当前常备备件估值 `$84,200 / $75,000 CAD`（达标 `112.3%`，含 `PhysicalInventory` 与 `FacilityLocation` 库龄明细）；点击 **「标记财务核销」** 后，`CM-2026-4418` 与 `DM-2026-0087` 同步标记为 `RECONCILED`。
- **Exception Path（跌破红线预警）**：点击 **「模拟跌破 $75K 考核线」**，界面立即亮起红色违约告警，提示将触发 30 天补库宽限期（`cure_period`）并影响季度考核资格。

![P12 经销商财务达标基线与贷/借项单核销完成态](./assets/49-desktop-p12-finance-compliant-reconciled.png)
*图 5-3a：P12 经销商财务 Happy Path——常备备件 `$84,200 / $75,000 CAD` 达标，且点击「标记财务核销」后贷/借项单进入 `RECONCILED` 状态。*

![P12 经销商财务与备件主管违约预警视图](./assets/13-desktop-p12-parts-covenant-breach.png)
*图 5-3b：P12 经销商财务 Exception Path——模拟常备备件估值跌破 `$75K CAD` 考核线后的红色违约预警状态。*

- **仓车备件调拨与周期盘点差异登记（`inventory_transfers` × `physical_inventories`）**：P12 可直接发起从中心库向现场服务车的备件调拨（`XFER-2026-0912`，`row_version v1 → v2` 乐观锁保护，扣减中心库 QOH/ATP），并针对周期盘点结果只追加登记盘亏差异（`inventory_item_variances`）；当 `CMP-CTRL-IG200` 盘亏 `-1` 件跌破安全库存下限（`5 < 6`）时，明细行自动亮起 `临界补货` 并实时重算总库存估值。

![P12 仓车备件调拨与盘点差异登记实时联动视图](./assets/104-p12-transfer-and-variance-posted.png)
*图 5-3c：P12 触发「调拨至服务车 TRK04」与「登记盘点差异 (-1)」后的实时库存台账——展示 `XFER-2026-0912 (row_version v2)` 与 `CMP-CTRL-IG200 BELOW MIN (5 < 6)` 告警，汇总库存估值同步扣减。*

- **Min-Max 安全库存自动补货采购单（`product_facilities × work_effort_good_standards`）**：当明细行触及安全库存下限或逼近 `$75,000 CAD` 考核红线时，P12 点击 **「生成 Min-Max 安全库存补货单」**，系统自动汇总缺口生成 **`PO-REPL-2026-0412`**（补货 `CMP-CTRL-IG200 × 4` 与 `ST-4420-12V × 2`，补库估值 `+$11,400.00 CAD`），推动常备备件估值安全维持在合规红线以上。

![P12 一键生成 Min-Max 安全库存自动补货采购单 PO-REPL-2026-0412](./assets/132-desktop-p12-minmax-replenishment-po.png)
*图 5-3d：P12 安全库存自动补货态——展示 `PO-REPL-2026-0412 (REPLENISHMENT PO CREATED)` 联动 `product_facilities` 与 `work_effort_good_standards` 自动补库 `+$11,400.00 CAD`。*

- **只追加库存变动审计明细账（`inventory_item_details` · `prevent_ledger_mutation()`）**：P12 点击 **「查看库存变动审计账 (`inventory_item_details`)」**，可按时间倒序核查每一笔引起 QOH/ATP 变动的不可变流水（`IID-9041` 补货入库 `+4`、`IID-9040` 调拨至服务车 `TRK-04 -1`、`IID-9039` 盘亏核减 `-1`、`IID-9038` 现场工单领料 `-1`），严守 Append-Only 审计防篡改约束。

![P12 库存变动只追加审计明细账 inventory_item_details 视图](./assets/150-desktop-p12-inventory-item-details-ledger.png)
*图 5-3e：P12 `inventory_item_details` 只追加审计账本视图——完整追溯补货、调拨、盘亏与工单领料引起的 QOH/ATP 变动流水（`prevent_ledger_mutation() · APPEND-ONLY`）。*

- **经销商借项单对账争议申诉（`DM-2026-0087 → DISPUTED` Exception Path）**：当经销商财务对原厂已过账的借项单（如 `DM-2026-0087 · -$68,500.00 CAD`）存在异议时，点击 **「发起借项单争议」**，选择差异原因（如 `RMA 退件签收凭证已附 / RMA_DELIVERY_PROOF` 或 `要求旧件复检 / CORE_RETEST_REQUESTED`）并提交证明备注，系统自动生成争议单 `DISP-2026-0087`、追加 `communication_events` 记录并将状态流转至 **`DISPUTED (Routed to P3/P10 Arbitration)`**，同时严格保持原始已过账借项单行不可篡改（`POSTED ROW UNCHANGED · append_only=true`）。

![P12 经销商财务对已过账借项单 DM-2026-0087 发起对账争议并路由 P3/P10 仲裁](./assets/160-desktop-p12-debit-memo-dispute.png)
*图 5-3f：P12 借项单争议申诉 Exception Path——提交 `RMA_DELIVERY_PROOF` 证明后，`DM-2026-0087` 状态切换为 `DISPUTED (Routed to P3/P10 Arbitration)`，原过账账本行保持只追加不可变。*

- **再制造旧件押金退款台账与井场停工（AOG）缺货紧急跨仓调拨（`TRF-2026-0814` × `RMA-2026-0318`）**：针对再制造高值总成押金（`$1,200 CAD`，绑定 `RMA-2026-0318`）与油田停机（`AOG_RIG_DOWN`）缺货抢修场景，P12 可一键发起 **`WH-CALGARY → WH-FT-MCMURRAY`** 紧急跨仓调拨（`TRF-2026-0814 · DISPATCHED_AOG`）并登记旧件押金退还待核销状态（`CORE_REFUND_PENDING_RMA`），打通 P12 备件调度与 P11/P3 押金闭环。

![P12 经销商财务再制造旧件押金退款与 AOG 停工缺货紧急跨仓调拨](./assets/171-desktop-p12-core-deposit-aog-transfer.png)
*图 5-3g：P12 旧件押金与紧急跨仓调拨态——展示 `$1,200 CAD` 押金绑定 `RMA-2026-0318 (CORE_REFUND_PENDING_RMA)` 与 AOG 跨仓调拨 `TRF-2026-0814 (DISPATCHED_AOG)`。*

---

## 5.2 移动端离线外勤 App（`NO PRICING` 全角色隔离）

北美油田井场经常处于无蜂窝网络覆盖的极寒荒野，FieldTwin 移动端 App 采用 **Offline-First 架构（`IndexedDB` 本地持久化 + `client_submission_id` 幂等同步）**，且顶部内置 4 角色切换栏（`P6 自有` / `P6 外协` / `EU 扫码` / `P11 RMA`），全端严守 **`NO PRICING`** 红线，不暴露任何单价或返利数据。

### 5.2.1 P6 自有技师：离线采证、3D 爆炸图选件与在管设备池（Happy Path）
- 自有技师（`is_subcontractor = false`）可在在管设备池中切换所属经销商的多台设备（如 `PH-G100-2024-88412`、`BF-4LTHB7P`、`LH-750K`），在无网状态下完成现场铭牌/小时表采证、使用底部 **「3D 选件」** 标签页在手机上实时拖曳 Three.js 爆炸图点选故障零件，并在 **「设备池」** 标签页查看每台设备的 L0/L2/L3 离线包缓存状态与质保进度。

- **桌面端移动离线桥接页（`/role/field-mobile`）与独立移动 App 联动**：当在桌面端切换至 P6（现场维修技师）视角时，系统进入 `/role/field-mobile` 移动离线仿真桥接页（呈现极寒 `-28°C` 离线采证手机预览框、48px 防冻手套触控热区说明、`NO PRICING` 商业价格屏蔽徽章以及独立移动端原型 `mobile-app/` 入口），实现桌面端 17 条业务路由 100% 闭环覆盖。

![桌面端 P6 /role/field-mobile 移动离线仿真桥接视图](./assets/78-desktop-p6-mobile-handoff-bridge.png)
*图 5-4a：桌面端 P6 移动离线仿真桥接页（`/role/field-mobile`），标注 `商业价格已屏蔽 · 离线优先`，完整展示极寒离线采证预览与独立移动端能力规格。*

- **桌面端 P6 升级为交互式「现场外勤离线同步监控 + 4 角色移动端交接矩阵」**：右侧面板现已升级为可交互的离线队列监控台，支持实时预览 `OF-2026-018` 的 `409 Conflict` 小时表裁决并将 `3` 条离线草稿模拟 Wi-Fi 同步清零至 **`0 待同步 / SUBMITTED`**，同时直观呈现 `P6 自有 / P6 外协 / EU 扫码 / P11 RMA` 四角色移动端交接矩阵，全程严格遵循 **`NO PRICING`**（零 `$` 金额符号）。

![桌面端 P6 交互式现场外勤离线同步监控与 4 角色移动端交接矩阵](./assets/166-desktop-p6-sync-monitor-handoff.png)
*图 5-4a2：桌面端 P6 同步监控与交接矩阵态——完成 `409` 冲突裁决预览与 `0 待同步` 队列清零，并展示四类移动端角色边界，全程严格执行 `NO PRICING`。*

![移动端 P6 自有技师离线采证界面](./assets/16-mobile-p6-offline-capture.png)
*图 5-4b：独立移动端 P6 自有技师离线采证视图（`390×844 @2x`），展示离线指示灯、多设备切换与现场照片采集，全程严格遵循 `NO PRICING`。*

![移动端 P6 极寒语音听写、追加多图与服务车备件领用采证态](./assets/117-mobile-p6-voice-dictation-photos-truck.png)
*图 5-4c：移动端 P6 极寒 `-26°C` 戴手套高频采证态——同时开启语音转文字听写（「停止录音」实时波形）、追加 2 张现场照片、开启 `工程车备件领用 (ItemIssuance · TRUCK-04 · BIN-A3)` 与 `极寒腐蚀覆写申请 (≤ -25°C)` 开关。*

- **跨区井场 GPS 电子围栏偏离拦截（`GPS_GEOFENCE_MISMATCH` Exception Path）**：当技师提交的现场 GPS 坐标（`56.7267°N, 111.3790°W · Fort McMurray`）与设备在 `fixed_asset_geo_points` 注册的授权井场（`55.1707°N, 118.7947°W · Grande Prairie`）偏离 `518 km > 50 km` 授权半径且超出 `agreement_geographical_appls` 围栏时，移动端即刻亮红 `GPS_GEOFENCE_MISMATCH`，强制标记 `requires_p1_override = true` 并要求必填跨区应急派工说明（全程严守 `NO PRICING`）。

![移动端 P6 跨区井场 GPS 电子围栏偏离 518km 拦截与跨区说明必填态](./assets/129-mobile-p6-gps-geofence-mismatch.png)
*图 5-4d：移动端 P6 GPS 电子围栏异常态——展示 `518 km > 50 km` 偏离告警、`agreement_geographical_appls: OUT_OF_FENCE`、`requires_p1_override = true` 与跨区应急派工必填框，严守 `NO PRICING`。*

- **技师实干工时打卡与 SRT 超时自动拆解（`time_entries × standard_repair_times`）**：技师开启 **「记录实干工时 (`time_entries`)」** 后，移动端自动将 `Clock-In 08:15 → Clock-Out 10:33` 实干 `2.3 HRS` 拆解为 `标准 SRT: 1.5 HRS (AUTO)` 与 `极寒超额: +0.8 HRS (EX_COLD_WEATHER_EXTRACTION · 待附件核验)`，全程仅展示工时维度，严守移动端 `NO PRICING` 隔离。

![移动端 P6 实干工时 time_entries 打卡与 SRT 超时自动拆解态](./assets/133-mobile-p6-time-entries-srt-breakdown.png)
*图 5-4e：移动端 P6 实干工时拆解态——展示 `WE-2026-0918` 的 `2.3 HRS` 自动拆分为 `1.5 HRS` 标准 SRT 与 `+0.8 HRS` 极寒例外超额，全程零金额泄露。*

- **现场 500h 定期保养离线打卡（`fixed_asset_maints · PREVENTIVE_500H`）**：技师开启 **「记录 500h 定期保养 (`fixed_asset_maints`)」** 后，可在井场无网环境下直接记录保养表盘读数（`1,502.0 HRS`）与滤芯批次号（`LOT-FLT-2026-09`），离线上报后自动点亮 `PM_500H_COMPLIANT` 并满足理赔端 `CHK-04` 质保保养合规门禁，全程严守移动端 `NO PRICING`。

![移动端 P6 离线记录 500h 定期保养 fixed_asset_maints 打卡卡片](./assets/141-mobile-p6-pm-500h-maintenance-log.png)
*图 5-4f：移动端 P6 定期保养打卡态——记录 `PREVENTIVE_500H`（`1,502.0 HRS · LOT-FLT-2026-09`）自动满足 `CHK-04 (PM_500H_COMPLIANT)`，全程仅展示保养读数与批次、零金额泄露。*

- **现场更换损坏小时表累计延续校准（`fixed_asset_meters · event_type = 'METER_REPLACED'`）**：当设备原石英小时表损坏更换新表时，技师在移动端开启 **「记录更换小时表校准 (`METER_REPLACED`)」**，系统强制要求上传旧表终值实拍图（`old_gauge_photo = REQUIRED`），将旧表终值 `1,420.0 HRS` 与新表当前读数 `380.0 HRS` 自动累计为真实运行小时 **`1,800.0 HRS`**，并标记 `NO_ROLLBACK_FALSE_POSITIVE` 避免被误判为倒拨舞弊，全程严守移动端 `NO PRICING`。

![移动端 P6 更换小时表累计延续校准 METER_REPLACED 防误判卡片](./assets/152-mobile-p6-meter-replaced-carryover.png)
*图 5-4g：移动端 P6 换表校准态（`event_type = METER_REPLACED`）——自动累计 `1,420.0 + 380.0 = 1,800.0 HRS` 并要求旧表终值实拍（`NO_ROLLBACK_FALSE_POSITIVE`），全程严守 `NO PRICING`。*

- **随车备件 ATP=0 缺货硬拦截与邻近服务车应急调拨（`item_issuances` → `inventory_transfers` Exception Path）**：当技师在井场尝试从当前服务车 `FAC-PH-TRK04` 领用高值配件（如 `ST-4420-12V`）但可用库存 `ATP = 0` 时，移动端立即亮红 **`INSUFFICIENT_TRUCK_STOCK_BLOCKED`** 阻断超发领料，同时检索附近 18 km 内的兄弟服务车 `FAC-PH-TRK02 (ATP = 2)`；技师点击 **「发起邻车应急调拨 (`inventory_transfers`)」** 即可离线生成调拨单 **`XFER-EMG-2026-0915 (FAC-PH-TRK02 → FAC-PH-TRK04 · QUEUED_OFFLINE)`**，全程严守移动端 `NO PRICING` 隔离。

![移动端 P6 随车备件 ATP=0 拦截与邻近服务车应急调拨 XFER-EMG-2026-0915](./assets/157-mobile-p6-truck-stock-van-transfer.png)
*图 5-4h：移动端 P6 随车领料缺货异常态——展示 `item_issuances ATP=0 (INSUFFICIENT_TRUCK_STOCK_BLOCKED)` 硬拦截与一键发起邻车应急调拨 `XFER-EMG-2026-0915 (QUEUED_OFFLINE)`，全程零金额泄露。*

![移动端 P6 实时 3D 爆炸图选件标签页](./assets/36-mobile-p6-3d-twin-picker.png)
*图 5-5a：移动端 P6「3D 选件」标签页，支持在井场离线环境中直接旋转爆炸图并点选故障子件（零 `<iframe>`、原生 Three.js 渲染）。*

![移动端 P6 3D 爆炸图 100% 展开与原厂D 控制柜热点选件态](./assets/118-mobile-p6-3d-exploded-picker.png)
*图 5-5b：移动端 P6 将 3D 爆炸滑块拉至 `100%` 展开态——清晰分离 12 组机身部件并点选 `#07 左侧机罩与 原厂D 控制柜`（提示 `原厂D 原厂穿透 · SRT 1.5 HRS · 必退 RETURN_REQUESTED`），单手即可完成精准选件。*

![移动端 P6 在管设备池台账与离线缓存列表](./assets/37-mobile-p6-assets-fleet.png)
*图 5-6a：移动端 P6「设备池」标签页，展示经销商在管设备池（严禁译为车队）的铭牌序列号、双维时钟进度与 L0/L2/L3 离线包就绪态。*

![移动端 P6 设备台账输入 LH-750K 实时检索过滤与一键清除按钮](./assets/100-mobile-p6-assets-search-filtered.png)
*图 5-6a2：在「设备台账」搜索框输入 `LH-750K` 后，实时过滤命中 `PH-HT75-2025-11022 (L0)` 无焰加热器并内联呈现「清除」按钮，方便井场技师在大型在管设备池中秒级定位目标机组。*

- **L2 无 3D 设备自动降级为 2D BOM 清单选件（Fallback Path）**：当技师切换至具备结构化 BOM 但尚未上传 3D 剖面的 `L2` 机型（如 `PH-LT20-2023-44109 · LT20-LED` 20kW LED 照明灯塔）并进入底部 **「BOM 选件」** 标签页时，系统无缝降级为 2D `ProductAssoc` 部件清单（附 SRT 工时与供应商料号），在保校验与工时核定不受任何影响。

![移动端 P6 切换 L2 无 3D 设备自动降级为 2D BOM 清单选件](./assets/57-mobile-p6-l2-bom-fallback.png)
*图 5-6b：移动端 P6 切换至 L2 成熟度设备 `LT20-LED` 后的 2D BOM 清单选件页，与 L3 实时 3D（图 5-5）及 L0 单品直报（图 5-6c）共同构成移动端 L0→L3 渐进降级闭环。*

- **L0 无 BOM / 无 3D 冷启动设备现场直报（Fallback Path）**：当技师在设备池中选择 `L0` 成熟度设备（如 `PH-HT75-2025-11022 · LH-750K` 75 万 BTU 无焰加热器）后，离线采集页自动降级为 **`L0 · 无BOM直报 (UNCATALOGED)`** 面板，允许手填或拍发票 OCR 录入配件料号，离线暂存后回传云端走 `fallback_policy` 并反哺 P4 BOM 收件箱。

![移动端 P6 切换 L0 无 BOM 设备进行 UNCATALOGED 自由录入直报](./assets/51-mobile-p6-l0-direct-capture.png)
*图 5-6c：移动端 P6 切换至 L0 冷启动设备 `PH-HT75-2025-11022 (LH-750K)` 后，在离线态自动呈现 `L0 · 无BOM直报` 与 `UNCATALOGED` 直报入口，不阻断油田现场作业。*

### 5.2.2 P6 外协技师：最小权限单机隔离（Security Exception Path）
- 当经销商将某台设备临时派单给外部承包商技师时，系统为其账号标记 `is_subcontractor = true`，并在 PostgreSQL 中仅通过 `work_effort_party_assignments` 授权其访问**被派发的单台设备与单张工单**（例如 `PH-G100-2024-88412`）。
- 切换至 **「P6 外协」** 后，界面顶部出现醒目的最小权限锁定横幅，**禁用在管设备池切换按钮**，彻底杜绝外协人员窥探经销商其他设备清单、历史理赔或客户信息。一旦外协任务结束，P9 管理员可一键熔断其账号（见第 06 章）。

![移动端 P6 外协技师最小权限隔离界面](./assets/17-mobile-p6-subcontractor-scope.png)
*图 5-7a：移动端 P6 外协技师离线采集视图（`is_subcontractor=true`），仅限访问已派发单台设备 `PH-G100-2024-88412`，设备池切换按钮已被强制锁定。*

- **外协单机工单生命周期闭环（`PRTYASGN_ACCEPTED → ON_SITE → SUBCONTRACTOR_HANDOVER_READY`）**：外协技师接单后，在专属卡片中按序执行 **「到场签到」**（`ON_SITE`）与 **「完工移交签收」**（`SUBCONTRACTOR_HANDOVER_READY`），卡片明确标示 **`禁止中心仓领料 · 无价格权限`**（`NO MAIN WAREHOUSE DRAW · NO PRICING`），与桌面端 P5 派工授权（图 5-1d1）及 P9 熔断机制构成端到端外协闭环。

![移动端 P6 外协技师单机工单到场签到与完工移交签收闭环](./assets/167-mobile-p6-sub-checkin-handover.png)
*图 5-7a2：移动端 P6 外协单机工单生命周期态——完成 `PRTYASGN_ACCEPTED → ON_SITE → SUBCONTRACTOR_HANDOVER_READY` 流转并标示「禁止中心仓领料 · 无价格权限」。*

![移动端 P6 外协技师在管设备台账单机隔离视图](./assets/92-mobile-p6-subcontractor-assets-scoped.png)
*图 5-7b：外协技师切换至底部「设备台账」标签页后，列表仅渲染被派工的 1 台设备（`PH-G100-2024-88412 / WE-2026-0891`），与自有技师 3 台全池视图（图 5-6a）形成严格的最小权限隔离对比。*

### 5.2.3 离线同步队列、本地离线参考包与小时表冲突裁决（Exception Path）
- 技师在底部 **「同步队列」** 标签页中可实时管理待上传的离线工单数据包（如 `3 待同步 · 10.4 MB`）、切换「仅 Wi-Fi 上传」策略，以及核查已预缓存的本地离线参考包（3D 模型、保养手册与 BOM 索引）。
- **冲突异常路径**：若离线期间云端或其他终端已写入更高的小时表读数（或 `row_version` 乐观锁发生并发变更，返回 `409 Conflict`），系统不会静默覆盖，而是弹出 **「处理冲突」** 裁决模态框，并列展示本地离线读数与云端当前读数，强制技师核对实拍小时表照片后明确选择保留/覆写并写入审计日志。

![移动端 P6 同步队列与本地离线参考包管理](./assets/38-mobile-p6-wifi-sync-submitted.png)
*图 5-8a：移动端 P6「同步队列」离线基线总览页，展示待同步队列体积（`3 待同步 · 10.4 MB`）、仅 Wi-Fi 上传开关与本地预缓存离线参考包列表。*

- **端到端新建离线草稿入队（`handleSaveDraft → OF-2026-023` Happy Path）**：技师在「离线采集」页完成随车备件领用（`ItemIssuance · TRUCK-04 · BIN-A3`）与极寒覆写勾选后，点击底部 **「保存至离线队列」**，系统立即向本地 `IndexedDB` 队首追加 `OF-2026-023 · PH-BF4L-2026-00418`（状态 `DRAFT · 等待信号`），队列统计实时递增为 **`4 待同步 · 14.2 MB`**。

![移动端 P6 端到端保存新建离线草稿 OF-2026-023 并递增同步队列](./assets/87-mobile-p6-draft-saved-queue.png)
*图 5-8d：移动端新建离线草稿入队验证——采集页点击「保存至离线队列」后，队首新增 `OF-2026-023`（含 `领料 TRUCK-04 · BIN-A3` 与极寒覆写标记），待同步数由 `3` 递增至 `4 待同步 · 14.2 MB`。*

- **弱网 LTE 下的「仅 Wi-Fi 上传」流控拦截（Exception Path）**：井场蜂窝信号微弱且高流耗，开启 **「仅 Wi-Fi 上传」** 后在 LTE 状态下点击 **「立即重试全部」**，系统弹出保护提示暂停上传，防止大体积现场照片拖垮弱网链路。
- **Wi-Fi 在线同步完成态（Happy Path）**：回到营地连上 Wi-Fi 后点击 **「立即重试全部」**，无冲突的离线草稿（`OF-2026-019`、`OF-2026-017`）状态自动由 `DRAFT` 跃迁为绿色 **`SUBMITTED / 已同步`**，仅保留存在小时表冲突的 `OF-2026-018` 等待人工裁决。

![移动端 P6 在 LTE 下开启仅 Wi-Fi 上传时的流控拦截提示](./assets/58-mobile-p6-lte-wifi-only-paused.png)
*图 5-8b：LTE 蜂窝网络且开启「仅 Wi-Fi 上传」时点击重试，界面弹出流控拦截提示暂停同步并保全本地队列。*

![移动端 P6 在 Wi-Fi 下同步完成，非冲突草稿跃迁为 SUBMITTED](./assets/59-mobile-p6-wifi-synced-submitted.png)
*图 5-8c：切换至 Wi-Fi 并执行重试后，非冲突草稿跃迁为绿色 `SUBMITTED / 已同步`，仅剩 1 条冲突记录待裁决。*

![移动端同步队列与小时表冲突裁决弹窗](./assets/18-mobile-queue-conflict-modal.png)
*图 5-9a：点击「裁决小时表冲突」后弹出的小时表并发冲突裁决弹窗（`409 Conflict`），要求技师人工比对实拍照片后在「采纳新读数（附照片凭证）」与「保留系统历史读数」间显式抉择。*

![移动端 P6 小时表 409 冲突裁决完成并转为绿色 SUBMITTED 终态](./assets/68-mobile-p6-conflict-resolved-submitted.png)
*图 5-9b：在 `Wi-Fi` 在线态下确认裁决后，`OF-2026-018` 状态即时跃迁为绿色 `SUBMITTED / 已裁决同步`，顶部冲突计数归零（`0`），全程严守 `NO PRICING` 物理隔离。*

![移动端 P6 Wi-Fi 全量同步与冲突裁决后的 0 待同步全部已同步清零态](./assets/137-mobile-p6-queue-all-synced-zero-pending.png)
*图 5-9b2：移动端队列全清零终态——在 `Wi-Fi` 在线态下完成所有离线草稿同步并裁决 `OF-2026-018` 后，顶部状态栏切换为绿色 **`0 待同步 · 全部已同步 · 0.0 MB`** 与 `冲突 0`，全部 3 条队列记录均为绿色 `SUBMITTED`，严守 `NO PRICING` 隔离。*

![移动端 P6 离线态下完成小时表 409 冲突裁决并暂存为 DRAFT 就绪待传](./assets/74-mobile-p6-offline-conflict-queued-draft.png)
*图 5-9c：在油田无网（`离线`）状态下完成裁决后，顶部冲突计数同样归零（`冲突 0`），但单据严格保持 `DRAFT / 就绪待传`（`已裁决·待联网上传`），绝不伪造已同步状态，待返回营地连上 Wi-Fi 后自动上行。*

- **离线同步 `HTTP 412 STALE_ROW_VERSION` 乐观锁变基裁决（`work_efforts · row_version` Exception Path）**：当技师在无网井场缓存的工单版本（`WE-2026-0891 · expectedVersion: v3`）落后于云端最新记录（`server row_version: v4`）时，系统返回 **`HTTP 412 STALE_ROW_VERSION`** 硬拦截（与 `409` 读数冲突严格区分），阻断盲目覆盖；点击 **「拉取 v4 并变基重传 (`REBASE_AND_RESUBMIT`)」** 后，系统无损保留离线照片与工时记录并平滑升版为 **`REBASED_SYNCED (v5)`**，全程严守移动端 **`NO PRICING`** 物理隔离。

![移动端 P6 离线同步 HTTP 412 STALE_ROW_VERSION 乐观锁变基裁决并同步为 v5](./assets/176-mobile-p6-stale-row-version-412.png)
*图 5-9d：移动端 P6 乐观锁异常路径——展示 `WE-2026-0891 (expectedVersion: v3 ≠ server row_version: v4)` 拦截与变基升版 `REBASED_SYNCED (v5)` 闭环，全程零金额泄露。*

### 5.2.4 EU 终端工地操作员：零登录扫码 H5 与桌面免登录查保门户
- 工地操作员或设备租赁方管理员无需注册账号，用手机扫描机身铭牌二维码即可打开 **「EU 扫码」** H5，也可在办公室通过桌面端免登录链接（`/role/end-user-qr`）查看完整保养履历：
  - 查看设备当前在保状态与 `250h / 500h / 1000h` 关键保养节点达标记录；
  - 交付现场直接完成 **PDI 交付签收**（触发日历质保时钟正式起算）；
  - 设备突发停机时点击 **「一键停机报修派单」**，系统自动生成派工单号（如 `#WO-2026-9914`）并直推对应经销商服务台。

![移动端 EU 终端用户零登录扫码 H5 界面](./assets/19-mobile-eu-qr.png)
*图 5-10a：移动端 EU 零登录扫码 H5 视图，展示设备铭牌状态与点击「一键停机报修派单」后生成的工单反馈。*

![移动端 EU 终端操作员现场扫码签署 PDI 交付启保回执](./assets/147-mobile-eu-pdi-signed-clock-started.png)
*图 5-10b：移动端 EU 在井场点击「签署 PDI 交付启保 (`PDI_INSPECTION`)」后的签收确认态——状态切换为绿色 `PDI 已签收 · work_effort_statuses: WE_COMPLETED`，锁定 `pdi_date = 2026-12-30` 与 24m / 2,000h 质保时钟起算回执，全程严守 `NO PRICING` 隔离。*

![桌面端 EU 免登录门户交付前待签收 PDI 启保态](./assets/96-desktop-eu-qr-pdi-pending.png)
*图 5-11a：桌面端 EU 免登录门户（`/role/end-user-qr`）交付前待签收态——高亮展示「签署 PDI 交付启保」与「一键停机报修派单」双动作入口，签收后正式锁定 24 月 / 2,000h 质保时钟。*

![桌面端 EU 免登录查保与停机报修门户](./assets/34-desktop-eu-qr-desktop.png)
*图 5-11b：桌面端 EU 完成 PDI 签收并点击停机报修后的确认回执态（`PDI 已签收 · 已派单 #WO-2026-9914 (DISPATCHED)`），附完整 `250h / 500h / 1000h` 维保履历。*

- **异常与例外场景路由（超保付费维保 / 大客户直采 OEM 直服）**：
  - **超保 + 逾期保养（Exception Path）**：若扫码设备已超小时表上限且逾期未做大保（如 `PH-G100-2022-51009 · 2,180 / 2,000 HRS (+180 OVER) · PM_OVERDUE`），门户自动标红「已超保 · 付费维保」，停机报修不再进入免费质保通道，而是自动路由生成付费维修报价单（`#SQ-2026-4108`），同时全程严守 `NO PRICING` 不泄露经销商进价。
  - **大客户直采（House Account Carve-out）**：对于经销协议明确豁免的油砂矿区大客户直采设备（如 `终端大客户Y-G250-2025-00412 · agreement_terms: HOUSE_ACCOUNT_CARVEOUT`），门户标注「大客户直采 · OEM 直服」，停机报修绕过区域经销商直派 **示范总代B OEM 总部直服中心**（`#WO-OEM-2026-308`）。

![桌面端 EU 超保与逾期保养设备路由至付费维保报价](./assets/105-eu-out-of-warranty-overdue-pm.png)
*图 5-11c：EU 扫码查保 Exception Path——超保且 2,000h 保养逾期设备自动标记 `已超保 · 付费维保` 与 `PM_OVERDUE`，点击报修生成付费维修报价 `#SQ-2026-4108` 且不暴露经销商底价。*

![桌面端 EU 大客户直采设备绕过经销商直派 OEM 总部](./assets/106-eu-house-account-oem-direct.png)
*图 5-11d：EU 大客户直采例外场景（`HOUSE_ACCOUNT_CARVEOUT`）——展示 `终端大客户Y-G250-2025-00412` 在保状态并一键直派 OEM 总部紧急工单 `#WO-OEM-2026-308`。*

![移动端 EU 免登录扫码 H5 大客户直采直派 OEM 总部](./assets/114-mobile-eu-house-account-oem-direct.png)
*图 5-11e：移动端 EU 免登录 H5 与桌面端 100% 场景对齐——切换至「大客户直服」后直接识别 `终端大客户Y-G250-2025-00412 (HOUSE_ACCOUNT_CARVEOUT)` 并一键直派 OEM 总部 `#WO-OEM-2026-308`，全程严守 `NO PRICING`。*

![移动端 EU 免登录扫码 H5 超保设备自动生成付费维保报价](./assets/119-mobile-eu-out-of-warranty-paid-quote.png)
*图 5-11f：移动端 EU 免登录 H5 超保场景——切换至「超保付费」后标红 `PH-G100-2022-51009 · 已超保·付费 · 2,180 / 2,000 (+180)`，一键点击生成付费维保报价 `#SQ-2026-4108` 且严格执行 `NO PRICING`。*

- **报修工单进度时间线与无信号井场离线暂存兜底（`#WO-2026-9914 · QUEUED_OFFLINE → SYNCED_DISPATCHED`）**：移动端 EU 扫码 H5 底部新增停机报修进度卡片，实时展示 `#WO-2026-9914` 的三段履约节点（`1. DISPATCHED 已派单 → 2. EN_ROUTE 途中 → 3. ON_SITE 到场`）；当井场进入无蜂窝信号盲区时，操作员可先将报修请求离线暂存（`QUEUED_OFFLINE`），恢复信号后一键同步为 `SYNCED_DISPATCHED`，全程严守 **`NO PRICING`**（零金额泄露）。

![移动端 EU 免登录扫码 H5 停机报修工单进度时间线与离线井场同步兜底](./assets/172-mobile-eu-ticket-timeline-offline-sync.png)
*图 5-11g：移动端 EU 工单进度与离线兜底态——展示 `#WO-2026-9914` 三段进度时间线与弱网暂存→恢复联网同步完成态（`SYNCED_DISPATCHED`），严守 `NO PRICING`。*

- **跨井场保管交接与 PDI 调试档案归档（`party_fixed_asset_assignments` × `fixed_asset_maints · PDI_COMMISSIONING`）**：在桌面端 EU 免登录门户（`/role/end-user-qr`）中，工地管理员可直接将设备由 `Pad-14B 工地-14B Operating` 交接至 `Pad-22N 经销商C Operating`（写入只追加保管交接流水 `CUSTODY_TRANSFERRED`），并一键归档包含扭矩核验、冷启动曲线与铭牌实拍（`PG BYTEA · SHA256` 校验）的 PDI 调试档案（`DOSSIER_ARCHIVED`），全程严格遵循 **`NO PRICING`**（零金额泄露）。

![桌面端 EU 免登录门户跨井场保管交接与 PDI 调试档案归档](./assets/174-desktop-eu-custody-transfer-dossier.png)
*图 5-11h：桌面端 EU 保管交接与 PDI 档案态——完成 `Pad-14B → Pad-22N` 跨井场保管交接（`party_fixed_asset_assignments`）与 `PDI_COMMISSIONING` 调试档案 SHA256 归档（`DOSSIER_ARCHIVED`），全程严守 `NO PRICING`。*

### 5.2.5 P11 移动仓库扫码质检：四态验真与即刻扣回触发
- 仓库质检员在收货台手持移动端切换至 **「P11 RMA」**，扫码定位返厂旧件后，可直接点选四态质检结论（`VERIFIED_DEFECTIVE` / `INSPECTION_ON_HOLD` / `NO_FAULT_FOUND` / `NON_OEM_PART`）。
- 现场难以肉眼判定时选择 **`INSPECTION_ON_HOLD`** 挂起送实验室台架复检（暂不扣回）；一旦确认 **`NON_OEM_PART`**（非原厂副厂件），系统立即记录验真结果并自动向财务（P3）队列推送 `DEBIT_MEMO` 扣回指令，全程同样保持 `NO PRICING` 隔离。

![移动端 P11 仓库扫码质检基线态（VERIFIED_DEFECTIVE）](./assets/20-mobile-p11-rma.png)
*图 5-12a：移动端 P11 仓库扫码质检基线态（`VERIFIED_DEFECTIVE`），展示返厂旧件与运单核对信息，严守 `NO PRICING` 隔离。*

![移动端 P11 仓库扫码质检判定 INSPECTION_ON_HOLD 挂起送实验室复检](./assets/91-mobile-p11-rma-inspection-on-hold.png)
*图 5-12b：移动端 P11 选中 `INSPECTION_ON_HOLD` 后的实验室挂起态——提交验真结果并暂缓财务扣回，等待台架拆检最终定责（见第 6 章图 6-3a/6-3b）。*

![移动端 P11 仓库扫码质检判定 NO_FAULT_FOUND 触发 DEBIT_MEMO 扣回告警](./assets/97-mobile-p11-rma-no-fault-clawback.png)
*图 5-12c：移动端 P11 选中 `NO_FAULT_FOUND`（检测无故障）后的异常扣回态——自动推送财务（P3）生成 `DEBIT_MEMO` 扣回队列且手持端严格遵循 `NO PRICING` 屏蔽金额。*

![移动端 P11 仓库扫码质检判定 NON_OEM_PART 触发 DEBIT_MEMO 扣回告警](./assets/52-mobile-p11-rma-non-oem-clawback.png)
*图 5-12d：移动端 P11 点击 `NON_OEM_PART`（非原厂副厂件）后的异常扣回态，与图 5-12a/b/c 共同实现移动端 RMA 全部标准验真枚举闭环覆盖。*

- **序列号调包反舞弊拦截（`SN_MISMATCH · CORE_SWAP_DETECTED` Exception Path）**：仓库质检员扫码比对返厂旧件条码时，若实扫序列号（`ST-4420-SN-9901`）与工单原绑定序列号（`ST-4420-SN-8842`）不符，点击第 5 态 **「序列号调包 / SN Mismatch」** 立即触发红色 `CORE_SWAP_DETECTED` 硬拦截，写入不可变 `return_statuses → SN_MISMATCH_CLAWBACK` 并自动向财务 P3 推送追缴队列，同时严守移动端 `NO PRICING` 红线。

![移动端 P11 仓库扫码质检判定序列号调包 SN_MISMATCH 触发防舞弊扣回](./assets/124-mobile-p11-rma-sn-mismatch-clawback.png)
*图 5-12e：移动端 P11 序列号调包拦截态——展示 `scanned_core_sn: ST-4420-SN-9901 ≠ work_order_bound_sn: ST-4420-SN-8842` 触发 `CORE_SWAP_DETECTED` 与 `SN_MISMATCH_CLAWBACK`，全程零金额泄露。*

- **移动端角色专属页头与英文 `EN` 零中文残留验证**：在英文模式（`EN`）下切换至 `EU QR` 与 `P11 RMA` 时，顶部页头 `<h1>` 动态切换为对应角色专属标题（`End-User QR Portal` / `Mobile RMA Inspection`），且全屏副标题、工时/换表/缺货卡片与按钮保持 **0 中文字符残留** 与严格 `NO PRICING` 隔离。

![移动端 P11 英文模式角色专属页头 Mobile RMA Inspection 与零中文残留验证](./assets/162-mobile-p11-en-fixed-header.png)
*图 5-12f：移动端 P11 英文实机验证——页头正确渲染 `Mobile RMA Inspection`，配件副标题（`ST-4420-12V · Starter Motor Assembly · 经销商A`）与 5 态质检按钮实现全屏零中文残留且严守 `NO PRICING`。*

- **移动收货码头序列号不符拦截与危废/油污隔离仓齐平（`DOCK-SCAN-2026-0419` · `shipment_receipts` × `BIN-HAZ-04`）**：移动端 P11 现已与桌面端收货码头防调包与危废隔离能力完全齐平：当实扫条码（`PH-G100-2023-77105`）与运单清单（`PH-G100-2024-88412`）不符时触发 `SN_MISMATCH_BLOCKED`（`quantity_accepted = 0 / quantity_rejected = 1`），遇油污泄漏或破损旧件时一键标记 `TRANSIT_DAMAGED` 并路由危废隔离仓 `BIN-HAZ-04`（`QR-2026-0118 · HAZMAT_QUARANTINE`），全程严守移动端 **`NO PRICING`** 物理隔离。

![移动端 P11 收货码头序列号不符拦截与危废隔离仓 BIN-HAZ-04 齐平态](./assets/177-mobile-p11-dock-sn-hazmat-parity.png)
*图 5-12g：移动端 P11 收货码头危废隔离齐平态——展示 `DOCK-SCAN-2026-0419` 的 `quantity_accepted=0 / quantity_rejected=1` 拒收记账与 `BIN-HAZ-04 (QR-2026-0118 · HAZMAT_QUARANTINE)` 隔离处置，全程零金额泄露。*


## 5.13 第三人称 Party 治理：无账号外协代录、多级转嫁索赔链与移动端游客扫码账号合并（Round 41）

- **P5 服务台无账号外部技师代录与多级转嫁索赔链（`performed_by_party_id ≠ recorded_by_user_login_id` × `claim_assocs`）**：遵循第三人称 `Party` 建模原则，系统严格分离物理维修执行人（`performed_by_party_id`）与系统录入人（`recorded_by_user_login_id`），支持服务主管为无账号外部电工代录工单；同时通过 `claim_assocs` 显式串联客户→经销商→租户→上游原厂的多级代理转提（`PROXY_UPSTREAM_OF`）与追偿（`SUBROGATION_FOR`）链条。

![P5 服务台无账号外部技师代录与多级转嫁索赔链 SUBROGATION_FOR 视图](./assets/217-p5-zero-login-proxy-and-claim-assocs.png)
*图 5-13a：P5 第三人称主体治理卡片——展示无账号外部技师 `PARTY_EXT_ELEC_409` 由 `dealer_svc_mgr_a` 代录以及 `claim_assocs` 多级追偿链（`SUBROGATION_FOR`）。*

- **移动端 P6 无账号外协技师代录齐平（`performed_by_party_id` · 严守 `NO PRICING`）**：移动端 P6 采证页同步支持在本人直录（`SELF_TECH`）与无账号外协代录（`ZERO_LOGIN_CONTRACTOR`）间一键切换，确保现场真实维修归属不丢失且全程零价格暴露。

![移动端 P6 现场无账号外协技师代录归属切换（严守 NO PRICING）](./assets/220-mobile-p6-zero-login-contractor-proxy.png)
*图 5-13b：移动端 P6 无账号外协代录态——展示 `performed_by_party_id=PARTY_EXT_ELEC_409 (zero user_login)` 与 `recorded_by_user_login_id=tech_a_07` 解耦记录，全程严格 NO PRICING。*

- **移动端 EU 游客扫码账号升级合并至企业正式账号（`user_logins.status_id = 'MERGED'`）**：终端用户免登录扫码报修生成的临时身份（`guest_qr_88412`）可一键绑定升级至企业正式账号（`fleet_ops_01`），原账号置为 `MERGED` 并写入 `superseded_by_user_login_id`，完整保留历史报修记录且严守 `NO PRICING`。

![移动端 EU 游客扫码身份一键升级合并至企业正式账号 MERGED 视图](./assets/221-mobile-eu-guest-qr-login-merged.png)
*图 5-13c：移动端 EU 游客扫码账号合并态——展示 `guest_qr_88412 (status_id=MERGED) → superseded_by_user_login_id=fleet_ops_01` 与历史工单完整保留，严守 NO PRICING。*
