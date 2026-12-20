// Lingi backend: one HTTPS function, /api/chat, for the "Ask Max" chat tab.
// The app sends the recent conversation plus the learner's Firebase ID token.
// This function checks the token, enforces a daily per-learner limit, adds Max's
// system prompt and calls the Claude API. The API key lives only in Secret Manager.
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret, defineString, defineInt } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import Anthropic from '@anthropic-ai/sdk';
import { cleanMessages, SYSTEM_PROMPT, todayKey } from './chat-lib.js';

initializeApp();

const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
const CHAT_MODEL = defineString('CHAT_MODEL', { default: 'claude-opus-5-5' });
const CHAT_DAILY_LIMIT = defineInt('CHAT_DAILY_LIMIT', { default: 40 });

export const chat = onRequest(
  { region: 'us-central1', secrets: [ANTHROPIC_API_KEY], maxInstances: 3, timeoutSeconds: 60, memory: '256MiB' },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

    // 1. Who is asking? Only signed-in learners can use the chat.
    const m = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
    if (!m) return res.status(401).json({ error: 'sign_in_required' });
    let uid;
    try { uid = (await getAuth().verifyIdToken(m[1])).uid; }
    catch { return res.status(401).json({ error: 'sign_in_required' }); }

    // 2. Clean the conversation: text only, alternating roles, short.
    const messages = cleanMessages(req.body && req.body.messages);
    if (!messages) return res.status(400).json({ error: 'bad_request' });

    // 3. Daily limit per learner (counter doc chatUsage/{uid}_{YYYY-MM-DD}).
    const db = getFirestore();
    const ref = db.collection('chatUsage').doc(`${uid}_${todayKey()}`);
    const limit = CHAT_DAILY_LIMIT.value();
    const allowed = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const n = snap.exists ? snap.get('count') || 0 : 0;
      if (n >= limit) return false;
      tx.set(ref, { uid, count: FieldValue.increment(1), updated: FieldValue.serverTimestamp() }, { merge: true });
      return true;
    });
    if (!allowed) return res.status(429).json({ error: 'daily_limit' });

    // 4. Ask Claude.
    try {
      const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
      const response = await client.beta.messages.create({
        model: CHAT_MODEL.value(),
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        messages,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });
      if (response.stop_reason === 'refusal') {
        return res.json({ text: 'על זה אני לא יכול לענות. בואי נחזור ללמוד: יש לך שאלה על קוריאנית או אנגלית? 🐼' });
      }
      const text = response.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
      return res.json({ text: text || 'לא הבנתי, אפשר לשאול שוב במילים אחרות? 🐼' });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'busy' });
      if (err instanceof Anthropic.APIError) logger.error('Claude API error', { status: err.status, message: err.message });
      else logger.error('chat failed', err);
      return res.status(502).json({ error: 'upstream' });
    }
  }
);
