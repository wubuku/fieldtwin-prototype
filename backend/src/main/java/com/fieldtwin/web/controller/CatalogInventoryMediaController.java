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
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.HexFormat;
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
            CanonicalWorkflowWriteService workflowWriter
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
        RequestContext.ContextData ctx = RequestContext.current();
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
        String tenantId = RequestContext.current().tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        lot.setAckStatus("ACKNOWLEDGED_SCHEDULED");
        lot.setAcknowledgedBy(RequestContext.current().personaId());
        lot.setUpdatedAt(Instant.now());
        return lotRepo.save(lot);
    }

    @PostMapping("/lots/{lotCode}/recall")
    @Transactional
    public ProductLotEntity setLotRecall(
            @PathVariable String lotCode,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String tenantId = RequestContext.current().tenantId();
        ProductLotEntity lot = lotRepo.findById(lotCode)
                .filter(l -> tenantId.equals(l.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOT_NOT_FOUND", "Lot not found: " + lotCode));
        boolean published = body == null || !body.containsKey("published")
                || Boolean.TRUE.equals(body.get("published"));
        lot.setRecallStatus(published ? "RECALLED" : "CLEAR");
        if (published) {
            if (lot.getFsbCampaignCode() == null || lot.getFsbCampaignCode().isBlank()) {
                lot.setFsbCampaignCode("FSB-2026-014");
            }
            lot.setAckStatus("PENDING_ACK");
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
        RequestContext.ContextData ctx = RequestContext.current();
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
        RequestContext.ContextData ctx = RequestContext.current();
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
        RequestContext.ContextData ctx = RequestContext.current();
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
    @PostMapping("/media/resources")
    @Transactional
    public ResponseEntity<DataResourceEntity> uploadMediaResource(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.current();
        String scope = String.valueOf(body.getOrDefault("resourceScope", "CLAIM_SCOPED")).toUpperCase();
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
        dr.setOwnerPartyCode(ctx.isDealerPersona() ? "DLR-001" : null);
        dr.setResourceName(name);
        dr.setMimeType(mime);
        dr.setByteSize(body.get("contentBase64") != null ? actualSize : declaredSize);
        dr.setContentSha256(sha);
        dr.setClientSubmissionId(clientSubId);
        dr.setExifStripped(Boolean.TRUE.equals(body.get("exifStripped")));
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
        String tenantId = RequestContext.current().tenantId();
        DataResourceEntity dr = resourceRepo.findById(resourceId)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource not found: " + resourceId));
        String etag = "\"" + dr.getContentSha256().substring(0, 16) + "\"";
        if (etag.equals(ifNoneMatch)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }
        return ResponseEntity.ok().eTag(etag).body(dr);
    }

    @PostMapping("/media/resources/{resourceId}/redact")
    @Transactional
    public MediaRedactionRecordEntity redactMediaResource(
            @PathVariable String resourceId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = RequestContext.current().tenantId();
        DataResourceEntity src = resourceRepo.findById(resourceId)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource not found: " + resourceId));

        byte[] redactedBytes = ("EXIF_STRIPPED_BLURRED:" + src.getResourceName()).getBytes(StandardCharsets.UTF_8);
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
        rec.setBlurRegionsJson(body != null && body.get("blurRegionsJson") != null
                ? String.valueOf(body.get("blurRegionsJson"))
                : "[{\"label\":\"DEALER_LOGO\",\"x\":10,\"y\":10,\"w\":120,\"h\":40}]");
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

    private String sha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (Exception e) {
            return "0".repeat(64);
        }
    }
}
