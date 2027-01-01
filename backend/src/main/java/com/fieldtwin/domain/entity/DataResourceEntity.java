package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "data_resources")
public class DataResourceEntity {

    @Id
    @Column(name = "resource_id", length = 64)
    private String resourceId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "resource_scope", nullable = false, length = 32)
    private String resourceScope;

    @Column(name = "owner_party_code", length = 64)
    private String ownerPartyCode;

    @Column(name = "resource_name", nullable = false)
    private String resourceName;

    @Column(name = "mime_type", nullable = false, length = 128)
    private String mimeType;

    @Column(name = "byte_size", nullable = false)
    private long byteSize;

    @Column(name = "content_sha256", nullable = false, length = 64)
    private String contentSha256;

    @Column(name = "client_submission_id", length = 64)
    private String clientSubmissionId;

    @Column(name = "exif_stripped", nullable = false)
    private boolean exifStripped;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getResourceId() { return resourceId; }
    public void setResourceId(String resourceId) { this.resourceId = resourceId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getResourceScope() { return resourceScope; }
    public void setResourceScope(String resourceScope) { this.resourceScope = resourceScope; }
    public String getOwnerPartyCode() { return ownerPartyCode; }
    public void setOwnerPartyCode(String ownerPartyCode) { this.ownerPartyCode = ownerPartyCode; }
    public String getResourceName() { return resourceName; }
    public void setResourceName(String resourceName) { this.resourceName = resourceName; }
    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }
    public long getByteSize() { return byteSize; }
    public void setByteSize(long byteSize) { this.byteSize = byteSize; }
    public String getContentSha256() { return contentSha256; }
    public void setContentSha256(String contentSha256) { this.contentSha256 = contentSha256; }
    public String getClientSubmissionId() { return clientSubmissionId; }
    public void setClientSubmissionId(String clientSubmissionId) { this.clientSubmissionId = clientSubmissionId; }
    public boolean isExifStripped() { return exifStripped; }
    public void setExifStripped(boolean exifStripped) { this.exifStripped = exifStripped; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
