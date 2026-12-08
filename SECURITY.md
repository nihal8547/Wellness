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

**Known limit:** the "Viewing as" role menu only hides pages and is not access control. Real per-staff logins and permissions come with the PostgreSQL backend.
