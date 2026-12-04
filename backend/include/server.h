#ifndef SERVER_H
#define SERVER_H

#include <signal.h>
#include "linkedlist.h"
#include "hashtable.h"

#define DEFAULT_SERVER_URL "http://0.0.0.0:8080"

/* Shared application state passed into every HTTP request handler */
typedef struct ServerContext {
    MedicineList inventory;
    HashTable indexTable;
    char dataFilePath[256];
} ServerContext;

/* Initializes ServerContext and loads saved inventory from disk (if available) */
int initServerContext(ServerContext *ctx, const char *dataFilePath);

/* Frees all in-memory data structures held by ServerContext */
void destroyServerContext(ServerContext *ctx);

/* Starts the blocking Mongoose HTTP event loop until keepRunning becomes 0 */
int startHttpServer(ServerContext *ctx, const char *listenUrl,
                    volatile sig_atomic_t *keepRunning);

#endif