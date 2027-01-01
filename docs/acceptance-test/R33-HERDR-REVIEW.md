# Wave 33 未提交改动只读复核

当前 HEAD：`57e38be`（Wave 32 已提交）。未提交文件：`TenantController.java`、`TelemetryController.java`、`OpsGovernanceController.java`、`Wave8HydrationAndReloadPersistenceTest.java`、`src/api/fieldtwinApi.ts`、`src/pages/RoleWorkspaces.tsx`（未修改任何仓库文件）。

## 结论（缺陷 / 风险）

1. **租户读作用域已收口，但 `PATCH /tenants/{tenantId}/modules` 仍是跨租户写入 IDOR（租户边界）**
   - `TenantController.java:45-61` 非 ops 仅返回本租户（`findById` + `findByTenantCodeIgnoreCase` 回退）方向正确；`Wave8HydrationAndReloadPersistenceTest.java:84-90` 仅覆盖了 p1 读取 1 个租户；前端租户切换器使用静态 `TENANT_PROFILES`（`TenantModuleContext.tsx:358`），因此 4 租户切换 UI 不会因该改动坏掉。
   - 但 `TenantController.java:128-149` 的 `PATCH /{tenantId}/modules` 仍无 `requirePersona/所有权` 校验，直接 `findTenantOrThrow(tenantId)`（`:199-202`）后可修改任意租户的 10 个模块开关；同时 Wave 31 的 `RequestContextFilter.java:144-146` 对所有 `/api/v1/tenants` 路径在 PG16 运行时 RLS 中一律设 `app.current_role='platform_ops'`，数据库 RLS 也不会拦截。结果任意非 ops persona（前端 `TenantModuleContext.tsx:285,299` 默认自带 p1 上下文）可跨租户关闭 `tradeUpstream`/`rebateQuota` 等模块，与刚收口的 `GET /tenants` 租户隔离相矛盾。

2. **IoT 倒拨探针缺资产归属/角色校验，写入可伪造告警，且响应值为硬编码（租户边界/状态一致性）**
   - `TelemetryController.java:153-180` `POST /anomalies/iot-rollback-probe` 未调用 `RequestContext.requirePersona(...)`（任意 persona 可调），也未像同文件 `dispatchClaim`/`geofence`/`resale-transfer` 一样按 `tenantId` 校验 `fixed_assets` 是否存在；请求体 `serialNo` 可填任意值（`:157-158`），直接写入 `telematics_alarms`（`:169`），可产生不存在/他租户序列号的伪造 `METER_ROLLBACK_BLOCKED` 告警（且无 `workOrderNo`、无设备读数关联）。
   - `:166,174-176` 的 `authoritativeReading=1842.4` / `submittedReading=1210.0` / `deltaHours=-632.4` 全部硬编码，不随资产或请求变化；未同步写 `telematics_snapshots` / 规范表；名为探针但 `persisted:true` 仅代表插入了告警行。
   - 前端 `RoleWorkspaces.tsx:4867-4876` 在按钮首次切为开启时 `void fieldtwinApi.runIotRollbackProbe(...)` fire-and-forget，不检查响应失败、也不在失败时回滚 `iotRollbackDemo`；关闭按钮不再调用后端；页面刷新后告警仍在库但本地 `iotRollbackDemo` 重置为 false，且无从 `GET /telemetry/assets` alarms 反向水合的逻辑。

3. **OPS `expire`/`reactivate` 破坏一次性撤销与只追加审计，且规范表 `expires_at` 写反（SQL/状态一致性）**
   - `OpsGovernanceController.java:110-123` `reactivateSession` 对任意状态（包括已 `REVOKED`）一律 `status=ACTIVE` 且 `setRevokedOnce(false)`（`:117-118`），随后 `dualWriteService.syncSupportElevation`（`:121`）在 `CanonicalDualWriteService.java:195-197` 将规范表 `platform_support_elevations` 的 `revoked_at/revoked_by_user_login_id` 清空；已被撤销的提权会话可被复活并再次撤销，违反类注释与 UI 宣称的“一次性撤销 / 只追加审计”。
   - `OpsGovernanceController.java:96-108` `expireSession` 不校验当前状态（可把 `REVOKED` 改成 `EXPIRED`），且调用同一 `syncSupportElevation`：`CanonicalDualWriteService.java:190` 永远按 `now + ttlMinutes` 写 `expires_at`，导致“已过期”会话在规范表中 `expires_at` 反而位于未来，同时 `:196-197` 清空 `revoked_at/revoked_by`，规范表与旧表状态彻底矛盾。
   - 两个新方法均无 `@Transactional`（`OpsGovernanceController.java` 全文未引入事务注解），`opsRepo.save` 与规范表 JdbcTemplate 更新非原子；另外 `probeWrite`（`:77-93`）只判断 `mode==READ_ONLY` + `isExpired(updatedAt)`，不检查显式 `EXPIRED`/`REVOKED` 状态，在 `expireSession` 重置 `updatedAt=now` 后，非 READ_ONLY 的过期会话调用 write-probe 仍会返回 `writeAllowed=true`。
   - 前端 `RoleWorkspaces.tsx:8034-8045` 推进至 `EXPIRED` 时 `void fieldtwinApi.expireOpsElevation(...)` 无响应检查；`:8069-8077` “重置 TTL” 无条件调用 `reactivateOpsElevation`（即便此前已 `REVOKED`，会把后端 `revokedOnce` 清掉）；`ttlState` 初始固定 `'ACTIVE'`（`:7595`），未从 `GET /api/v1/ops/elevations`/workspace state 水合，F5 后 UI 显示 ACTIVE 而 DB 可能是 EXPIRED/REVOKED。

4. **测试与验收记录未覆盖 Wave 33 新增端点（验收一致性）**
   - 新后端测试只追加了 `GET /api/v1/tenants` p1 的 1 条断言（`Wave8HydrationAndReloadPersistenceTest.java:84-90`）；`grep` 全仓 `backend/src/test/java` 无任何 `/telemetry/anomalies/iot-rollback-probe`、`/ops/elevations/{id}/expire`、`/ops/elevations/{id}/reactivate` 测试（正向/租户/状态守卫均未测）。
   - 当前验收报告 `docs/acceptance-test/UX-ACCEPTANCE-REPORT.md` 仅记录到 Wave 32（`:287-301`，仍写 `39/39 Maven`、无 Wave 33 章节），本次 Wave 33 新增 3 个 REST 端点与前端接线尚未同步到验收记录/脚本；报告 `:298-299` 的 39/39 与双套件结果不含 Wave 33 行为验证。
   - 确认：`GET /api/v1/tenants` 非 ops 作用域代码本身无逻辑错误，且与已有 `WorkspaceStateController.buildTenants` 作用域一致；`Wave8` 新断言与实现匹配；前端 `fieldtwinApi.ts` 新增的 3 个方法路径/方法与后端端路由一致（`runIotRollbackProbe`、`expireOpsElevation`、`reactivateOpsElevation`）。
