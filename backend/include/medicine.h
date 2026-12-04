#ifndef MEDICINE_H
#define MEDICINE_H

#define MAX_NAME_LEN 100
#define MAX_BATCH_NO_LEN 32
#define DATE_STR_LEN 11 /* "YYYY-MM-DD" + '\0' */

/* Linked list node representing a single stock batch of a medicine */
typedef struct Batch {
    char batchNo[MAX_BATCH_NO_LEN];
    int quantity;
    char expiryDate[DATE_STR_LEN];
    struct Batch *next;
} Batch;

/* Core Medicine record */
typedef struct Medicine {
    int medicineId;
    char name[MAX_NAME_LEN];
    int minStock;
    double unitPrice;
    int totalIssued;  /* Tracks total units dispensed for consumption & fast-moving reports */
    Batch *batchHead; /* Pointer to the first batch in this medicine's linked list */
} Medicine;

/* Core Medicine and Batch operations */
Medicine *createMedicine(int medicineId, const char *name, int minStock, double unitPrice);
int addBatchToMedicine(Medicine *med, const char *batchNo, int quantity, const char *expiryDate);
int removeBatchFromMedicine(Medicine *med, const char *batchNo);
int getTotalStock(const Medicine *med);
void printMedicine(const Medicine *med);
void freeMedicine(Medicine *med);

#endif