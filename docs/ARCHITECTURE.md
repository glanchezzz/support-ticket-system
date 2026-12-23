# Relay Desk local release

Core local scope is complete: intake, combined queue filters/sort, stable context editing, workflow, notes, history, portability, reports and recovery. Browser visual/end-to-end verification and hosting remain explicitly deferred. Automated domain/storage/HTTP checks do not imply browser testing.

## State and history

`domain.js` projects a version-one desk with up to 500 tickets and 200 events per ticket. IDs stay stable, required strings are bounded inert text, and unknown fields are removed. Timestamps must be canonical fixed-width four-digit-year UTC strings; calendar validity and nondecreasing order are checked. Current update time must equal the last event time.

Every ticket starts Open and unassigned. Workflow events record exact status/priority/assignee before and after. Resolved tickets may stay resolved for priority/assignment changes or reopen to Open; moving directly to Waiting/In progress rejects. Other states may transition among all supported states. No-op changes reject. Comments add context and advance activity time without silently changing workflow.

Context edits retain ticket IDs, workflow, notes and earlier events. They require the original title/description/requester baseline; a changed original rejects, while unrelated notes or workflow changes do not invalidate it. Old created events lack those fields: the first context event's before-values establish its legacy baseline. Later context events must link exactly and the latest after-values must match the ticket. This is consistency validation, not cryptographic integrity, verified authorship or a tamper-proof audit log.

## Persistence and draft recovery

One validated desk is stored under `supportTicketDesk.v1`. Validation and a raw snapshot comparison precede one write; in-memory saved state changes only after success. Corrupt/inaccessible source, quota errors and known stale snapshots preserve the original. localStorage has no atomic compare-and-write lock; use one editing tab.

Intake remains in its static form. Workflow/context/note drafts are keyed by ticket ID and survive navigation and the app's explicit reload. Workflow and context drafts retain the original relevant fields. Reload validates saved data and checks all draft bases before replacing the readable view; a removed draft ticket or changed base pauses reload. Unrelated notes can refresh safely. Clear/cancel controls discard only their unsaved draft. Browser page reload still loses memory-only drafts.

Corrupt source pauses submissions/structured exports while retaining the last readable view and editable/copyable draft fields. Original-text download reads the saved source verbatim without rewriting it. Explicit reload after repair can resume work. Storage events warn; they never silently overwrite the current view or rebase drafts.

## Portable data and reports

JSON backups use wrapper version one and include all tickets and histories. A 4 MiB UTF-8 bound applies before parsing and to generated backups. Incoming, saved and fully merged states validate before preview/write. New IDs add; existing IDs keep their complete saved ticket. Different histories are not spliced, IDs are not remapped and timestamps do not select a winner. Repeated imports are idempotent. Restoring exact backup versions requires a fresh workspace. Browser quota may be lower than the backup bound.

CSV/text summaries reuse the same combined filters and ordering as the queue. They include identity/context labels, workflow, UTC timestamps and note counts, excluding full descriptions/note bodies. CSV quotes cells and neutralizes formula-like text. Summaries are not restorable backups. All structured exports check saved-source freshness.

## Runtime and boundaries

The dependency-free Node server binds to loopback with an app-file allowlist. Runtime data, Git files and tests are not served. Ticket content uses textContent/value rather than HTML. There are no remote fonts, accounts, shared-team sync, emails, customer replies, telemetry or external integrations. Assignments are local labels; fictional demo records contain no personal customer information.

Tests cover lifecycle replay, transitions, IDs, bounds, exact filters/sorting, context compatibility, immutable changes, backup conflicts/limits, quota/corrupt/stale failures, reload guards, report safety and HTTP boundaries. The fixture and in-memory portable lifecycle verify import, editing, notes, resolve/reopen, fresh restore and repeated import. WALKTHROUGH.md describes manual checks without claiming they have been performed.
