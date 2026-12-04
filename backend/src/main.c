#include <signal.h>
#include <stdio.h>
#include "server.h"
#include "storage.h"

static volatile sig_atomic_t gKeepRunning = 1;

static void handleSignal(int sig) {
    (void)sig;
    gKeepRunning = 0;
}

int main(void) {
    signal(SIGINT, handleSignal);
    signal(SIGTERM, handleSignal);

    ServerContext ctx;
    if (initServerContext(&ctx, DEFAULT_INVENTORY_FILE) != 0) {
        fprintf(stderr, "Failed to initialize MediTrack server context.\n");
        return 1;
    }

    int res = startHttpServer(&ctx, DEFAULT_SERVER_URL, &gKeepRunning);
    destroyServerContext(&ctx);

    return (res == 0) ? 0 : 1;
}
