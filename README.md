# Kitroom

[![Kitroom checks](https://github.com/Govindmishra2083/kitroom-mern/actions/workflows/ci.yml/badge.svg)](https://github.com/Govindmishra2083/kitroom-mern/actions/workflows/ci.yml)

Kitroom is an equipment lending desk for a student media club. When two students ask for the same camera, the desk needs to show who has it, when it is due and where it goes on return. Kitroom uses React, Express, Node.js and MongoDB to keep those records together. Each manager has a private inventory.

**[Launch the interactive demo](https://govindmishra2083.github.io/kitroom-mern/)** · [Run locally](#run-locally) · [API guide](docs/api.md) · [Tests](#verification) · [Code0 log](docs/code0.md)

![Kitroom inventory showing eight items, four available, three on time and one overdue](docs/screenshots/inventory.png)

## Try it in one minute

Open the [live demo](https://govindmishra2083.github.io/kitroom-mern/). It uses the same React desk with eight sample items and an in-memory data source. Changes stay in your tab and reset on reload. Use the full app below to test accounts and MongoDB persistence.

1. Find **KR-001**. Select **Check out**, enter a borrower, pick a date and confirm.
2. Open **Loans** and search for the borrower. Select **Return** and confirm.
3. Open **History** to see the borrower and return date.
4. Go back to **Inventory**. Select **Overdue** to see a late tripod, or open an item's name to edit its details.

For an offline copy, open [Kitroom-demo.html](Kitroom-demo.html) on GitHub, choose **Download raw file** and open the saved file in a browser.

<details>
<summary>See checkout and active loans on a phone</summary>

<p>
  <img src="docs/screenshots/checkout.png" width="310" alt="Checkout form for a mirrorless camera with borrower, due date and accessories">
  <img src="docs/screenshots/loans.png" width="310" alt="Mobile list of four active loans with an overdue tripod first">
</p>

</details>

## What the full app does

- Create an account, sign in again and sign out. New managers start with empty shelves.
- Register equipment with a name, tag, category and storage location. Edit details or delete an available item after confirmation.
- Search by name, tag, storage location or current borrower. Filter by category and availability. Sort by tag, name or due date and switch between grid and list views.
- Check out to a named borrower with a due date and optional note. Review current loans in due-date order. Check a specific loan back in and inspect recent returns.
- Reject duplicate asset tags, invalid dates, stale edits and attempts to delete equipment on loan. Failed submissions retain the form values.

## Run locally

Use **Node.js 22.13+ on the 22.x line or Node.js 24** with npm. Run commands from the directory containing `package.json`. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

### Temporary desk

```sh
npm ci
npm run dev:temp
```

Open [127.0.0.1:4173](http://127.0.0.1:4173), select **Create account**, then add equipment. The temporary mode starts a local MongoDB process and discards the data on exit. The first run needs access to the MongoDB binary download unless it is already cached.

### Persistent desk

Use an existing local MongoDB 7 instance or start the included Docker Compose service. Skip the Compose command if MongoDB already listens on port 27017.

```sh
npm ci
docker compose up -d
npm run dev
```

The same URL serves React and the API. Press Ctrl+C to stop the app. Run `docker compose down` to stop the optional service. Its named volume keeps the data.

No environment file is required. To override the defaults, copy [.env.example](.env.example) to `.env`. The default database is `mongodb://127.0.0.1:27017/kitroom`. Set `PORT` to change the app port. Use `SECURE_COOKIE=true` only with HTTPS.

To run the optimized build with persistent MongoDB, stop the dev server and run `npm run build` followed by `npm start`.

## How it works

| Layer | Responsibility |
| --- | --- |
| [React and Vite](client/Desk.jsx) | The desk coordinates reads, search and dialogs. [Equipment forms](client/Equipment.jsx) display validation errors and submit one action at a time. |
| [Shared JavaScript](shared/validation.js) | Zod checks fields on both sides. [Calendar helpers](shared/desk.js) define the club day and loan status. |
| [Node.js and Express](server/app.js) | Same-origin JSON routes. [Authentication](server/auth.js) hashes passwords with bcrypt and resolves an HttpOnly session cookie. |
| [MongoDB and Mongoose](server/models.js) | Managers, expiring sessions and equipment. Each item embeds its active loan and up to 25 recent returns. A unique index covers manager and normalized tag. |

### What happens when two people want the same camera?

[Checkout](server/assets.js) matches the manager, item, current revision and an empty loan slot in a single MongoDB update. Suppose two tabs show revision 0. The first checkout sets the loan and advances the revision to 1. The second gets a 409 and reloads the inventory. Even if the camera is returned before the second request arrives, the revision has moved on.

Returns use a separate loan ID. A retry for an earlier borrower cannot close a newer loan. Keeping the active loan and recent returns together lets MongoDB archive and clear the loan in a single write. The trade-off is a limit of 25 returns per item. The [API guide](docs/api.md) covers payloads, retries and status codes.

## Verification

```sh
npm test
npm run lint
npm run build
npm run build:demo
npm run check:demo
```

- `npm run test:api` runs 16 Node and Supertest integration tests against a temporary MongoDB instance. The tests ignore `MONGO_URI`.
- `npm run test:ui` runs 16 Vitest tests covering React workflows, dates, filtering and validation. These use React Testing Library and jsdom.
- `npm run build:demo` regenerates the standalone HTML with fonts and scripts inline. `npm run check:demo` exercises its checkout and return workflow in jsdom.

If the MongoDB download or child process is blocked, start the included local Compose service and point the tests at its port. In PowerShell run `$env:KITROOM_TEST_PORT = '27017'` followed by `npm test`. On macOS or Linux use `KITROOM_TEST_PORT=27017 npm test`. This option connects only to loopback and creates a random `kitroom_test_…` database. The suite removes that database on completion.

The [GitHub Actions workflow](.github/workflows/ci.yml) runs the checks with MongoDB 7 and repeats the UI tests under both UTC and Pacific/Auckland.

To reproduce a conflict manually, sign in to the full app, add a camera and open the inventory in two tabs. Open **Check out** in both, enter different borrowers and submit in sequence. The second tab should show the first borrower's name and disable the stale checkout. Return the camera and check **History** for a single entry.

## AI development experience

A pre-implementation review in the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) using Claude informed five decisions. Codex implemented the application and ran independent checks against the resulting code. The [development log](docs/code0.md) records what changed from the proposals and how to reproduce the checks.

| Code0 contribution | Independent verification | Outcome |
| --- | --- | --- |
| Identified a race between checking and writing a loan | Sent 50 pairs of competing requests and inspected the stored borrower | Exactly one checkout succeeded per pair |
| Suggested binding returns to a loan ID | Replayed a return after a new checkout and submitted two returns together | The new loan stayed open and each return appeared once |
| Recommended owner filters and indexed tags | Tried every item operation as a second manager and raced two equivalent tags | Private records stayed unchanged and duplicate tags conflicted |
| Flagged midnight and time zone errors | Checked the millisecond around India midnight and ran the UI suite in two process time zones | A due-today loan becomes overdue the next club day |
| Proposed delayed-read and failed-form tests | Delayed a response, double-clicked checkout and simulated HTTP 500 and 409 responses | The latest read won, the draft survived failure and a conflict refreshed the item |

## Limits

- Designed for a small inventory. The browser loads the manager's records together. Use the refresh button to pick up changes from another tab.
- Dates use India time. The display updates every 30 seconds and relies on the device clock. The server independently validates due dates. There are no automatic reminders.
- The 25 most recent returns per item remain available. Deleting an item removes its history. This is unsuitable for permanent audit records.
- Local evaluation only. The server binds to loopback. Password resets, login throttling, shared teams and recovery backups are outside this version. Use sample borrower names when demonstrating.
