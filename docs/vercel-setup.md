# Putting Lifely online with Vercel

Do this after Notion works on your computer (the bottom of Lifely says
**Saved in Notion**). Vercel's free Hobby plan is enough.

## 1. Import the project

1. In Vercel, click **Add New**, then **Project**, and import your Lifely
   repo from GitHub. If it isn't in the list, click **Adjust GitHub App
   Permissions** and give Vercel access to it.
2. Leave the build settings as they are (Vercel recognizes Next.js).
3. The **Project Name** becomes your address (`<name>.vercel.app`). If
   it's taken, make it a bit more personal, like `lifely-sam`.

## 2. Add your settings

Before clicking Deploy, open **Environment Variables** and add these five.
For the last two, run this **once** in your own terminal, inside your
Lifely folder:

```
npm run make-secret
```

It prints two long random values, each labeled with its name. Copy each
one into Vercel next to the matching name. You don't need to keep them
anywhere else: Vercel stores them, and you can copy the Instinct one back
out of Vercel later.

| Name | Value |
| --- | --- |
| `NOTION_TOKEN` | your Notion key (from the note you kept while setting up Notion) |
| `NOTION_DATA_SOURCE_ID` | from `.env.local` (Claude can read it to you; it isn't secret) |
| `DASHBOARD_PASSWORD` | the password you want to type to open Lifely |
| `AUTH_SECRET` | the `AUTH_SECRET` value from `make-secret` |
| `INSTINCT_TOKEN` | the `INSTINCT_TOKEN` value from `make-secret` |

Then click **Deploy**. Once it works, delete the note with your Notion key.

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
- the `INSTINCT_TOKEN` value: in Vercel, open your project, **Settings**,
  **Environment Variables**, click the eye icon (or ⋯ then **Edit**) next
  to `INSTINCT_TOKEN` and copy it. Give it through the secure method
  Instinct offers for keys, if it has one.
- the file `docs/instinct-api.md`: open it in your GitHub repo in the
  browser, click **Copy raw file** (top right), and paste it to Instinct.
  No download needed.

Instinct is invite only. If you don't have it yet, here's an invite:
https://tap.instinct.com/s/jhy4ghiwpyhirx5jxqg6wj4qzi (invites are
limited; if it's used up, skip this part for now).

Then text Instinct one real change, like "add oat milk to my shopping list",
and check it appears in Lifely.

Instinct should never need your Lifely password. If it asks for it, send it
the latest `docs/instinct-api.md` instead.

## About the login

Lifely has its own password login, so it doesn't rely on Vercel's
Deployment Protection. Instinct's routes skip the password and use their
own key instead. To change your password, change `DASHBOARD_PASSWORD` in
Vercel and redeploy. Changing `AUTH_SECRET` signs out every device.
