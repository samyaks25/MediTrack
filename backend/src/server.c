#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>

#include "server.h"
#include "expiry.h"
#include "sorting.h"
#include "reports.h"
#include "storage.h"
#include "cJSON.h"
#include "mongoose.h"

#define CORS_HEADERS \
    "Access-Control-Allow-Origin: *\r\n" \
    "Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS\r\n" \
    "Access-Control-Allow-Headers: Content-Type\r\n"

#define MAX_ACTIVITIES 30

typedef struct {
    int id;
    char type[16];
    char medicine[MAX_NAME_LEN];
    char batch[MAX_BATCH_NO_LEN];
    int qty;
    char timeStr[32];
} ActivityEntry;

static ActivityEntry gActivities[MAX_ACTIVITIES];
static int gActivityCount = 0;
static int gNextActivityId = 1;

static void recordActivity(const char *type, const char *medName,
                           const char *batchNo, int qty) {
    int limit = (gActivityCount < MAX_ACTIVITIES) ? gActivityCount : (MAX_ACTIVITIES - 1);
    for (int i = limit; i > 0; i--) {
        gActivities[i] = gActivities[i - 1];
    }

    time_t now = time(NULL);
    struct tm *tmInfo = localtime(&now);
    char isoBuf[32];
    if (tmInfo != NULL) {
        strftime(isoBuf, sizeof(isoBuf), "%Y-%m-%dT%H:%M:%S", tmInfo);
    } else {
        strcpy(isoBuf, "2026-12-05T00:00:00");
    }

    gActivities[0].id = gNextActivityId++;
    snprintf(gActivities[0].type, sizeof(gActivities[0].type), "%s", type ? type : "updated");
    snprintf(gActivities[0].medicine, MAX_NAME_LEN, "%s", medName ? medName : "Unknown");
    snprintf(gActivities[0].batch, MAX_BATCH_NO_LEN, "%s", batchNo ? batchNo : "-");
    gActivities[0].qty = qty;
    snprintf(gActivities[0].timeStr, sizeof(gActivities[0].timeStr), "%s", isoBuf);

    if (gActivityCount < MAX_ACTIVITIES) {
        gActivityCount++;
    }
}

static int containsIgnoreCase(const char *haystack, const char *needle) {
    if (needle == NULL || needle[0] == '\0') return 1;
    if (haystack == NULL) return 0;
    size_t nLen = strlen(needle);
    for (size_t i = 0; haystack[i] != '\0'; i++) {
        size_t j = 0;
        while (j < nLen && haystack[i + j] != '\0' &&
               tolower((unsigned char)haystack[i + j]) ==
               tolower((unsigned char)needle[j])) {
            j++;
        }
        if (j == nLen) return 1;
    }
    return 0;
}

static int strEquals(struct mg_str s, const char *lit) {
    size_t len = strlen(lit);
    return (s.len == len && memcmp(s.buf, lit, len) == 0);
}

static int strStartsWith(struct mg_str s, const char *prefix) {
    size_t len = strlen(prefix);
    return (s.len >= len && memcmp(s.buf, prefix, len) == 0);
}

static int extractIdFromUri(struct mg_str uri, const char *prefix,
                            const char *suffix, int *idOut) {
    size_t pLen = strlen(prefix);
    size_t sLen = strlen(suffix);
    if (uri.len <= pLen + sLen) return 0;
    if (memcmp(uri.buf, prefix, pLen) != 0) return 0;
    if (sLen > 0 && memcmp(uri.buf + uri.len - sLen, suffix, sLen) != 0) return 0;

    size_t numStart = pLen;
    size_t numEnd = uri.len - sLen;
    if (numEnd - numStart >= 12) return 0;

    char numBuf[16];
    for (size_t i = numStart; i < numEnd; i++) {
        if (!isdigit((unsigned char)uri.buf[i])) return 0;
        numBuf[i - numStart] = uri.buf[i];
    }
    numBuf[numEnd - numStart] = '\0';

    long val = strtol(numBuf, NULL, 10);
    if (val <= 0) return 0;
    *idOut = (int)val;
    return 1;
}

static int extractIdAndBatchFromUri(struct mg_str uri, int *idOut,
                                    char *batchOut, size_t batchOutSize) {
    const char *prefix = "/api/medicines/";
    const char *middle = "/batches/";
    size_t pLen = strlen(prefix);
    size_t mLen = strlen(middle);

    if (uri.len <= pLen + mLen || memcmp(uri.buf, prefix, pLen) != 0) return 0;

    size_t pos = pLen;
    char numBuf[16];
    size_t numLen = 0;

    while (pos < uri.len && uri.buf[pos] != '/') {
        if (!isdigit((unsigned char)uri.buf[pos]) || numLen >= sizeof(numBuf) - 1) return 0;
        numBuf[numLen++] = uri.buf[pos++];
    }
    if (numLen == 0) return 0;
    numBuf[numLen] = '\0';

    if (pos + mLen >= uri.len || memcmp(uri.buf + pos, middle, mLen) != 0) return 0;
    pos += mLen;

    size_t bLen = uri.len - pos;
    if (bLen == 0 || bLen >= batchOutSize) return 0;
    for (size_t i = 0; i < bLen; i++) {
        if (uri.buf[pos + i] == '/') return 0;
        batchOut[i] = uri.buf[pos + i];
    }
    batchOut[bLen] = '\0';

    long val = strtol(numBuf, NULL, 10);
    if (val <= 0) return 0;
    *idOut = (int)val;
    return 1;
}

static int getQueryParam(struct mg_str query, const char *key,
                         char *out, size_t outSize) {
    if (query.len == 0 || key == NULL || out == NULL || outSize == 0) return 0;
    size_t keyLen = strlen(key);
    size_t i = 0;

    while (i < query.len) {
        size_t amp = i;
        while (amp < query.len && query.buf[amp] != '&') amp++;
        size_t eq = i;
        while (eq < amp && query.buf[eq] != '=') eq++;
        if (eq < amp && (eq - i) == keyLen && memcmp(query.buf + i, key, keyLen) == 0) {
            size_t valStart = eq + 1;
            size_t valLen = amp - valStart;
            if (valLen >= outSize) valLen = outSize - 1;
            memcpy(out, query.buf + valStart, valLen);
            out[valLen] = '\0';
            return 1;
        }
        i = amp + 1;
    }
    return 0;
}

static void resolveReferenceDate(struct mg_str query, char refDate[DATE_STR_LEN]) {
    char qDate[DATE_STR_LEN];
    if (getQueryParam(query, "date", qDate, sizeof(qDate)) && isValidDate(qDate)) {
        strcpy(refDate, qDate);
    } else if (getTodayDate(refDate, DATE_STR_LEN) != 0) {
        strcpy(refDate, "2026-12-05");
    }
}

static int isValidSafeText(const char *s, size_t maxLen) {
    if (s == NULL || s[0] == '\0') return 0;
    size_t len = strlen(s);
    if (len >= maxLen) return 0;
    for (size_t i = 0; i < len; i++) {
        if (s[i] == '|' || s[i] == '\r' || s[i] == '\n') return 0;
    }
    return 1;
}

static void normalizeExpiryDate(const char *in, char out[DATE_STR_LEN]) {
    if (in == NULL) {
        out[0] = '\0';
        return;
    }
    /* Convert DD-MM-YYYY or DD/MM/YYYY to YYYY-MM-DD */
    if (strlen(in) == 10 &&
        isdigit((unsigned char)in[0]) && isdigit((unsigned char)in[1]) &&
        (in[2] == '-' || in[2] == '/') &&
        isdigit((unsigned char)in[3]) && isdigit((unsigned char)in[4]) &&
        (in[5] == '-' || in[5] == '/') &&
        isdigit((unsigned char)in[6]) && isdigit((unsigned char)in[7]) &&
        isdigit((unsigned char)in[8]) && isdigit((unsigned char)in[9])) {
        snprintf(out, DATE_STR_LEN, "%c%c%c%c-%c%c-%c%c",
                 in[6], in[7], in[8], in[9], in[3], in[4], in[0], in[1]);
        return;
    }
    snprintf(out, DATE_STR_LEN, "%s", in);
}

static cJSON *parseJsonBody(struct mg_str body) {
    if (body.len == 0 || body.buf == NULL) return NULL;
    char *raw = (char *)malloc(body.len + 1);
    if (raw == NULL) return NULL;
    memcpy(raw, body.buf, body.len);
    raw[body.len] = '\0';
    cJSON *json = cJSON_Parse(raw);
    free(raw);
    return json;
}

static void sendJson(struct mg_connection *c, int statusCode, cJSON *jsonObj) {
    char *payload = cJSON_PrintUnformatted(jsonObj);
    mg_http_reply(c, statusCode,
                  CORS_HEADERS "Content-Type: application/json\r\n",
                  "%s", payload != NULL ? payload : "{}");
    free(payload);
    cJSON_Delete(jsonObj);
}

static void sendJsonError(struct mg_connection *c, int statusCode, const char *msg) {
    cJSON *err = cJSON_CreateObject();
    cJSON_AddStringToObject(err, "error", msg);
    cJSON_AddStringToObject(err, "message", msg);
    sendJson(c, statusCode, err);
}

static int getNextMedicineId(const ServerContext *ctx) {
    int maxId = 100;
    const MedicineNode *curr = ctx->inventory.head;
    while (curr != NULL) {
        if (curr->data->medicineId > maxId) maxId = curr->data->medicineId;
        curr = curr->next;
    }
    return maxId + 1;
}

static Medicine *findMedicineByName(const ServerContext *ctx, const char *name) {
    if (name == NULL) return NULL;
    const MedicineNode *curr = ctx->inventory.head;
    while (curr != NULL) {
        if (strlen(curr->data->name) == strlen(name) &&
            containsIgnoreCase(curr->data->name, name)) {
            return curr->data;
        }
        curr = curr->next;
    }
    return NULL;
}

static cJSON *batchRowToJson(const Medicine *med, const Batch *b, const char *refDate) {
    cJSON *obj = cJSON_CreateObject();
    int totalStock = getTotalStock(med);
    int validStock = getAvailableNonExpiredStock(med, refDate);
    int lowStock = isMedicineLowStock(med, refDate);
    int reorderQty = calculateReorderQuantity(med, refDate);

    const char *batchNo = (b != NULL) ? b->batchNo : "N/A";
    int qty = (b != NULL) ? b->quantity : 0;
    const char *expDate = (b != NULL) ? b->expiryDate : "2027-12-31";

    int batchIdx = 1;
    const Batch *scan = med->batchHead;
    while (scan != NULL && scan != b) {
        batchIdx++;
        scan = scan->next;
    }
    int uniqueRowId = (med->batchHead != NULL && med->batchHead->next != NULL)
                          ? (med->medicineId * 1000 + batchIdx)
                          : med->medicineId;

    cJSON_AddNumberToObject(obj, "id", uniqueRowId);
    cJSON_AddNumberToObject(obj, "medicineId", med->medicineId);
    cJSON_AddStringToObject(obj, "name", med->name);
    cJSON_AddStringToObject(obj, "batchNo", batchNo);
    cJSON_AddNumberToObject(obj, "quantity", qty);
    cJSON_AddNumberToObject(obj, "minStock", med->minStock);
    cJSON_AddStringToObject(obj, "expiryDate", expDate);
    cJSON_AddNumberToObject(obj, "price", med->unitPrice);
    cJSON_AddNumberToObject(obj, "unitPrice", med->unitPrice);

    cJSON_AddNumberToObject(obj, "totalStock", totalStock);
    cJSON_AddNumberToObject(obj, "validStock", validStock);
    cJSON_AddNumberToObject(obj, "totalIssued", med->totalIssued);
    cJSON_AddBoolToObject(obj, "isLowStock", lowStock);
    cJSON_AddNumberToObject(obj, "reorderQuantity", reorderQty);

    return obj;
}

static cJSON *medicineToJson(const Medicine *med, const char *refDate) {
    const Batch *primary = med->batchHead;
    cJSON *obj = batchRowToJson(med, primary, refDate);

    const char *earliestExp = getEarliestExpiryDate(med);
    if (earliestExp != NULL) {
        cJSON_AddStringToObject(obj, "earliestExpiry", earliestExp);
    } else {
        cJSON_AddNullToObject(obj, "earliestExpiry");
    }

    cJSON *batchesArr = cJSON_CreateArray();
    const Batch *b = med->batchHead;
    while (b != NULL) {
        cJSON *bObj = cJSON_CreateObject();
        ExpiryStatus st = getExpiryStatus(b->expiryDate, refDate);
        long days = 0;
        daysUntilExpiry(b->expiryDate, refDate, &days);

        cJSON_AddStringToObject(bObj, "batchNo", b->batchNo);
        cJSON_AddNumberToObject(bObj, "quantity", b->quantity);
        cJSON_AddStringToObject(bObj, "expiryDate", b->expiryDate);
        cJSON_AddStringToObject(bObj, "expiryStatus", expiryStatusToString(st));
        cJSON_AddNumberToObject(bObj, "daysUntilExpiry", (double)days);

        cJSON_AddItemToArray(batchesArr, bObj);
        b = b->next;
    }
    cJSON_AddItemToObject(obj, "batches", batchesArr);
    return obj;
}

static void handleGetMedicines(struct mg_connection *c, struct mg_http_message *hm,
                               ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    char sortParam[32];
    if (getQueryParam(hm->query, "sort", sortParam, sizeof(sortParam))) {
        if (strcmp(sortParam, "name") == 0) sortMedicineList(&ctx->inventory, SORT_BY_NAME);
        else if (strcmp(sortParam, "stock") == 0) sortMedicineList(&ctx->inventory, SORT_BY_STOCK_ASC);
        else if (strcmp(sortParam, "expiry") == 0) sortMedicineList(&ctx->inventory, SORT_BY_EARLIEST_EXPIRY);
        else if (strcmp(sortParam, "id") == 0) sortMedicineList(&ctx->inventory, SORT_BY_ID);
    }

    char searchParam[MAX_NAME_LEN];
    int hasSearch = getQueryParam(hm->query, "search", searchParam, sizeof(searchParam));

    cJSON *arr = cJSON_CreateArray();
    const MedicineNode *curr = ctx->inventory.head;
    while (curr != NULL) {
        const Medicine *med = curr->data;
        int include = 1;
        if (hasSearch && searchParam[0] != '\0') {
            char idBuf[16];
            snprintf(idBuf, sizeof(idBuf), "%d", med->medicineId);
            if (!containsIgnoreCase(med->name, searchParam) && strcmp(idBuf, searchParam) != 0) {
                include = 0;
            }
        }
        if (include) {
            if (med->batchHead == NULL) {
                cJSON_AddItemToArray(arr, batchRowToJson(med, NULL, refDate));
            } else {
                const Batch *b = med->batchHead;
                while (b != NULL) {
                    cJSON_AddItemToArray(arr, batchRowToJson(med, b, refDate));
                    b = b->next;
                }
            }
        }
        curr = curr->next;
    }

    sendJson(c, 200, arr);
}

static void handleGetMedicineById(struct mg_connection *c, struct mg_http_message *hm,
                                  ServerContext *ctx, int medicineId) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }
    sendJson(c, 200, medicineToJson(med, refDate));
}

static void handleCreateMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                 ServerContext *ctx) {
    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *idItem = cJSON_GetObjectItemCaseSensitive(body, "medicineId");
    if (idItem == NULL) idItem = cJSON_GetObjectItemCaseSensitive(body, "id");
    cJSON *nameItem = cJSON_GetObjectItemCaseSensitive(body, "name");
    cJSON *minStockItem = cJSON_GetObjectItemCaseSensitive(body, "minStock");
    cJSON *priceItem = cJSON_GetObjectItemCaseSensitive(body, "unitPrice");
    if (priceItem == NULL) priceItem = cJSON_GetObjectItemCaseSensitive(body, "price");

    cJSON *bNoItem = cJSON_GetObjectItemCaseSensitive(body, "batchNo");
    cJSON *bQtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");
    cJSON *bExpItem = cJSON_GetObjectItemCaseSensitive(body, "expiryDate");

    if (!cJSON_IsString(nameItem) || !isValidSafeText(nameItem->valuestring, MAX_NAME_LEN) ||
        !cJSON_IsNumber(minStockItem) || minStockItem->valueint < 0 ||
        !cJSON_IsNumber(priceItem) || priceItem->valuedouble < 0.0) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid name (max 63 chars, no '|'), minStock, or price");
        return;
    }
    if (cJSON_IsString(bNoItem) && !isValidSafeText(bNoItem->valuestring, MAX_BATCH_NO_LEN)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid batchNo (max 31 chars, no '|')");
        return;
    }

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    Medicine *existingByName = findMedicineByName(ctx, nameItem->valuestring);
    if (existingByName != NULL && cJSON_IsString(bNoItem) &&
        cJSON_IsNumber(bQtyItem) && cJSON_IsString(bExpItem)) {
        char normExpDup[DATE_STR_LEN];
        normalizeExpiryDate(bExpItem->valuestring, normExpDup);
        const Batch *chk = existingByName->batchHead;
        while (chk != NULL) {
            if (strcmp(chk->batchNo, bNoItem->valuestring) == 0) {
                cJSON_Delete(body);
                sendJsonError(c, 409, "A batch with this number already exists for this medicine");
                return;
            }
            chk = chk->next;
        }
        if (!isValidDate(normExpDup) ||
            addBatchToMedicine(existingByName, bNoItem->valuestring,
                               bQtyItem->valueint, normExpDup) != 0) {
            cJSON_Delete(body);
            sendJsonError(c, 400, "Invalid batch fields or expiryDate");
            return;
        }
        existingByName->minStock = minStockItem->valueint;
        existingByName->unitPrice = priceItem->valuedouble;
        sortBatchesByExpiry(existingByName);
        saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
        recordActivity("added", existingByName->name, bNoItem->valuestring, bQtyItem->valueint);

        cJSON_Delete(body);
        sendJson(c, 201, medicineToJson(existingByName, refDate));
        return;
    }
    if (0) {
        char normExpEx[DATE_STR_LEN]; normalizeExpiryDate(bExpItem->valuestring, normExpEx);
        if (!isValidDate(normExpEx) ||
            addBatchToMedicine(existingByName, bNoItem->valuestring,
                               bQtyItem->valueint, normExpEx) != 0) {
            cJSON_Delete(body);
            sendJsonError(c, 400, "Invalid batch fields or expiryDate (use YYYY-MM-DD)");
            return;
        }
        existingByName->minStock = minStockItem->valueint;
        existingByName->unitPrice = priceItem->valuedouble;
        sortBatchesByExpiry(existingByName);
        saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
        recordActivity("added", existingByName->name, bNoItem->valuestring, bQtyItem->valueint);

        cJSON_Delete(body);
        sendJson(c, 201, medicineToJson(existingByName, refDate));
        return;
    }

    int medicineId = cJSON_IsNumber(idItem) && idItem->valueint > 0
                         ? idItem->valueint
                         : getNextMedicineId(ctx);

    if (hashSearch(&ctx->indexTable, medicineId) != NULL) {
        cJSON_Delete(body);
        sendJsonError(c, 409, "Medicine ID already exists");
        return;
    }

    Medicine *med = createMedicine(medicineId, nameItem->valuestring,
                                   minStockItem->valueint, priceItem->valuedouble);
    if (med == NULL) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid medicine field values");
        return;
    }

    if (cJSON_IsString(bNoItem) && cJSON_IsNumber(bQtyItem) && cJSON_IsString(bExpItem)) {
        char normExp[DATE_STR_LEN];
        normalizeExpiryDate(bExpItem->valuestring, normExp);
        if (!isValidDate(normExp) || bQtyItem->valueint < 0) {
            freeMedicine(med);
            cJSON_Delete(body);
            sendJsonError(c, 400, "Invalid batch fields or expiryDate (use DD-MM-YYYY or YYYY-MM-DD)");
            return;
        }
        int initQty = (bQtyItem->valueint == 0) ? 1 : bQtyItem->valueint;
        if (addBatchToMedicine(med, bNoItem->valuestring, initQty, normExp) != 0) {
            freeMedicine(med);
            cJSON_Delete(body);
            sendJsonError(c, 400, "Invalid batch fields or expiryDate");
            return;
        }
        if (bQtyItem->valueint == 0 && med->batchHead != NULL) {
            med->batchHead->quantity = 0;
        }
        recordActivity("added", med->name, bNoItem->valuestring, bQtyItem->valueint);
    }

    cJSON *batchesArr = cJSON_GetObjectItemCaseSensitive(body, "batches");
    if (cJSON_IsArray(batchesArr)) {
        cJSON *bItem = NULL;
        cJSON_ArrayForEach(bItem, batchesArr) {
            cJSON *bNo = cJSON_GetObjectItemCaseSensitive(bItem, "batchNo");
            cJSON *bQty = cJSON_GetObjectItemCaseSensitive(bItem, "quantity");
            cJSON *bExp = cJSON_GetObjectItemCaseSensitive(bItem, "expiryDate");
            if (!cJSON_IsString(bNo) || !cJSON_IsNumber(bQty) ||
                !cJSON_IsString(bExp) || !isValidDate(bExp->valuestring) ||
                addBatchToMedicine(med, bNo->valuestring,
                                   bQty->valueint, bExp->valuestring) != 0) {
                freeMedicine(med);
                cJSON_Delete(body);
                sendJsonError(c, 400, "Invalid batch entry in batches array");
                return;
            }
        }
    }

    sortBatchesByExpiry(med);
    insertMedicine(&ctx->inventory, med);
    hashInsert(&ctx->indexTable, med);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    cJSON *resp = medicineToJson(med, refDate);
    cJSON_Delete(body);
    sendJson(c, 201, resp);
}

static void handleUpdateMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                 ServerContext *ctx, int medicineId) {
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *nameItem = cJSON_GetObjectItemCaseSensitive(body, "name");
    cJSON *minStockItem = cJSON_GetObjectItemCaseSensitive(body, "minStock");
    cJSON *priceItem = cJSON_GetObjectItemCaseSensitive(body, "unitPrice");
    if (priceItem == NULL) priceItem = cJSON_GetObjectItemCaseSensitive(body, "price");

    cJSON *bNoItem = cJSON_GetObjectItemCaseSensitive(body, "batchNo");
    cJSON *bQtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");
    cJSON *bExpItem = cJSON_GetObjectItemCaseSensitive(body, "expiryDate");

    if (nameItem != NULL) {
        if (!cJSON_IsString(nameItem) || !isValidSafeText(nameItem->valuestring, MAX_NAME_LEN)) {
            cJSON_Delete(body);
            sendJsonError(c, 400, "Invalid name (max 63 chars, no '|')");
            return;
        }
        snprintf(med->name, MAX_NAME_LEN, "%s", nameItem->valuestring);
    }
    if (minStockItem != NULL) {
        if (!cJSON_IsNumber(minStockItem) || minStockItem->valueint < 0) {
            cJSON_Delete(body);
            sendJsonError(c, 400, "minStock must be non-negative");
            return;
        }
        med->minStock = minStockItem->valueint;
    }
    if (priceItem != NULL) {
        if (!cJSON_IsNumber(priceItem) || priceItem->valuedouble < 0.0) {
            cJSON_Delete(body);
            sendJsonError(c, 400, "price/unitPrice must be non-negative");
            return;
        }
        med->unitPrice = priceItem->valuedouble;
    }

    Batch *targetBatch = med->batchHead;
    if (cJSON_IsString(bNoItem) && bNoItem->valuestring[0] != '\0') {
        Batch *scan = med->batchHead;
        while (scan != NULL) {
            if (strcmp(scan->batchNo, bNoItem->valuestring) == 0) {
                targetBatch = scan;
                break;
            }
            scan = scan->next;
        }
        if (targetBatch != NULL) {
            snprintf(targetBatch->batchNo, MAX_BATCH_NO_LEN, "%s", bNoItem->valuestring);
        }
    }
    if (targetBatch != NULL) {
        if (cJSON_IsNumber(bQtyItem) && bQtyItem->valueint >= 0) {
            targetBatch->quantity = bQtyItem->valueint;
        }
        if (cJSON_IsString(bExpItem)) {
            char normExpUpd[DATE_STR_LEN];
            normalizeExpiryDate(bExpItem->valuestring, normExpUpd);
            if (isValidDate(normExpUpd)) {
                snprintf(targetBatch->expiryDate, DATE_STR_LEN, "%s", normExpUpd);
            }
        }
        sortBatchesByExpiry(med);
    }

    recordActivity("updated", med->name,
                   targetBatch ? targetBatch->batchNo : "-",
                   targetBatch ? targetBatch->quantity : 0);

    cJSON_Delete(body);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    sendJson(c, 200, medicineToJson(med, refDate));
}

static void handleAddBatch(struct mg_connection *c, struct mg_http_message *hm,
                           ServerContext *ctx, int medicineId) {
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *bNo = cJSON_GetObjectItemCaseSensitive(body, "batchNo");
    cJSON *bQty = cJSON_GetObjectItemCaseSensitive(body, "quantity");
    cJSON *bExp = cJSON_GetObjectItemCaseSensitive(body, "expiryDate");

    if (!cJSON_IsString(bNo) || !isValidSafeText(bNo->valuestring, MAX_BATCH_NO_LEN) ||
        !cJSON_IsNumber(bQty) || bQty->valueint < 0 || !cJSON_IsString(bExp)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Required fields: valid batchNo, non-negative quantity, expiryDate");
        return;
    }
    char normExp[DATE_STR_LEN];
    normalizeExpiryDate(bExp->valuestring, normExp);
    if (!isValidDate(normExp)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid expiryDate (use DD-MM-YYYY or YYYY-MM-DD)");
        return;
    }
    const Batch *chk = med->batchHead;
    while (chk != NULL) {
        if (strcmp(chk->batchNo, bNo->valuestring) == 0) {
            cJSON_Delete(body);
            sendJsonError(c, 409, "A batch with this number already exists for this medicine");
            return;
        }
        chk = chk->next;
    }
    int initQty = (bQty->valueint == 0) ? 1 : bQty->valueint;
    if (addBatchToMedicine(med, bNo->valuestring, initQty, normExp) != 0) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid batch details");
        return;
    }
    if (bQty->valueint == 0 && med->batchHead != NULL) {
        med->batchHead->quantity = 0;
    }

    recordActivity("added", med->name, bNo->valuestring, bQty->valueint);
    cJSON_Delete(body);

    sortBatchesByExpiry(med);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    sendJson(c, 201, medicineToJson(med, refDate));
}

static void handleDeleteBatch(struct mg_connection *c, struct mg_http_message *hm,
                              ServerContext *ctx, int medicineId, const char *batchNo) {
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }
    char medNameCopy[MAX_NAME_LEN];
    snprintf(medNameCopy, sizeof(medNameCopy), "%s", med->name);

    if (removeBatchFromMedicine(med, batchNo) != 0) {
        sendJsonError(c, 404, "Batch not found");
        return;
    }
    recordActivity("deleted", medNameCopy, batchNo, 0);

    cJSON *resp = cJSON_CreateObject();
    cJSON_AddNumberToObject(resp, "medicineId", medicineId);
    cJSON_AddStringToObject(resp, "batchNo", batchNo);

    if (med->batchHead == NULL) {
        hashDelete(&ctx->indexTable, medicineId);
        deleteMedicineFromList(&ctx->inventory, medicineId);
        cJSON_AddStringToObject(resp, "message", "Last batch deleted; medicine removed");
    } else {
        char refDate[DATE_STR_LEN];
        resolveReferenceDate(hm->query, refDate);
        cJSON_AddStringToObject(resp, "message", "Batch deleted successfully");
        cJSON_AddItemToObject(resp, "medicine", medicineToJson(med, refDate));
    }

    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
    sendJson(c, 200, resp);
}

static void executeFefoDispense(struct mg_connection *c, ServerContext *ctx,
                                int medicineId, int reqQty, const char *refDate) {
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }
    if (reqQty <= 0) {
        sendJsonError(c, 400, "Positive integer 'quantity' is required");
        return;
    }

    const char *firstBatch = med->batchHead ? med->batchHead->batchNo : "-";
    int dispensed = 0;
    int status = dispenseMedicineFEFO(med, reqQty, refDate, &dispensed);
    if (status == SORT_ERR_INSUFFICIENT_STOCK) {
        sendJsonError(c, 400, "Insufficient non-expired stock available for FEFO dispensing");
        return;
    }
    if (status != SORT_OK) {
        sendJsonError(c, 400, "Unable to dispense medicine");
        return;
    }

    recordActivity("issued", med->name, firstBatch, dispensed);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    cJSON *resp = medicineToJson(med, refDate);
    cJSON_AddStringToObject(resp, "message", "Dispensed successfully via FEFO");
    cJSON_AddNumberToObject(resp, "dispensedQuantity", dispensed);
    sendJson(c, 200, resp);
}

static void handleDispenseMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                   ServerContext *ctx, int medicineId) {
    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *qtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");
    int reqQty = cJSON_IsNumber(qtyItem) ? qtyItem->valueint : 0;

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    cJSON *dateItem = cJSON_GetObjectItemCaseSensitive(body, "referenceDate");
    if (cJSON_IsString(dateItem) && isValidDate(dateItem->valuestring)) {
        strcpy(refDate, dateItem->valuestring);
    }

    cJSON_Delete(body);
    executeFefoDispense(c, ctx, medicineId, reqQty, refDate);
}

static void handleIssueEndpoint(struct mg_connection *c, struct mg_http_message *hm,
                                ServerContext *ctx) {
    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *idItem = cJSON_GetObjectItemCaseSensitive(body, "id");
    if (idItem == NULL) idItem = cJSON_GetObjectItemCaseSensitive(body, "medicineId");
    cJSON *qtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");

    int medId = cJSON_IsNumber(idItem) ? idItem->valueint : 0; if (medId >= 100000) medId /= 1000;
    int reqQty = cJSON_IsNumber(qtyItem) ? qtyItem->valueint : 0;
    cJSON_Delete(body);

    if (reqQty <= 0) {
        sendJsonError(c, 400, "Positive integer 'quantity' is required");
        return;
    }

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    executeFefoDispense(c, ctx, medId, reqQty, refDate);
}

static void handleStockInEndpoint(struct mg_connection *c, struct mg_http_message *hm,
                                  ServerContext *ctx) {
    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *idItem = cJSON_GetObjectItemCaseSensitive(body, "id");
    if (idItem == NULL) idItem = cJSON_GetObjectItemCaseSensitive(body, "medicineId");
    cJSON *qtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");

    int medId = cJSON_IsNumber(idItem) ? idItem->valueint : 0; if (medId >= 100000) medId /= 1000;
    int addQty = cJSON_IsNumber(qtyItem) ? qtyItem->valueint : 0;
    cJSON_Delete(body);

    Medicine *med = hashSearch(&ctx->indexTable, medId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }
    if (addQty <= 0) {
        sendJsonError(c, 400, "Invalid quantity");
        return;
    }

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    if (med->batchHead != NULL) {
        med->batchHead->quantity += addQty;
        recordActivity("added", med->name, med->batchHead->batchNo, addQty);
    } else {
        addBatchToMedicine(med, "B-RESTOCK", addQty, "2027-12-31");
        recordActivity("added", med->name, "B-RESTOCK", addQty);
    }

    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
    sendJson(c, 200, medicineToJson(med, refDate));
}

static void handleDeleteMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                 ServerContext *ctx, int medicineId) {
    if (medicineId >= 100000) medicineId /= 1000;
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    char batchParam[MAX_BATCH_NO_LEN];
    int hasBatch = getQueryParam(hm->query, "batchNo", batchParam, sizeof(batchParam));

    char nameCopy[MAX_NAME_LEN];
    char batchCopy[MAX_BATCH_NO_LEN];
    snprintf(nameCopy, sizeof(nameCopy), "%s", med->name);
    snprintf(batchCopy, sizeof(batchCopy), "%s",
             hasBatch ? batchParam : (med->batchHead ? med->batchHead->batchNo : "-"));

    /* If a specific batchNo is requested and more than one batch exists, remove only that batch */
    if (hasBatch && med->batchHead != NULL && med->batchHead->next != NULL) {
        if (removeBatchFromMedicine(med, batchParam) != 0) {
            sendJsonError(c, 404, "Batch not found");
            return;
        }
        saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
        recordActivity("deleted", nameCopy, batchCopy, 0);

        cJSON *resp = cJSON_CreateObject();
        cJSON_AddBoolToObject(resp, "success", 1);
        cJSON_AddStringToObject(resp, "message", "Batch deleted successfully");
        cJSON_AddNumberToObject(resp, "medicineId", medicineId);
        sendJson(c, 200, resp);
        return;
    }

    hashDelete(&ctx->indexTable, medicineId);
    deleteMedicineFromList(&ctx->inventory, medicineId);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
    recordActivity("deleted", nameCopy, batchCopy, 0);

    cJSON *resp = cJSON_CreateObject();
    cJSON_AddBoolToObject(resp, "success", 1);
    cJSON_AddStringToObject(resp, "message", "Medicine deleted successfully");
    cJSON_AddNumberToObject(resp, "medicineId", medicineId);
    sendJson(c, 200, resp);
}

static void handleGetAlerts(struct mg_connection *c, struct mg_http_message *hm,
                            const ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    int lowCount = 0;
    int criticalCount = 0;
    int expiredCount = 0;
    int nearExpiryCount = 0;

    cJSON *lowArr = cJSON_CreateArray();
    cJSON *expArr = cJSON_CreateArray();
    cJSON *soonArr = cJSON_CreateArray();

    const MedicineNode *medNode = ctx->inventory.head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;
        int validStock = getAvailableNonExpiredStock(med, refDate);

        if (validStock == 0) criticalCount++;
        else if (validStock <= med->minStock) lowCount++;

        if (isMedicineLowStock(med, refDate)) {
            cJSON *item = cJSON_CreateObject();
            cJSON_AddNumberToObject(item, "medicineId", med->medicineId);
            cJSON_AddStringToObject(item, "name", med->name);
            cJSON_AddNumberToObject(item, "validStock", validStock);
            cJSON_AddNumberToObject(item, "minStock", med->minStock);
            cJSON_AddNumberToObject(item, "reorderQuantity", calculateReorderQuantity(med, refDate));
            cJSON_AddItemToArray(lowArr, item);
        }

        const Batch *b = med->batchHead;
        while (b != NULL) {
            ExpiryStatus st = getExpiryStatus(b->expiryDate, refDate);
            if (st == EXPIRY_EXPIRED || st == EXPIRY_SOON) {
                long days = 0;
                daysUntilExpiry(b->expiryDate, refDate, &days);

                cJSON *bItem = batchRowToJson(med, b, refDate);
                cJSON_AddNumberToObject(bItem, "daysUntilExpiry", (double)days);

                if (st == EXPIRY_EXPIRED) {
                    expiredCount++;
                    cJSON_AddItemToArray(expArr, bItem);
                } else {
                    nearExpiryCount++;
                    cJSON_AddItemToArray(soonArr, bItem);
                }
            }
            b = b->next;
        }
        medNode = medNode->next;
    }

    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "referenceDate", refDate);
    cJSON_AddNumberToObject(root, "lowStock", lowCount);
    cJSON_AddNumberToObject(root, "criticalStock", criticalCount);
    cJSON_AddNumberToObject(root, "expired", expiredCount);
    cJSON_AddNumberToObject(root, "nearExpiry", nearExpiryCount);
    cJSON_AddItemToObject(root, "lowStockItems", lowArr);
    cJSON_AddItemToObject(root, "expiredBatches", expArr);
    cJSON_AddItemToObject(root, "expiringSoonBatches", soonArr);

    sendJson(c, 200, root);
}

static void handleGetReports(struct mg_connection *c, struct mg_http_message *hm,
                             const ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    InventorySummary s;
    if (generateInventorySummary(&ctx->inventory, refDate, &s) != 0) {
        sendJsonError(c, 500, "Failed to generate inventory summary");
        return;
    }

    cJSON *lowItems = cJSON_CreateArray();
    cJSON *expItems = cJSON_CreateArray();
    cJSON *soonItems = cJSON_CreateArray();

    const MedicineNode *curr = ctx->inventory.head;
    while (curr != NULL) {
        const Medicine *med = curr->data;
        const Batch *b = med->batchHead;
        while (b != NULL) {
            if (b->quantity <= med->minStock && b->quantity > 0) {
                cJSON_AddItemToArray(lowItems, batchRowToJson(med, b, refDate));
            }
            ExpiryStatus st = getExpiryStatus(b->expiryDate, refDate);
            if (st == EXPIRY_EXPIRED) {
                cJSON_AddItemToArray(expItems, batchRowToJson(med, b, refDate));
            } else if (st == EXPIRY_SOON) {
                cJSON_AddItemToArray(soonItems, batchRowToJson(med, b, refDate));
            }
            b = b->next;
        }
        curr = curr->next;
    }

    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "referenceDate", refDate);
    cJSON_AddNumberToObject(root, "totalBatches", s.totalBatches);
    cJSON_AddNumberToObject(root, "totalStock", s.totalStockQuantity);
    cJSON_AddNumberToObject(root, "totalValue", s.totalStockValue);
    cJSON_AddNumberToObject(root, "lowStockCount", s.lowStockCount);
    cJSON_AddNumberToObject(root, "expiredCount", s.expiredBatchCount);
    cJSON_AddNumberToObject(root, "nearExpiryCount", s.expiringSoonBatchCount);
    cJSON_AddItemToObject(root, "lowStockItems", lowItems);
    cJSON_AddItemToObject(root, "expiredItems", expItems);
    cJSON_AddItemToObject(root, "nearExpiryItems", soonItems);

    cJSON_AddNumberToObject(root, "totalMedicines", s.totalMedicines);
    cJSON_AddNumberToObject(root, "totalStockQuantity", s.totalStockQuantity);
    cJSON_AddNumberToObject(root, "validStockQuantity", s.validStockQuantity);
    cJSON_AddNumberToObject(root, "totalUnitsIssued", s.totalUnitsIssued);
    cJSON_AddNumberToObject(root, "expiredBatchCount", s.expiredBatchCount);
    cJSON_AddNumberToObject(root, "expiringSoonBatchCount", s.expiringSoonBatchCount);
    cJSON_AddNumberToObject(root, "totalStockValue", s.totalStockValue);

    sendJson(c, 200, root);
}

static void handleGetFastMoving(struct mg_connection *c, const ServerContext *ctx) {
    cJSON *fastArr = cJSON_CreateArray();
    if (ctx->inventory.count > 0) {
        const Medicine **arr = (const Medicine **)malloc(
            (size_t)ctx->inventory.count * sizeof(Medicine *));
        if (arr != NULL) {
            int n = 0;
            const MedicineNode *curr = ctx->inventory.head;
            while (curr != NULL) {
                arr[n++] = curr->data;
                curr = curr->next;
            }
            for (int i = 1; i < n; i++) {
                const Medicine *key = arr[i];
                int j = i - 1;
                while (j >= 0 && arr[j]->totalIssued < key->totalIssued) {
                    arr[j + 1] = arr[j];
                    j--;
                }
                arr[j + 1] = key;
            }
            for (int i = 0; i < n; i++) {
                if (arr[i]->totalIssued > 0) {
                    int stock = getTotalStock(arr[i]);
                    const char *statusStr = (stock == 0)
                                                ? "Out of Stock"
                                                : (stock <= arr[i]->minStock ? "Low Stock" : "In Stock");
                    cJSON *fItem = cJSON_CreateObject();
                    cJSON_AddNumberToObject(fItem, "id", arr[i]->medicineId);
                    cJSON_AddNumberToObject(fItem, "medicineId", arr[i]->medicineId);
                    cJSON_AddStringToObject(fItem, "name", arr[i]->name);
                    cJSON_AddStringToObject(fItem, "batchNo",
                                            arr[i]->batchHead ? arr[i]->batchHead->batchNo : "-");
                    cJSON_AddNumberToObject(fItem, "totalIssued", arr[i]->totalIssued);
                    cJSON_AddNumberToObject(fItem, "issueCount", arr[i]->totalIssued > 0 ? 1 : 0);
                    cJSON_AddNumberToObject(fItem, "currentStock", stock);
                    cJSON_AddNumberToObject(fItem, "minStock", arr[i]->minStock);
                    cJSON_AddNumberToObject(fItem, "price", arr[i]->unitPrice);
                    cJSON_AddStringToObject(fItem, "status", statusStr);
                    cJSON_AddItemToArray(fastArr, fItem);
                }
            }
            free(arr);
        }
    }
    sendJson(c, 200, fastArr);
}

static void handleGetActivities(struct mg_connection *c) {
    cJSON *arr = cJSON_CreateArray();
    for (int i = 0; i < gActivityCount; i++) {
        cJSON *item = cJSON_CreateObject();
        cJSON_AddNumberToObject(item, "id", gActivities[i].id);
        cJSON_AddStringToObject(item, "type", gActivities[i].type);
        cJSON_AddStringToObject(item, "medicine", gActivities[i].medicine);
        cJSON_AddStringToObject(item, "batch", gActivities[i].batch);
        cJSON_AddNumberToObject(item, "qty", gActivities[i].qty);
        cJSON_AddStringToObject(item, "time", gActivities[i].timeStr);
        cJSON_AddItemToArray(arr, item);
    }
    sendJson(c, 200, arr);
}

static void httpEventHandler(struct mg_connection *c, int ev, void *evData) {
    if (ev != MG_EV_HTTP_MSG) return;

    struct mg_http_message *hm = (struct mg_http_message *)evData;
    ServerContext *ctx = (ServerContext *)c->fn_data;
    int medId = 0;
    char batchNo[MAX_BATCH_NO_LEN];

    if (strEquals(hm->method, "OPTIONS")) {
        mg_http_reply(c, 204, CORS_HEADERS, "");
        return;
    }

    if (strEquals(hm->method, "GET") && strEquals(hm->uri, "/api/health")) {
        char refDate[DATE_STR_LEN];
        if (getTodayDate(refDate, DATE_STR_LEN) != 0) strcpy(refDate, "2026-12-05");
        cJSON *ok = cJSON_CreateObject();
        cJSON_AddStringToObject(ok, "status", "ok");
        cJSON_AddStringToObject(ok, "service", "MediTrack Pure C11 Backend");
        cJSON_AddStringToObject(ok, "referenceDate", refDate);
        sendJson(c, 200, ok);
        return;
    }

    if (strEquals(hm->uri, "/api/medicines")) {
        if (strEquals(hm->method, "GET")) handleGetMedicines(c, hm, ctx);
        else if (strEquals(hm->method, "POST")) handleCreateMedicine(c, hm, ctx);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (extractIdFromUri(hm->uri, "/api/medicines/", "/batches", &medId)) {
        if (strEquals(hm->method, "POST")) handleAddBatch(c, hm, ctx, medId);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (extractIdAndBatchFromUri(hm->uri, &medId, batchNo, sizeof(batchNo))) {
        if (strEquals(hm->method, "DELETE")) handleDeleteBatch(c, hm, ctx, medId, batchNo);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (extractIdFromUri(hm->uri, "/api/medicines/", "/dispense", &medId)) {
        if (strEquals(hm->method, "POST")) handleDispenseMedicine(c, hm, ctx, medId);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (strEquals(hm->uri, "/api/issue")) {
        if (strEquals(hm->method, "POST")) handleIssueEndpoint(c, hm, ctx);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (strEquals(hm->uri, "/api/stock-in")) {
        if (strEquals(hm->method, "POST")) handleStockInEndpoint(c, hm, ctx);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (extractIdFromUri(hm->uri, "/api/medicines/", "", &medId)) {
        if (strEquals(hm->method, "GET")) handleGetMedicineById(c, hm, ctx, medId);
        else if (strEquals(hm->method, "PUT")) handleUpdateMedicine(c, hm, ctx, medId);
        else if (strEquals(hm->method, "DELETE")) handleDeleteMedicine(c, hm, ctx, medId);
        else sendJsonError(c, 405, "Method not allowed");
        return;
    }

    if (strEquals(hm->method, "GET") &&
        (strEquals(hm->uri, "/api/alerts") || strEquals(hm->uri, "/api/reports/alerts"))) {
        handleGetAlerts(c, hm, ctx);
        return;
    }

    if (strEquals(hm->method, "GET") &&
        (strEquals(hm->uri, "/api/reports") || strEquals(hm->uri, "/api/reports/summary") ||
         strEquals(hm->uri, "/api/summary"))) {
        handleGetReports(c, hm, ctx);
        return;
    }

    if (strEquals(hm->method, "GET") && strEquals(hm->uri, "/api/fast-moving")) {
        handleGetFastMoving(c, ctx);
        return;
    }

    if (strEquals(hm->method, "GET") && strEquals(hm->uri, "/api/activities")) {
        handleGetActivities(c);
        return;
    }

    if (strStartsWith(hm->uri, "/api/")) {
        sendJsonError(c, 404, "API endpoint not found");
        return;
    }

    /* Serve Vite production bundle from frontend/dist with SPA fallback & MIME types */
    struct stat st;
    struct mg_http_serve_opts opts = {0};
    opts.mime_types = "js=application/javascript,mjs=application/javascript,css=text/css,html=text/html,svg=image/svg+xml,png=image/png,json=application/json";

    if (stat("frontend/dist/index.html", &st) == 0) {
        opts.root_dir = "frontend/dist";
        char filePath[512];
        size_t uLen = hm->uri.len < 400 ? hm->uri.len : 400;
        snprintf(filePath, sizeof(filePath), "frontend/dist%.*s", (int)uLen, hm->uri.buf);
        if (hm->uri.len > 1 && stat(filePath, &st) != 0) {
            mg_http_serve_file(c, hm, "frontend/dist/index.html", &opts);
            return;
        }
    } else {
        opts.root_dir = "frontend";
    }
    mg_http_serve_dir(c, hm, &opts);
}

int initServerContext(ServerContext *ctx, const char *dataFilePath) {
    if (ctx == NULL) return -1;

    initMedicineList(&ctx->inventory);
    initHashTable(&ctx->indexTable);

    const char *path = (dataFilePath != NULL && dataFilePath[0] != '\0')
                           ? dataFilePath
                           : DEFAULT_INVENTORY_FILE;
    snprintf(ctx->dataFilePath, sizeof(ctx->dataFilePath), "%s", path);

    int loadRes = loadInventoryFromFile(ctx->dataFilePath, &ctx->inventory, &ctx->indexTable);
    if (loadRes == STORAGE_ERR_FILE_OPEN) {
        Medicine *m1 = createMedicine(101, "Paracetamol 500mg", 25, 25.50);
        addBatchToMedicine(m1, "B1001", 80, "2027-06-15");
        addBatchToMedicine(m1, "B1002", 40, "2027-09-20");

        Medicine *m2 = createMedicine(102, "Amoxicillin 250mg", 20, 60.00);
        addBatchToMedicine(m2, "B2001", 65, "2027-04-10");

        Medicine *m3 = createMedicine(103, "Cetirizine 10mg", 15, 18.00);
        addBatchToMedicine(m3, "B3001", 12, "2027-05-01");

        insertMedicine(&ctx->inventory, m1);
        hashInsert(&ctx->indexTable, m1);
        insertMedicine(&ctx->inventory, m2);
        hashInsert(&ctx->indexTable, m2);
        insertMedicine(&ctx->inventory, m3);
        hashInsert(&ctx->indexTable, m3);

        saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
        printf("[Storage] Created initial inventory at '%s' (%d medicines).\n",
               ctx->dataFilePath, ctx->inventory.count);
    } else if (loadRes == STORAGE_OK) {
        printf("[Storage] Loaded %d medicines from '%s'.\n",
               ctx->inventory.count, ctx->dataFilePath);
    } else {
        fprintf(stderr, "[Storage] Warning: failed to parse '%s' (code %d).\n",
                ctx->dataFilePath, loadRes);
    }

    const MedicineNode *curr = ctx->inventory.head;
    while (curr != NULL && gActivityCount < 5) {
        const Medicine *m = curr->data;
        recordActivity("added", m->name,
                       m->batchHead ? m->batchHead->batchNo : "-",
                       getTotalStock(m));
        curr = curr->next;
    }

    return 0;
}

void destroyServerContext(ServerContext *ctx) {
    if (ctx == NULL) return;
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
    freeHashTable(&ctx->indexTable);
    freeMedicineList(&ctx->inventory);
}

int startHttpServer(ServerContext *ctx, const char *listenUrl,
                    volatile sig_atomic_t *keepRunning) {
    if (ctx == NULL || keepRunning == NULL) return -1;

    const char *url = (listenUrl != NULL && listenUrl[0] != '\0')
                          ? listenUrl
                          : DEFAULT_SERVER_URL;

    struct mg_mgr mgr;
    mg_mgr_init(&mgr);

    if (mg_http_listen(&mgr, url, httpEventHandler, ctx) == NULL) {
        fprintf(stderr, "[Server] Failed to bind HTTP listener on %s\n", url);
        mg_mgr_free(&mgr);
        return -1;
    }

    printf("[Server] MediTrack Full-Stack App listening on http://localhost:8080\n");
    printf("[Server] Press Ctrl + C to save and stop the server.\n\n");
    fflush(stdout);

    while (*keepRunning) {
        mg_mgr_poll(&mgr, 100);
    }

    printf("\n[Server] Shutting down gracefully...\n");
    mg_mgr_free(&mgr);
    return 0;
}




