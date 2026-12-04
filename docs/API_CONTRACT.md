# MediTrack API Contract

## Base URL
- Development (Mock): Frontend handles mock data internally
- Production: `http://localhost:8080/api` (configurable via `window.API_BASE_URL`)

## Data Format

### Medicine Object
```json
{
  "id": 101,
  "name": "Paracetamol",
  "batchNo": "B1001",
  "quantity": 100,
  "minStock": 20,
  "expiryDate": "2027-06-15",
  "price": 25.50
}
```

Field descriptions:
- `id` (integer): Unique medicine identifier
- `name` (string): Medicine name, max 100 chars
- `batchNo` (string): Batch number, max 50 chars
- `quantity` (integer): Current stock quantity (>= 0)
- `minStock` (integer): Minimum stock threshold (>= 0)
- `expiryDate` (string): ISO date format YYYY-MM-DD
- `price` (number): Unit price in INR (>= 0)

## Endpoints

### GET /api/medicines
Returns array of all medicine objects.

Response: `200 OK` with `Medicine[]`

### GET /api/medicines/:id
Returns single medicine by ID.

Response: `200 OK` with `Medicine` or `404 Not Found`

### POST /api/medicines
Creates new medicine record.

Request body: `Medicine` (without id)
Response: `201 Created` with created `Medicine` (with assigned id)

### PUT /api/medicines/:id
Updates existing medicine record.

Request body: Partial `Medicine` (fields to update)
Response: `200 OK` with updated `Medicine` or `404 Not Found`

### DELETE /api/medicines/:id
Deletes medicine record.

Response: `200 OK` with `{ "success": true }` or `404 Not Found`

### GET /api/alerts
Returns dashboard alert counts.

Response: `200 OK` with:
```json
{
  "lowStock": 5,
  "criticalStock": 2,
  "expired": 3,
  "nearExpiry": 8
}
```

### GET /api/reports
Returns comprehensive report data.

Response: `200 OK` with:
```json
{
  "totalBatches": 50,
  "totalStock": 1250,
  "totalValue": 45750.00,
  "lowStockCount": 5,
  "expiredCount": 3,
  "nearExpiryCount": 8,
  "lowStockItems": [],
  "expiredItems": [],
  "nearExpiryItems": []
}
```

### POST /api/issue
Issues medicine (reduces stock).

Request body:
```json
{
  "id": 101,
  "quantity": 10
}
```

Response: `200 OK` with updated `Medicine` or `400 Bad Request` if insufficient stock

## Error Format
```json
{
  "message": "Human readable error message"
}
```

## Frontend Integration Notes
- All endpoints return JSON
- Frontend uses `fetch()` with `Content-Type: application/json`
- Mock mode activated when `window.API_BASE_URL` is not set
- Set `window.API_BASE_URL = 'http://your-backend-url/api'` before loading to connect to real backend