#include <ctype.h>
#include <stdlib.h>
#include <string.h>
#include "sorting.h"
#include "expiry.h"

/* Portable pure-C11 case-insensitive string comparison */
static int compareStringsIgnoreCase(const char *a, const char *b) {
    while (*a != '\0' && *b != '\0') {
        int ca = tolower((unsigned char)*a);
        int cb = tolower((unsigned char)*b);
        if (ca != cb) {
            return (ca < cb) ? -1 : 1;
        }
        a++;
        b++;
    }
    if (*a == '\0' && *b == '\0') {
        return 0;
    }
    return (*a == '\0') ? -1 : 1;
}

/* Compares two batches by expiryDate ascending, then batchNo as tie-breaker */
static int compareBatches(const Batch *a, const Batch *b) {
    int cmp = compareDates(a->expiryDate, b->expiryDate);
    if (cmp == -2) {
        cmp = strcmp(a->expiryDate, b->expiryDate);
    }
    if (cmp != 0) {
        return cmp;
    }
    return strcmp(a->batchNo, b->batchNo);
}

/* Splits a Batch linked list into two halves using slow/fast pointers */
static Batch *splitBatchList(Batch *head) {
    Batch *slow = head;
    Batch *fast = head->next;

    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;
        fast = fast->next->next;
    }

    Batch *mid = slow->next;
    slow->next = NULL;
    return mid;
}

/* Merges two sorted Batch linked lists in ascending expiry order */
static Batch *mergeBatchLists(Batch *left, Batch *right) {
    Batch dummy;
    dummy.next = NULL;
    Batch *tail = &dummy;

    while (left != NULL && right != NULL) {
        if (compareBatches(left, right) <= 0) {
            tail->next = left;
            left = left->next;
        } else {
            tail->next = right;
            right = right->next;
        }
        tail = tail->next;
    }

    tail->next = (left != NULL) ? left : right;
    return dummy.next;
}

/* Recursive Merge Sort on a Batch linked list: O(n log n) */
static Batch *mergeSortBatches(Batch *head) {
    if (head == NULL || head->next == NULL) {
        return head;
    }

    Batch *rightHalf = splitBatchList(head);
    Batch *leftSorted = mergeSortBatches(head);
    Batch *rightSorted = mergeSortBatches(rightHalf);

    return mergeBatchLists(leftSorted, rightSorted);
}

/* Sorts all batches inside a single Medicine by expiryDate ascending */
void sortBatchesByExpiry(Medicine *med) {
    if (med == NULL || med->batchHead == NULL) {
        return;
    }
    med->batchHead = mergeSortBatches(med->batchHead);
}

/* Returns the earliest expiryDate among batches with quantity > 0, or NULL if none */
const char *getEarliestExpiryDate(const Medicine *med) {
    if (med == NULL) {
        return NULL;
    }

    const char *earliest = NULL;
    const Batch *curr = med->batchHead;

    while (curr != NULL) {
        if (curr->quantity > 0) {
            if (earliest == NULL || compareDates(curr->expiryDate, earliest) < 0) {
                earliest = curr->expiryDate;
            }
        }
        curr = curr->next;
    }

    return earliest;
}

/* Returns total stock across non-expired batches relative to referenceDate */
int getAvailableNonExpiredStock(const Medicine *med, const char *referenceDate) {
    if (med == NULL || !isValidDate(referenceDate)) {
        return 0;
    }

    int totalValid = 0;
    const Batch *curr = med->batchHead;

    while (curr != NULL) {
        if (curr->quantity > 0 && compareDates(curr->expiryDate, referenceDate) >= 0) {
            totalValid += curr->quantity;
        }
        curr = curr->next;
    }

    return totalValid;
}

/* Compares two Medicine records according to the selected sort criteria */
static int compareMedicines(const Medicine *a, const Medicine *b,
                            MedicineSortCriteria criteria) {
    int cmp = 0;

    switch (criteria) {
        case SORT_BY_NAME:
            cmp = compareStringsIgnoreCase(a->name, b->name);
            break;

        case SORT_BY_STOCK_ASC: {
            int stockA = getTotalStock(a);
            int stockB = getTotalStock(b);
            if (stockA < stockB) {
                cmp = -1;
            } else if (stockA > stockB) {
                cmp = 1;
            }
            break;
        }

        case SORT_BY_EARLIEST_EXPIRY: {
            const char *expA = getEarliestExpiryDate(a);
            const char *expB = getEarliestExpiryDate(b);
            if (expA == NULL && expB == NULL) {
                cmp = 0;
            } else if (expA == NULL) {
                cmp = 1;  /* Medicines without batches go to the end */
            } else if (expB == NULL) {
                cmp = -1;
            } else {
                cmp = compareDates(expA, expB);
                if (cmp == -2) {
                    cmp = strcmp(expA, expB);
                }
            }
            break;
        }

        case SORT_BY_ID:
        default:
            cmp = 0;
            break;
    }

    if (cmp != 0) {
        return cmp;
    }

    /* Consistent tie-breaker by medicineId ascending */
    if (a->medicineId < b->medicineId) {
        return -1;
    }
    if (a->medicineId > b->medicineId) {
        return 1;
    }
    return 0;
}

/* Splits a MedicineNode linked list into two halves using slow/fast pointers */
static MedicineNode *splitMedicineList(MedicineNode *head) {
    MedicineNode *slow = head;
    MedicineNode *fast = head->next;

    while (fast != NULL && fast->next != NULL) {
        slow = slow->next;
        fast = fast->next->next;
    }

    MedicineNode *mid = slow->next;
    slow->next = NULL;
    return mid;
}

/* Merges two sorted MedicineNode linked lists */
static MedicineNode *mergeMedicineLists(MedicineNode *left, MedicineNode *right,
                                        MedicineSortCriteria criteria) {
    MedicineNode dummy;
    dummy.next = NULL;
    MedicineNode *tail = &dummy;

    while (left != NULL && right != NULL) {
        if (compareMedicines(left->data, right->data, criteria) <= 0) {
            tail->next = left;
            left = left->next;
        } else {
            tail->next = right;
            right = right->next;
        }
        tail = tail->next;
    }

    tail->next = (left != NULL) ? left : right;
    return dummy.next;
}

/* Recursive Merge Sort on MedicineNode linked list: O(n log n) */
static MedicineNode *mergeSortMedicineNodes(MedicineNode *head,
                                            MedicineSortCriteria criteria) {
    if (head == NULL || head->next == NULL) {
        return head;
    }

    MedicineNode *rightHalf = splitMedicineList(head);
    MedicineNode *leftSorted = mergeSortMedicineNodes(head, criteria);
    MedicineNode *rightSorted = mergeSortMedicineNodes(rightHalf, criteria);

    return mergeMedicineLists(leftSorted, rightSorted, criteria);
}

/* Sorts the entire MedicineList in-place without invalidating HashTable pointers */
void sortMedicineList(MedicineList *list, MedicineSortCriteria criteria) {
    if (list == NULL || list->head == NULL || list->head->next == NULL) {
        return;
    }
    list->head = mergeSortMedicineNodes(list->head, criteria);
}

/*
 * Dispenses requestedQty units using First Expiry, First Out (FEFO):
 *   - Sorts batches by earliest expiryDate first
 *   - Skips expired batches (expiryDate < referenceDate)
 *   - Atomic: rejects request if available non-expired stock < requestedQty
 *   - Frees batches whose quantity drops to 0
 *   - Increments totalIssued for consumption & fast-moving reports
 */
int dispenseMedicineFEFO(Medicine *med, int requestedQty,
                         const char *referenceDate, int *dispensedOut) {
    if (dispensedOut != NULL) {
        *dispensedOut = 0;
    }

    if (med == NULL || requestedQty <= 0) {
        return SORT_ERR_INVALID;
    }

    if (!isValidDate(referenceDate)) {
        return SORT_ERR_INVALID_DATE;
    }

    /* Step 1: Ensure batches are ordered earliest-expiry-first */
    sortBatchesByExpiry(med);

    /* Step 2: Verify sufficient non-expired stock exists before modifying batches */
    int availableValid = getAvailableNonExpiredStock(med, referenceDate);
    if (availableValid < requestedQty) {
        return SORT_ERR_INSUFFICIENT_STOCK;
    }

    /* Step 3: Deduct from earliest non-expired batches and free depleted batches */
    int remaining = requestedQty;
    Batch *curr = med->batchHead;
    Batch *prev = NULL;

    while (curr != NULL && remaining > 0) {
        /* Skip expired batches (must never dispense expired stock) */
        if (compareDates(curr->expiryDate, referenceDate) < 0) {
            prev = curr;
            curr = curr->next;
            continue;
        }

        if (curr->quantity > 0) {
            int take = (curr->quantity < remaining) ? curr->quantity : remaining;
            curr->quantity -= take;
            remaining -= take;

            if (curr->quantity == 0) {
                /* Unlink and free depleted batch */
                Batch *toFree = curr;
                if (prev == NULL) {
                    med->batchHead = curr->next;
                } else {
                    prev->next = curr->next;
                }
                curr = curr->next;
                free(toFree);
                continue;
            }
        }

        prev = curr;
        curr = curr->next;
    }

    med->totalIssued += requestedQty;

    if (dispensedOut != NULL) {
        *dispensedOut = requestedQty;
    }
    return SORT_OK;
}