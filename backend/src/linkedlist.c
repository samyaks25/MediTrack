#include <stdio.h>
#include <stdlib.h>
#include "linkedlist.h"

/* Initializes an empty MedicineList */
void initMedicineList(MedicineList *list) {
    if (list == NULL) {
        return;
    }
    list->head = NULL;
    list->count = 0;
}

/* Inserts a Medicine at the end of the linked list; rejects duplicate medicineId */
int insertMedicine(MedicineList *list, Medicine *med) {
    if (list == NULL || med == NULL) {
        return LIST_ERR_INVALID;
    }

    MedicineNode *curr = list->head;
    MedicineNode *tail = NULL;

    /* Traverse list to enforce unique medicineId and locate the tail node */
    while (curr != NULL) {
        if (curr->data->medicineId == med->medicineId) {
            return LIST_ERR_DUPLICATE;
        }
        tail = curr;
        curr = curr->next;
    }

    MedicineNode *newNode = (MedicineNode *)malloc(sizeof(MedicineNode));
    if (newNode == NULL) {
        return LIST_ERR_MEMORY;
    }

    newNode->data = med;
    newNode->next = NULL;

    if (tail == NULL) {
        list->head = newNode; /* List was empty */
    } else {
        tail->next = newNode; /* Append to end */
    }

    list->count++;
    return LIST_OK;
}

/* Linear search O(n) through the linked list by medicineId */
Medicine *findMedicineInList(const MedicineList *list, int medicineId) {
    if (list == NULL) {
        return NULL;
    }

    const MedicineNode *curr = list->head;
    while (curr != NULL) {
        if (curr->data->medicineId == medicineId) {
            return curr->data;
        }
        curr = curr->next;
    }

    return NULL;
}

/* Updates name, minStock, and unitPrice for an existing medicine */
int updateMedicineInList(MedicineList *list, int medicineId,
                         const char *newName, int newMinStock, double newUnitPrice) {
    if (list == NULL || newName == NULL || newName[0] == '\0' ||
        newMinStock < 0 || newUnitPrice < 0.0) {
        return LIST_ERR_INVALID;
    }

    Medicine *med = findMedicineInList(list, medicineId);
    if (med == NULL) {
        return LIST_ERR_NOT_FOUND;
    }

    snprintf(med->name, MAX_NAME_LEN, "%s", newName);
    med->minStock = newMinStock;
    med->unitPrice = newUnitPrice;
    return LIST_OK;
}

/* Removes a medicine node by medicineId and frees its memory */
int deleteMedicineFromList(MedicineList *list, int medicineId) {
    if (list == NULL) {
        return LIST_ERR_INVALID;
    }

    MedicineNode *curr = list->head;
    MedicineNode *prev = NULL;

    while (curr != NULL) {
        if (curr->data->medicineId == medicineId) {
            if (prev == NULL) {
                list->head = curr->next; /* Case 1: Deleting the head node */
            } else {
                prev->next = curr->next; /* Case 2: Deleting a middle or tail node */
            }

            freeMedicine(curr->data); /* Free the Medicine and all its Batch nodes */
            free(curr);               /* Free the Linked List wrapper node */
            list->count--;
            return LIST_OK;
        }
        prev = curr;
        curr = curr->next;
    }

    return LIST_ERR_NOT_FOUND;
}

/* Traverses and prints every medicine in the list */
void printAllMedicines(const MedicineList *list) {
    if (list == NULL || list->head == NULL) {
        printf("Inventory is empty.\n");
        return;
    }

    printf("Total Medicines: %d\n", list->count);
    printf("--------------------------------\n");

    const MedicineNode *curr = list->head;
    while (curr != NULL) {
        printMedicine(curr->data);
        curr = curr->next;
    }
}

/* Frees every node and medicine in the list */
void freeMedicineList(MedicineList *list) {
    if (list == NULL) {
        return;
    }

    MedicineNode *curr = list->head;
    while (curr != NULL) {
        MedicineNode *nextNode = curr->next;
        freeMedicine(curr->data);
        free(curr);
        curr = nextNode;
    }

    list->head = NULL;
    list->count = 0;
}