# Wave 32 未提交改动只读复核

当前 HEAD：`f46793a`（Wave 31 + prod profile 已提交）。未提交文件仅 3 个：`AuthController.java`、`WorkspaceStateController.java`、`FieldTwinApiIntegrationTest.java`。已只读核验新增测试 `FieldTwinApiIntegrationTest#wave31RuleEnginePersistToClaimAndQuota` 单测可编译运行通过（exit 0，仅写入 `backend/target`）。

## 缺陷与验收记录矛盾

1. **`WorkspaceStateController.buildTenants` 租户作用域不完整且存在边界缺口**
   - `WorkspaceStateController.java:140-149`：非 ops 仅按 `tenantRepo.findById(ctx.tenantId())` 返回本租户，较之前收敛有效；但 `TenantController.java:45-50` 的 `GET /api/v1/tenants` 仍无任何角色/租户过滤，任意 persona 仍可一次拿到全部租户（`tenantCode/brandNameZh/status/businessMode/preset`），租户枚举面仍敞开，且与 `workspace/state` 的“作用域”语义不一致。
   - `WorkspaceStateController.java:146-148` 只用主键 `findById`，没有像 `RequestContextFilter.java:103-104` / `TenantController.findTenantOrThrow` 那样回退 `findByTenantCodeIgnoreCase`；当上下文以 `tenantCode`（或大小写变体）传入时，非 ops 的 `tenants` 返回空数组而非本租户。
   - 前端仅 OPS 视图消费 `workspace/state.tenants`（`src/pages/RoleWorkspaces.tsx:7607-7612`），且 `TenantModuleContext.tsx:228` 仍走全局 `GET /tenants`，因此该改动既未真正关闭跨租户枚举，也会在非标准 tenant 标识下丢失自身租户元数据。

2. **`AuthController` demo-accounts 生产禁用与验收记录/配置矛盾，且缺严格模式测试**
   - `AuthController.java:172-177` 仅在 `!allowDemoHeaders` 时抛 403 `DEMO_ACCOUNTS_DISABLED`；但 `application-prod.yml:5` 写的是 `${FIELDTWIN_ALLOW_DEMO_HEADERS:false}`（可由环境变量覆盖为 `true`），并非验收记录 `docs/acceptance-test/UX-ACCEPTANCE-REPORT.md:282` 声称的“`SPRING_PROFILES_ACTIVE=prod` 时强制 `allow-demo-headers=false`”。一旦 prod 环境显式设置 `FIELDTWIN_ALLOW_DEMO_HEADERS=true`，demo headers 与 `/auth/demo-accounts` 会同时重新开放。
   - `RequestContextFilter.java:93-96` 仍把 `/api/v1/auth/demo-accounts` 列入严格 JWT 模式的公开豁免路径（不要求 Bearer），生产下返回 403 而不是 401/404；且 `Wave13AuthJwtIntegrationTest.java:172-183` 只覆盖默认 demo 模式返回 200，未新增任何严格模式 403 测试（本次未提交改动也无对应测试）。

3. **规则引擎写回缺少角色授权与并发/幂等保护，新测试只覆盖 happy path**
   - `RuleEngineController.java:106-113` 直接透传 payload 至规则引擎，无 persona/RBAC 校验；`WarrantyRuleEngineService.java:369-393` 中 `persistToClaim` 对任何调用方（包括 `p6/eu/ops` 等 NO_PRICING 角色）都会更新 `warranty_claims.status`、`approved_amount_cad` 并无条件 `row_version = row_version + 1`，既不校验 `If-Match` 乐观锁，也不阻止覆盖 `COMPLIANCE_HOLD`/`CLEARED` 等人工终态，绕过 `GuardrailsController` 的并发与四眼约束。
   - `RebateRuleEngineService.java:180-195` 的 `persistToQuota` 同样无角色校验，且 SQL `UPDATE annual_quotas ... WHERE tenant_id = ? AND status_id = 'ACTIVE'` 会累加该租户全部 `ACTIVE` 配额行（未限定周期/协议/年度），重复调用也不幂等；新增测试 `FieldTwinApiIntegrationTest.java:898-915` 仅用 `p1` 单 ACTIVE 行验证单次 +1000，未覆盖重复调用、其他租户或受限角色。

4. **新增测试与验收记录计数/断言不一致**
   - 新增测试 `FieldTwinApiIntegrationTest.java:859-916` 使后端测试方法总数从 38 增至 39，而 `docs/acceptance-test/UX-ACCEPTANCE-REPORT.md:278` 仍写 `38/38 PASS`、标题仍为 `Wave 1–31` 且无 Wave 32 章节，验收记录未同步。
   - 测试 `:895-915` 只断言 `ytd_qualifying_amount + 1000`，未断言 `ytd_qualifying_units`；报告 `:280` 声称 units `17 → 18` 及基线 `1505000.00 → 1506000.00`，而新环境种子实际为 `1420000.00` / `16`（`CanonicalV6TableSeeder.java:128`），该真实值依赖前置 E2E 操作且未被新测试复现/覆盖；同时测试用 `queryForObject` 查询单行，若未来存在多条 ACTIVE 配额会直接抛异常，与写回 SQL 全量更新所有 ACTIVE 行的行为叠加存在隐患。
