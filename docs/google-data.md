# Google data (Search Console and Business Profile)

What only Google knows: which searches showed the site and how often it was clicked (Search Console), and what people did on the Maps listing (Business Profile). The nightly job imports them into our own database so the dashboard can show them next to the site's own numbers (REL-51).

## Search Console

### What is stored

- `search_console_daily`: one row per day, query, page, country and device, with clicks, impressions, CTR (0 to 1) and average position.
- `search_console_totals`: one row per day with the totals **as the Search Console screen shows them**. Google leaves the anonymized queries out of the detail, so the detail adds up to less than the real total: use the totals for "how many clicks", and the detail for "which searches". A quiet day has a row of zeros, which also marks the day as imported.

Queries and pages are cut at 500 and 1000 characters (`QUERY_MAX`, `PAGE_MAX`) so a huge one cannot break the primary key; rows that become equal after the cut are added up (CTR is clicks over impressions, position is the average weighted by impressions).

### How it runs

`runScheduled` (`src/server/jobs/scheduled.js`) runs the daily analytics job first and then the Google import, each one in its own `try`. A failure in Google never skips the analytics job, which deletes the old salts and events, and the run is marked as failed if either failed. Inside the analytics job the deletion steps also run when the totals fail (see [analytics.md](analytics.md), "The daily job"). It is the same Cron Trigger (07:30 UTC), so no new schedule is used.

`runSearchConsoleImport` (`src/server/google/import.js`) asks for **one day at a time**, newest first, and replaces that day in a single statement (`replaceSearchConsoleDay`): a rerun gives the same rows, rows Google no longer gives are removed, and a failure leaves the day as it was. Each run asks for:

1. The three newest days with final data (`RECENT_DAYS`, two days behind today, `LAG_DAYS`), every night, because the newest can still change.
2. Any days between the last run and those, if a night was missed.
3. The history before the oldest imported day, back to **2026-10-11** (`SEARCH_CONSOLE_START_DAY`, when the property was verified).

At most 9 days per run (`MAX_DAYS_PER_RUN`). **Why 9:** a Worker on the free plan may make about 50 requests per run and each one to Google or to the database counts. Each day costs three (totals, details and one database statement), so 9 days with the sign-in and the reading of the imported range are 29, next to the 8 of the analytics job and the 4 of the Business Profile import: 41 of 50, with room for a few retries. The first nights fill the history (about two or three nights), and after that a run asks for three days. Check in Cloudflare (Observability) that a run is not cut off; if the plan changes, so can the constant.

The API gives 25,000 rows per request: a day with more is read with `startRow` until a page is not full. A request that fails with 429 or a 5xx is tried again up to four times, waiting as long as Google says (`Retry-After`) or 0.5, 1 and 2 seconds, never more than 10.

### Signing in

A service account signs a JWT with its private key (Web Crypto, no library) and exchanges it at `https://oauth2.googleapis.com/token` for a token that is valid for an hour (`src/server/google/auth.js`). The token is asked for **read-only** (`webmasters.readonly`). The address the signed request goes to is fixed in the code and is never taken from the key file. Neither the key nor the token is logged or put in an error message.

### What the owner sets up

First, the production database needs the migration `drizzle/0004_search_console.sql` (see "Database" in the [README](../README.md)); apply it before adding the two variables below.

1. In Google Cloud: enable the Search Console API, create a service account and download its JSON key.
2. In Search Console, **Settings, Users and permissions**: add the service account's email as a user with the **Restricted** permission (read only).
3. In Cloudflare, Worker `holistic-spa-landing-page`, **Settings, Variables and Secrets**, as **Runtime** variables:
   - `GOOGLE_SERVICE_ACCOUNT_JSON` (secret): the whole content of the JSON file.
   - `SEARCH_CONSOLE_SITE_URL` (plain text): `sc-domain:masajesrelaxmty.com` for a domain property, or the URL ending in `/` for a URL-prefix property. It has to be exactly the property.

Until both exist the import is skipped and the log says so (`search console import finished: {"skipped":true,"reason":"not configured (missing ...)"}`), so the code can be deployed first. If one is there but wrong, the run fails and the message names the variable, never its value.

The Search Console pages Google documents describe OAuth 2.0 and do not mention service accounts; the permission level (Restricted) and the use of a service account are the usual way and are checked on the first real run. If Google refused it, the same code would work with an OAuth refresh token instead of the JWT step.

### The Google page of `/admin`

`/admin/google` (`src/pages/admin/google.astro`; `querySearchConsole` in `src/server/google/query.js`, `buildGoogle` in `src/server/admin/google.js`) shows the imported numbers for the range of the date picker, whose "Todo" starts on the first day of the Maps history (`BUSINESS_PROFILE_START_DAY`, the oldest data of the page) instead of the tracker's first day. The Search Console part then says that Search Console started counting on `SEARCH_CONSOLE_START_DAY`:

- The range is cut to the imported days, and the page says which days it shows. Google gives each day two or three days late and the history fills a few days per night, so a day that is not imported is never drawn as a day without searches.
- Tiles: clicks, impressions, click rate and average position, from `search_console_totals` (anonymized searches included). Positions of several days are averaged weighted by impressions. For the position a lower number is better, so its tile shows a rise as bad news (`lowerIsBetter` on `KpiTile`).
- The change against the previous period, and its dashed line on the charts, appear only when every day of that period is imported; otherwise the change would be wrong.
- Two charts (clicks and impressions, the same component as the visits chart) and two lists from `search_console_daily`: the searches and the pages, most shown first, with clicks and position. Those rows leave out the anonymized searches, so they add up to less than the tiles.
- `GET /api/admin/google/export?table=series|queries|pages|maps&from&to` downloads a table whole as CSV (`src/server/google/csv.js`), with the same guard and formula protection as the analytics export. `maps` is the Business Profile numbers of each day (see below).

### Errors

- `403` or `404`: the service account is not a user of the property, or `SEARCH_CONSOLE_SITE_URL` is not exactly the property.
- `Google refused the service account sign-in (400, invalid_grant)`: the key is wrong or was deleted, or the clock of the key's project is off.

## Business Profile

Google approved the project for the Business Profile APIs on 2026-11-02 (300 queries per minute for each API).

### What is stored

`business_profile_daily`: one row per day and metric, with Google's metric names and the count of that day. Every imported day has a row for each metric, zeros included. The metrics (`DAILY_METRICS` in `src/server/google/business-profile.js`):

| Metric                                | What it counts                                    |
| ------------------------------------- | ------------------------------------------------- |
| `BUSINESS_IMPRESSIONS_MOBILE_MAPS`    | Views of the listing on Google Maps, on a phone   |
| `BUSINESS_IMPRESSIONS_DESKTOP_MAPS`   | Views on Google Maps, on a computer               |
| `BUSINESS_IMPRESSIONS_MOBILE_SEARCH`  | Views on Google Search, on a phone                |
| `BUSINESS_IMPRESSIONS_DESKTOP_SEARCH` | Views on Google Search, on a computer             |
| `CALL_CLICKS`                         | Taps on the call button                           |
| `WEBSITE_CLICKS`                      | Clicks on the website link                        |
| `BUSINESS_DIRECTION_REQUESTS`         | Requests for directions                           |
| `MESSAGING_CLICKS`                    | Taps on the message button (for example WhatsApp) |

Google counts a person once per day for the views. Left out: bookings and food orders (they do not apply) and conversations (deprecated by Google).

### How it runs

`runScheduled` runs it after the Search Console import, in its own `try`, so either can fail without skipping the other. `runBusinessProfileImport` (`src/server/google/business-profile-import.js`) makes **one request** to `fetchMultiDailyMetricsTimeSeries` for every metric and the whole range, so it costs three requests a night (the token, Google and one database statement) next to a reading of the newest imported day:

1. The first run asks for the last 540 days (`HISTORY_DAYS`, about 18 months), up to yesterday. If Google refuses that range with a 400, the same run tries 365, 180 and 90 days (`SHORTER_HISTORIES`), so a refused range is not asked for again every night.
2. After that, every night asks for the last 14 days again (`RECENT_DAYS`), because Google fills a day in late, or from the newest imported day if more nights were missed.

Google leaves the value out when it is zero, so on a stored day a metric without a value is zero. Google may also list the newest days before it has processed them, with no value at all: the days at the end of the range where no metric has a value are not stored, so they are not saved as days of zeros, and the next nights ask for them again. A quiet day in the middle of the range is stored as zeros. A rerun writes the same rows (upsert by day and metric). Retries after 429 and 5xx are the same as for Search Console.

**CPU time:** reading a 540-day answer took about 25 ms on a cold start on the owner's computer (2026-12-03), of which about 20 ms is the same with only 104 days, so cutting the history into smaller pieces would not help.

**The first real run (2026-12-06)** answered what Google's reference does not state (read 2026-12-03): Google accepted the whole 540 days with `start_date` (Google's example, used here) and answered 538 of them, from 2025-06-14 (8 metrics each, 4304 rows). The two newest days came back with no values, so a day is complete about two days late. The whole cron run (analytics job, Search Console and the 540-day history) used 58 ms of CPU and 16.4 s of wall time, almost all of it waiting for the network. Sources: the reference pages of [`fetchMultiDailyMetricsTimeSeries`](https://developers.google.com/my-business/reference/performance/rest/v1/locations/fetchMultiDailyMetricsTimeSeries), [`DailyMetric`](https://developers.google.com/my-business/reference/performance/rest/v1/DailyMetric), [`TimeSeries`](https://developers.google.com/my-business/reference/performance/rest/v1/TimeSeries) and the [limits](https://developers.google.com/my-business/content/limits).

### Signing in

A service account cannot manage a listing, so this import uses **OAuth 2.0**: the owner, signed in with the Google account that manages the listing, grants the scope `https://www.googleapis.com/auth/business.manage` once, and the refresh token of that grant is exchanged every night for an access token (`refreshAccessToken` in `src/server/google/auth.js`). Google documents no read-only scope for this API. Neither the refresh token nor the access token is logged or put in an error message.

**The OAuth consent screen must be "In production", not "Testing"**: in Testing, Google expires refresh tokens after 7 days and the import fails with `invalid_grant`.

### What the owner sets up

First, the production database needs the migration `drizzle/0005_business_profile.sql`.

1. In Google Cloud, in the project Google approved: enable the **My Business Account Management API**, the **My Business Business Information API** and the **Business Profile Performance API**.
2. **OAuth consent screen**: type External, publishing status **In production**.
3. **Credentials**: an OAuth client of type Web application with `https://developers.google.com/oauthplayground` as an authorized redirect URI.
4. In the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground), with "Use your own OAuth credentials" and that client: authorize `https://www.googleapis.com/auth/business.manage` with the account that manages the listing, and exchange the code for tokens. If Exchange answers `invalid_grant`: open a fresh incognito window, fill in the gear (own credentials) **before** Authorize, go through the Google screens and press Exchange only once. Step 2 of the Playground collapses after the exchange; open it again to copy the refresh token.
5. In the same Playground, find the listing id: `GET https://mybusinessaccountmanagement.googleapis.com/v1/accounts`, then `GET https://mybusinessbusinessinformation.googleapis.com/v1/{account name}/locations?readMask=name,title`. The `name` of the listing is `locations/{id}`.
6. In Cloudflare, Worker `holistic-spa-landing-page`, **Settings, Variables and Secrets**, as **Runtime** variables: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` and `GOOGLE_OAUTH_REFRESH_TOKEN` (secrets), and `BUSINESS_PROFILE_LOCATION_ID` (the digits, or `locations/{id}`).

Until the four exist the import is skipped and the log says so (`business profile import finished: {"skipped":true,"reason":"not configured (missing ...)"}`). With only some of them the run fails and the log names the missing ones (`half set up`), so the mistake shows in Cloudflare.

### The Maps section of `/admin/google`

Under the Search Console part, with its own notice, empty state and error state, so either can have data (or fail) without the other, and its own grouping of the charts (`gm` in the address; Search Console keeps `g`), because the two parts can show different days. The date picker of this page starts at `BUSINESS_PROFILE_START_DAY` and does not name a previous period: each part compares the days it shows (`queryBusinessProfile` in `src/server/google/business-profile-query.js`, `buildMaps` in `src/server/admin/google.js`):

- The range is cut to the imported days, like Search Console, and the change against the previous period appears only when every day of that period is imported.
- Tiles: views of the listing (the four kinds of impressions added up), calls, directions and website clicks. Messaging clicks are only in the CSV: Google closed the chat of the listing and clients write on WhatsApp.
- Two charts: views, and actions (calls, directions and website clicks together); the tiles give each action.
- A list of where the listing was seen (Maps or Search, phone or computer) with its share of the views.
- `table=maps` of the export: every metric of each day, `from` cut at `BUSINESS_PROFILE_START_DAY`.

### Errors

- `Google refused the refresh token sign-in (400, invalid_grant)`: the refresh token expired (consent screen in Testing) or was revoked; get a new one (step 4).
- `403`: the Performance API is not enabled, or the account of the refresh token does not manage the listing.
- `404`: `BUSINESS_PROFILE_LOCATION_ID` is not the listing.
- `400`: the range of days was refused even with 90 days; on 2026-12-06 Google accepted 540 (see "The first real run" above).
