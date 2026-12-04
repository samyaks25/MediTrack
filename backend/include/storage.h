#ifndef STORAGE_H
#define STORAGE_H

#include "linkedlist.h"
#include "hashtable.h"

#define DEFAULT_INVENTORY_FILE "data/inventory.txt"

/* Status codes for File Persistence operations */
#define STORAGE_OK 0
#define STORAGE_ERR_INVALID -1
#define STORAGE_ERR_FILE_OPEN -2
#define STORAGE_ERR_PARSE -3
#define STORAGE_ERR_MEMORY -4

/* Saves all medicines and their batches to a plain-text file */
int saveInventoryToFile(const char *filepath, const MedicineList *list);

/* Loads medicines and batches from file, rebuilding both MedicineList and HashTable */
int loadInventoryFromFile(const char *filepath, MedicineList *list, HashTable *table);

#endif