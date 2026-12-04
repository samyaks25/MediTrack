#ifndef MEDICINE_H
#define MEDICINE_H

#define MAX_NAME_LEN 100
#define MAX_BATCH_NO_LEN 32
#define DATE_STR_LEN 11 /* "YYYY-MM-DD" (10 chars) + '\0' */

/* Status codes returned by medicine operations */
#define MED_OK 0
#define MED_ERR_INVALID -1
#define MED_ERR_DUPLICATE -2
#define MED_ERR_MEMORY -3

/* Singly Linked List node for a single medicine batch */
typedef struct Batch {
    char batchNo[MAX_BATCH_NO_LEN];
    int quantity;
    char expiryDate[DATE_STR_LEN];
    struct Batch *next;
} Batch;

/* Core Medicine record matching docs/API_CONTRACT.md */
typedef struct Medicine {
    int medicineId;
    char name[MAX_NAME_LEN];
    int minStock;
    double unitPrice;
    Batch *batchHead; /* Pointer to the first batch in this medicine's linked list */
} Medicine;

/* Function declarations (implemented in medicine.c) */
Medicine *createMedicine(int medicineId, const char *name, int minStock, double unitPrice);
int addBatchToMedicine(Medicine *med, const char *batchNo, int quantity, const char *expiryDate);
int getTotalStock(const Medicine *med);
int getBatchCount(const Medicine *med);
void printMedicine(const Medicine *med);
void freeMedicine(Medicine *med);

#endif