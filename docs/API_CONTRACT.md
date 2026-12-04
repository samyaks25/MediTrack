# MediTrack — API Contract

Version: 1.0

Purpose: This document defines how the frontend and C backend communicate. Both developers must follow the same formats.

## 1. Technologies

Frontend: HTML, CSS, JavaScript

Backend: C programming

Communication: HTTP REST API

Data format: JSON

Server address: http://localhost:8080

## 2. Medicine Data Structure

A medicine can have multiple batches. Each batch has its own quantity and expiry date.

Example JSON:

```json
{
  "medicineId": 101,
  "name": "Paracetamol",
  "minStock": 20,
  "unitPrice": 25.50,
  "batches": [
    {
      "batchNo": "B1001",
      "quantity": 100,
      "expiryDate": "2027-06-15"
    },
    {
      "batchNo": "B1002",
      "quantity": 50,
      "expiryDate": "2027-09-20"
    }
  ]
}
```

Rules:
- medicineId must be unique.
- Each batch number must be unique.
- A medicine can contain multiple batches.
- Expiry dates must use YYYY-MM-DD format.
- Quantity cannot be negative.
- minStock represents the minimum total stock for that medicine.

## 3. API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/medicines | Get all medicines |
| GET | /api/medicines/101 | Get medicine by ID |
| POST | /api/medicines | Add a medicine |
| PUT | /api/medicines/101 | Update medicine details |
| DELETE | /api/medicines/101 | Delete medicine |
| POST | /api/medicines/101/batches | Add a batch |
| GET | /api/alerts | Get stock and expiry alerts |
| POST | /api/medicines/101/issue | Issue medicine using FEFO |
| GET | /api/reports/summary | Generate inventory summary |

The number 101 is an example medicine ID.

## 4. Add Medicine Request

Method: POST

Endpoint: /api/medicines

The frontend sends a medicine object containing its details and initial batch.

Expected response:

```json
{
  "success": true,
  "message": "Medicine added successfully"
}
```

## 5. Add Batch Request

Method: POST

Endpoint: /api/medicines/101/batches

Request:

```json
{
  "batchNo": "B1003",
  "quantity": 75,
  "expiryDate": "2027-12-15"
}
```

## 6. Stock and Expiry Alerts

Method: GET

Endpoint: /api/alerts

Response format:

```json
{
  "lowStock": [],
  "expiredBatches": [],
  "expiringSoon": []
}
```

## 7. FEFO Medicine Issue

Method: POST

Endpoint: /api/medicines/101/issue

Request:

```json
{
  "quantity": 25
}
```

The backend must issue stock from the earliest-expiring valid batch first.

## 8. Error Response

All errors should follow this format:

```json
{
  "success": false,
  "message": "Medicine not found"
}
```

## 9. DSA Responsibilities

Linked List:
Store medicine records and their batches.

Hash Table:
Search medicines quickly using medicineId.

Sorting:
Sort medicines or batches by expiry date and quantity.

FEFO:
Prioritize valid batches with the earliest expiry date.

File Handling:
Save and load inventory records permanently.

## 10. Important Coordination Rules

1. Both developers must follow this API contract.
2. JSON property names must remain exactly the same.
3. Dates must use YYYY-MM-DD.
4. All backend API responses must be JSON.
5. Changes to API endpoints or JSON formats must be communicated to both developers.
6. Frontend and backend must be tested together before final submission.
