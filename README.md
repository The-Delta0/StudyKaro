# studykaro

Your class's shared notes, textbooks and study material, organised by subject → term → chapter.

- Sign in with Google; join a class through its invite link
- Folders and subfolders, uploads (PDFs, photos, docs, slides, links) stored in Google Drive
- Every upload is checked by Gemini AI; anything unsure goes to the admin review queue
- Photo cleanup before upload: auto-straighten, scan look, rotate
- In-app viewer, search (including text the AI read inside files), favourites, recently opened
- Upvotes with a "best notes" pick per chapter, comments, and sticky-note requests
- Admin panel: review queue, users (ban / roles / remove), storage and activity stats, classes and invite links, folder templates
- My files: a private place for each person to upload and organise their own material
- Profile and progress pages; textbook chapter picker
- Appearance settings: colours, font, text size, spacing, movement
- Admins can promote others and approve new people

Updating an existing site: run the newest files in `supabase/migrations/` first, in number order (see [SECURITY.md](SECURITY.md)).

Stack: Next.js 15 · Supabase (Postgres + Google auth) · Google Drive API · Gemini · Tailwind CSS.

**Setup:** see [SETUP.md](SETUP.md).
