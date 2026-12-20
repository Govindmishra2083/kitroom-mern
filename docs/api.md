# Kitroom HTTP API

All routes below use the `/api` prefix. The React client sends same-origin cookies. For writes, include `X-Kitroom: 1` and `Content-Type: application/json`. Send `{}` when a write has no fields.

| Method and path | Input | Successful response |
| --- | --- | --- |
| POST `/auth/register` | name, email, password | 201 profile and session cookie |
| POST `/auth/login` | email, password | 200 profile and session cookie |
| GET `/auth/me` | Session cookie | 200 profile |
| POST `/auth/logout` | Empty object | 204 and cleared cookie |
| GET `/assets` | Session cookie | 200 array of the manager's equipment |
| POST `/assets` | name, tag, category, location | 201 equipment |
| GET `/assets/:id` | Equipment ID | 200 equipment |
| PUT `/assets/:id` | All four editable fields and revision | 200 updated equipment |
| DELETE `/assets/:id` | revision | 204 if available |
| POST `/assets/:id/loans` | borrower, dueDate, optional note, revision | 200 equipment including loan |
| POST `/assets/:id/loans/:loanId/return` | Empty object | 200 equipment with current loan and history |

## Walk through a loan

Create an item via `POST /api/assets`.

```json
{ "name": "Pocket camera", "tag": "CM-01", "category": "Camera", "location": "Shelf A" }
```

Use the returned `id` and `revision` when opening the loan. Choose today or a later day in India time. For example, a checkout request for a newly registered item could contain the following body.

```json
{ "borrower": "Lee", "dueDate": "2030-12-20", "note": "Includes charger", "revision": 0 }
```

The updated item contains `loan.loanId`, a UUID v4. Send that ID in the return URL with an empty JSON object `{}`. The API rejects extra fields before writing. The server copies the stored loan, records the return time and clears the active slot in one MongoDB operation. The response includes the new revision. Always read the latest revision before sending another edit.

If the response goes missing, retry the same return URL. While the loan ID is in the 25 most recent returns, a retry returns the current item with status 200 and leaves any newer loan open. An older ID that has dropped out of history produces a 409. A malformed ID produces a 400.

## Errors

A failed request returns an object such as `{"error":{"message":"This asset tag is already in use.","fields":{"tag":"Choose a different tag."}}}`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid ID, malformed JSON, unknown field or invalid form value |
| 401 | Invalid credentials or missing or expired session |
| 403 | Missing request header on a write |
| 404 | Unknown route, missing equipment or an item owned by another account |
| 409 | Duplicate email or tag, stale revision, active loan conflict or unknown return ID |
| 413 | Request larger than 12 KB |
| 500 | Unexpected error. Refresh before retrying a write. |
