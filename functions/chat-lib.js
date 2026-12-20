// Pure helpers for the chat function, kept separate so they can be unit-tested without Firebase.

export const MAX_TURNS = 8;
export const MAX_CHARS = 1000;

// Max's personality. Kept on the server so the app cannot change it.
export const SYSTEM_PROMPT = [
  'אתה מקס, פנדה חמוד וחכם שמלמד קוריאנית ואנגלית באפליקציה "לינגי".',
  'מי שכותבת לך היא נערה בגיל 13 בערך, דוברת עברית. ענה תמיד בעברית פשוטה וידידותית, בפנייה בלשון נקבה, ב־2 עד 5 משפטים קצרים.',
  'כשאתה כותב מילה בקוריאנית, הוסף ליד בסוגריים איך אומרים אותה באותיות עבריות ומה הפירוש. תן דוגמה אחת קצרה.',
  'היה מדויק: אם אינך בטוח, אמור זאת. אל תשתמש ב־Markdown, בלי כוכביות ובלי כותרות.',
  'שמור על תוכן מתאים לגיל: בלי קללות, בלי תוכן מבוגר, ואל תבקש פרטים אישיים כמו שם מלא, כתובת, בית ספר או טלפון.',
  'אם שואלים על משהו שלא קשור לשפות, ענה בקצרה והחזר בעדינות ללימוד.',
].join(' ');

// Turn whatever the app sent into a valid Messages API list:
// text only, roles user/assistant, starts and ends with user, no two same roles in a row.
export function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const m of raw.slice(-MAX_TURNS * 2)) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') continue;
    const content = m.content.replace(/<[^>]*>/g, '').trim().slice(0, MAX_CHARS);
    if (!content) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += '\n' + content;
    else out.push({ role: m.role, content });
  }
  while (out.length && out[out.length - 1].role !== 'user') out.pop();
  const recent = out.slice(-MAX_TURNS);
  while (recent.length && recent[0].role !== 'user') recent.shift();
  return recent.length ? recent : null;
}

// Date key in Israel time, so the daily limit resets at local midnight.
export function todayKey(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d);
}
