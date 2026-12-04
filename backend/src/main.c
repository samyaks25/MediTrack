#include <stdio.h>
#include "medicine.h"

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 1 TEST\n");
    printf("================================\n\n");

    /* 1. Create a medicine matching API_CONTRACT.md example */
    Medicine *med = createMedicine(101, "Paracetamol", 20, 25.50);
    if (med == NULL) {
        printf("FAIL: Could not create medicine.\n");
        return 1;
    }

    /* 2. Add two valid batches */
    int r1 = addBatchToMedicine(med, "B1001", 100, "2027-06-15");
    int r2 = addBatchToMedicine(med, "B1002", 50, "2027-09-20");
    printf("Add B1001 result: %d (expected 0)\n", r1);
    printf("Add B1002 result: %d (expected 0)\n", r2);

    /* 3. Test validation: duplicate batch and negative quantity */
    int r3 = addBatchToMedicine(med, "B1001", 30, "2028-01-01");
    int r4 = addBatchToMedicine(med, "B1003", -10, "2028-01-01");
    printf("Duplicate B1001 result: %d (expected -2)\n", r3);
    printf("Negative qty result:    %d (expected -1)\n\n", r4);

    /* 4. Display medicine and totals */
    printMedicine(med);
    printf("Batch count: %d (expected 2)\n", getBatchCount(med));

    /* 5. Clean up heap memory */
    freeMedicine(med);
    printf("\nMemory freed cleanly.\n");

    return 0;
}