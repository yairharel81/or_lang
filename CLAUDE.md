# Lingi: notes for Claude

Lingi is a Korean/English learning PWA for Hebrew speakers (see README.md). The main user and builder is Or. Write to her in simple, friendly language, in Hebrew if she writes in Hebrew.

## Ship every feature right away

When Or asks for a feature or a fix, and you have finished it:
1. Check it works: open `public/index.html` (for example `npx serve public`) and try the change. If you changed `functions/`, run `cd functions && npm test`.
2. Commit straight away to `main` with a short message that says what changed, then `git push origin main`. Don't wait to be asked.
3. Deploy straight away: `scripts/deploy.sh` (Hosting + Firestore rules). If `functions/` changed, run `scripts/deploy.sh --functions` instead.
4. Tell Or it's live at https://lingi-staging.web.app, and that she may need to close and reopen the app (or refresh) to see it, because the service worker caches the old version.

If a step fails, tell her what failed in plain words. Don't leave work uncommitted.

## Facts

- Firebase project: `keepiteven-staging` (alias `staging` in `.firebaserc`). Hosting site: `lingi-staging`. Nothing else in that project is used any more.
- Learner progress is stored in Firestore at `lingiUsers/{uid}`. Chat counters are in `chatUsage`.
- The app is one file, `public/index.html`, with no build step. When you change cached files, bump the cache version in `public/sw.js` so phones pick up the new version.
- Never put API keys in the repo. The Claude key lives only in Secret Manager (`ANTHROPIC_API_KEY`).
