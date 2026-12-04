#ifndef HASHTABLE_H
#define HASHTABLE_H

#include "medicine.h"

/* Prime table size helps spread medicineIds evenly and reduce collisions */
#define HASH_TABLE_SIZE 101

/* Status codes for Hash Table operations */
#define HT_OK 0
#define HT_ERR_INVALID -1
#define HT_ERR_DUPLICATE -2
#define HT_ERR_NOT_FOUND -3
#define HT_ERR_MEMORY -4

/* Chain node inside a single hash bucket (Separate Chaining) */
typedef struct HashNode {
    int key;               /* medicineId used as the lookup key */
    Medicine *medicine;    /* Non-owning pointer to Medicine in MedicineList */
    struct HashNode *next; /* Next colliding node in the same bucket */
} HashNode;

/* Fixed-size array of bucket heads */
typedef struct HashTable {
    HashNode *buckets[HASH_TABLE_SIZE];
    int count;
} HashTable;

/* Core Hash Table operations */
unsigned int hashFunction(int medicineId);
void initHashTable(HashTable *table);
int hashInsert(HashTable *table, Medicine *med);
Medicine *hashSearch(const HashTable *table, int medicineId);
int hashDelete(HashTable *table, int medicineId);
void printHashTable(const HashTable *table);
void freeHashTable(HashTable *table);

#endif