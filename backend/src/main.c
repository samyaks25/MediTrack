#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"
#include "expiry.h"
#include "sorting.h"

static void printCompactList(const MedicineList *list, const char *label) {
    printf("--- %s ---\n", label);
    const MedicineNode *curr = list->head;
    while (curr != NULL) {
        const Medicine *m = curr->data;
        const char *earliest = getEarliestExpiryDate(m);
        printf("  ID:%d | %-12s | TotalStock:%3d | EarliestExpiry:%s\n",
               m->medicineId, m->name, getTotalStock(m),
               earliest ? earliest : "NONE");
        curr = curr->next;
    }
    printf("\n");
}

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 5 TEST\n");
    printf("================================\n\n");

    const char *refDate = "2026-12-04";

    MedicineList inventory;
    initMedicineList(&inventory);

    /* Insert medicines with deliberately unsorted batches */
    Medicine *m1 = createMedicine(101, "Paracetamol", 20, 25.50);
    addBatchToMedicine(m1, "B1003", 50, "2027-06-15"); /* Later valid */
    addBatchToMedicine(m1, "B1001", 30, "2026-11-20"); /* EXPIRED (must be skipped!) */
    addBatchToMedicine(m1, "B1004", 40, "2027-01-10"); /* Mid valid */
    addBatchToMedicine(m1, "B1002", 25, "2026-12-20"); /* Earliest valid */

    Medicine *m2 = createMedicine(102, "Amoxicillin", 30, 60.00);
    addBatchToMedicine(m2, "B2001", 40, "2027-04-10");

    Medicine *m3 = createMedicine(103, "Cetirizine", 15, 18.00);
    addBatchToMedicine(m3, "B3001", 80, "2027-02-05");

    Medicine *m4 = createMedicine(104, "Ibuprofen", 25, 32.00);
    addBatchToMedicine(m4, "B4001", 15, "2027-08-01");

    insertMedicine(&inventory, m1);
    insertMedicine(&inventory, m2);
    insertMedicine(&inventory, m3);
    insertMedicine(&inventory, m4);

    /* 1. Test Batch Merge Sort */
    printf("--- Paracetamol Batches BEFORE Sort ---\n");
    printMedicine(m1);
    sortBatchesByExpiry(m1);
    printf("\n--- Paracetamol Batches AFTER Sort (Earliest First) ---\n");
    printMedicine(m1);

    /* 2. Test FEFO Dispensing (skip expired B1001, drain B1002=25, take 25 from B1004) */
    int dispensed = 0;
    printf("\nValid non-expired stock before FEFO: %d (expected 115)\n",
           getAvailableNonExpiredStock(m1, refDate));

    int res1 = dispenseMedicineFEFO(m1, 50, refDate, &dispensed);
    printf("Dispense 50 units: code=%d (expected 0), dispensed=%d (expected 50)\n",
           res1, dispensed);
    printf("Valid non-expired stock after FEFO: %d (expected 65)\n",
           getAvailableNonExpiredStock(m1, refDate));

    printf("\n--- Paracetamol Batches AFTER FEFO Dispense of 50 ---\n");
    printMedicine(m1);

    /* 3. Test Atomic Failure when requesting more than valid stock (65 available) */
    int res2 = dispenseMedicineFEFO(m1, 100, refDate, &dispensed);
    printf("\nDispense 100 units (only 65 valid): code=%d (expected -2), dispensed=%d (expected 0)\n\n",
           res2, dispensed);

    /* 4. Test Merge Sort on MedicineList across 3 criteria */
    sortMedicineList(&inventory, SORT_BY_NAME);
    printCompactList(&inventory, "Sorted by Name (A-Z)");

    sortMedicineList(&inventory, SORT_BY_STOCK_ASC);
    printCompactList(&inventory, "Sorted by Total Stock (Ascending)");

    sortMedicineList(&inventory, SORT_BY_EARLIEST_EXPIRY);
    printCompactList(&inventory, "Sorted by Earliest Expiry (Ascending)");

    freeMedicineList(&inventory);
    printf("Cleaned up cleanly.\n");

    return 0;
}