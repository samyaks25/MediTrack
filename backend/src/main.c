#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"
#include "hashtable.h"
#include "sorting.h"
#include "reports.h"
#include "storage.h"

static void addToBoth(MedicineList *list, HashTable *table, Medicine *med) {
    insertMedicine(list, med);
    hashInsert(table, med);
}

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 7 TEST\n");
    printf("================================\n\n");

    const char *refDate = "2026-12-04";
    const char *filePath = DEFAULT_INVENTORY_FILE;

    MedicineList inventory;
    HashTable indexTable;
    initMedicineList(&inventory);
    initHashTable(&indexTable);

    /* 1. Populate initial inventory and dispense some stock */
    Medicine *m1 = createMedicine(101, "Paracetamol 500mg", 25, 25.50);
    addBatchToMedicine(m1, "B1001", 100, "2027-06-15");
    addBatchToMedicine(m1, "B1002", 50, "2027-09-20");

    Medicine *m2 = createMedicine(202, "Amoxicillin", 20, 60.00);
    addBatchToMedicine(m2, "B2001", 80, "2027-04-10");

    addToBoth(&inventory, &indexTable, m1);
    addToBoth(&inventory, &indexTable, m2);

    int dispensed = 0;
    dispenseMedicineFEFO(m1, 35, refDate, &dispensed);

    /* 2. Save to data/inventory.txt */
    int saveRes = saveInventoryToFile(filePath, &inventory);
    printf("Save to '%s': code=%d (expected 0)\n", filePath, saveRes);

    /* 3. Wipe RAM completely to simulate closing the program */
    freeHashTable(&indexTable);
    freeMedicineList(&inventory);
    printf("Wiped RAM -> List count: %d, Hash count: %d (expected 0, 0)\n\n",
           inventory.count, indexTable.count);

    /* 4. Reload from disk and rebuild Linked List + Hash Table */
    int loadRes = loadInventoryFromFile(filePath, &inventory, &indexTable);
    printf("Load from '%s': code=%d (expected 0)\n", filePath, loadRes);
    printf("Rebuilt -> List count: %d, Hash count: %d (expected 2, 2)\n\n",
           inventory.count, indexTable.count);

    /* 5. Verify Linked List traversal, totalIssued preservation, and O(1) Hash Search */
    printAllMedicines(&inventory);

    Medicine *found101 = hashSearch(&indexTable, 101);
    printf("\nHash Search 101: %s | TotalStock: %d (expected 115) | TotalIssued: %d (expected 35)\n",
           found101 ? found101->name : "NULL",
           found101 ? getTotalStock(found101) : -1,
           found101 ? found101->totalIssued : -1);

    Medicine *found202 = hashSearch(&indexTable, 202);
    printf("Hash Search 202: %s | TotalStock: %d (expected 80)\n",
           found202 ? found202->name : "NULL",
           found202 ? getTotalStock(found202) : -1);

    /* 6. Clean up */
    freeHashTable(&indexTable);
    freeMedicineList(&inventory);
    printf("\nCleaned up cleanly.\n");

    return 0;
}