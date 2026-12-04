$ErrorActionPreference = "Stop"

Write-Host "Compiling MediTrack Pure C11 Backend..." -ForegroundColor Cyan

gcc -std=c11 -Ibackend/include `
    backend/src/main.c `
    backend/src/medicine.c `
    backend/src/linkedlist.c `
    backend/src/hashtable.c `
    backend/src/expiry.c `
    backend/src/sorting.c `
    backend/src/reports.c `
    backend/src/storage.c `
    backend/src/server.c `
    backend/src/cJSON.c `
    backend/src/mongoose.c `
    -lws2_32 -o backend/meditrack.exe

Write-Host "Build succeeded. Starting server on http://localhost:8080..." -ForegroundColor Green
& .\backend\meditrack.exe