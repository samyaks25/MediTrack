#include <stdio.h>
#include <stdlib.h>
#include "reports.h"
#include "expiry.h"
#include "sorting.h"

/* Returns 1 if non-expired available stock is at or below minStock, else 0 */
int isMedicineLowStock(const Medicine *med, const char *referenceDate) {
    if (med == NULL || !isValidDate(referenceDate)) {
        return 0;
    }
    int validStock = getAvailableNonExpiredStock(med, referenceDate);
    return (validStock <= med->minStock) ? 1 : 0;
}

/*
 * Suggests a reorder quantity based on minimum threshold, current valid stock,
 * and historical consumption (totalIssued). Returns 0 if stock is sufficient.
 */
int calculateReorderQuantity(const Medicine *med, const char *referenceDate) {
    if (med == NULL || !isValidDate(referenceDate)) {
        return 0;
    }

    int validStock = getAvailableNonExpiredStock(med, referenceDate);
    if (validStock > med->minStock) {
        return 0; /* Stock level is healthy; no reorder needed */
    }

    /* Target buffer covers 2x minimum stock plus recorded consumption */
    int targetStock = (med->minStock * 2) + med->totalIssued;
    int suggested = targetStock - validStock;

    if (suggested < med->minStock) {
        suggested = med->minStock;
    }
    return suggested;
}

/* Traverses the entire inventory to compute all summary statistics */
int generateInventorySummary(const MedicineList *list, const char *referenceDate,
                             InventorySummary *summaryOut) {
    if (list == NULL || summaryOut == NULL || !isValidDate(referenceDate)) {
        return -1;
    }

    summaryOut->totalMedicines = 0;
    summaryOut->totalBatches = 0;
    summaryOut->totalStockQuantity = 0;
    summaryOut->validStockQuantity = 0;
    summaryOut->lowStockCount = 0;
    summaryOut->expiredBatchCount = 0;
    summaryOut->expiringSoonBatchCount = 0;
    summaryOut->totalUnitsIssued = 0;
    summaryOut->totalStockValue = 0.0;

    const MedicineNode *medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        summaryOut->totalMedicines++;
        summaryOut->totalUnitsIssued += med->totalIssued;

        if (isMedicineLowStock(med, referenceDate)) {
            summaryOut->lowStockCount++;
        }

        const Batch *batch = med->batchHead;
        while (batch != NULL) {
            summaryOut->totalBatches++;
            summaryOut->totalStockQuantity += batch->quantity;
            summaryOut->totalStockValue += (double)batch->quantity * med->unitPrice;

            ExpiryStatus status = getExpiryStatus(batch->expiryDate, referenceDate);
            if (status == EXPIRY_EXPIRED) {
                summaryOut->expiredBatchCount++;
            } else {
                summaryOut->validStockQuantity += batch->quantity;
                if (status == EXPIRY_SOON) {
                    summaryOut->expiringSoonBatchCount++;
                }
            }

            batch = batch->next;
        }

        medNode = medNode->next;
    }

    return 0;
}

/* Prints Low-Stock Alerts (with reorder suggestions), Expired Batches, and Expiring-Soon Batches */
void printAlertsReport(const MedicineList *list, const char *referenceDate) {
    if (list == NULL || !isValidDate(referenceDate)) {
        printf("Cannot generate alerts report (invalid input).\n");
        return;
    }

    printf("=== ALERTS & REORDER REPORT (Date: %s) ===\n", referenceDate);

    /* 1. Low-Stock Medicines & Reorder Suggestions */
    printf("\n[1] Low-Stock Medicines & Reorder Suggestions:\n");
    int lowFound = 0;
    const MedicineNode *medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        if (isMedicineLowStock(med, referenceDate)) {
            int validStock = getAvailableNonExpiredStock(med, referenceDate);
            int reorderQty = calculateReorderQuantity(med, referenceDate);
            printf("  - ID:%d %-14s | ValidStock:%3d (Min:%3d) | Issued:%3d -> Suggested Reorder: %d units\n",
                   med->medicineId, med->name, validStock, med->minStock,
                   med->totalIssued, reorderQty);
            lowFound++;
        }
        medNode = medNode->next;
    }
    if (lowFound == 0) {
        printf("  (None)\n");
    }

    /* 2. Expired Batches */
    printf("\n[2] Expired Batches (Remove from shelf):\n");
    int expFound = 0;
    medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        const Batch *batch = med->batchHead;
        while (batch != NULL) {
            if (getExpiryStatus(batch->expiryDate, referenceDate) == EXPIRY_EXPIRED) {
                long days = 0;
                daysUntilExpiry(batch->expiryDate, referenceDate, &days);
                printf("  - ID:%d %-14s | Batch:%-6s | Qty:%3d | Expired:%s (%ld days)\n",
                       med->medicineId, med->name, batch->batchNo,
                       batch->quantity, batch->expiryDate, days);
                expFound++;
            }
            batch = batch->next;
        }
        medNode = medNode->next;
    }
    if (expFound == 0) {
        printf("  (None)\n");
    }

    /* 3. Batches Expiring Within 30 Days */
    printf("\n[3] Batches Expiring Soon (<= 30 days - Prioritize via FEFO):\n");
    int soonFound = 0;
    medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        const Batch *batch = med->batchHead;
        while (batch != NULL) {
            if (getExpiryStatus(batch->expiryDate, referenceDate) == EXPIRY_SOON) {
                long days = 0;
                daysUntilExpiry(batch->expiryDate, referenceDate, &days);
                printf("  - ID:%d %-14s | Batch:%-6s | Qty:%3d | Expiry:%s (in %ld days)\n",
                       med->medicineId, med->name, batch->batchNo,
                       batch->quantity, batch->expiryDate, days);
                soonFound++;
            }
            batch = batch->next;
        }
        medNode = medNode->next;
    }
    if (soonFound == 0) {
        printf("  (None)\n");
    }
    printf("\n");
}

/* Ranks and displays the topN most-issued medicines without altering MedicineList order */
void printFastMovingReport(const MedicineList *list, int topN) {
    if (list == NULL || list->count == 0 || topN <= 0) {
        printf("=== FAST-MOVING MEDICINES ===\n  (No consumption data available)\n\n");
        return;
    }

    /* Create a temporary array of Medicine pointers for non-destructive ranking */
    const Medicine **arr = (const Medicine **)malloc((size_t)list->count * sizeof(Medicine *));
    if (arr == NULL) {
        return;
    }

    int n = 0;
    const MedicineNode *curr = list->head;
    while (curr != NULL) {
        arr[n++] = curr->data;
        curr = curr->next;
    }

    /* Insertion sort by totalIssued descending */
    for (int i = 1; i < n; i++) {
        const Medicine *key = arr[i];
        int j = i - 1;
        while (j >= 0 && arr[j]->totalIssued < key->totalIssued) {
            arr[j + 1] = arr[j];
            j--;
        }
        arr[j + 1] = key;
    }

    printf("=== TOP FAST-MOVING MEDICINES (By Units Issued) ===\n");
    int limit = (topN < n) ? topN : n;
    int printed = 0;
    for (int i = 0; i < limit; i++) {
        if (arr[i]->totalIssued > 0) {
            printf("  #%d | ID:%d %-14s | Total Issued: %d units | Remaining Stock: %d\n",
                   printed + 1, arr[i]->medicineId, arr[i]->name,
                   arr[i]->totalIssued, getTotalStock(arr[i]));
            printed++;
        }
    }
    if (printed == 0) {
        printf("  (No medicines have been issued yet)\n");
    }
    printf("\n");

    free(arr);
}

/* Prints the complete inventory summary dashboard */
void printInventorySummaryReport(const MedicineList *list, const char *referenceDate) {
    InventorySummary s;
    if (generateInventorySummary(list, referenceDate, &s) != 0) {
        printf("Cannot generate inventory summary (invalid input).\n");
        return;
    }

    printf("=== INVENTORY SUMMARY REPORT (Date: %s) ===\n", referenceDate);
    printf("  Total Medicines:          %d\n", s.totalMedicines);
    printf("  Total Batches:            %d\n", s.totalBatches);
    printf("  Total Stock Quantity:     %d units\n", s.totalStockQuantity);
    printf("  Valid (Non-Expired) Qty:  %d units\n", s.validStockQuantity);
    printf("  Total Units Issued:       %d units\n", s.totalUnitsIssued);
    printf("  Low-Stock Medicines:      %d\n", s.lowStockCount);
    printf("  Expired Batches:          %d\n", s.expiredBatchCount);
    printf("  Expiring Soon (<=30d):    %d\n", s.expiringSoonBatchCount);
    printf("  Total Inventory Value:    Rs. %.2f\n\n", s.totalStockValue);
}