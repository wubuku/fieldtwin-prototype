package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.MobileOfflineQueueEntity;
import com.fieldtwin.repository.MobileOfflineQueueRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Wave 2 Mobile PWA Offline Sync Queue (P6) endpoints with strict NO PRICING enforcement.
 */
@RestController
@RequestMapping("/api/v1/mobile/queue")
public class MobileSyncController {

    private final MobileOfflineQueueRepository mobileRepo;

    public MobileSyncController(MobileOfflineQueueRepository mobileRepo) {
        this.mobileRepo = mobileRepo;
    }

    @GetMapping
    public Map<String, Object> listQueue() {
        List<MobileOfflineQueueEntity> items = mobileRepo.findByTenantIdOrderByQueueIdAsc(RequestContext.current().tenantId());
        long pending = items.stream()
                .filter(i -> !"SUBMITTED".equals(i.getSyncStatus()) && !"REBASED_SYNCED".equals(i.getSyncStatus()))
                .count();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("pendingCount", pending);
        res.put("items", items);
        return res;
    }

    @PostMapping("/{queueId}/resolve-409")
    public MobileOfflineQueueEntity resolveConflict409(@PathVariable String queueId) {
        MobileOfflineQueueEntity item = mobileRepo.findById(queueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QUEUE_ITEM_NOT_FOUND", "Queue item not found: " + queueId));
        item.setSyncStatus("DRAFT_RESOLVED");
        item.setUpdatedAt(Instant.now());
        return mobileRepo.save(item);
    }

    @PostMapping("/{queueId}/rebase-412")
    public MobileOfflineQueueEntity rebaseStaleVersion412(@PathVariable String queueId) {
        MobileOfflineQueueEntity item = mobileRepo.findById(queueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QUEUE_ITEM_NOT_FOUND", "Queue item not found: " + queueId));
        int nextVersion = Math.max(item.getClientVersion(), item.getServerVersion()) + 1;
        item.setClientVersion(nextVersion);
        item.setServerVersion(nextVersion);
        item.setSyncStatus("REBASED_SYNCED");
        item.setUpdatedAt(Instant.now());
        return mobileRepo.save(item);
    }

    @PostMapping("/sync-all")
    public Map<String, Object> syncAll() {
        List<MobileOfflineQueueEntity> items = mobileRepo.findByTenantIdOrderByQueueIdAsc(RequestContext.current().tenantId());
        Instant now = Instant.now();
        for (MobileOfflineQueueEntity item : items) {
            item.setSyncStatus("SUBMITTED");
            item.setClientVersion(Math.max(item.getClientVersion(), item.getServerVersion()));
            item.setUpdatedAt(now);
        }
        mobileRepo.saveAll(items);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("pendingCount", 0);
        res.put("syncedCount", items.size());
        res.put("items", items);
        return res;
    }
}
