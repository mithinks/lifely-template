# Putting Lifely online with Vercel

Do this after Notion works on your computer (the bottom of Lifely says
**Saved in Notion**). Vercel's free Hobby plan is enough.

## 1. Make two secrets

You need two long random values: one signs your login, one is Instinct's
key. In your own terminal, inside your Lifely folder, run this twice:

```
npm run make-secret
```

Each run prints one value. Copy each straight into Vercel (step 2), not
into a chat or note. The first is for `AUTH_SECRET`, the second for
`INSTINCT_TOKEN`.

## 2. Import the project

1. In Vercel, click **Add New**, then **Project**, and import your Lifely
   repo from GitHub.
2. Leave the build settings as they are (Vercel recognizes Next.js).
3. Open **Environment Variables** and add these five:

| Name | Value |
| --- | --- |
| `NOTION_TOKEN` | your Notion key (the same one as in `.env.local`) |
| `NOTION_DATA_SOURCE_ID` | from `.env.local` (Claude can read it to you; it isn't secret) |
| `DASHBOARD_PASSWORD` | the password you want to type to open Lifely |
| `AUTH_SECRET` | the first value from step 1 |
| `INSTINCT_TOKEN` | the second value from step 1 |

4. Click **Deploy**.

If you deploy before adding the variables, Lifely shows a short note saying
Notion isn't connected. Add them under **Settings**, then
**Environment Variables**, and redeploy.

### If every page says 404 NOT_FOUND

That's Vercel's own error, meaning it published an empty site. In
**Settings**, then **Build and Deployment**, set **Framework Preset** to
**Next.js** with the Override switches off. Then ask Claude to push a new
commit, which starts a fresh deployment. Redeploying an old deployment can
reuse its old setup.

## 3. Check it

Open your Vercel address. You should see the Lifely sign-in page. Sign in
with your password, and your Notion items should be there. On your phone,
use **Share**, then **Add to Home Screen**, to keep it one tap away.

## 4. Connect Instinct (optional)

Give Instinct:

- your Lifely address, for example `https://my-lifely-abc.vercel.app`
- the `INSTINCT_TOKEN` value, through the secure method Instinct offers
  for keys (never in a normal message)
- the file `docs/instinct-api.md`

Then text Instinct one real change, like "add oat milk to my shopping list",
and check it appears in Lifely.

Instinct should never need your Lifely password. If it asks for it, send it
the latest `docs/instinct-api.md` instead.

## About the login

Lifely has its own password login, so it doesn't rely on Vercel's
Deployment Protection. Instinct's routes skip the password and use their
own key instead. To change your password, change `DASHBOARD_PASSWORD` in
Vercel and redeploy. Changing `AUTH_SECRET` signs out every device.
