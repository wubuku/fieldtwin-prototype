package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave38BinaryStreamingAndGuardsTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private static final String TENANT = "blueforce";

    @Test
    void mediaResourceContentStreamsRealPgByteaWithEtagAnd304() throws Exception {
        byte[] rawPayload = "FieldTwin-PG-BYTEA-Stream-Check-2026".getBytes(StandardCharsets.UTF_8);
        String payloadBase64 = Base64.getEncoder().encodeToString(rawPayload);

        MvcResult uploadResult = mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CLAIM_EVIDENCE\",\"resourceName\":\"meter-evidence.bin\",\"mimeType\":\"application/octet-stream\",\"contentBase64\":\"" + payloadBase64 + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode uploaded = objectMapper.readTree(uploadResult.getResponse().getContentAsString());
        String resourceId = uploaded.get("resourceId").asText();
        assertNotNull(resourceId);

        MvcResult downloadResult = mockMvc.perform(get("/api/v1/media/resources/" + resourceId + "/content")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isOk())
                .andExpect(header().exists("ETag"))
                .andExpect(header().string("Content-Disposition", containsString("meter-evidence.bin")))
                .andReturn();

        assertArrayEquals(rawPayload, downloadResult.getResponse().getContentAsByteArray());
        String etag = downloadResult.getResponse().getHeader("ETag");
        assertNotNull(etag);

        mockMvc.perform(get("/api/v1/media/resources/" + resourceId + "/content")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p5")
                        .header("If-None-Match", etag))
                .andExpect(status().isNotModified());
    }

    @Test
    void subrogationEvidenceDownloadStreamsValidRedactedZip() throws Exception {
        mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.downloadUrl", is("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence/download")));

        MvcResult zipRes = mockMvc.perform(get("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence/download")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p8"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("application/zip")))
                .andExpect(header().string("Content-Disposition", containsString("subrogation-ARB-2026-0419-evidence.zip")))
                .andReturn();

        byte[] zipBytes = zipRes.getResponse().getContentAsByteArray();
        assertTrue(zipBytes.length > 100);
        assertEquals('P', (char) zipBytes[0]);
        assertEquals('K', (char) zipBytes[1]);

        Map<String, String> entries = new HashMap<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zipBytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entries.put(entry.getName(), new String(zis.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        assertTrue(entries.containsKey("manifest.json"));
        assertTrue(entries.containsKey("subrogation-case.json"));
        assertTrue(entries.containsKey("evidence-redaction-log.txt"));
        assertTrue(entries.get("subrogation-case.json").contains("REDACTED_FOR_UPSTREAM_OEM"));
        assertFalse(entries.get("subrogation-case.json").contains("$"));
    }

    @Test
    void financeOutboxCsvExportsRealRowsAndBlocksNoPricingPersonas() throws Exception {
        MvcResult csvRes = mockMvc.perform(get("/api/v1/finance/outbox/export.csv")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/csv")))
                .andExpect(header().string("Content-Disposition", containsString("fieldtwin-erp-outbox-")))
                .andReturn();

        String csv = csvRes.getResponse().getContentAsString();
        assertTrue(csv.startsWith("record_type,record_id,reference_no,event_or_doc_type,status,amount_cad,fx_rate,updated_at"));
        assertTrue(csv.contains("OUTBOX-CM-2026-8839"));

        mockMvc.perform(get("/api/v1/finance/outbox/export.csv")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("NO_PRICING_EXPORT_DENIED")));
    }

    @Test
    void channelGeoConflictChecksRealDatabaseTerritories() throws Exception {
        // CA-AB overlaps with seeded active Alberta exclusive territory -> 409
        mockMvc.perform(post("/api/v1/channel/agreements/check-geo-conflict")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"region\":\"CA-AB\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("GIST_TERRITORY_OVERLAP")));

        // CA-QC has no active exclusive territory -> 200 conflict=false
        mockMvc.perform(post("/api/v1/channel/agreements/check-geo-conflict")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"region\":\"CA-QC\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.conflict", is(false)))
                .andExpect(jsonPath("$.region", is("CA-QC")));
    }

    @Test
    void tradeRfqConvertEnforcesServerSideMarginFloorGuard() throws Exception {
        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fxCadPerUsd\":1.6000}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode", is("MARGIN_FLOOR_BREACHED")));

        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fxShockActive\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rfqConverted", is(true)));
    }

    @Test
    void workspaceStateHydratesWave38FinanceSubrogationAndFieldServiceFields() throws Exception {
        mockMvc.perform(post("/api/v1/pdi/inspections/PDI-2026-UTV-0318/submit")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"checklistCompleted\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/lots/LOT-2026-ST44-B09/acknowledge")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p7"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p8"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/finance/outbox/OUTBOX-CM-2026-8839/redrive")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finance.deadLetterRedriven", is(true)))
                .andExpect(jsonPath("$.subrogation.evidenceExported", is(true)))
                .andExpect(jsonPath("$.fieldService.pdiStatus", is("WARRANTY_ACTIVATED")))
                .andExpect(jsonPath("$.fieldService.fsbAckStatus", is("ACKNOWLEDGED_SCHEDULED")));
    }
}
