#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "medicine.h"

/* Allocates and initializes a new Medicine on the heap */
Medicine *createMedicine(int medicineId, const char *name, int minStock, double unitPrice) {
    if (medicineId <= 0 || name == NULL || name[0] == '\0' || minStock < 0 || unitPrice < 0.0) {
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
    med->batchHead = NULL;

    return med;
}

/* Appends a new Batch node to the end of the medicine's batch linked list */
int addBatchToMedicine(Medicine *med, const char *batchNo, int quantity, const char *expiryDate) {
    if (med == NULL || batchNo == NULL || batchNo[0] == '\0' ||
        expiryDate == NULL || expiryDate[0] == '\0' || quantity < 0) {
        return MED_ERR_INVALID;
    }

    /* Walk the existing batches to check for duplicate batchNo and find the last node */
    Batch *curr = med->batchHead;
    Batch *tail = NULL;
    while (curr != NULL) {
        if (strcmp(curr->batchNo, batchNo) == 0) {
            return MED_ERR_DUPLICATE;
        }
        tail = curr;
        curr = curr->next;
    }

    Batch *newBatch = (Batch *)malloc(sizeof(Batch));
    if (newBatch == NULL) {
        return MED_ERR_MEMORY;
    }

    snprintf(newBatch->batchNo, MAX_BATCH_NO_LEN, "%s", batchNo);
    newBatch->quantity = quantity;
    snprintf(newBatch->expiryDate, DATE_STR_LEN, "%s", expiryDate);
    newBatch->next = NULL;

    if (tail == NULL) {
        med->batchHead = newBatch; /* First batch for this medicine */
    } else {
        tail->next = newBatch;     /* Append after the last batch */
    }

    return MED_OK;
}

/* Traverses the batch linked list to compute total stock for this medicine */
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

/* Counts how many batches this medicine currently has */
int getBatchCount(const Medicine *med) {
    if (med == NULL) {
        return 0;
    }

    int count = 0;
    const Batch *curr = med->batchHead;
    while (curr != NULL) {
        count++;
        curr = curr->next;
    }
    return count;
}

/* Prints medicine details and all its batches to the console (for testing) */
void printMedicine(const Medicine *med) {
    if (med == NULL) {
        printf("Medicine is NULL.\n");
        return;
    }

    printf("ID: %d | Name: %s | MinStock: %d | UnitPrice: %.2f | TotalStock: %d\n",
           med->medicineId, med->name, med->minStock, med->unitPrice, getTotalStock(med));

    const Batch *curr = med->batchHead;
    if (curr == NULL) {
        printf("  (No batches)\n");
        return;
    }

    while (curr != NULL) {
        printf("  -> Batch: %s | Qty: %d | Expiry: %s\n",
               curr->batchNo, curr->quantity, curr->expiryDate);
        curr = curr->next;
    }
}

/* Frees every Batch node first, then frees the Medicine itself */
void freeMedicine(Medicine *med) {
    if (med == NULL) {
        return;
    }

    Batch *curr = med->batchHead;
    while (curr != NULL) {
        Batch *nextNode = curr->next;
        free(curr);
        curr = nextNode;
    }

    free(med);
}