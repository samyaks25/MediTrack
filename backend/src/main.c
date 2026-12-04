#include <signal.h>
#include <stdio.h>
#include "server.h"
#include "storage.h"

static volatile sig_atomic_t s_keepRunning = 1;

static void handleShutdownSignal(int sig) {
    (void)sig;
    s_keepRunning = 0;
}

int main(void) {
    printf("==========================================\n");
    printf("   MEDITRACK - PURE C11 BACKEND SERVER\n");
    printf("==========================================\n");

    signal(SIGINT, handleShutdownSignal);
    signal(SIGTERM, handleShutdownSignal);

    ServerContext ctx;
    if (initServerContext(&ctx, DEFAULT_INVENTORY_FILE) != 0) {
        fprintf(stderr, "Failed to initialize server context.\n");
        return 1;
    }

    int status = startHttpServer(&ctx, DEFAULT_SERVER_URL, &s_keepRunning);

    destroyServerContext(&ctx);
    printf("[Server] Inventory saved and memory freed cleanly.\n");

    return (status == 0) ? 0 : 1;
}