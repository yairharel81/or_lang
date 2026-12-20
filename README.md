# Lingi (לינגי)

Lingi is a Korean and English learning app for Hebrew speakers, with Max the panda. It is a PWA served from Firebase Hosting, plus one Cloud Function for the "Ask Max" chat.

```
public/            the app (static, no build step)
  index.html       the whole app: UI, lessons, Google sign-in, cloud save
  manifest.json    PWA install info (name, icons, colors)
  sw.js            service worker: offline + fast reopen
  icons/           home-screen icons
functions/         Cloud Function `chat` (Node 22) -> Claude API
firebase.json      Hosting (site lingi-staging) + rewrites + Functions + Firestore rules
firestore.rules    lingiUsers/{uid} readable/writable only by that user
```

## How it works

- **Sign-in and progress:** Google sign-in through Firebase Auth. Progress is saved to Firestore at `users/{uid}`, and also kept in `localStorage` so the app works offline. The web config loads automatically from Hosting's reserved URL `/__/firebase/init.json`, so nothing needs pasting.
- **Chat:** the app POSTs the last few messages to `/api/chat` with the user's Firebase ID token. The function:
  - verifies the token
  - enforces a daily limit per user (Firestore `chatUsage`, 40 a day by default)
  - adds Max's system prompt
  - calls the Claude API (`claude-opus-5-5`, low effort, with server-side refusal fallback)

  The API key lives only in Secret Manager.
- **Voice:** the phone's own voice (`speechSynthesis`, ko-KR / en-US).
- **Speaking exercise:** the browser's `SpeechRecognition`. It works in Chrome on Android. iPhone Safari support is partial, and the app shows a skip button when it's missing.
- **Inside the Claude artifact preview:** the same file still runs, using Claude's built-in voice, dictation and chat, and with no sign-in ("test mode").

## Deploy to the keep-it-even staging project (one time)

Prerequisites: Node 22, `npm i -g firebase-tools`, `firebase login`, and a project on the Blaze plan (Functions needs it).

1. Put the real project ID in `.firebaserc`, replacing `YOUR-KEEP-IT-EVEN-STAGING-PROJECT-ID`.
2. Create the Hosting site: `firebase hosting:sites:create lingi-staging --project staging`. If you pick another name, change `site` in `firebase.json`.
3. In the Firebase console for that project:
   - **Authentication → Sign-in method → Google:** enable it.
   - **Authentication → Settings → Authorized domains:** add `lingi-staging.web.app`.
   - **Firestore Database:** create it in production mode.
   - **Project settings → Your apps:** add a Web app if none exists. This makes `/__/firebase/init.json` work.
4. Add the Claude API key: `firebase functions:secrets:set ANTHROPIC_API_KEY --project staging`. You need a Claude Console account to get a key at platform.claude.com.
5. Deploy:
   ```
   cd functions && npm ci && cd ..
   firebase deploy --project staging --only hosting,functions,firestore:rules
   ```
6. Open `https://lingi-staging.web.app` on a phone.
   - **iPhone:** Safari → Share → Add to Home Screen.
   - **Samsung:** Chrome → menu → Install app.

Optional settings for the function (asked on first deploy, or put them in `functions/.env.<project>`):
- `CHAT_MODEL`: defaults to `claude-opus-5-5`.
- `CHAT_DAILY_LIMIT`: defaults to `40`.

Also set a budget alert on the GCP project, for example $10 a month.

## Develop

- App: `npx serve public` or `firebase emulators:start`. The chat needs the functions emulator and the secret in `functions/.secret.local`.
- Function tests: `cd functions && npm test`.
