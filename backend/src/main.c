#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"
#include "expiry.h"

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 4 TEST\n");
    printf("================================\n\n");

    /* 1. Verify system date retrieval */
    char today[DATE_STR_LEN];
    if (getTodayDate(today, sizeof(today)) == 0) {
        printf("System Today Date: %s\n\n", today);
    }

    /* 2. Test strict date validation (including leap year checks) */
    printf("--- Date Validation Tests ---\n");
    printf("2027-06-15 valid? %d (expected 1)\n", isValidDate("2027-06-15"));
    printf("2028-02-29 valid? %d (expected 1 - leap year)\n", isValidDate("2028-02-29"));
    printf("2026-02-29 valid? %d (expected 0 - not leap year)\n", isValidDate("2026-02-29"));
    printf("2027-13-01 valid? %d (expected 0 - bad month)\n", isValidDate("2027-13-01"));
    printf("2027/06/15 valid? %d (expected 0 - bad format)\n\n", isValidDate("2027/06/15"));

    /* 3. Test date comparisons */
    printf("--- Date Comparison Tests ---\n");
    printf("2026-11-30 vs 2026-12-04: %d (expected -1)\n", compareDates("2026-11-30", "2026-12-04"));
    printf("2026-12-04 vs 2026-12-04: %d (expected  0)\n", compareDates("2026-12-04", "2026-12-04"));
    printf("2027-01-10 vs 2026-12-04: %d (expected  1)\n\n", compareDates("2027-01-10", "2026-12-04"));

    /* 4. Test expiry tracking across all 3 categories using fixed reference date */
    const char *refDate = "2026-12-04";

    MedicineList inventory;
    initMedicineList(&inventory);

    Medicine *m1 = createMedicine(101, "Paracetamol", 20, 25.50);
    addBatchToMedicine(m1, "B1001", 30, "2026-11-20"); /* Expired (-14 days) */
    addBatchToMedicine(m1, "B1002", 50, "2026-12-20"); /* Expiring soon (+16 days) */
    addBatchToMedicine(m1, "B1003", 100, "2027-01-03"); /* Boundary: exactly +30 days (soon) */
    addBatchToMedicine(m1, "B1004", 80, "2027-01-04");  /* Boundary: +31 days (safe) */

    Medicine *m2 = createMedicine(102, "Amoxicillin", 30, 60.00);
    addBatchToMedicine(m2, "B2001", 40, "2027-06-15"); /* Safe */

    insertMedicine(&inventory, m1);
    insertMedicine(&inventory, m2);

    printExpiryReport(&inventory, refDate);

    freeMedicineList(&inventory);
    printf("\nCleaned up cleanly.\n");

    return 0;
}