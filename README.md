# Relay Desk

Core local implementation complete December 23, 2026. Browser visual/end-to-end verification and hosting remain deferred.

A local support triage workbench: a focused queue alongside one ticket's details, workflow and internal history. Built without dependencies so the portfolio project runs without touching Ruby or Le Wagon.

Run `npm start` with Node 22 or newer, then open http://127.0.0.1:3116. Run `npm test` for automated checks. No installation step is needed. The server listens only on this computer.

Tickets live in this browser's local storage. This is a single-person demo, not a shared helpdesk: assignments are labels, internal notes send no messages, and there is no account system or cloud sync. Do not enter sensitive customer information. Browser storage can be cleared; download a full backup regularly. Concurrent editing tabs use optimistic snapshot checks rather than a lock.

The visual direction is an operations inbox: ink sidebar, cool grey queue, teal accents and a white reading pane. It deliberately differs from the portfolio's recipe-book and expense-card layouts. Browser visual and end-to-end verification are deferred; domain and persistence tests do not imply browser testing.

See [BACKLOG.md](BACKLOG.md) for scope and next work.

## Working a ticket

Create a fictional issue with a title, requester label, priority and description. Search the queue by title, requester, description or ID; status/priority filters combine, and sorting uses last activity or priority. Selecting a ticket shows its full context. The selected ticket can remain visible while queue filters change.

Use **Next step** to change status, priority or the assignee label in one recorded action. Open, in-progress and waiting tickets can move between these states or resolve; a resolved ticket must reopen to Open before moving elsewhere. Unchanged workflow submissions reject instead of inventing activity. Add internal notes for context. Every event replays against the previous state; timestamps must be canonical UTC values with a four-digit year, in nondecreasing order. The final event must match the ticket's current fields and update time. This is a local consistency check, not tamper-proof auditing or verified authorship.

Workflow and note drafts stay attached to their ticket while switching selections in the same page. Intake drafts survive closing the dialog. Failed writes retain drafts and saved data. **Reload saved tickets** refreshes the saved view without reloading the page or discarding drafts. If a draft's ticket was removed or its original workflow fields changed, reload pauses until that draft is copied/cleared. Clear workflow/note draft buttons discard only unsaved fields. Corrupt or inaccessible source pauses writes while preserving the last readable view and offers original-text recovery. After the source is repaired, explicit reload can resume work. The New ticket form remains accessible for copying its draft while writes are paused.

Drafts remain memory-only: an actual browser page reload loses them. Use the app's reload button to retain them. Snapshot checks block stale structured exports and writes. localStorage has no atomic compare-and-write lock, so use one editing tab.

**Backups & data** downloads a versioned JSON backup with every ticket and complete history. Import validates the incoming data and full merged result before a confirmation. New ticket IDs are added; saved tickets with matching IDs always win, even if the backup has a newer-looking version or divergent note history. Conflicting histories are never combined. Re-importing the same backup adds no duplicates. The preview reports added/skipped/conflicting counts. A 4 MiB UTF-8 limit applies to both imports and generated backups; storage quota may be lower. A failed save leaves the previous source unchanged. Restore into a fresh browser workspace to retain exactly the exported versions.

Limits: 500 tickets, 200 events per ticket, title/requester 120 characters, description 10,000, assignee 80 and note 4,000. Reaching a limit rejects a change without truncating previous data. Times display in the browser's timezone; exact UTC timestamps remain in stored history. No customer replies, external notifications, automatic SLA timers or identity claims are made.

**Edit ticket context** changes title, requester and description without changing the ticket ID, status, assignment or earlier notes. Each edit appends before/after context to activity; unchanged submissions reject. Edits retain their original context baseline and cannot overwrite a later change. Unrelated workflow/note updates do not invalidate a context edit. Context drafts stay attached to their ticket through navigation and explicit reload; changed/removed original context blocks reload until the draft is copied or canceled. Existing version-1 tickets remain valid: their first context event establishes the original context, later edits must chain exactly, and the latest after-values must match current fields. This is a local consistency check, not an externally trusted audit log.

Automated checks cover immutable projection, reference/history consistency, transition rules, timeline chronology, filters/sorting, persistence failures, the full intake-to-reopen lifecycle and the loopback server's allowed files. Browser visual/end-to-end checks remain pending.

Queue CSV/text exports use exactly the current search, status, priority and sort controls. They contain IDs, titles, requester/assignee labels, workflow, timestamps and internal note counts; descriptions and note bodies stay in full JSON backups. These summaries are not restorable backups. CSV quotes every cell and prefixes formula-like text with an apostrophe. Text reports state their filters, count and UTC timestamps. Both exports reject known stale/unreadable source rather than reporting an older in-memory view.

A fictional [demo backup](docs/demo-backup.json), [walkthrough](docs/WALKTHROUGH.md) and [architecture notes](docs/ARCHITECTURE.md) document reproducible behavior, compatibility and limitations. Future work should respond to an observed defect, explicit request or the deferred visual-check gap.
