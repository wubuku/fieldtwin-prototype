package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.DataResourceBlobEntity;
import com.fieldtwin.domain.entity.DataResourceEntity;
import com.fieldtwin.domain.entity.InventoryItemEntity;
import com.fieldtwin.domain.entity.ProductAssocEntity;
import com.fieldtwin.domain.entity.ProductEntity;
import com.fieldtwin.domain.entity.ProductLotEntity;
import com.fieldtwin.domain.entity.StandardRepairTimeEntity;
import com.fieldtwin.repository.DataResourceBlobRepository;
import com.fieldtwin.repository.DataResourceRepository;
import com.fieldtwin.repository.InventoryItemRepository;
import com.fieldtwin.repository.ProductAssocRepository;
import com.fieldtwin.repository.ProductLotRepository;
import com.fieldtwin.repository.ProductRepository;
import com.fieldtwin.repository.StandardRepairTimeRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;

@Component
@Order(4)
public class Wave4CatalogMediaSeeder implements CommandLineRunner {

    private final ProductRepository productRepo;
    private final ProductAssocRepository assocRepo;
    private final StandardRepairTimeRepository srtRepo;
    private final ProductLotRepository lotRepo;
    private final InventoryItemRepository invRepo;
    private final DataResourceRepository resourceRepo;
    private final DataResourceBlobRepository blobRepo;

    public Wave4CatalogMediaSeeder(
            ProductRepository productRepo,
            ProductAssocRepository assocRepo,
            StandardRepairTimeRepository srtRepo,
            ProductLotRepository lotRepo,
            InventoryItemRepository invRepo,
            DataResourceRepository resourceRepo,
            DataResourceBlobRepository blobRepo
    ) {
        this.productRepo = productRepo;
        this.assocRepo = assocRepo;
        this.srtRepo = srtRepo;
        this.lotRepo = lotRepo;
        this.invRepo = invRepo;
        this.resourceRepo = resourceRepo;
        this.blobRepo = blobRepo;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (productRepo.count() == 0) {
            productRepo.saveAll(List.of(
                    product("BF-4LTHB7P", "BlueForce 4-Lamp Hybrid LED Light Tower", "L3", true, "LIGHT_TOWER", "OEM-A", "38500.00"),
                    product("G100-T4F", "BlueForce G100 Tier-4F Industrial Generator", "L3", true, "GENERATOR", "OEM-A", "62000.00"),
                    product("LT20-LED", "BlueForce LT20 Skid Light Tower", "L2", true, "LIGHT_TOWER", "OEM-A", "24500.00"),
                    product("LH-750K", "BlueForce LH-750K Arctic Indirect Heater", "L0", true, "HEATER", "OEM-A", "29800.00"),
                    product("ST-4420-12V", "Heavy-Duty 12V Starter Motor Assembly", "L3", false, "POWER_PART", "OEM-B", "420.00"),
                    product("ST-4420-12V-R2", "Heavy-Duty 12V Starter Motor Rev2 (Arctic Sealed)", "L3", false, "POWER_PART", "OEM-B", "445.00"),
                    product("ALT-100KVA-AVR", "100kVA Brushless Alternator AVR Module", "L3", false, "ELECTRICAL", "OEM-C", "680.00")
            ));
        }

        if (assocRepo.count() == 0) {
            assocRepo.saveAll(List.of(
                    assoc("ASSOC-G100-01", "G100-T4F", "ST-4420-12V", "01", "mesh_starter_motor", "ECN-2025-004", "2025-01-01", null),
                    assoc("ASSOC-G100-02", "G100-T4F", "ALT-100KVA-AVR", "02", "mesh_alternator_avr", "ECN-2025-004", "2025-01-01", null),
                    assoc("ASSOC-BF4L-01", "BF-4LTHB7P", "ST-4420-12V", "01", "BF-4LTHB7P-ASM01", "ECN-2026-001", "2026-01-01", null)
            ));
        }

        if (srtRepo.count() == 0) {
            srtRepo.saveAll(List.of(
                    srt("SRT-01", "G100-T4F", "SRT-ENG-4420", "Replace 12V Starter Motor Assembly", "2.00"),
                    srt("SRT-02", "G100-T4F", "SRT-ELE-AVR", "Replace & Calibrate 100kVA AVR Module", "1.50"),
                    srt("SRT-03", "BF-4LTHB7P", "SRT-LT-MAST", "Hydraulic Mast Seal Kit Replacement", "2.50")
            ));
        }

        if (lotRepo.count() == 0) {
            ProductLotEntity lot = new ProductLotEntity();
            lot.setLotCode("LOT-2026-ST44-B09");
            lot.setTenantId("blueforce");
            lot.setProductCode("ST-4420-12V");
            lot.setSupplierCode("OEM-B");
            lot.setRecallStatus("RECALLED");
            lot.setFsbCampaignCode("FSB-2026-014");
            lot.setAffectedUnits(18);
            lot.setAckStatus("PENDING_ACK");
            lot.setUpdatedAt(Instant.now());
            lotRepo.save(lot);
        }

        if (invRepo.count() == 0) {
            invRepo.saveAll(List.of(
                    inv("INV-DLR001-ST44", "ST-4420-12V", "FAC-AB-REDDEER-14", "DLR-001", "LOT-2026-ST44-B09", "12.00", "9.00", "420.00", "5.00"),
                    inv("INV-VAN04-ST44", "ST-4420-12V", "FAC-AB-VAN-04", "DLR-001", "LOT-2026-ST44-B09", "0.00", "0.00", "420.00", "2.00"),
                    inv("INV-DLR001-AVR", "ALT-100KVA-AVR", "FAC-AB-REDDEER-14", "DLR-001", null, "6.00", "6.00", "680.00", "2.00")
            ));
        }

        if (resourceRepo.count() == 0) {
            byte[] glbHeader = "glTF-FieldTwin-BF-4LTHB7P-v3.2".getBytes(StandardCharsets.UTF_8);
            byte[] photoPayload = "JPEG-EXIF-GPS:56.7267,-111.3790-DEALER-STICKER".getBytes(StandardCharsets.UTF_8);
            seedResource("DR-3D-BF4L", "CATALOG_SHARED", null, "BF-4LTHB7P.glb", "model/gltf-binary", glbHeader, true);
            seedResource("DR-PHOTO-0891", "CLAIM_SCOPED", "DLR-001", "claim-0891-hour-meter.jpg", "image/jpeg", photoPayload, false);
        }
    }

    private void seedResource(String id, String scope, String owner, String name, String mime, byte[] bytes, boolean exifStripped) {
        DataResourceEntity dr = new DataResourceEntity();
        dr.setResourceId(id);
        dr.setTenantId("blueforce");
        dr.setResourceScope(scope);
        dr.setOwnerPartyCode(owner);
        dr.setResourceName(name);
        dr.setMimeType(mime);
        dr.setByteSize(bytes.length);
        dr.setContentSha256(sha256(bytes));
        dr.setExifStripped(exifStripped);
        dr.setCreatedAt(Instant.now());
        resourceRepo.save(dr);

        DataResourceBlobEntity blob = new DataResourceBlobEntity();
        blob.setResourceId(id);
        blob.setTenantId("blueforce");
        blob.setContentBytes(bytes);
        blob.setCreatedAt(Instant.now());
        blobRepo.save(blob);
    }

    private String sha256(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (Exception e) {
            return "0".repeat(64);
        }
    }

    private ProductEntity product(String code, String name, String maturity, boolean serialized, String cat, String obligor, String cost) {
        ProductEntity p = new ProductEntity();
        p.setProductCode(code);
        p.setTenantId("blueforce");
        p.setProductName(name);
        p.setMaturityLevel(maturity);
        p.setSerialized(serialized);
        p.setCategoryTag(cat);
        p.setWarrantyObligorCode(obligor);
        p.setStandardUnitCostCad(new BigDecimal(cost));
        p.setUpdatedAt(Instant.now());
        return p;
    }

    private ProductAssocEntity assoc(String id, String parent, String child, String callout, String mesh, String ecn, String from, String thru) {
        ProductAssocEntity a = new ProductAssocEntity();
        a.setAssocId(id);
        a.setTenantId("blueforce");
        a.setParentProductCode(parent);
        a.setChildProductCode(child);
        a.setCalloutCode(callout);
        a.setMeshNodeId(mesh);
        a.setEcnCode(ecn);
        a.setFromDate(from);
        a.setThruDate(thru);
        a.setUpdatedAt(Instant.now());
        return a;
    }

    private StandardRepairTimeEntity srt(String id, String productCode, String srtCode, String opName, String hours) {
        StandardRepairTimeEntity s = new StandardRepairTimeEntity();
        s.setSrtId(id);
        s.setTenantId("blueforce");
        s.setProductCode(productCode);
        s.setSrtCode(srtCode);
        s.setOperationName(opName);
        s.setStandardHours(new BigDecimal(hours));
        s.setUpdatedAt(Instant.now());
        return s;
    }

    private InventoryItemEntity inv(String id, String product, String facility, String owner, String lot, String qoh, String atp, String cost, String minStock) {
        InventoryItemEntity i = new InventoryItemEntity();
        i.setInvItemId(id);
        i.setTenantId("blueforce");
        i.setProductCode(product);
        i.setFacilityCode(facility);
        i.setOwnerPartyCode(owner);
        i.setLotCode(lot);
        i.setQoh(new BigDecimal(qoh));
        i.setAtp(new BigDecimal(atp));
        i.setUnitCostCad(new BigDecimal(cost));
        i.setMinStockThreshold(new BigDecimal(minStock));
        i.setUpdatedAt(Instant.now());
        return i;
    }
}
