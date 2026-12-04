#ifndef LINKEDLIST_H
#define LINKEDLIST_H

#include "medicine.h"

/* Status codes for Linked List operations */
#define LIST_OK 0
#define LIST_ERR_INVALID -1
#define LIST_ERR_DUPLICATE -2
#define LIST_ERR_NOT_FOUND -3
#define LIST_ERR_MEMORY -4

/* Singly Linked List node storing one Medicine record */
typedef struct MedicineNode {
    Medicine *data;
    struct MedicineNode *next;
} MedicineNode;

/* Wrapper struct that tracks the head pointer and total count */
typedef struct MedicineList {
    MedicineNode *head;
    int count;
} MedicineList;

/* Core Linked List operations */
void initMedicineList(MedicineList *list);
int insertMedicine(MedicineList *list, Medicine *med);
Medicine *findMedicineInList(const MedicineList *list, int medicineId);
int updateMedicineInList(MedicineList *list, int medicineId,
                         const char *newName, int newMinStock, double newUnitPrice);
int deleteMedicineFromList(MedicineList *list, int medicineId);
void printAllMedicines(const MedicineList *list);
void freeMedicineList(MedicineList *list);

#endif