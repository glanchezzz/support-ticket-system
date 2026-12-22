# Relay Desk

A local support triage workbench: a focused queue alongside one ticket's details, workflow and internal history. Built without dependencies so the portfolio project runs without touching Ruby or Le Wagon.

Run `npm start` with Node 22 or newer, then open http://127.0.0.1:3116. Run `npm test` for automated checks. No installation step is needed. The server listens only on this computer.

Tickets live in this browser's local storage. This is a single-person demo, not a shared helpdesk: assignments are labels, internal notes send no messages, and there is no account system or cloud sync. Do not enter sensitive customer information. Browser storage can be cleared; portable backups are still on the backlog. Concurrent editing tabs use optimistic snapshot checks rather than a lock.

The visual direction is an operations inbox: ink sidebar, cool grey queue, teal accents and a white reading pane. It deliberately differs from the portfolio's recipe-book and expense-card layouts. Browser visual and end-to-end verification are deferred; domain and persistence tests do not imply browser testing.

See [BACKLOG.md](BACKLOG.md) for scope and next work.
