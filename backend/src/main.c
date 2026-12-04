#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 2 TEST\n");
    printf("================================\n\n");

    MedicineList inventory;
    initMedicineList(&inventory);

    /* 1. Create and insert 3 medicines */
    Medicine *m1 = createMedicine(101, "Paracetamol", 20, 25.50);
    addBatchToMedicine(m1, "B1001", 100, "2027-06-15");
    addBatchToMedicine(m1, "B1002", 50, "2027-09-20");

    Medicine *m2 = createMedicine(102, "Amoxicillin", 30, 60.00);
    addBatchToMedicine(m2, "B2001", 40, "2027-04-10");

    Medicine *m3 = createMedicine(103, "Cetirizine", 15, 18.00);
    addBatchToMedicine(m3, "B3001", 80, "2027-11-01");

    printf("Insert 101: %d (expected 0)\n", insertMedicine(&inventory, m1));
    printf("Insert 102: %d (expected 0)\n", insertMedicine(&inventory, m2));
    printf("Insert 103: %d (expected 0)\n", insertMedicine(&inventory, m3));

    /* 2. Test duplicate medicineId rejection */
    Medicine *dup = createMedicine(101, "Duplicate Med", 10, 10.00);
    int dupRes = insertMedicine(&inventory, dup);
    printf("Duplicate 101: %d (expected -2)\n\n", dupRes);
    if (dupRes != LIST_OK) {
        freeMedicine(dup); /* Caller frees rejected Medicine to avoid memory leaks */
    }

    printf("--- Initial Inventory ---\n");
    printAllMedicines(&inventory);

    /* 3. Test updating medicine 102 */
    int updRes = updateMedicineInList(&inventory, 102, "Amoxicillin 500mg", 25, 65.00);
    printf("\nUpdate 102: %d (expected 0)\n", updRes);

    /* 4. Test deleting head node (101) and a non-existent ID (999) */
    printf("Delete 101 (head): %d (expected 0)\n", deleteMedicineFromList(&inventory, 101));
    printf("Delete 999 (missing): %d (expected -3)\n\n", deleteMedicineFromList(&inventory, 999));

    printf("--- Inventory After Update & Delete ---\n");
    printAllMedicines(&inventory);

    /* 5. Free entire linked list */
    freeMedicineList(&inventory);
    printf("\nLinked list freed cleanly. Remaining count: %d (expected 0)\n", inventory.count);

    return 0;
}