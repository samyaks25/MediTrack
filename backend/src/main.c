#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"
#include "expiry.h"
#include "sorting.h"
#include "reports.h"

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 6 TEST\n");
    printf("================================\n\n");

    const char *refDate = "2026-12-04";

    MedicineList inventory;
    initMedicineList(&inventory);

    /* Medicine 101: Has 1 expired batch (30) + 1 expiring-soon batch (60) */
    Medicine *m1 = createMedicine(101, "Paracetamol", 25, 25.50);
    addBatchToMedicine(m1, "B1001", 30, "2026-11-20"); /* Expired */
    addBatchToMedicine(m1, "B1002", 60, "2026-12-20"); /* Expiring soon */

    /* Medicine 102: Healthy stock */
    Medicine *m2 = createMedicine(102, "Amoxicillin", 20, 60.00);
    addBatchToMedicine(m2, "B2001", 80, "2027-04-10");

    /* Medicine 103: Already low stock (10 <= 15) */
    Medicine *m3 = createMedicine(103, "Cetirizine", 15, 18.00);
    addBatchToMedicine(m3, "B3001", 10, "2027-05-01");

    insertMedicine(&inventory, m1);
    insertMedicine(&inventory, m2);
    insertMedicine(&inventory, m3);

    /* Dispense stock via FEFO to simulate pharmacy consumption */
    int dispensed = 0;
    dispenseMedicineFEFO(m1, 45, refDate, &dispensed); /* Leaves 15 valid (<= minStock 25!) */
    dispenseMedicineFEFO(m2, 30, refDate, &dispensed); /* Leaves 50 valid (> minStock 20) */

    /* Run all Module 6 reports */
    printAlertsReport(&inventory, refDate);
    printFastMovingReport(&inventory, 3);
    printInventorySummaryReport(&inventory, refDate);

    freeMedicineList(&inventory);
    printf("Cleaned up cleanly.\n");

    return 0;
}