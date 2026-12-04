#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "medicine.h"

/* Allocates and initializes a new Medicine record */
Medicine *createMedicine(int medicineId, const char *name, int minStock, double unitPrice) {
    if (medicineId <= 0 || name == NULL || name[0] == '\0' ||
        minStock < 0 || unitPrice < 0.0) {
        return NULL;
    }

    Medicine *med = (Medicine *)malloc(sizeof(Medicine));
    if (med == NULL) {
        return NULL;
    }

    med->medicineId = medicineId;
    snprintf(med->name, MAX_NAME_LEN, "%s", name);
    med->minStock = minStock;
    med->unitPrice = unitPrice;
    med->totalIssued = 0;
    med->batchHead = NULL;

    return med;
}

/* Appends a new Batch node to a Medicine's batch linked list */
int addBatchToMedicine(Medicine *med, const char *batchNo, int quantity, const char *expiryDate) {
    if (med == NULL || batchNo == NULL || batchNo[0] == '\0' ||
        quantity <= 0 || expiryDate == NULL || expiryDate[0] == '\0') {
        return -1;
    }

    Batch *newBatch = (Batch *)malloc(sizeof(Batch));
    if (newBatch == NULL) {
        return -1;
    }

    snprintf(newBatch->batchNo, MAX_BATCH_NO_LEN, "%s", batchNo);
    newBatch->quantity = quantity;
    snprintf(newBatch->expiryDate, DATE_STR_LEN, "%s", expiryDate);
    newBatch->next = NULL;

    if (med->batchHead == NULL) {
        med->batchHead = newBatch;
    } else {
        Batch *curr = med->batchHead;
        while (curr->next != NULL) {
            curr = curr->next;
        }
        curr->next = newBatch;
    }

    return 0;
}

/* Removes a specific Batch node (e.g., an expired batch) by batchNo from a Medicine */
int removeBatchFromMedicine(Medicine *med, const char *batchNo) {
    if (med == NULL || batchNo == NULL || batchNo[0] == '\0') {
        return -1;
    }

    Batch *prev = NULL;
    Batch *curr = med->batchHead;

    while (curr != NULL) {
        if (strcmp(curr->batchNo, batchNo) == 0) {
            if (prev == NULL) {
                med->batchHead = curr->next;
            } else {
                prev->next = curr->next;
            }
            free(curr);
            return 0;
        }
        prev = curr;
        curr = curr->next;
    }

    return -1; /* Batch not found */
}

/* Sums quantities across all batches of a Medicine */
int getTotalStock(const Medicine *med) {
    if (med == NULL) {
        return 0;
    }

    int total = 0;
    const Batch *curr = med->batchHead;
    while (curr != NULL) {
        total += curr->quantity;
        curr = curr->next;
    }

    return total;
}

/* Prints a Medicine record along with all of its batches */
void printMedicine(const Medicine *med) {
    if (med == NULL) {
        return;
    }

    printf("ID: %d | Name: %s | MinStock: %d | UnitPrice: %.2f | TotalStock: %d\n",
           med->medicineId, med->name, med->minStock, med->unitPrice, getTotalStock(med));

    const Batch *curr = med->batchHead;
    if (curr == NULL) {
        printf("  -> (No batches)\n");
        return;
    }

    while (curr != NULL) {
        printf("  -> Batch: %s | Qty: %d | Expiry: %s\n",
               curr->batchNo, curr->quantity, curr->expiryDate);
        curr = curr->next;
    }
}

/* Frees all Batch nodes owned by a Medicine, then frees the Medicine itself */
void freeMedicine(Medicine *med) {
    if (med == NULL) {
        return;
    }

    Batch *curr = med->batchHead;
    while (curr != NULL) {
        Batch *nextBatch = curr->next;
        free(curr);
        curr = nextBatch;
    }

    med->batchHead = NULL;
    free(med);
}