#ifndef REPORTS_H
#define REPORTS_H

#include "medicine.h"
#include "linkedlist.h"

/* Aggregated inventory metrics (also maps directly to GET /api/reports/summary) */
typedef struct InventorySummary {
    int totalMedicines;
    int totalBatches;
    int totalStockQuantity;
    int validStockQuantity;
    int lowStockCount;
    int expiredBatchCount;
    int expiringSoonBatchCount;
    int totalUnitsIssued;
    double totalStockValue;
} InventorySummary;

/* Stock monitoring & reorder calculation */
int isMedicineLowStock(const Medicine *med, const char *referenceDate);
int calculateReorderQuantity(const Medicine *med, const char *referenceDate);

/* Summary & report generators */
int generateInventorySummary(const MedicineList *list, const char *referenceDate,
                             InventorySummary *summaryOut);
void printAlertsReport(const MedicineList *list, const char *referenceDate);
void printFastMovingReport(const MedicineList *list, int topN);
void printInventorySummaryReport(const MedicineList *list, const char *referenceDate);

#endif