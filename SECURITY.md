# Security review (phase 1 CRM)

Reviewed 2026-12-08. These are the findings for `crm/index.html` and what was done about each one.

| # | Finding | Risk | Fix |
| --- | --- | --- | --- |
| 1 | Google Fonts loaded from fonts.googleapis.com on every page view | Every visit sent the user's IP address and the page address to Google | Removed. The app uses system fonts and makes **no outside requests** |
| 2 | WhatsApp links could send the page address as a referrer | The address of the app could leak to wa.me | Added `<meta name="referrer" content="no-referrer">` and `rel="noopener noreferrer"` |
| 3 | CSV export: a cell starting with `= + - @` runs as a formula in Excel | CSV / formula injection | Those cells now start with `'` |
| 4 | No length limits on inputs | Very large records, slow loads | 120 characters per field, 2,000 per note, numbers limited to 0 to 1,000,000 |
| 5 | Dropdown values were not checked | Bad links between records | Selects and links are checked against allowed values before saving |
| 6 | Deleting a customer left their weights, meal plans and appointments behind | Health data stayed after the person was "deleted" | Deleting a customer now also deletes those records. Payments and subscriptions are kept for accounts |
| 7 | Stored record ids were trusted | Possible injection through odd ids | Only ids made of letters, digits, `_` and `-` are loaded |
| 8 | Search re-rendered even when nothing changed | Unneeded work | Renders only when the search text changes |

Checked and found OK: every stored value is HTML-escaped before display, so a test with `<img onerror>` in a note showed as plain text. Data storage needs at least Contributor access, so view-only or public-link viewers can't read customer data. localStorage holds only the language and role preference.

**Known limit (prototype only):** in `crm/index.html` the "Viewing as" menu only hides pages. The backend version below has real logins and server-side permissions.

# Backend version (PostgreSQL + Docker)

Added 2026-12-08. These are the protections in the `backend/`, `frontend/` and `docker-compose.yml` stack.

**Accounts and sessions**
- Passwords are hashed with bcrypt (cost 12) and must be 10 to 200 characters. A missing user and a wrong password take the same time to check.
- An account locks for 15 minutes after 5 wrong passwords, and each IP address can try to sign in 20 times per 15 minutes.
- Sessions are signed JWTs in an `httpOnly`, `SameSite=Strict`, `Secure` cookie limited to `/api`. JavaScript can't read them.
- Deactivating someone, changing their role or changing their password ends all their sessions at once (`token_version`).
- Every request that changes data must carry the `X-Requested-With: wcrm` header, which other sites can't send. This blocks cross-site request forgery on top of the SameSite cookie.

**Permissions** are checked by the server on every request (`backend/src/auth.js`):
- Medical fields (conditions, allergies) are left out of responses and ignored in writes for roles without health access.
- A dietitian can only see or change their own clients. Asking for another client's record returns "Not found".

**Input and database**
- Every query is parameterised, and table and column names come only from a fixed list in the code. Search text is escaped for `LIKE`.
- Fields are whitelisted and checked for type, length, range and allowed values. The database has its own `CHECK` constraints as a second guard.
- JSON request bodies are limited to 50 KB, and each query times out after 10 seconds.
- Error messages are generic, so no SQL or stack traces reach the browser.
- Customers who have payments can't be deleted, which keeps your accounts intact. Their health records are deleted with them when deletion is allowed.

**Audit log:** every create, update and delete, plus sign-ins and failed sign-ins, is stored in `audit.log` with the before and after values (passwords left out). Only Admin can see it.

**Browser:** a strict Content-Security-Policy allows no inline scripts and no outside hosts. There are also `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer`, and the browser makes no requests to third parties. Every value is HTML-escaped, and only `https://wa.me/` links are allowed out.

**Docker**
- The database has no published port and sits on an internal-only network.
- The API and web containers run as non-root users, with read-only filesystems, all Linux capabilities dropped and `no-new-privileges`.
- Secrets come from `.env`, which git ignores. The stack refuses to start if they are missing.

**Before going live:** use HTTPS, set strong `.env` values, back up the database daily and keep backups encrypted, host in a Qatar region (Qatar's personal data law, Law No. 13 of 2016, treats health data as special), and run `npm audit` and image updates regularly.
