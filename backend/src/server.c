#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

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

/* Portable case-insensitive substring check */
static int containsIgnoreCase(const char *haystack, const char *needle) {
    if (needle == NULL || needle[0] == '\0') {
        return 1;
    }
    if (haystack == NULL) {
        return 0;
    }
    size_t nLen = strlen(needle);
    for (size_t i = 0; haystack[i] != '\0'; i++) {
        size_t j = 0;
        while (j < nLen && haystack[i + j] != '\0' &&
               tolower((unsigned char)haystack[i + j]) ==
               tolower((unsigned char)needle[j])) {
            j++;
        }
        if (j == nLen) {
            return 1;
        }
    }
    return 0;
}

/* Checks whether a Mongoose mg_str exactly matches a C string */
static int strEquals(struct mg_str s, const char *lit) {
    size_t len = strlen(lit);
    return (s.len == len && memcmp(s.buf, lit, len) == 0);
}

/* Checks whether a Mongoose mg_str starts with a C string prefix */
static int strStartsWith(struct mg_str s, const char *prefix) {
    size_t len = strlen(prefix);
    return (s.len >= len && memcmp(s.buf, prefix, len) == 0);
}

/*
 * Extracts a positive integer ID from URIs formatted as "<prefix><digits><suffix>".
 * Returns 1 if matched and valid, 0 otherwise.
 */
static int extractIdFromUri(struct mg_str uri, const char *prefix,
                            const char *suffix, int *idOut) {
    size_t pLen = strlen(prefix);
    size_t sLen = strlen(suffix);
    if (uri.len <= pLen + sLen) {
        return 0;
    }
    if (memcmp(uri.buf, prefix, pLen) != 0) {
        return 0;
    }
    if (sLen > 0 && memcmp(uri.buf + uri.len - sLen, suffix, sLen) != 0) {
        return 0;
    }

    size_t numStart = pLen;
    size_t numEnd = uri.len - sLen;
    if (numEnd - numStart >= 12) {
        return 0;
    }

    char numBuf[16];
    for (size_t i = numStart; i < numEnd; i++) {
        if (!isdigit((unsigned char)uri.buf[i])) {
            return 0;
        }
        numBuf[i - numStart] = uri.buf[i];
    }
    numBuf[numEnd - numStart] = '\0';

    long val = strtol(numBuf, NULL, 10);
    if (val <= 0) {
        return 0;
    }
    *idOut = (int)val;
    return 1;
}

/*
 * Extracts medicine ID and batchNo from URIs formatted as:
 *   /api/medicines/{id}/batches/{batchNo}
 * Returns 1 if matched and valid, 0 otherwise.
 */
static int extractIdAndBatchFromUri(struct mg_str uri, int *idOut,
                                    char *batchOut, size_t batchOutSize) {
    const char *prefix = "/api/medicines/";
    const char *middle = "/batches/";
    size_t pLen = strlen(prefix);
    size_t mLen = strlen(middle);

    if (uri.len <= pLen + mLen || memcmp(uri.buf, prefix, pLen) != 0) {
        return 0;
    }

    size_t pos = pLen;
    char numBuf[16];
    size_t numLen = 0;

    while (pos < uri.len && uri.buf[pos] != '/') {
        if (!isdigit((unsigned char)uri.buf[pos]) || numLen >= sizeof(numBuf) - 1) {
            return 0;
        }
        numBuf[numLen++] = uri.buf[pos++];
    }
    if (numLen == 0) {
        return 0;
    }
    numBuf[numLen] = '\0';

    if (pos + mLen >= uri.len || memcmp(uri.buf + pos, middle, mLen) != 0) {
        return 0;
    }
    pos += mLen;

    size_t bLen = uri.len - pos;
    if (bLen == 0 || bLen >= batchOutSize) {
        return 0;
    }
    for (size_t i = 0; i < bLen; i++) {
        if (uri.buf[pos + i] == '/') {
            return 0;
        }
        batchOut[i] = uri.buf[pos + i];
    }
    batchOut[bLen] = '\0';

    long val = strtol(numBuf, NULL, 10);
    if (val <= 0) {
        return 0;
    }
    *idOut = (int)val;
    return 1;
}

/* Extracts a query parameter value from hm->query into out; returns 1 if found */
static int getQueryParam(struct mg_str query, const char *key,
                         char *out, size_t outSize) {
    if (query.len == 0 || key == NULL || out == NULL || outSize == 0) {
        return 0;
    }
    size_t keyLen = strlen(key);
    size_t i = 0;

    while (i < query.len) {
        size_t amp = i;
        while (amp < query.len && query.buf[amp] != '&') {
            amp++;
        }
        size_t eq = i;
        while (eq < amp && query.buf[eq] != '=') {
            eq++;
        }
        if (eq < amp && (eq - i) == keyLen &&
            memcmp(query.buf + i, key, keyLen) == 0) {
            size_t valStart = eq + 1;
            size_t valLen = amp - valStart;
            if (valLen >= outSize) {
                valLen = outSize - 1;
            }
            memcpy(out, query.buf + valStart, valLen);
            out[valLen] = '\0';
            return 1;
        }
        i = amp + 1;
    }
    return 0;
}

/* Resolves referenceDate from optional ?date=YYYY-MM-DD query param or today's date */
static void resolveReferenceDate(struct mg_str query, char refDate[DATE_STR_LEN]) {
    char qDate[DATE_STR_LEN];
    if (getQueryParam(query, "date", qDate, sizeof(qDate)) && isValidDate(qDate)) {
        strcpy(refDate, qDate);
    } else if (getTodayDate(refDate, DATE_STR_LEN) != 0) {
        strcpy(refDate, "2026-12-04");
    }
}

/* Parses an HTTP request body into a cJSON tree (caller must call cJSON_Delete) */
static cJSON *parseJsonBody(struct mg_str body) {
    if (body.len == 0 || body.buf == NULL) {
        return NULL;
    }
    char *raw = (char *)malloc(body.len + 1);
    if (raw == NULL) {
        return NULL;
    }
    memcpy(raw, body.buf, body.len);
    raw[body.len] = '\0';

    cJSON *json = cJSON_Parse(raw);
    free(raw);
    return json;
}

/* Serializes jsonObj, sends HTTP response with CORS headers, and frees jsonObj */
static void sendJson(struct mg_connection *c, int statusCode, cJSON *jsonObj) {
    char *payload = cJSON_PrintUnformatted(jsonObj);
    mg_http_reply(c, statusCode,
                  CORS_HEADERS "Content-Type: application/json\r\n",
                  "%s", payload != NULL ? payload : "{}");
    free(payload);
    cJSON_Delete(jsonObj);
}

/* Sends a standardized JSON error payload */
static void sendJsonError(struct mg_connection *c, int statusCode, const char *msg) {
    cJSON *err = cJSON_CreateObject();
    cJSON_AddStringToObject(err, "error", msg);
    sendJson(c, statusCode, err);
}

/* Serializes a single Medicine and all its Batch nodes into a cJSON object */
static cJSON *medicineToJson(const Medicine *med, const char *refDate) {
    cJSON *obj = cJSON_CreateObject();
    int totalStock = getTotalStock(med);
    int validStock = getAvailableNonExpiredStock(med, refDate);
    int lowStock = isMedicineLowStock(med, refDate);
    int reorderQty = calculateReorderQuantity(med, refDate);
    const char *earliestExp = getEarliestExpiryDate(med);

    cJSON_AddNumberToObject(obj, "medicineId", med->medicineId);
    cJSON_AddStringToObject(obj, "name", med->name);
    cJSON_AddNumberToObject(obj, "minStock", med->minStock);
    cJSON_AddNumberToObject(obj, "unitPrice", med->unitPrice);
    cJSON_AddNumberToObject(obj, "totalStock", totalStock);
    cJSON_AddNumberToObject(obj, "validStock", validStock);
    cJSON_AddNumberToObject(obj, "totalIssued", med->totalIssued);
    cJSON_AddBoolToObject(obj, "isLowStock", lowStock);
    cJSON_AddNumberToObject(obj, "reorderQuantity", reorderQty);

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

/* GET /api/medicines[?sort=name|stock|expiry|id][&search=...][&date=YYYY-MM-DD] */
static void handleGetMedicines(struct mg_connection *c, struct mg_http_message *hm,
                               ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    char sortParam[32];
    if (getQueryParam(hm->query, "sort", sortParam, sizeof(sortParam))) {
        if (strcmp(sortParam, "name") == 0) {
            sortMedicineList(&ctx->inventory, SORT_BY_NAME);
        } else if (strcmp(sortParam, "stock") == 0) {
            sortMedicineList(&ctx->inventory, SORT_BY_STOCK_ASC);
        } else if (strcmp(sortParam, "expiry") == 0) {
            sortMedicineList(&ctx->inventory, SORT_BY_EARLIEST_EXPIRY);
        } else if (strcmp(sortParam, "id") == 0) {
            sortMedicineList(&ctx->inventory, SORT_BY_ID);
        }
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
            if (!containsIgnoreCase(med->name, searchParam) &&
                strcmp(idBuf, searchParam) != 0) {
                include = 0;
            }
        }
        if (include) {
            cJSON_AddItemToArray(arr, medicineToJson(med, refDate));
        }
        curr = curr->next;
    }

    sendJson(c, 200, arr);
}

/* GET /api/medicines/{id} -> O(1) Hash Table lookup */
static void handleGetMedicineById(struct mg_connection *c, struct mg_http_message *hm,
                                  ServerContext *ctx, int medicineId) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    sendJson(c, 200, medicineToJson(med, refDate));
}

/* POST /api/medicines -> Creates a new medicine (with optional initial batches) */
static void handleCreateMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                 ServerContext *ctx) {
    cJSON *body = parseJsonBody(hm->body);
    if (body == NULL) {
        sendJsonError(c, 400, "Invalid JSON payload");
        return;
    }

    cJSON *idItem = cJSON_GetObjectItemCaseSensitive(body, "medicineId");
    cJSON *nameItem = cJSON_GetObjectItemCaseSensitive(body, "name");
    cJSON *minStockItem = cJSON_GetObjectItemCaseSensitive(body, "minStock");
    cJSON *priceItem = cJSON_GetObjectItemCaseSensitive(body, "unitPrice");

    if (!cJSON_IsNumber(idItem) || !cJSON_IsString(nameItem) ||
        !cJSON_IsNumber(minStockItem) || !cJSON_IsNumber(priceItem)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Required fields: medicineId, name, minStock, unitPrice");
        return;
    }

    int medicineId = idItem->valueint;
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

    /* Optional initial batches array in request body */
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
                sendJsonError(c, 400, "Invalid batch entry in batches array (use YYYY-MM-DD)");
                return;
            }
        }
        sortBatchesByExpiry(med);
    }

    insertMedicine(&ctx->inventory, med);
    hashInsert(&ctx->indexTable, med);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    cJSON *resp = medicineToJson(med, refDate);

    cJSON_Delete(body);
    sendJson(c, 201, resp);
}

/* PUT /api/medicines/{id} -> Updates name, minStock, and/or unitPrice */
static void handleUpdateMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                 ServerContext *ctx, int medicineId) {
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

    if (nameItem == NULL && minStockItem == NULL && priceItem == NULL) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Provide at least one field to update: name, minStock, unitPrice");
        return;
    }

    if (nameItem != NULL && (!cJSON_IsString(nameItem) || nameItem->valuestring[0] == '\0')) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Field 'name' must be a non-empty string");
        return;
    }
    if (minStockItem != NULL && (!cJSON_IsNumber(minStockItem) || minStockItem->valueint < 0)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Field 'minStock' must be a non-negative integer");
        return;
    }
    if (priceItem != NULL && (!cJSON_IsNumber(priceItem) || priceItem->valuedouble < 0.0)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Field 'unitPrice' must be a non-negative number");
        return;
    }

    if (nameItem != NULL) {
        snprintf(med->name, MAX_NAME_LEN, "%s", nameItem->valuestring);
    }
    if (minStockItem != NULL) {
        med->minStock = minStockItem->valueint;
    }
    if (priceItem != NULL) {
        med->unitPrice = priceItem->valuedouble;
    }

    cJSON_Delete(body);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    sendJson(c, 200, medicineToJson(med, refDate));
}

/* POST /api/medicines/{id}/batches -> Adds a batch and sorts by expiry */
static void handleAddBatch(struct mg_connection *c, struct mg_http_message *hm,
                           ServerContext *ctx, int medicineId) {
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

    if (!cJSON_IsString(bNo) || !cJSON_IsNumber(bQty) || !cJSON_IsString(bExp)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Required fields: batchNo, quantity, expiryDate (YYYY-MM-DD)");
        return;
    }

    if (!isValidDate(bExp->valuestring)) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Invalid expiryDate format (use YYYY-MM-DD)");
        return;
    }

    int res = addBatchToMedicine(med, bNo->valuestring, bQty->valueint, bExp->valuestring);
    cJSON_Delete(body);

    if (res != 0) {
        sendJsonError(c, 400, "Invalid batch details or expiryDate format (use YYYY-MM-DD)");
        return;
    }

    sortBatchesByExpiry(med);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);
    sendJson(c, 201, medicineToJson(med, refDate));
}

/* DELETE /api/medicines/{id}/batches/{batchNo} -> Removes a specific (e.g., expired) batch */
static void handleDeleteBatch(struct mg_connection *c, struct mg_http_message *hm,
                              ServerContext *ctx, int medicineId, const char *batchNo) {
    Medicine *med = hashSearch(&ctx->indexTable, medicineId);
    if (med == NULL) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    if (removeBatchFromMedicine(med, batchNo) != 0) {
        sendJsonError(c, 404, "Batch not found");
        return;
    }

    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    cJSON *resp = cJSON_CreateObject();
    cJSON_AddStringToObject(resp, "message", "Batch deleted successfully");
    cJSON_AddNumberToObject(resp, "medicineId", medicineId);
    cJSON_AddStringToObject(resp, "batchNo", batchNo);
    cJSON_AddItemToObject(resp, "medicine", medicineToJson(med, refDate));
    sendJson(c, 200, resp);
}

/* POST /api/medicines/{id}/dispense -> Dispenses stock using FEFO */
static void handleDispenseMedicine(struct mg_connection *c, struct mg_http_message *hm,
                                   ServerContext *ctx, int medicineId) {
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

    cJSON *qtyItem = cJSON_GetObjectItemCaseSensitive(body, "quantity");
    if (!cJSON_IsNumber(qtyItem) || qtyItem->valueint <= 0) {
        cJSON_Delete(body);
        sendJsonError(c, 400, "Positive integer 'quantity' is required");
        return;
    }

    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    cJSON *dateItem = cJSON_GetObjectItemCaseSensitive(body, "referenceDate");
    if (cJSON_IsString(dateItem) && isValidDate(dateItem->valuestring)) {
        strcpy(refDate, dateItem->valuestring);
    }

    int reqQty = qtyItem->valueint;
    cJSON_Delete(body);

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

    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    cJSON *resp = cJSON_CreateObject();
    cJSON_AddStringToObject(resp, "message", "Dispensed successfully via FEFO");
    cJSON_AddNumberToObject(resp, "medicineId", med->medicineId);
    cJSON_AddNumberToObject(resp, "dispensedQuantity", dispensed);
    cJSON_AddItemToObject(resp, "medicine", medicineToJson(med, refDate));
    sendJson(c, 200, resp);
}

/* DELETE /api/medicines/{id} -> Deletes medicine from Hash Table, Linked List, and disk */
static void handleDeleteMedicine(struct mg_connection *c, ServerContext *ctx, int medicineId) {
    if (hashDelete(&ctx->indexTable, medicineId) != HT_OK) {
        sendJsonError(c, 404, "Medicine not found");
        return;
    }

    deleteMedicineFromList(&ctx->inventory, medicineId);
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);

    cJSON *resp = cJSON_CreateObject();
    cJSON_AddStringToObject(resp, "message", "Medicine deleted successfully");
    cJSON_AddNumberToObject(resp, "medicineId", medicineId);
    sendJson(c, 200, resp);
}

/* GET /api/alerts -> Low-stock reorder suggestions, expired batches, and expiring-soon batches */
static void handleGetAlerts(struct mg_connection *c, struct mg_http_message *hm,
                            const ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "referenceDate", refDate);

    cJSON *lowArr = cJSON_CreateArray();
    cJSON *expArr = cJSON_CreateArray();
    cJSON *soonArr = cJSON_CreateArray();

    const MedicineNode *medNode = ctx->inventory.head;
    while (medNode != NULL) {
        const Medicine *med = medNode->data;

        if (isMedicineLowStock(med, refDate)) {
            cJSON *item = cJSON_CreateObject();
            cJSON_AddNumberToObject(item, "medicineId", med->medicineId);
            cJSON_AddStringToObject(item, "name", med->name);
            cJSON_AddNumberToObject(item, "validStock",
                                    getAvailableNonExpiredStock(med, refDate));
            cJSON_AddNumberToObject(item, "minStock", med->minStock);
            cJSON_AddNumberToObject(item, "totalIssued", med->totalIssued);
            cJSON_AddNumberToObject(item, "reorderQuantity",
                                    calculateReorderQuantity(med, refDate));
            cJSON_AddItemToArray(lowArr, item);
        }

        const Batch *b = med->batchHead;
        while (b != NULL) {
            ExpiryStatus st = getExpiryStatus(b->expiryDate, refDate);
            if (st == EXPIRY_EXPIRED || st == EXPIRY_SOON) {
                long days = 0;
                daysUntilExpiry(b->expiryDate, refDate, &days);

                cJSON *bItem = cJSON_CreateObject();
                cJSON_AddNumberToObject(bItem, "medicineId", med->medicineId);
                cJSON_AddStringToObject(bItem, "name", med->name);
                cJSON_AddStringToObject(bItem, "batchNo", b->batchNo);
                cJSON_AddNumberToObject(bItem, "quantity", b->quantity);
                cJSON_AddStringToObject(bItem, "expiryDate", b->expiryDate);
                cJSON_AddNumberToObject(bItem, "daysUntilExpiry", (double)days);

                if (st == EXPIRY_EXPIRED) {
                    cJSON_AddItemToArray(expArr, bItem);
                } else {
                    cJSON_AddItemToArray(soonArr, bItem);
                }
            }
            b = b->next;
        }

        medNode = medNode->next;
    }

    cJSON_AddItemToObject(root, "lowStock", lowArr);
    cJSON_AddItemToObject(root, "expiredBatches", expArr);
    cJSON_AddItemToObject(root, "expiringSoonBatches", soonArr);

    sendJson(c, 200, root);
}

/* GET /api/reports/summary -> Aggregated inventory metrics + top fast-moving medicines */
static void handleGetSummary(struct mg_connection *c, struct mg_http_message *hm,
                             const ServerContext *ctx) {
    char refDate[DATE_STR_LEN];
    resolveReferenceDate(hm->query, refDate);

    InventorySummary s;
    if (generateInventorySummary(&ctx->inventory, refDate, &s) != 0) {
        sendJsonError(c, 500, "Failed to generate inventory summary");
        return;
    }

    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "referenceDate", refDate);
    cJSON_AddNumberToObject(root, "totalMedicines", s.totalMedicines);
    cJSON_AddNumberToObject(root, "totalBatches", s.totalBatches);
    cJSON_AddNumberToObject(root, "totalStockQuantity", s.totalStockQuantity);
    cJSON_AddNumberToObject(root, "validStockQuantity", s.validStockQuantity);
    cJSON_AddNumberToObject(root, "totalUnitsIssued", s.totalUnitsIssued);
    cJSON_AddNumberToObject(root, "lowStockCount", s.lowStockCount);
    cJSON_AddNumberToObject(root, "expiredBatchCount", s.expiredBatchCount);
    cJSON_AddNumberToObject(root, "expiringSoonBatchCount", s.expiringSoonBatchCount);
    cJSON_AddNumberToObject(root, "totalStockValue", s.totalStockValue);

    /* Build fast-moving medicines ranking (top 5 by totalIssued descending) */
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
            int limit = (n < 5) ? n : 5;
            for (int i = 0; i < limit; i++) {
                if (arr[i]->totalIssued > 0) {
                    cJSON *fItem = cJSON_CreateObject();
                    cJSON_AddNumberToObject(fItem, "medicineId", arr[i]->medicineId);
                    cJSON_AddStringToObject(fItem, "name", arr[i]->name);
                    cJSON_AddNumberToObject(fItem, "totalIssued", arr[i]->totalIssued);
                    cJSON_AddNumberToObject(fItem, "remainingStock", getTotalStock(arr[i]));
                    cJSON_AddItemToArray(fastArr, fItem);
                }
            }
            free(arr);
        }
    }
    cJSON_AddItemToObject(root, "fastMoving", fastArr);

    sendJson(c, 200, root);
}

/* Central Mongoose HTTP event router */
static void httpEventHandler(struct mg_connection *c, int ev, void *evData) {
    if (ev != MG_EV_HTTP_MSG) {
        return;
    }

    struct mg_http_message *hm = (struct mg_http_message *)evData;
    ServerContext *ctx = (ServerContext *)c->fn_data;
    int medId = 0;
    char batchNo[MAX_BATCH_NO_LEN];

    /* Handle CORS preflight requests from browser frontends */
    if (strEquals(hm->method, "OPTIONS")) {
        mg_http_reply(c, 204, CORS_HEADERS, "");
        return;
    }

    /* Health check endpoint */
    if (strEquals(hm->method, "GET") && strEquals(hm->uri, "/api/health")) {
        char refDate[DATE_STR_LEN];
        if (getTodayDate(refDate, DATE_STR_LEN) != 0) {
            strcpy(refDate, "2026-12-04");
        }
        cJSON *ok = cJSON_CreateObject();
        cJSON_AddStringToObject(ok, "status", "ok");
        cJSON_AddStringToObject(ok, "service", "MediTrack Pure C11 Backend");
        cJSON_AddStringToObject(ok, "referenceDate", refDate);
        sendJson(c, 200, ok);
        return;
    }

    /* Collection routes: /api/medicines */
    if (strEquals(hm->uri, "/api/medicines")) {
        if (strEquals(hm->method, "GET")) {
            handleGetMedicines(c, hm, ctx);
        } else if (strEquals(hm->method, "POST")) {
            handleCreateMedicine(c, hm, ctx);
        } else {
            sendJsonError(c, 405, "Method not allowed");
        }
        return;
    }

    /* Batch restock route: /api/medicines/{id}/batches */
    if (extractIdFromUri(hm->uri, "/api/medicines/", "/batches", &medId)) {
        if (strEquals(hm->method, "POST")) {
            handleAddBatch(c, hm, ctx, medId);
        } else {
            sendJsonError(c, 405, "Method not allowed");
        }
        return;
    }

    /* Single batch route: /api/medicines/{id}/batches/{batchNo} */
    if (extractIdAndBatchFromUri(hm->uri, &medId, batchNo, sizeof(batchNo))) {
        if (strEquals(hm->method, "DELETE")) {
            handleDeleteBatch(c, hm, ctx, medId, batchNo);
        } else {
            sendJsonError(c, 405, "Method not allowed");
        }
        return;
    }

    /* FEFO dispense route: /api/medicines/{id}/dispense */
    if (extractIdFromUri(hm->uri, "/api/medicines/", "/dispense", &medId)) {
        if (strEquals(hm->method, "POST")) {
            handleDispenseMedicine(c, hm, ctx, medId);
        } else {
            sendJsonError(c, 405, "Method not allowed");
        }
        return;
    }

    /* Single medicine route: /api/medicines/{id} */
    if (extractIdFromUri(hm->uri, "/api/medicines/", "", &medId)) {
        if (strEquals(hm->method, "GET")) {
            handleGetMedicineById(c, hm, ctx, medId);
        } else if (strEquals(hm->method, "PUT")) {
            handleUpdateMedicine(c, hm, ctx, medId);
        } else if (strEquals(hm->method, "DELETE")) {
            handleDeleteMedicine(c, ctx, medId);
        } else {
            sendJsonError(c, 405, "Method not allowed");
        }
        return;
    }

    /* Alerts & reorder suggestions routes */
    if (strEquals(hm->method, "GET") &&
        (strEquals(hm->uri, "/api/alerts") ||
         strEquals(hm->uri, "/api/reports/alerts"))) {
        handleGetAlerts(c, hm, ctx);
        return;
    }

    /* Inventory summary & fast-moving report routes */
    if (strEquals(hm->method, "GET") &&
        (strEquals(hm->uri, "/api/reports/summary") ||
         strEquals(hm->uri, "/api/summary"))) {
        handleGetSummary(c, hm, ctx);
        return;
    }

    /* Unknown /api/ route */
    if (strStartsWith(hm->uri, "/api/")) {
        sendJsonError(c, 404, "API endpoint not found");
        return;
    }

    /* Serve Dhanush's static frontend files from ./frontend for non-API browser requests */
    struct mg_http_serve_opts opts = {0};
    opts.root_dir = "frontend";
    mg_http_serve_dir(c, hm, &opts);
}

int initServerContext(ServerContext *ctx, const char *dataFilePath) {
    if (ctx == NULL) {
        return -1;
    }

    initMedicineList(&ctx->inventory);
    initHashTable(&ctx->indexTable);

    const char *path = (dataFilePath != NULL && dataFilePath[0] != '\0')
                           ? dataFilePath
                           : DEFAULT_INVENTORY_FILE;
    snprintf(ctx->dataFilePath, sizeof(ctx->dataFilePath), "%s", path);

    int loadRes = loadInventoryFromFile(ctx->dataFilePath,
                                        &ctx->inventory, &ctx->indexTable);
    if (loadRes == STORAGE_ERR_FILE_OPEN) {
        /* First run when data/inventory.txt does not exist yet: seed starter data */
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

    return 0;
}

void destroyServerContext(ServerContext *ctx) {
    if (ctx == NULL) {
        return;
    }
    saveInventoryToFile(ctx->dataFilePath, &ctx->inventory);
    freeHashTable(&ctx->indexTable);
    freeMedicineList(&ctx->inventory);
}

int startHttpServer(ServerContext *ctx, const char *listenUrl,
                    volatile sig_atomic_t *keepRunning) {
    if (ctx == NULL || keepRunning == NULL) {
        return -1;
    }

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

    printf("[Server] MediTrack REST API listening on http://localhost:8080\n");
    printf("[Server] Press Ctrl + C to save and stop the server.\n\n");
    fflush(stdout);

    while (*keepRunning) {
        mg_mgr_poll(&mgr, 100);
    }

    printf("\n[Server] Shutting down gracefully...\n");
    mg_mgr_free(&mgr);
    return 0;
}