#include <stdio.h>
#include "medicine.h"
#include "linkedlist.h"
#include "hashtable.h"

/* Helper to add a medicine to BOTH Linked List and Hash Table */
static int addMedicineEverywhere(MedicineList *list, HashTable *table, Medicine *med) {
    int listRes = insertMedicine(list, med);
    if (listRes != LIST_OK) {
        return listRes;
    }
    int htRes = hashInsert(table, med);
    if (htRes != HT_OK) {
        deleteMedicineFromList(list, med->medicineId);
        return htRes;
    }
    return LIST_OK;
}

int main(void) {
    printf("================================\n");
    printf("   MEDITRACK - MODULE 3 TEST\n");
    printf("================================\n\n");

    MedicineList inventory;
    HashTable indexTable;
    initMedicineList(&inventory);
    initHashTable(&indexTable);

    /* 1. IDs 101, 202, 303 all hash to Bucket 0 (deliberate collision test!) */
    Medicine *m1 = createMedicine(101, "Paracetamol", 20, 25.50);
    addBatchToMedicine(m1, "B1001", 100, "2027-06-15");

    Medicine *m2 = createMedicine(202, "Amoxicillin", 30, 60.00);
    addBatchToMedicine(m2, "B2001", 40, "2027-04-10");

    Medicine *m3 = createMedicine(303, "Cetirizine", 15, 18.00);
    addBatchToMedicine(m3, "B3001", 80, "2027-11-01");

    /* ID 105 hashes to Bucket 4 (105 % 101 = 4) */
    Medicine *m4 = createMedicine(105, "Ibuprofen", 25, 32.00);
    addBatchToMedicine(m4, "B4001", 60, "2027-08-05");

    printf("Add 101: %d (expected 0)\n", addMedicineEverywhere(&inventory, &indexTable, m1));
    printf("Add 202: %d (expected 0)\n", addMedicineEverywhere(&inventory, &indexTable, m2));
    printf("Add 303: %d (expected 0)\n", addMedicineEverywhere(&inventory, &indexTable, m3));
    printf("Add 105: %d (expected 0)\n\n", addMedicineEverywhere(&inventory, &indexTable, m4));

    printf("--- Hash Table Buckets (Inspect Collision Chain in Bucket 0) ---\n");
    printHashTable(&indexTable);

    /* 2. Test O(1) hash search */
    printf("\n--- Search Tests ---\n");
    Medicine *found = hashSearch(&indexTable, 202);
    printf("Search 202: %s (expected Amoxicillin)\n", found ? found->name : "NULL");

    Medicine *missing = hashSearch(&indexTable, 999);
    printf("Search 999: %s (expected NULL)\n", missing ? missing->name : "NULL");

    /* 3. Update via Linked List and verify Hash Table sees the change immediately */
    updateMedicineInList(&inventory, 202, "Amoxicillin 500mg", 25, 65.00);
    Medicine *afterUpdate = hashSearch(&indexTable, 202);
    printf("Search 202 after update: %s, Price: %.2f (expected Amoxicillin 500mg, 65.00)\n",
           afterUpdate ? afterUpdate->name : "NULL",
           afterUpdate ? afterUpdate->unitPrice : 0.0);

    /* 4. Delete middle colliding node (202): remove from Hash Table FIRST, then Linked List */
    printf("\n--- Collision Chain Delete Test ---\n");
    printf("Hash delete 202: %d (expected 0)\n", hashDelete(&indexTable, 202));
    printf("List delete 202: %d (expected 0)\n", deleteMedicineFromList(&inventory, 202));
    printf("Search 202 after delete: %s (expected NULL)\n",
           hashSearch(&indexTable, 202) ? "FOUND" : "NULL");
    printf("Search 101 still intact: %s (expected Paracetamol)\n",
           hashSearch(&indexTable, 101) ? hashSearch(&indexTable, 101)->name : "NULL");
    printf("Search 303 still intact: %s (expected Cetirizine)\n\n",
           hashSearch(&indexTable, 303) ? hashSearch(&indexTable, 303)->name : "NULL");

    printHashTable(&indexTable);

    /* 5. Clean up: free Hash Table nodes first, then Linked List + Medicines */
    freeHashTable(&indexTable);
    freeMedicineList(&inventory);
    printf("\nCleaned up cleanly. Hash count: %d, List count: %d (expected 0, 0)\n",
           indexTable.count, inventory.count);

    return 0;
}