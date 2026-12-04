#include <stdio.h>
#include <stdlib.h>
#include "hashtable.h"

/* Division method hash function: maps medicineId into [0, HASH_TABLE_SIZE - 1] */
unsigned int hashFunction(int medicineId) {
    if (medicineId < 0) {
        medicineId = -medicineId;
    }
    return (unsigned int)medicineId % HASH_TABLE_SIZE;
}

/* Initializes all buckets to NULL */
void initHashTable(HashTable *table) {
    if (table == NULL) {
        return;
    }

    for (int i = 0; i < HASH_TABLE_SIZE; i++) {
        table->buckets[i] = NULL;
    }
    table->count = 0;
}

/* Inserts a Medicine pointer into its hashed bucket using separate chaining */
int hashInsert(HashTable *table, Medicine *med) {
    if (table == NULL || med == NULL || med->medicineId <= 0) {
        return HT_ERR_INVALID;
    }

    unsigned int index = hashFunction(med->medicineId);

    /* Check this bucket's chain for duplicate medicineId */
    HashNode *curr = table->buckets[index];
    while (curr != NULL) {
        if (curr->key == med->medicineId) {
            return HT_ERR_DUPLICATE;
        }
        curr = curr->next;
    }

    HashNode *newNode = (HashNode *)malloc(sizeof(HashNode));
    if (newNode == NULL) {
        return HT_ERR_MEMORY;
    }

    /* Insert at the head of the bucket's linked list (O(1) pointer update) */
    newNode->key = med->medicineId;
    newNode->medicine = med;
    newNode->next = table->buckets[index];
    table->buckets[index] = newNode;

    table->count++;
    return HT_OK;
}

/* Searches for a Medicine by medicineId in O(1) average time */
Medicine *hashSearch(const HashTable *table, int medicineId) {
    if (table == NULL || medicineId <= 0) {
        return NULL;
    }

    unsigned int index = hashFunction(medicineId);
    const HashNode *curr = table->buckets[index];

    while (curr != NULL) {
        if (curr->key == medicineId) {
            return curr->medicine;
        }
        curr = curr->next;
    }

    return NULL;
}

/* Removes a HashNode from its bucket chain (does NOT free the Medicine itself) */
int hashDelete(HashTable *table, int medicineId) {
    if (table == NULL || medicineId <= 0) {
        return HT_ERR_INVALID;
    }

    unsigned int index = hashFunction(medicineId);
    HashNode *curr = table->buckets[index];
    HashNode *prev = NULL;

    while (curr != NULL) {
        if (curr->key == medicineId) {
            if (prev == NULL) {
                table->buckets[index] = curr->next; /* Deleting first node in bucket */
            } else {
                prev->next = curr->next;            /* Deleting middle/last node in bucket */
            }

            free(curr); /* Free only the HashNode wrapper */
            table->count--;
            return HT_OK;
        }
        prev = curr;
        curr = curr->next;
    }

    return HT_ERR_NOT_FOUND;
}

/* Prints all non-empty buckets so you can visually inspect chaining */
void printHashTable(const HashTable *table) {
    if (table == NULL || table->count == 0) {
        printf("Hash table is empty.\n");
        return;
    }

    printf("Hash Table Entries: %d (Buckets: %d)\n", table->count, HASH_TABLE_SIZE);
    for (int i = 0; i < HASH_TABLE_SIZE; i++) {
        const HashNode *curr = table->buckets[i];
        if (curr != NULL) {
            printf("  Bucket [%d]: ", i);
            while (curr != NULL) {
                printf("(ID:%d %s) -> ", curr->key, curr->medicine->name);
                curr = curr->next;
            }
            printf("NULL\n");
        }
    }
}

/* Frees all HashNode wrappers (Medicine records are freed by freeMedicineList) */
void freeHashTable(HashTable *table) {
    if (table == NULL) {
        return;
    }

    for (int i = 0; i < HASH_TABLE_SIZE; i++) {
        HashNode *curr = table->buckets[i];
        while (curr != NULL) {
            HashNode *nextNode = curr->next;
            free(curr);
            curr = nextNode;
        }
        table->buckets[i] = NULL;
    }
    table->count = 0;
}