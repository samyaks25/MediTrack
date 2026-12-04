#ifndef EXPIRY_H
#define EXPIRY_H

#include <stddef.h>
#include "linkedlist.h"

#define NEAR_EXPIRY_DAYS 30

/* Classification of a batch's expiry state */
typedef enum ExpiryStatus {
    EXPIRY_INVALID = -1,
    EXPIRY_EXPIRED = 0,       /* expiryDate is before today (daysRemaining < 0) */
    EXPIRY_SOON = 1,          /* expires within 0 to 30 days */
    EXPIRY_SAFE = 2           /* more than 30 days remaining */
} ExpiryStatus;

/* Date validation, current date, comparison, and expiry tracking functions */
int isValidDate(const char *dateStr);
int getTodayDate(char *buffer, size_t bufferSize);
int compareDates(const char *dateA, const char *dateB);
int daysUntilExpiry(const char *expiryDate, const char *referenceDate, long *daysOut);
ExpiryStatus getExpiryStatus(const char *expiryDate, const char *referenceDate);
const char *expiryStatusToString(ExpiryStatus status);
void printExpiryReport(const MedicineList *list, const char *referenceDate);

#endif