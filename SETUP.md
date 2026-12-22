# StudyKaro: setup guide

About 30–40 minutes the first time. Everything here is on free plans.
You'll create four things: **Supabase** (database + Google sign-in), a **Google Cloud project**
(for sign-in and Drive), a **Gemini key** (AI check), and a **Vercel** site.

Keep a notes file open while you go: you'll collect a few keys and paste them into Vercel at the end.

---

## 1. Supabase (database and login)

1. Go to https://supabase.com, sign up, and click **New project**. Name it `studykaro`, choose a strong
   database password (save it), and pick the region closest to you (e.g. Mumbai or Frankfurt).
2. When it's ready, open **SQL Editor → New query**, paste everything from `supabase/schema.sql`, and press **Run**.
   You should see "Success. No rows returned".
3. Open **Project Settings → API** and copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (**secret, never put this anywhere public**)
4. Open **Authentication → Sign In / Providers → Google** and leave this tab open. You'll fill it in during step 2.
   Copy the **Callback URL** shown there (looks like `https://xxxx.supabase.co/auth/v1/callback`).

## 2. Google Cloud (sign-in + Drive)

1. Go to https://console.cloud.google.com, sign in as **zthalikulam@gmail.com**, and create a project called `StudyKaro`.
2. **APIs & Services → Library**: search **Google Drive API** and click **Enable**.
3. **APIs & Services → OAuth consent screen** (or "Google Auth Platform"):
   - User type: **External**. App name: `StudyKaro`. Support email: yours.
   - Scopes: you can skip adding scopes here.
   - **Audience / Publishing status: click "Publish app" → In production.**
     This matters: in "Testing" mode Google throws away the Drive key every 7 days and uploads stop working.
     You don't need Google's verification for the permissions StudyKaro uses.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Type: **Web application**, name `StudyKaro`.
   - Authorised redirect URIs, add **both**:
     - the Supabase Callback URL from step 1.4
     - `https://developers.google.com/oauthplayground`
   - Create, then copy the **Client ID** and **Client secret**.
5. Back in Supabase (step 1.4): turn Google **on**, paste the Client ID and secret, **Save**.
6. Put the same two values in your notes as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

### Get the Drive key (refresh token)

This lets StudyKaro save uploads into **your** Google Drive, in a folder called "StudyKaro uploads".
It can only see files it created itself, not the rest of your Drive.

1. Open https://developers.google.com/oauthplayground
2. Click the ⚙️ gear (top right) → tick **Use your own OAuth credentials** → paste your Client ID and secret.
3. On the left, in the box at the bottom, type `https://www.googleapis.com/auth/drive.file` and click **Authorize APIs**.
4. Sign in as zthalikulam@gmail.com and allow access. (If you see "Google hasn't verified this app", click
   **Advanced → Go to StudyKaro**: it's your own app.)
5. Click **Exchange authorization code for tokens**. Copy the **Refresh token** → `GOOGLE_DRIVE_REFRESH_TOKEN`.

## 3. Gemini (AI upload check)

1. Go to https://aistudio.google.com/apikey and click **Create API key** (pick your StudyKaro project).
2. Copy it → `GEMINI_API_KEY`.

The free tier has a daily limit. If it runs out, new uploads simply wait in your Review tab instead of being lost.

## 4. Put the site online (Vercel)

1. Make a free account at https://github.com and create a **private** repository called `studykaro`.
   Upload all the files from this folder (drag and drop in the browser works: **Add file → Upload files**).
   Don't upload `node_modules` or any `.env` file.
2. Go to https://vercel.com, sign up with GitHub, **Add New → Project**, and import `studykaro`.
3. Before clicking Deploy, open **Environment Variables** and add every line from `.env.example`
   with your real values. `ADMIN_EMAILS` is already set to `zthalikulam@gmail.com`.
4. Click **Deploy**. When it finishes you'll get an address like `studykaro.vercel.app`
   (you can change the name in Project Settings → Domains).

## 5. Tell Supabase your site's address

In Supabase → **Authentication → URL Configuration**:
- **Site URL**: `https://studykaro.vercel.app` (your real address)
- **Redirect URLs**: add `https://studykaro.vercel.app/**`

## 6. First run

1. Open your site and sign in with zthalikulam@gmail.com. You'll see **Admin** in the top bar.
2. **Admin → Classes & templates**: create your class (e.g. `10-B`).
3. Use **Folder template** to make all your subjects at once: term `SA2`, your subjects, 8 chapters each.
4. Copy the class's invite link and send it to your friends. Only people who open that link can join.
5. Try an upload in a chapter: it should say "Added!" within a few seconds.

---

## Good to know

- **Who can see files:** only signed-in classmates can browse StudyKaro. To make the built-in viewer work,
  each file is shared on Drive as "anyone with the link". Those links are long and random, but anyone who
  gets one can open that file, so don't upload anything private.
- **Textbooks:** most textbooks are copyrighted. Link to the official free copy (most boards publish them)
  instead of uploading the whole book, and upload your own notes.
- **Storage:** your Drive's free 15 GB is shared with your Gmail and Photos. Admin → Overview shows how
  much StudyKaro is using. The upload limit per file is `MAX_UPLOAD_MB` (default 100).
- **Moderators:** in Admin → Users you can make a friend a moderator of a class. They can delete files,
  comments and folders in that class. Only admins can approve flagged uploads and ban people.
- **Running it on your computer:** install Node.js 20+, copy `.env.example` to `.env.local` with your
  values, then run `npm install` and `npm run dev`, and open http://localhost:3000. (Add
  `http://localhost:3000/**` to Supabase's Redirect URLs for sign-in to work locally.)
