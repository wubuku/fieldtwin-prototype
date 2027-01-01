# FieldTwin Backend Service (Spring Boot 3.3.5 / Maven / JPA / Flyway)

Production RESTful API backend for **FieldTwin**, built with **Java 21**, **Maven**, **Spring Boot 3.3.5**, **Spring WebMVC**, **Spring Data JPA / Hibernate**, and **Flyway** database migration management.

## Architecture & Database Migrations

- **Schema Source of Truth (Flyway)**:
  - `src/main/resources/db/migration/V1__init_fieldtwin_schema.sql` — Creates the 7 core tables (`tenants`, `fixed_assets`, `telematics_alarms`, `warranty_claims`, `sales_transactions`, `oem_factory_portal_state`, `trade_orders`) and tenant/status composite indexes.
  - `src/main/resources/db/migration/V2__create_sanitized_views.sql` — Creates the `v_oem_telemetry_sanitized` database view that masks downstream dealer identity (`MASKED_BY_DISTRIBUTOR`) and strips exact GPS coordinates for upstream OEM isolation.
- **Hibernate Validation Mode**: `spring.jpa.hibernate.ddl-auto=validate` is enforced across default (`H2_POSTGRES_MODE`), `postgres` (`POSTGRESQL_16`), and test profiles so Hibernate strictly validates entity mappings against Flyway-managed schemas.

## Running Locally

### 1. Run Maven Integration Tests (H2 PostgreSQL Mode + Flyway)
```bash
mvn -f backend/pom.xml test
```

### 2. Run Dev Server (Zero-Config H2 PostgreSQL Mode, Port 18080)
```bash
npm run backend:dev
# or: mvn -f backend/pom.xml spring-boot:run
```

### 3. Run Against PostgreSQL 16 (Port 18080)
```bash
npm run backend:dev:postgres
# or: mvn -f backend/pom.xml spring-boot:run -Dspring-boot.run.profiles=postgres
```
Override connection settings via `FIELDTWIN_DB_URL`, `FIELDTWIN_DB_USER`, and `FIELDTWIN_DB_PASSWORD`.

## Security & Isolation Guarantees
- **Tenant & Persona Context**: Every request accepts `X-Tenant-Id` and `X-Persona-Id` headers.
- **Suspended Tenant Write Lock (`HTTP 423`)**: Mutating requests against a `SUSPENDED` tenant return `423 TENANT_SUSPENDED_LOCKED`.
- **NO PRICING DTO Stripping**: Monetary fields are omitted from serialized JSON payloads for restricted roles (`p4`, `p6`, `p8`, `p9`, `p11`, `eu`, `ops`).
- **Double-Blind & Agency Isolation (`HTTP 403`)**: Upstream OEM probes for raw EXIF or downstream sales orders return `403 AGENCY_ISOLATION_DENIED` / `403 TRADE_ISOLATION_DENIED`.
- **Redaction & Customs Guards (`HTTP 422` / `HTTP 412`)**: Unredacted upstream proxy claims return `422 REDACTION_REQUIRED`; intake while under customs hold returns `412 CUSTOMS_HOLD_BLOCKED`.
