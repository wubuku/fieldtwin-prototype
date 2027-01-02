package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.BomInboxCandidateEntity;
import com.fieldtwin.domain.entity.DataResourceBlobEntity;
import com.fieldtwin.domain.entity.DataResourceEntity;
import com.fieldtwin.domain.entity.InventoryItemEntity;
import com.fieldtwin.domain.entity.InventoryTransferEntity;
import com.fieldtwin.domain.entity.InventoryVarianceEntity;
import com.fieldtwin.domain.entity.MediaRedactionRecordEntity;
import com.fieldtwin.domain.entity.ProductAssocEntity;
import com.fieldtwin.domain.entity.ProductEntity;
import com.fieldtwin.domain.entity.ProductLotEntity;
import com.fieldtwin.domain.entity.StandardRepairTimeEntity;
import com.fieldtwin.repository.BomInboxCandidateRepository;
import com.fieldtwin.repository.DataResourceBlobRepository;
import com.fieldtwin.repository.DataResourceRepository;
import com.fieldtwin.repository.InventoryItemRepository;
import com.fieldtwin.repository.InventoryTransferRepository;
import com.fieldtwin.repository.InventoryVarianceRepository;
import com.fieldtwin.repository.MediaRedactionRecordRepository;
import com.fieldtwin.repository.ProductAssocRepository;
import com.fieldtwin.repository.ProductLotRepository;
import com.fieldtwin.repository.ProductRepository;
import com.fieldtwin.repository.StandardRepairTimeRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 4 REST API: Unified Product / Temporal BOM / ECN / 3D Twin Manifest /
 * FSB Recall Lots / Inventory Transfers / Zero-S3 PostgreSQL BYTEA Media & Redaction.
 */
@RestController
@RequestMapping("/api/v1")
public class CatalogInventoryMediaController {

    private static final Logger log = LoggerFactory.getLogger(CatalogInventoryMediaController.class);
    private static final long MAX_CATALOG_BYTES = 52_428_800L; // 50 MiB
    private static final long MAX_CLAIM_BYTES = 20_971_520L;   // 20 MiB

    private final ProductRepository productRepo;
    private final ProductAssocRepository assocRepo;
    private final StandardRepairTimeRepository srtRepo;
    private final ProductLotRepository lotRepo;
    private final InventoryItemRepository invRepo;
    private final InventoryTransferRepository transferRepo;
    private final DataResourceRepository resourceRepo;
    private final DataResourceBlobRepository blobRepo;
    private final MediaRedactionRecordRepository redactionRepo;
    private final BomInboxCandidateRepository bomInboxRepo;
    private final InventoryVarianceRepository varianceRepo;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;

    public CatalogInventoryMediaController(
            ProductRepository productRepo,
            ProductAssocRepository assocRepo,
            StandardRepairTimeRepository srtRepo,
            ProductLotRepository lotRepo,
            InventoryItemRepository invRepo,
            InventoryTransferRepository transferRepo,
            DataResourceRepository resourceRepo,
            DataResourceBlobRepository blobRepo,
            MediaRedactionRecordRepository redactionRepo,
            BomInboxCandidateRepository bomInboxRepo,
            InventoryVarianceRepository varianceRepo,
            CanonicalWorkflowWriteService workflowWriter,
            ObjectMapper objectMapper,
            JdbcTemplate jdbcTemplate
    ) {
        this.productRepo = productRepo;
        this.assocRepo = assocRepo;
        this.srtRepo = srtRepo;
        this.lotRepo = lotRepo;
        this.invRepo = invRepo;
        this.transferRepo = transferRepo;
        this.resourceRepo = resourceRepo;
        this.blobRepo = blobRepo;
        this.redactionRepo = redactionRepo;
        this.bomInboxRepo = bomInboxRepo;
        this.varianceRepo = varianceRepo;
        this.workflowWriter = workflowWriter;
        this.objectMapper = objectMapper;
        this.jdbcTemplate = jdbcTemplate;
    }

    // --- 1. Unified Products & 3D Twin Manifest (with ETag / 304 & NO PRICING) ---
    @GetMapping("/products")
    public Map<String, Object> listProducts() {
        RequestContext.ContextData ctx = RequestContext.current();
        List<ProductEntity> rows = productRepo.findByTenantIdOrderByProductCodeAsc(ctx.tenantId());
        boolean strip = ctx.isNoPricingPersona();
        boolean maskUpstream = ctx.isDealerPersona() || "p6".equals(ctx.personaId()) || "eu".equals(ctx.personaId());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", strip);
        res.put("upstreamMasked", maskUpstream);
        res.put("products", rows.stream().map(p -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("productCode", p.getProductCode());
            m.put("productName", p.getProductName());
            m.put("maturityLevel", p.getMaturityLevel());
            m.put("serialized", p.isSerialized());
            m.put("categoryTag", p.getCategoryTag());
            m.put("warrantyObligorCode", maskUpstream ? "BLUEFORCE_CLAIMS_CENTER" : p.getWarrantyObligorCode());
            if (!strip) {
                m.put("standardUnitCostCad", p.getStandardUnitCostCad());
            }
            return m;
        }).toList());
        return res;
    }

    @GetMapping("/products/{productCode}/twin-manifest")
    public ResponseEntity<Map<String, Object>> getTwinManifest(
            @PathVariable String productCode,
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch
    ) {
        RequestContext.ContextData ctx = RequestContext.current();
        ProductEntity product = productRepo.findById(productCode)
                .filter(p -> ctx.tenantId().equals(p.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found: " + productCode));
        List<ProductAssocEntity> assocs = assocRepo.findByTenantIdAndParentProductCodeOrderByCalloutCodeAsc(product.getTenantId(), productCode);
        List<StandardRepairTimeEntity> srts = srtRepo.findByTenantIdAndProductCodeOrderBySrtCodeAsc(product.getTenantId(), productCode);

        String etagRaw = sha256((productCode + "|" + product.getMaturityLevel() + "|" + assocs.size() + "|" +
                assocs.stream().map(a -> a.getChildProductCode() + ":" + a.getThruDate()).reduce("", String::concat))
                .getBytes(StandardCharsets.UTF_8)).substring(0, 16);
        String etag = "\"" + etagRaw + "\"";
        if (etag.equals(ifNoneMatch)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }

        boolean strip = ctx.isNoPricingPersona();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("productCode", product.getProductCode());
        body.put("productName", product.getProductName());
        body.put("maturityLevel", product.getMaturityLevel());
        body.put("pricingRedacted", strip);
        body.put("etag", etag);
        body.put("activeBom", assocs.stream().filter(a -> a.getThruDate() == null).toList());
        body.put("supersededBom", assocs.stream().filter(a -> a.getThruDate() != null).toList());
        body.put("standardRepairTimes", srts);
        return ResponseEntity.ok().eTag(etag).body(body);
    }

    @PostMapping("/products/{productCode}/ecn-cutover")
    @Transactional
    public Map<String, Object> applyEcnCutover(@PathVariable String productCode, @RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p10", "ops");
        String oldChild = String.valueOf(body.getOrDefault("oldChildProductCode", "ST-4420-12V"));
        String newChild = String.valueOf(body.getOrDefault("newChildProductCode", "ST-4420-12V-R2"));
        String ecnCode = String.valueOf(body.getOrDefault("ecnCode", "ECN-2026-019"));
        String cutoverDate = String.valueOf(body.getOrDefault("cutoverDate", LocalDate.now().toString()));

        List<ProductAssocEntity> assocs = assocRepo.findByTenantIdAndParentProductCodeOrderByCalloutCodeAsc(ctx.tenantId(), productCode);
        ProductAssocEntity oldAssoc = assocs.stream()
                .filter(a -> oldChild.equals(a.getChildProductCode()) && a.getThruDate() == null)
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOM_ASSOC_NOT_FOUND",
                        "Active BOM link not found for " + productCode + " -> " + oldChild));

        oldAssoc.setThruDate(cutoverDate);
        oldAssoc.setUpdatedAt(Instant.now());
        assocRepo.save(oldAssoc);

        ProductAssocEntity nextAssoc = new ProductAssocEntity();
        nextAssoc.setAssocId("ASSOC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        nextAssoc.setTenantId(oldAssoc.getTenantId());
        nextAssoc.setParentProductCode(productCode);
        nextAssoc.setChildProductCode(newChild);
        nextAssoc.setAssocType(oldAssoc.getAssocType());
        nextAssoc.setCalloutCode(oldAssoc.getCalloutCode());
        nextAssoc.setMeshNodeId(oldAssoc.getMeshNodeId());
        nextAssoc.setQuantity(oldAssoc.getQuantity());
        nextAssoc.setEcnCode(ecnCode);
        nextAssoc.setFromDate(cutoverDate);
        nextAssoc.setThruDate(null);
        nextAssoc.setUpdatedAt(Instant.now());
        assocRepo.save(nextAssoc);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("ecnCode", ecnCode);
        res.put("supersededAssocId", oldAssoc.getAssocId());
        res.put("newAssocId", nextAssoc.getAssocId());
        res.put("cutoverDate", cutoverDate);
        return res;
    }

    // --- 2. FSB Recall Lots ---
    @GetMapping("/lots")
    public List<ProductLotEntity> listLots() {
        String tenantId = RequestContext.current().tenantId();
        return lotRepo.findByTenantIdOrderByLotCodeAsc(tenantId);
    }

    @PostMapping("/lots/{lotCode}/acknowledge")
    @Transactional
    public ProductLotEntity acknowledgeFsbCampaign(@PathVariable String lotCode) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p5", "p6", "p7", "p10", "ops");
        String tenantId = ctx.tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        lot.setAckStatus("ACKNOWLEDGED_SCHEDULED");
        lot.setAcknowledgedBy(RequestContext.current().personaId());
        lot.setUpdatedAt(Instant.now());
        return lotRepo.save(lot);
    }

    @PostMapping("/lots/{lotCode}/escalate-recall")
    @Transactional
    public ProductLotEntity escalateFsbRecall(
            @PathVariable String lotCode,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p10", "ops");
        String tenantId = ctx.tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        lot.setAckStatus("ESCALATED_TO_P4_RECALL");
        lot.setAcknowledgedBy(ctx.personaId());
        lot.setUpdatedAt(Instant.now());
        ProductLotEntity saved = lotRepo.save(lot);
        workflowWriter.recordLotRecall(tenantId, lotCode, true);
        String reason = body != null && body.get("reason") != null
                ? String.valueOf(body.get("reason"))
                : "Quality failure rate spike escalated from P10 to P4 for mandatory FSB recall";
        java.sql.Timestamp now = java.sql.Timestamp.from(Instant.now());
        jdbcTemplate.update(
                "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "COMM-FSB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                tenantId, "FSB_RECALL_ESCALATION", "ESCALATED", ctx.personaId(), "p4",
                "FSB Recall Escalation · " + lotCode, reason, "lots", lotCode, now, now);
        return saved;
    }

    @PostMapping("/lots/{lotCode}/ack-reset")
    @Transactional
    public ProductLotEntity resetLotAck(@PathVariable String lotCode) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p7", "p10", "ops");
        String tenantId = ctx.tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        lot.setAckStatus("PENDING_ACK");
        lot.setAcknowledgedBy(null);
        lot.setUpdatedAt(Instant.now());
        return lotRepo.save(lot);
    }

    @PostMapping("/lots/{lotCode}/recall")
    @Transactional
    public ProductLotEntity setLotRecall(
            @PathVariable String lotCode,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p10", "ops");
        String tenantId = ctx.tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        boolean published = body == null || !body.containsKey("published")
                || Boolean.TRUE.equals(body.get("published"));
        String previousStatus = lot.getRecallStatus() == null ? "CLEAR" : lot.getRecallStatus().toUpperCase();
        lot.setRecallStatus(published ? "RECALLED" : "CLEAR");
        if (published) {
            lot.setFsbCampaignCode("FSB-2026-014");
            if (!"RECALLED".equals(previousStatus) || lot.getAckStatus() == null || lot.getAckStatus().isBlank()) {
                lot.setAckStatus("PENDING_ACK");
                lot.setAcknowledgedBy(null);
            }
        } else {
            lot.setFsbCampaignCode(null);
            lot.setAckStatus("PENDING_ACK");
            lot.setAcknowledgedBy(null);
        }
        lot.setUpdatedAt(Instant.now());
        ProductLotEntity saved = lotRepo.save(lot);
        workflowWriter.recordLotRecall(tenantId, lotCode, published);
        return saved;
    }

    @GetMapping("/products/bom-inbox")
    public Map<String, Object> listBomInboxCandidates() {
        RequestContext.ContextData ctx = RequestContext.current();
        List<BomInboxCandidateEntity> rows = bomInboxRepo.findByTenantIdOrderByCreatedAtDesc(ctx.tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("candidates", rows);
        return res;
    }

    @PostMapping("/products/bom-inbox/{candidateId}/decide")
    @Transactional
    public Map<String, Object> decideBomInboxCandidate(
            @PathVariable String candidateId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p10", "ops");
        String decision = body != null && body.get("decision") != null
                ? String.valueOf(body.get("decision")).trim().toUpperCase()
                : "";
        if (!"APPROVED".equals(decision) && !"REJECTED".equals(decision)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BOM_DECISION",
                    "Unsupported BOM inbox decision: " + decision);
        }
        Instant now = Instant.now();
        BomInboxCandidateEntity existingCandidate = bomInboxRepo.findById(candidateId).orElse(null);
        if (existingCandidate != null && !ctx.tenantId().equals(existingCandidate.getTenantId())) {
            throw new ApiException(HttpStatus.CONFLICT, "BOM_CANDIDATE_TENANT_CONFLICT",
                    "BOM inbox candidate belongs to another tenant: " + candidateId);
        }
        BomInboxCandidateEntity candidate = java.util.Optional.ofNullable(existingCandidate).orElseGet(() -> {
            BomInboxCandidateEntity created = new BomInboxCandidateEntity();
            created.setCandidateId(candidateId);
            created.setTenantId(ctx.tenantId());
            created.setProductCode(body != null && body.get("productCode") != null
                    ? String.valueOf(body.get("productCode")) : "LH-750K");
            created.setSourceType("MANUAL_UPLOAD");
            created.setFileName("manual-bom-" + candidateId + ".xlsx");
            created.setSubmittedBy(ctx.personaId());
            created.setConfidencePct(new BigDecimal("95.00"));
            created.setStatus("PENDING_REVIEW");
            created.setCreatedAt(now);
            return created;
        });
        candidate.setStatus(decision);
        if (body != null && body.get("note") != null) {
            candidate.setDecisionNote(String.valueOf(body.get("note")));
        }
        candidate.setDecidedBy(ctx.personaId());
        candidate.setUpdatedAt(now);
        bomInboxRepo.save(candidate);

        ProductEntity product = productRepo.findById(candidate.getProductCode())
                .filter(p -> ctx.tenantId().equals(p.getTenantId()))
                .orElse(null);
        String maturityLevel = product != null ? product.getMaturityLevel() : null;
        if ("APPROVED".equals(decision) && product != null) {
            product.setMaturityLevel("L2");
            product.setUpdatedAt(now);
            productRepo.save(product);
            maturityLevel = product.getMaturityLevel();
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("candidateId", candidate.getCandidateId());
        res.put("decision", decision);
        res.put("status", candidate.getStatus());
        res.put("productCode", candidate.getProductCode());
        res.put("maturityLevel", maturityLevel);
        res.put("decidedBy", candidate.getDecidedBy());
        res.put("updatedAt", candidate.getUpdatedAt().toString());
        return res;
    }

    @PostMapping("/inventory/variances")
    @Transactional
    public InventoryVarianceEntity recordInventoryVariance(
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p5", "p6", "p7", "p12", "ops");
        Map<String, Object> b = body != null ? body : Map.of();
        String countPlanNo = stringOrDefault(b.get("countPlanNo"),
                stringOrDefault(b.get("count_plan_no"), "PI-2026-Q4-PH01"));
        BigDecimal systemQty = decimalOrDefault(b.get("systemQty"), new BigDecimal("6.00"));
        BigDecimal countedQty = decimalOrDefault(b.get("countedQty"), new BigDecimal("5.00"));
        BigDecimal varianceQty = b.get("varianceQty") != null
                ? new BigDecimal(String.valueOf(b.get("varianceQty")))
                : countedQty.subtract(systemQty);

        InventoryVarianceEntity v = new InventoryVarianceEntity();
        v.setVarianceId(stringOrDefault(b.get("varianceId"),
                "VAR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase()));
        v.setTenantId(ctx.tenantId());
        v.setCountPlanNo(countPlanNo);
        v.setInvItemId(stringOrDefault(b.get("invItemId"), "INV-DLR001-CTRL"));
        v.setProductCode(stringOrDefault(b.get("productCode"), "CMP-CTRL-IG200"));
        v.setFacilityCode(stringOrDefault(b.get("facilityCode"), "FAC-AB-REDDEER-14"));
        v.setSystemQty(systemQty);
        v.setCountedQty(countedQty);
        v.setVarianceQty(varianceQty);
        v.setReasonCode(stringOrDefault(b.get("reasonCode"), "SHRINKAGE"));
        v.setStatus("POSTED_APPEND_ONLY");
        v.setNotedBy(ctx.personaId());
        v.setCreatedAt(Instant.now());
        InventoryVarianceEntity savedVariance = varianceRepo.save(v);
        workflowWriter.recordInventoryVariance(savedVariance);
        return savedVariance;
    }

    // --- 3. Inventory Items & Warehouse -> Mobile Van Transfers ---
    @GetMapping("/inventory/items")
    public Map<String, Object> listInventoryItems() {
        RequestContext.ContextData ctx = RequestContext.current();
        List<InventoryItemEntity> rows = invRepo.findByTenantIdOrderByInvItemIdAsc(ctx.tenantId());
        boolean strip = ctx.isNoPricingPersona();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", strip);
        res.put("items", rows.stream().map(i -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("invItemId", i.getInvItemId());
            m.put("productCode", i.getProductCode());
            m.put("facilityCode", i.getFacilityCode());
            m.put("ownerPartyCode", i.getOwnerPartyCode());
            m.put("lotCode", i.getLotCode());
            m.put("qoh", i.getQoh());
            m.put("atp", i.getAtp());
            m.put("minStockThreshold", i.getMinStockThreshold());
            if (!strip) {
                m.put("unitCostCad", i.getUnitCostCad());
            }
            return m;
        }).toList());
        return res;
    }

    @PostMapping("/inventory/transfers")
    @Transactional
    public InventoryTransferEntity createInventoryTransfer(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p5", "p6", "p7", "p12", "ops");
        String invItemId = String.valueOf(body.getOrDefault("invItemId", "INV-DLR001-ST44"));
        String toFacility = String.valueOf(body.getOrDefault("toFacilityCode", "FAC-AB-VAN-04"));
        BigDecimal qty = new BigDecimal(String.valueOf(body.getOrDefault("quantity", "1.00")));

        if (qty.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TRANSFER_QUANTITY", "Transfer quantity must be positive.");
        }
        InventoryItemEntity source = invRepo.findById(invItemId)
                .filter(i -> ctx.tenantId().equals(i.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVENTORY_NOT_FOUND", "Inventory item not found: " + invItemId));
        if (source.getAtp().compareTo(qty) < 0) {
            throw new ApiException(HttpStatus.CONFLICT, "INSUFFICIENT_ATP",
                    "Requested transfer qty " + qty + " exceeds available ATP " + source.getAtp());
        }
        source.setAtp(source.getAtp().subtract(qty));
        source.setQoh(source.getQoh().subtract(qty));
        source.setUpdatedAt(Instant.now());
        invRepo.save(source);

        // Credit destination facility inventory (create the destination bin row when absent).
        InventoryItemEntity destination = invRepo.findByTenantIdOrderByInvItemIdAsc(ctx.tenantId()).stream()
                .filter(i -> source.getProductCode().equals(i.getProductCode())
                        && toFacility.equals(i.getFacilityCode()))
                .findFirst()
                .orElseGet(() -> {
                    InventoryItemEntity created = new InventoryItemEntity();
                    created.setInvItemId("INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
                    created.setTenantId(ctx.tenantId());
                    created.setProductCode(source.getProductCode());
                    created.setFacilityCode(toFacility);
                    created.setOwnerPartyCode(source.getOwnerPartyCode());
                    created.setLotCode(source.getLotCode());
                    created.setQoh(BigDecimal.ZERO);
                    created.setAtp(BigDecimal.ZERO);
                    created.setUnitCostCad(source.getUnitCostCad());
                    created.setMinStockThreshold(BigDecimal.ZERO);
                    created.setUpdatedAt(Instant.now());
                    return created;
                });
        destination.setQoh(destination.getQoh().add(qty));
        destination.setAtp(destination.getAtp().add(qty));
        destination.setUpdatedAt(Instant.now());
        invRepo.save(destination);

        InventoryTransferEntity trf = new InventoryTransferEntity();
        trf.setTransferId("IXF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        trf.setTenantId(ctx.tenantId());
        trf.setInvItemId(source.getInvItemId());
        trf.setFromFacilityCode(source.getFacilityCode());
        trf.setToFacilityCode(toFacility);
        trf.setQuantity(qty);
        trf.setStatus("IXF_COMPLETE");
        trf.setNotes(body.get("notes") == null ? "Transferred to mobile service van" : String.valueOf(body.get("notes")));
        trf.setUpdatedAt(Instant.now());
        InventoryTransferEntity savedTrf = transferRepo.save(trf);
        workflowWriter.recordInventoryTransfer(
                ctx.tenantId(), savedTrf.getTransferId(), source.getInvItemId(), destination.getInvItemId(), qty,
                java.sql.Timestamp.from(savedTrf.getUpdatedAt()), ctx.personaId());
        return savedTrf;
    }

    // --- 4. Zero-S3 PostgreSQL BYTEA Media Upload (50/20 MiB Cap, ETag/304, Idempotency) & Server-Side EXIF Redaction ---
    private static final java.util.Set<String> ALLOWED_RESOURCE_SCOPES = java.util.Set.of(
            "CLAIM_SCOPED", "CATALOG_SHARED", "TENANT_INTERNAL", "TWIN_ASSET"
    );

    @PostMapping("/media/resources")
    @Transactional
    public ResponseEntity<DataResourceEntity> uploadMediaResource(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p4", "p5", "p6", "p7", "p9", "p10", "p11", "p12", "eu", "ops");
        String rawScope = String.valueOf(body.getOrDefault("resourceScope", "CLAIM_SCOPED")).trim().toUpperCase();
        String scope = ALLOWED_RESOURCE_SCOPES.contains(rawScope) ? rawScope : "CLAIM_SCOPED";
        String name = String.valueOf(body.getOrDefault("resourceName", "evidence.jpg"));
        String mime = String.valueOf(body.getOrDefault("mimeType", "image/jpeg"));
        String clientSubId = body.get("clientSubmissionId") == null ? null : String.valueOf(body.get("clientSubmissionId"));

        if (clientSubId != null && resourceRepo.findByTenantIdAndClientSubmissionId(ctx.tenantId(), clientSubId).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_CLIENT_SUBMISSION",
                    "Duplicate offline media upload for clientSubmissionId: " + clientSubId);
        }

        byte[] contentBytes = body.get("contentBase64") != null
                ? Base64.getDecoder().decode(String.valueOf(body.get("contentBase64")))
                : ("PG-BYTEA-PAYLOAD:" + name).getBytes(StandardCharsets.UTF_8);
        Object declaredRaw = body.get("declaredByteSize");
        if (declaredRaw == null) declaredRaw = body.get("byteSize");
        if (declaredRaw == null) declaredRaw = body.get("sizeBytes");
        long declaredSize = declaredRaw != null
                ? Long.parseLong(String.valueOf(declaredRaw))
                : contentBytes.length;

        long limit = ("CATALOG_SHARED".equals(scope) || "TENANT_INTERNAL".equals(scope))
                ? MAX_CATALOG_BYTES : MAX_CLAIM_BYTES;
        if ("TWIN_ASSET".equals(scope)) {
            limit = MAX_CLAIM_BYTES;
        }
        long actualSize = contentBytes.length;
        if (declaredSize > limit || actualSize > limit) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE",
                    "Zero-S3 PG BYTEA cap exceeded: declared=" + declaredSize + ", actual=" + actualSize
                            + " bytes > " + limit + " bytes for scope " + scope);
        }

        String id = "DR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String sha = sha256(contentBytes);

        DataResourceEntity dr = new DataResourceEntity();
        dr.setResourceId(id);
        dr.setTenantId(ctx.tenantId());
        dr.setResourceScope(scope);
        dr.setOwnerPartyCode(ctx.isDealerPersona() ? ctx.effectiveScopedPartyId() : null);
        dr.setResourceName(name);
        dr.setMimeType(mime);
        dr.setByteSize(body.get("contentBase64") != null ? actualSize : declaredSize);
        dr.setContentSha256(sha);
        dr.setClientSubmissionId(clientSubId);
        // Wave 49: Never trust client-declared exifStripped=true; only server-side /redact may set it.
        dr.setExifStripped(false);
        dr.setCreatedAt(Instant.now());
        resourceRepo.save(dr);

        DataResourceBlobEntity blob = new DataResourceBlobEntity();
        blob.setResourceId(id);
        blob.setTenantId(ctx.tenantId());
        blob.setContentBytes(contentBytes);
        blob.setCreatedAt(Instant.now());
        blobRepo.save(blob);

        Object requestedProduct = body.get("productCode");
        String productCode = requestedProduct != null
                ? String.valueOf(requestedProduct)
                : (("CATALOG_SHARED".equals(scope) || "TWIN_ASSET".equals(scope)) ? "BF-4LTHB7P" : null);
        workflowWriter.recordProductContent(ctx.tenantId(), productCode, id,
                "TWIN_ASSET".equals(scope) ? "TWIN_ASSET_MODEL" : "PRODUCT_DOCUMENT", ctx.personaId());

        return ResponseEntity.status(HttpStatus.CREATED)
                .eTag("\"" + sha.substring(0, 16) + "\"")
                .body(dr);
    }

    @GetMapping("/media/resources/{resourceId}")
    public ResponseEntity<DataResourceEntity> getMediaResource(
            @PathVariable String resourceId,
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch
    ) {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();
        DataResourceEntity dr = resourceRepo.findById(resourceId)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource not found: " + resourceId));
        enforceOemMediaRedaction(ctx, dr);
        String etag = "\"" + dr.getContentSha256().substring(0, 16) + "\"";
        if (etag.equals(ifNoneMatch)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }
        return ResponseEntity.ok().eTag(etag).body(dr);
    }

    @GetMapping("/media/resources/{resourceId}/content")
    public ResponseEntity<byte[]> downloadMediaResourceContent(
            @PathVariable String resourceId,
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch
    ) {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();
        DataResourceEntity dr = resourceRepo.findById(resourceId)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource not found: " + resourceId));
        enforceOemMediaRedaction(ctx, dr);
        String etag = "\"" + dr.getContentSha256().substring(0, 16) + "\"";
        if (etag.equals(ifNoneMatch)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }
        DataResourceBlobEntity blob = blobRepo.findById(resourceId)
                .filter(b -> tenantId.equals(b.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_BLOB_NOT_FOUND", "Media blob not found: " + resourceId));
        byte[] bytes = blob.getContentBytes() != null ? blob.getContentBytes() : new byte[0];
        String safeName = dr.getResourceName() == null ? (resourceId + ".bin") : dr.getResourceName().replaceAll("[^A-Za-z0-9._-]", "_");
        org.springframework.http.MediaType mediaType;
        try {
            mediaType = dr.getMimeType() != null && !dr.getMimeType().isBlank()
                    ? org.springframework.http.MediaType.parseMediaType(dr.getMimeType())
                    : org.springframework.http.MediaType.APPLICATION_OCTET_STREAM;
        } catch (Exception ex) {
            mediaType = org.springframework.http.MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .eTag(etag)
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + safeName + "\"")
                .contentLength(bytes.length)
                .body(bytes);
    }

    @PostMapping("/media/resources/{resourceId}/redact")
    @Transactional
    public MediaRedactionRecordEntity redactMediaResource(
            @PathVariable String resourceId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p4", "p5", "p6", "p7", "p8", "p9", "p10", "ops");
        String tenantId = ctx.tenantId();
        DataResourceEntity src = resourceRepo.findById(resourceId)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource not found: " + resourceId));

        List<Map<String, Object>> regions = parseRedactionRegions(body);
        byte[] redactedBytes = redactMediaBytes(src, regions);
        String redactedId = "DR-RED-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        DataResourceEntity redactedDr = new DataResourceEntity();
        redactedDr.setResourceId(redactedId);
        redactedDr.setTenantId(src.getTenantId());
        redactedDr.setResourceScope(src.getResourceScope());
        redactedDr.setOwnerPartyCode(src.getOwnerPartyCode());
        redactedDr.setResourceName("redacted-" + src.getResourceName());
        redactedDr.setMimeType(src.getMimeType());
        redactedDr.setByteSize(redactedBytes.length);
        redactedDr.setContentSha256(sha256(redactedBytes));
        redactedDr.setExifStripped(true);
        redactedDr.setCreatedAt(Instant.now());
        resourceRepo.save(redactedDr);

        DataResourceBlobEntity blob = new DataResourceBlobEntity();
        blob.setResourceId(redactedId);
        blob.setTenantId(src.getTenantId());
        blob.setContentBytes(redactedBytes);
        blob.setCreatedAt(Instant.now());
        blobRepo.save(blob);

        MediaRedactionRecordEntity rec = new MediaRedactionRecordEntity();
        rec.setRedactionId("RED-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        rec.setTenantId(ctx.tenantId());
        rec.setSourceResourceId(src.getResourceId());
        rec.setRedactedResourceId(redactedId);
        rec.setExifStripped(true);
        String regionsJson;
        try {
            Map<String, Object> envelope = new LinkedHashMap<>();
            envelope.put("regions", regions);
            regionsJson = objectMapper.writeValueAsString(envelope);
        } catch (Exception ex) {
            regionsJson = "{\"regions\":[]}";
        }
        rec.setBlurRegionsJson(regionsJson);
        rec.setStatus("EXIF_STRIPPED");
        rec.setRedactedBy(ctx.personaId());
        rec.setCreatedAt(Instant.now());
        return redactionRepo.save(rec);
    }

    private String stringOrDefault(Object value, String fallback) {
        if (value == null) return fallback;
        String s = String.valueOf(value).trim();
        return s.isEmpty() ? fallback : s;
    }

    private BigDecimal decimalOrDefault(Object value, BigDecimal fallback) {
        if (value == null) return fallback;
        try {
            return new BigDecimal(String.valueOf(value));
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }

    private List<Map<String, Object>> parseRedactionRegions(Map<String, Object> body) {
        List<Map<String, Object>> regions = new ArrayList<>();
        Object raw = null;
        if (body != null) {
            if (body.get("regions") instanceof List<?> direct) {
                raw = direct;
            } else if (body.get("blurRegionsJson") != null) {
                try {
                    Map<?, ?> parsed = objectMapper.readValue(String.valueOf(body.get("blurRegionsJson")), Map.class);
                    if (parsed.get("regions") instanceof List<?> parsedRegions) raw = parsedRegions;
                } catch (Exception ex) {
                    log.warn("Failed to parse blurRegionsJson: {}", ex.getMessage());
                }
            }
        }
        if (raw instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> rawMap) {
                    Map<String, Object> region = new LinkedHashMap<>();
                    for (Map.Entry<?, ?> e : rawMap.entrySet()) {
                        region.put(String.valueOf(e.getKey()), e.getValue());
                    }
                    regions.add(region);
                }
            }
        }
        return regions;
    }

    private void enforceOemMediaRedaction(RequestContext.ContextData ctx, DataResourceEntity dr) {
        if (!ctx.isOemFactory() || !"CLAIM_SCOPED".equalsIgnoreCase(dr.getResourceScope())) {
            return;
        }
        boolean hasPersistedRedaction = dr.isExifStripped() && redactionRepo.findByTenantIdOrderByCreatedAtDesc(dr.getTenantId()).stream()
                .anyMatch(r -> dr.getResourceId().equals(r.getRedactedResourceId())
                        && r.isExifStripped()
                        && "EXIF_STRIPPED".equalsIgnoreCase(r.getStatus()));
        if (!hasPersistedRedaction) {
            throw new ApiException(HttpStatus.FORBIDDEN, "REDACTION_REQUIRED",
                    "Upstream OEM cannot access unredacted CLAIM_SCOPED media without server EXIF_STRIPPED record: " + dr.getResourceId());
        }
    }

    private byte[] redactMediaBytes(DataResourceEntity src, List<Map<String, Object>> regions) {
        byte[] source = blobRepo.findById(src.getResourceId())
                .filter(b -> src.getTenantId().equals(b.getTenantId()))
                .map(DataResourceBlobEntity::getContentBytes)
                .orElse(null);
        if (source == null || source.length == 0 || source.length > 20_971_520) {
            return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
        }
        try {
            BufferedImage image;
            try (ImageInputStream iis = ImageIO.createImageInputStream(new ByteArrayInputStream(source))) {
                if (iis == null) {
                    return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
                }
                Iterator<ImageReader> readers = ImageIO.getImageReaders(iis);
                if (!readers.hasNext()) {
                    return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
                }
                ImageReader reader = readers.next();
                try {
                    reader.setInput(iis);
                    long pixels = (long) reader.getWidth(0) * (long) reader.getHeight(0);
                    if (pixels > 40_000_000L) {
                        return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
                    }
                    image = reader.read(0);
                } finally {
                    reader.dispose();
                }
            }
            if (image == null) {
                return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
            }
            if (regions == null) regions = new ArrayList<>();
            if (regions.isEmpty()) {
                Map<String, Object> fallback = new LinkedHashMap<>();
                fallback.put("x", 0);
                fallback.put("y", 0);
                fallback.put("w", Math.min(120, image.getWidth()));
                fallback.put("h", Math.min(40, image.getHeight()));
                regions.add(fallback);
            }
            Graphics2D g = image.createGraphics();
            try {
                for (Map<String, Object> region : regions) {
                    int x = Math.max(0, numberToInt(region.get("x"), 0));
                    int y = Math.max(0, numberToInt(region.get("y"), 0));
                    int w = Math.max(1, numberToInt(region.get("w"), Math.max(1, image.getWidth() / 4)));
                    int h = Math.max(1, numberToInt(region.get("h"), Math.max(1, image.getHeight() / 6)));
                    if (x >= image.getWidth() || y >= image.getHeight()) continue;
                    w = Math.min(w, image.getWidth() - x);
                    h = Math.min(h, image.getHeight() - y);
                    int block = 8;
                    for (int by = y; by < y + h; by += block) {
                        for (int bx = x; bx < x + w; bx += block) {
                            int rgb = image.getRGB(Math.min(bx, x + w - 1), Math.min(by, y + h - 1));
                            g.setColor(new Color(rgb));
                            g.fillRect(bx, by, Math.min(block, x + w - bx), Math.min(block, y + h - by));
                        }
                    }
                }
            } finally {
                g.dispose();
            }
            String format = src.getMimeType() != null && src.getMimeType().toLowerCase().contains("png") ? "png" : "jpg";
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (!ImageIO.write(image, format, out)) {
                return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
            }
            return out.toByteArray();
        } catch (Exception ex) {
            return ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
        }
    }

    private int numberToInt(Object raw, int fallback) {
        if (raw == null) return fallback;
        try {
            return new BigDecimal(String.valueOf(raw)).intValue();
        } catch (Exception ex) {
            return fallback;
        }
    }

    private String sha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (Exception e) {
            return "0".repeat(64);
        }
    }
}
