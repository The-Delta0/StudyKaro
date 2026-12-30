# Security notes

## Who we guard against
Strangers with a Google account, students trying teacher or admin actions, and links that try to misuse sign-in.

## In place
- Database tables have row-level security on with no public policies. All access goes through the server, which checks the signed-in person.
- Optional approval: with "Approve new people" on (Admin → Users), new accounts see nothing until an admin lets them in.
- Role changes go through one database function, are logged, and cannot remove the last admin.
- Redirects after sign-in only go to pages on this site.
- Headers block framing and content sniffing.

- "My files" are private: every query is limited to the owner, files are not shared on Drive, and the app streams them only to their owner.

## Known gaps
- Class files are shared on Drive as "anyone with the link".
- No full script Content Security Policy.
- No rate limit on sign-in beyond Supabase's own; AI features have daily limits.

## Tested
`npm test` covers redirect checking, appearance settings and textbook matching. The database update was run on a local Postgres.
