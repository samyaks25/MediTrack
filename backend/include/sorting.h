#ifndef SORTING_H
#define SORTING_H

#include "medicine.h"
#include "linkedlist.h"

/* Status codes for Sorting and FEFO dispensing */
#define SORT_OK 0
#define SORT_ERR_INVALID -1
#define SORT_ERR_INSUFFICIENT_STOCK -2
#define SORT_ERR_INVALID_DATE -3

/* Supported sorting criteria for the Medicine Linked List */
typedef enum MedicineSortCriteria {
    SORT_BY_ID = 0,
    SORT_BY_NAME = 1,
    SORT_BY_STOCK_ASC = 2,
    SORT_BY_EARLIEST_EXPIRY = 3
} MedicineSortCriteria;

/* Batch sorting & query helpers */
void sortBatchesByExpiry(Medicine *med);
const char *getEarliestExpiryDate(const Medicine *med);
int getAvailableNonExpiredStock(const Medicine *med, const char *referenceDate);

/* Medicine list Merge Sort */
void sortMedicineList(MedicineList *list, MedicineSortCriteria criteria);

/* First Expiry, First Out (FEFO) stock dispensing */
int dispenseMedicineFEFO(Medicine *med, int requestedQty,
                         const char *referenceDate, int *dispensedOut);

#endif