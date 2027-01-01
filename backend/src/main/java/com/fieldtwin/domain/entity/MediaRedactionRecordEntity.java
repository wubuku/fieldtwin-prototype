package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "media_redaction_records")
public class MediaRedactionRecordEntity {

    @Id
    @Column(name = "redaction_id", length = 64)
    private String redactionId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "source_resource_id", nullable = false, length = 64)
    private String sourceResourceId;

    @Column(name = "redacted_resource_id", nullable = false, length = 64)
    private String redactedResourceId;

    @Column(name = "exif_stripped", nullable = false)
    private boolean exifStripped = true;

    @Column(name = "blur_regions_json", nullable = false, length = 1024)
    private String blurRegionsJson = "[]";

    @Column(name = "status", nullable = false, length = 32)
    private String status = "EXIF_STRIPPED";

    @Column(name = "redacted_by", nullable = false, length = 64)
    private String redactedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getRedactionId() { return redactionId; }
    public void setRedactionId(String redactionId) { this.redactionId = redactionId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getSourceResourceId() { return sourceResourceId; }
    public void setSourceResourceId(String sourceResourceId) { this.sourceResourceId = sourceResourceId; }
    public String getRedactedResourceId() { return redactedResourceId; }
    public void setRedactedResourceId(String redactedResourceId) { this.redactedResourceId = redactedResourceId; }
    public boolean isExifStripped() { return exifStripped; }
    public void setExifStripped(boolean exifStripped) { this.exifStripped = exifStripped; }
    public String getBlurRegionsJson() { return blurRegionsJson; }
    public void setBlurRegionsJson(String blurRegionsJson) { this.blurRegionsJson = blurRegionsJson; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getRedactedBy() { return redactedBy; }
    public void setRedactedBy(String redactedBy) { this.redactedBy = redactedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
