# How Code0 shaped Kitroom

The project folder was empty when Claude reviewed the lending desk design in Code0. The extension could not save its review in its scratch directory, so the review was supplied through chat. It proposed risks and tests. All results below come from subsequent implementation and test runs by Codex. No source inspection or test execution is attributed to the original review.

## 1. Competing checkouts

**What helped.** Claude pointed out that two requests can both read an available item before either saves a loan. It suggested making availability part of the MongoDB write condition.

**Independent check.** In [the API suite](../tests/api.test.js), two borrowers compete for each of 50 newly created assets. The test checks the pair of response codes, reads the borrower directly from MongoDB and checks the history length.

**Outcome.** All 50 pairs produced one 200 and one 409. The stored borrower always matched the successful response. [The checkout route](../server/assets.js) also checks the item's revision, so a delayed request sent before an intervening checkout and return cannot reuse an old snapshot.

## 2. Delayed and repeated returns

**What helped.** A retry for loan A can arrive after loan B starts. The review suggested sending the loan ID and copying the loan stored on the server into a bounded history.

**Independent check.** Checked out A, returned A, checked out B and replayed A's return. Compared the response with the entire B record. A second test submitted the same return twice concurrently. A third completed 27 cycles on one item.

**Outcome.** B remained active. The concurrent returns produced one archive entry. The newest 25 records remained in reverse order. A known replay returns the current item with 200. An unknown or evicted loan ID receives 409.

## 3. Manager isolation and tag uniqueness

**What helped.** Claude identified two separate risks. A client might send another owner's ID, and two creates might pass an application-only uniqueness check.

**Independent check.** Created the same tag under two accounts. Tried reading, editing, deleting, checking out and returning another manager's item. Compared the owner's record before and after. Raced two normalized variants of one tag and attempted a conflicting rename.

**Outcome.** All five foreign item operations returned 404. The original item was unchanged. The competing creates produced 201 and 409. [Strict request schemas](../shared/validation.js) reject forged fields with 400. The [compound index](../server/models.js) uses one canonical, upper-case tag for both display and comparison.

## 4. Due dates across midnight

**What helped.** The review explained why a calendar day can drift when interpreted as an instant. It proposed storing the start of the next day in a configured club time zone.

**Independent check.** [Calendar tests](../tests/desk.unit.test.js) use fixed instants immediately before and at midnight in Kolkata. They check leap day, year rollover, invalid dates and the transition from due today to late. The UI suite passed under both `TZ=UTC` and `TZ=Pacific/Auckland`. The API rejects past dates and accepts today.

**Outcome.** Kitroom has one fixed club zone, `Asia/Kolkata`. It stores validated `YYYY-MM-DD` strings. Comparing the due day with the current club day gives the end-of-day rule without a stored overdue flag or a scheduled job. Multi-zone scheduling and daylight-saving conversions were outside the implemented scope.

## 5. Stale reads and failed forms

**What helped.** Claude suggested guarding against responses arriving out of order and retaining the form after errors. Kitroom loads a full inventory, so the relevant race involves two inventory refreshes.

**Independent check.** [React tests](../tests/desk.test.jsx) finish an older refresh last, simulate a 500, retry successfully, double-click submit while a request is pending and return a 409 with a fresh record available.

**Outcome.** The stale response was ignored. The draft survived the 500. A double-click sent one write. A 409 refreshed the record and disabled the stale form when the revision changed. [Form locking](../client/controls.jsx), revision checks and loan IDs cover these workflows. There is no general idempotency-key service.

## Reproduce the checks

Run the commands in [Verification](../README.md#verification). The initial API checks used MongoDB 7.0.14. The expanded 16-test suite also passed against local MongoDB 8.2.3, including checks for oversized requests, invalid loan IDs, unexpected return fields and retries after history eviction. These extra cases came from a later review by Codex.

The component and standalone demo checks used jsdom. A separate smoke test loaded the production React build in jsdom and exercised registration, adding gear, lending, returning, history, sign-out and a fresh sign-in through Express and MongoDB. It checked the stored loan and confirmed there was one archived return after signing back in.

An additional Chromium check used two tabs with the production build, Express and temporary MongoDB. The second checkout showed the winning borrower and disabled the stale form. A mobile layout check exposed a collapsed category selector. After the fix, the [mobile loans view](screenshots/loans.png) showed the category label and filtering by Audio returned only the headphones. These browser checks were run separately from CI.
