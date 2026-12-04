#include <ctype.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#include "expiry.h"

/* Returns 1 if year is a Gregorian leap year, otherwise 0 */
static int isLeapYear(int year) {
    return (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
}

/* Returns number of calendar days in the given month (1..12) */
static int daysInMonth(int year, int month) {
    static const int daysPerMonth[12] = {
        31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31
    };

    if (month < 1 || month > 12) {
        return 0;
    }
    if (month == 2 && isLeapYear(year)) {
        return 29;
    }
    return daysPerMonth[month - 1];
}

/* Strictly parses "YYYY-MM-DD" and validates calendar ranges. Returns 1 if valid, 0 if invalid. */
static int parseDate(const char *dateStr, int *yearOut, int *monthOut, int *dayOut) {
    if (dateStr == NULL || strlen(dateStr) != 10) {
        return 0;
    }

    if (dateStr[4] != '-' || dateStr[7] != '-') {
        return 0;
    }

    for (int i = 0; i < 10; i++) {
        if (i == 4 || i == 7) {
            continue;
        }
        if (!isdigit((unsigned char)dateStr[i])) {
            return 0;
        }
    }

    int year = (dateStr[0] - '0') * 1000 + (dateStr[1] - '0') * 100 +
               (dateStr[2] - '0') * 10 + (dateStr[3] - '0');
    int month = (dateStr[5] - '0') * 10 + (dateStr[6] - '0');
    int day = (dateStr[8] - '0') * 10 + (dateStr[9] - '0');

    if (year < 1900 || year > 9999 || month < 1 || month > 12) {
        return 0;
    }

    int maxDay = daysInMonth(year, month);
    if (day < 1 || day > maxDay) {
        return 0;
    }

    if (yearOut != NULL) {
        *yearOut = year;
    }
    if (monthOut != NULL) {
        *monthOut = month;
    }
    if (dayOut != NULL) {
        *dayOut = day;
    }
    return 1;
}

/* Converts a valid Gregorian date into an exact serial day count */
static long dateToSerialDays(int year, int month, int day) {
    long y = (long)(year - 1);
    long totalDays = y * 365L + y / 4L - y / 100L + y / 400L;

    for (int m = 1; m < month; m++) {
        totalDays += daysInMonth(year, m);
    }
    totalDays += day;
    return totalDays;
}

/* Public check for whether a string is a valid YYYY-MM-DD calendar date */
int isValidDate(const char *dateStr) {
    return parseDate(dateStr, NULL, NULL, NULL);
}

/* Writes today's local system date into buffer as "YYYY-MM-DD". Returns 0 on success, -1 on error. */
int getTodayDate(char *buffer, size_t bufferSize) {
    if (buffer == NULL || bufferSize < DATE_STR_LEN) {
        return -1;
    }

    time_t now = time(NULL);
    struct tm *localTime = localtime(&now);
    if (localTime == NULL) {
        return -1;
    }

    int year = localTime->tm_year + 1900;
    int month = localTime->tm_mon + 1;
    int day = localTime->tm_mday;

    if (year < 1900 || year > 9999) {
        return -1;
    }

    snprintf(buffer, bufferSize, "%04d-%02d-%02d", year, month, day);
    return 0;
}

/*
 * Compares two valid YYYY-MM-DD dates:
 *   returns -1 if dateA is earlier than dateB
 *   returns  0 if dateA equals dateB
 *   returns  1 if dateA is later than dateB
 *   returns -2 if either date is invalid
 */
int compareDates(const char *dateA, const char *dateB) {
    int yA, mA, dA;
    int yB, mB, dB;

    if (!parseDate(dateA, &yA, &mA, &dA) || !parseDate(dateB, &yB, &mB, &dB)) {
        return -2;
    }

    if (yA != yB) {
        return (yA < yB) ? -1 : 1;
    }
    if (mA != mB) {
        return (mA < mB) ? -1 : 1;
    }
    if (dA != dB) {
        return (dA < dB) ? -1 : 1;
    }
    return 0;
}

/*
 * Calculates exact days remaining: (expiryDate - referenceDate).
 * Negative means already expired; 0 means expires today; positive means days left.
 * Returns 0 on success, -1 if either date is invalid.
 */
int daysUntilExpiry(const char *expiryDate, const char *referenceDate, long *daysOut) {
    int yE, mE, dE;
    int yR, mR, dR;

    if (daysOut == NULL || !parseDate(expiryDate, &yE, &mE, &dE) ||
        !parseDate(referenceDate, &yR, &mR, &dR)) {
        return -1;
    }

    long expDays = dateToSerialDays(yE, mE, dE);
    long refDays = dateToSerialDays(yR, mR, dR);
    *daysOut = expDays - refDays;
    return 0;
}

/* Classifies a batch expiry date against referenceDate */
ExpiryStatus getExpiryStatus(const char *expiryDate, const char *referenceDate) {
    long daysLeft = 0;
    if (daysUntilExpiry(expiryDate, referenceDate, &daysLeft) != 0) {
        return EXPIRY_INVALID;
    }

    if (daysLeft < 0) {
        return EXPIRY_EXPIRED;
    }
    if (daysLeft <= NEAR_EXPIRY_DAYS) {
        return EXPIRY_SOON;
    }
    return EXPIRY_SAFE;
}

/* Human-readable label for each ExpiryStatus */
const char *expiryStatusToString(ExpiryStatus status) {
    switch (status) {
        case EXPIRY_EXPIRED: return "EXPIRED";
        case EXPIRY_SOON:    return "EXPIRING SOON (<=30d)";
        case EXPIRY_SAFE:    return "SAFE (>30d)";
        default:             return "INVALID DATE";
    }
}

/* Traverses all medicines and batches, printing each batch's expiry status */
void printExpiryReport(const MedicineList *list, const char *referenceDate) {
    if (list == NULL || !isValidDate(referenceDate)) {
        printf("Cannot generate expiry report (invalid input).\n");
        return;
    }

    printf("--- Expiry Tracking Report (Reference Date: %s) ---\n", referenceDate);

    const MedicineNode *medNode = list->head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        const Batch *batch = med->batchHead;

        while (batch != NULL) {
            long daysLeft = 0;
            ExpiryStatus status = getExpiryStatus(batch->expiryDate, referenceDate);
            daysUntilExpiry(batch->expiryDate, referenceDate, &daysLeft);

            printf("ID:%d %-12s | Batch:%-6s | Qty:%3d | Expiry:%s | Days:%4ld | %s\n",
                   med->medicineId, med->name, batch->batchNo, batch->quantity,
                   batch->expiryDate, daysLeft, expiryStatusToString(status));

            batch = batch->next;
        }
        medNode = medNode->next;
    }
}