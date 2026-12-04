#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "storage.h"

#define LINE_BUF_SIZE 512

/* Strips trailing '\r' and '\n' characters from a line read by fgets */
static void stripNewline(char *line) {
    if (line == NULL) {
        return;
    }
    size_t len = strlen(line);
    while (len > 0 && (line[len - 1] == '\n' || line[len - 1] == '\r')) {
        line[len - 1] = '\0';
        len--;
    }
}

/* Splits a string on '|' without using static state; advances *cursor past the delimiter */
static char *nextToken(char **cursor) {
    if (cursor == NULL || *cursor == NULL) {
        return NULL;
    }
    char *start = *cursor;
    char *sep = strchr(start, '|');
    if (sep != NULL) {
        *sep = '\0';
        *cursor = sep + 1;
    } else {
        *cursor = NULL;
    }
    return start;
}

/* Copies src into dst while replacing any '|' delimiter with '/' so file format stays intact */
static void sanitizeField(char *dst, size_t dstSize, const char *src) {
    if (dst == NULL || dstSize == 0) {
        return;
    }
    if (src == NULL) {
        dst[0] = '\0';
        return;
    }
    size_t i = 0;
    while (src[i] != '\0' && i + 1 < dstSize) {
        dst[i] = (src[i] == '|') ? '/' : src[i];
        i++;
    }
    dst[i] = '\0';
}

/* Counts valid batches (quantity > 0) attached to a medicine */
static int countActiveBatches(const Medicine *med) {
    int count = 0;
    const Batch *curr = med->batchHead;
    while (curr != NULL) {
        if (curr->quantity > 0) {
            count++;
        }
        curr = curr->next;
    }
    return count;
}

/*
 * Saves the entire inventory to filepath:
 *   MED|<medicineId>|<name>|<minStock>|<unitPrice>|<totalIssued>|<batchCount>
 *   BATCH|<batchNo>|<quantity>|<expiryDate>
 */
int saveInventoryToFile(const char *filepath, const MedicineList *list) {
    if (filepath == NULL || filepath[0] == '\0' || list == NULL) {
        return STORAGE_ERR_INVALID;
    }

    FILE *fp = fopen(filepath, "w");
    if (fp == NULL) {
        return STORAGE_ERR_FILE_OPEN;
    }

    char safeName[MAX_NAME_LEN];
    char safeBatchNo[MAX_BATCH_NO_LEN];

    const MedicineNode *medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        int batchCount = countActiveBatches(med);
        sanitizeField(safeName, sizeof(safeName), med->name);

        fprintf(fp, "MED|%d|%s|%d|%.2f|%d|%d\n",
                med->medicineId, safeName, med->minStock,
                med->unitPrice, med->totalIssued, batchCount);

        const Batch *batch = med->batchHead;
        while (batch != NULL) {
            if (batch->quantity > 0) {
                sanitizeField(safeBatchNo, sizeof(safeBatchNo), batch->batchNo);
                fprintf(fp, "BATCH|%s|%d|%s\n",
                        safeBatchNo, batch->quantity, batch->expiryDate);
            }
            batch = batch->next;
        }

        medNode = medNode->next;
    }

    fclose(fp);
    return STORAGE_OK;
}

/*
 * Loads inventory from filepath and rebuilds both MedicineList and HashTable.
 * Existing in-memory records in list and table are cleared cleanly before loading.
 */
int loadInventoryFromFile(const char *filepath, MedicineList *list, HashTable *table) {
    if (filepath == NULL || filepath[0] == '\0' || list == NULL || table == NULL) {
        return STORAGE_ERR_INVALID;
    }

    FILE *fp = fopen(filepath, "r");
    if (fp == NULL) {
        return STORAGE_ERR_FILE_OPEN;
    }

    /* Reset both data structures before rebuilding from disk */
    freeHashTable(table);
    freeMedicineList(list);
    initMedicineList(list);
    initHashTable(table);

    char line[LINE_BUF_SIZE];
    while (fgets(line, sizeof(line), fp) != NULL) {
        stripNewline(line);
        if (line[0] == '\0') {
            continue;
        }

        char *cursor = line;
        char *tag = nextToken(&cursor);
        if (tag == NULL || strcmp(tag, "MED") != 0) {
            fclose(fp);
            return STORAGE_ERR_PARSE;
        }

        char *idStr = nextToken(&cursor);
        char *nameStr = nextToken(&cursor);
        char *minStockStr = nextToken(&cursor);
        char *priceStr = nextToken(&cursor);
        char *issuedStr = nextToken(&cursor);
        char *batchCountStr = nextToken(&cursor);

        if (idStr == NULL || nameStr == NULL || minStockStr == NULL ||
            priceStr == NULL || issuedStr == NULL || batchCountStr == NULL) {
            fclose(fp);
            return STORAGE_ERR_PARSE;
        }

        int medicineId = (int)strtol(idStr, NULL, 10);
        int minStock = (int)strtol(minStockStr, NULL, 10);
        double unitPrice = strtod(priceStr, NULL);
        int totalIssued = (int)strtol(issuedStr, NULL, 10);
        int batchCount = (int)strtol(batchCountStr, NULL, 10);

        Medicine *med = createMedicine(medicineId, nameStr, minStock, unitPrice);
        if (med == NULL) {
            fclose(fp);
            return STORAGE_ERR_MEMORY;
        }
        med->totalIssued = (totalIssued >= 0) ? totalIssued : 0;

        /* Read the exact number of BATCH lines belonging to this medicine */
        for (int i = 0; i < batchCount; i++) {
            if (fgets(line, sizeof(line), fp) == NULL) {
                freeMedicine(med);
                fclose(fp);
                return STORAGE_ERR_PARSE;
            }
            stripNewline(line);

            char *bCursor = line;
            char *bTag = nextToken(&bCursor);
            char *batchNoStr = nextToken(&bCursor);
            char *qtyStr = nextToken(&bCursor);
            char *expiryStr = nextToken(&bCursor);

            if (bTag == NULL || strcmp(bTag, "BATCH") != 0 ||
                batchNoStr == NULL || qtyStr == NULL || expiryStr == NULL) {
                freeMedicine(med);
                fclose(fp);
                return STORAGE_ERR_PARSE;
            }

            int qty = (int)strtol(qtyStr, NULL, 10);
            if (addBatchToMedicine(med, batchNoStr, qty, expiryStr) != 0) {
                freeMedicine(med);
                fclose(fp);
                return STORAGE_ERR_PARSE;
            }
        }

        /* Insert into both Linked List and Hash Table */
        if (insertMedicine(list, med) != LIST_OK) {
            freeMedicine(med);
            fclose(fp);
            return STORAGE_ERR_PARSE;
        }
        if (hashInsert(table, med) != HT_OK) {
            deleteMedicineFromList(list, med->medicineId);
            fclose(fp);
            return STORAGE_ERR_MEMORY;
        }
    }

    fclose(fp);
    return STORAGE_OK;
}