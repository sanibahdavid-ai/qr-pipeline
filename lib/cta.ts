export const RONALDO_CTA_TEXTS: Record<string, string> = {
  FR: "En passant, savais-tu que Cristiano sourit quand tu tapes sur le bouton plus ?",
  EN: "By the way, did you know Cristiano smiles when you tap the plus button?",
  DE: "Übrigens, wusstest du, dass Cristiano lächelt, wenn du auf Plus tippst?",
  ES: "Por cierto, ¿sabías que Cristiano sonríe cuando tocas el botón plus?",
};

export const TIKTOK_CTA_TEXTS: Record<string, string> = {
  FR: "Si tu es fan de ce genre d'histoires football, suis-nous dès maintenant, car TikTok risque de ne plus te montrer notre prochain chef-d'œuvre si tu ne le fais pas.",
  EN: "If you're impressed by football stories like this one, follow us right now, because TikTok might not show you our next masterpiece if you don't.",
  DE: "Wenn dir solche Fußball-Geschichten gefallen, folge uns jetzt, denn TikTok könnte dir unser nächstes Meisterwerk sonst nicht mehr zeigen.",
  ES: "Si te gustan este tipo de historias del fútbol, síguenos ahora mismo, porque TikTok podría no mostrarte nuestra próxima obra maestra si no lo haces.",
};

// CTA Messi Ronaldo (01/12/2026): two sentences, kept together as one block.
// At edit time: Messi dribbling clip on the first sentence, Ronaldo dribbling
// clip on the second; nothing else (no motion design).
export const MESSI_RONALDO_CTA_TEXTS: Record<string, string> = {
  FR: "Si tu aimes Messi, abonne-toi et mets un drapeau de l'Argentine en commentaire. Mais si tu aimes Ronaldo, like, abonne-toi et mets un drapeau du Portugal en commentaire.",
  EN: "If you love Messi, subscribe and drop an Argentina flag in the comments. But if you love Ronaldo, like, subscribe and drop a Portugal flag in the comments.",
  DE: "Wenn du Messi liebst, abonniere und schreib eine Argentinien Flagge in die Kommentare. Aber wenn du Ronaldo liebst, like, abonniere und schreib eine Portugal Flagge in die Kommentare.",
  ES: "Si te gusta Messi, suscríbete y deja una bandera de Argentina en los comentarios. Pero si te gusta Ronaldo, dale like, suscríbete y deja una bandera de Portugal en los comentarios.",
};

// Lowercase, accents and punctuation removed, so auto-captions ("savais tu",
// "sabias") match the canonical text ("savais-tu", "¿sabías").
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Recognises the site's own CTAs and the source videos' keyboard CTAs in any of
// the four languages, however they were transcribed or reworded.
function matchesCta(n: string): boolean {
  const ronaldo = n.includes(" cristiano ") &&
    /\b(sourit|smiles?|lachelt|sonrie)\b/.test(n) &&
    /\bplus\b/.test(n);
  const tiktok = n.includes(" tiktok ") &&
    /\b(chef d oeuvre|masterpiece|meisterwerk|obra maestra)\b/.test(n);
  const keyboard = /\b(ton clavier|your keyboard|deine tastatur|tu teclado)\b/.test(n) ||
    /\blet it finish\b/.test(n);
  const flags = /\b(messi|ronaldo)\b/.test(n) &&
    /\b(drapeau|flag|flagge|bandera)\b/.test(n) &&
    /\b(argentine|argentina|argentinien|portugal)\b/.test(n);
  return ronaldo || tiktok || keyboard || flags;
}

export function isCtaSentence(sentence: string): boolean {
  return matchesCta(` ${normalize(sentence)} `);
}

// Same keyword detection as isCtaSentence, but run over the WHOLE script
// (not one sentence at a time, and with no word-count cap). Catches a
// paraphrased CTA that a rewrite model folded into a longer narrative
// sentence — long enough to dodge isShortCtaSentence's 35-word ceiling —
// so callers can refuse to insert a second CTA on top of it.
export function scriptContainsCta(text: string): boolean {
  return matchesCta(` ${normalize(text)} `);
}

export function splitSentences(text: string): string[] {
  const parts: string[] = [];
  let pos = 0;
  const re = /[.!?…]+["»”)]?\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const chunk = text.slice(pos, m.index + m[0].length).trim();
    if (chunk) parts.push(chunk);
    pos = m.index + m[0].length;
  }
  if (pos < text.length) {
    const tail = text.slice(pos).trim();
    if (tail) parts.push(tail);
  }
  return parts;
}

// A CTA is one short sentence. Above this, a "sentence" is really an
// unpunctuated caption run-on, and dropping it whole would delete the story.
const MAX_CTA_WORDS = 35;

function isShortCtaSentence(sentence: string): boolean {
  return sentence.split(/\s+/).length <= MAX_CTA_WORDS && isCtaSentence(sentence);
}

// Removes just the CTA span inside a run-on, tolerating missing accents,
// hyphens and punctuation ("savais tu", "sabias", "ubrigens").
const CTA_SPANS = [
  /(?:(?:en passant|by the way|[üu]brigens|por cierto)[\s,]*)?¿?\s*(?:savais[\s-]*tu|did you know|wusstest du|sab[ií]as)[^.?!]{0,60}?cristiano[^.?!]{0,60}?\bplus\b(?:\s*(?:button|tippst))?\s*[?.!]?/giu,
  /(?:savais[\s-]*tu|did you know)[^.?!]{0,40}?(?:ton clavier|your keyboard)[^.?!]*[?.!]?/giu,
  /type\s+\w+\s+and let it finish[^.?!]*[?.!]?/giu,
];

export function stripCtaSentences(text: string): string {
  let out = splitSentences(text).filter((s) => !isShortCtaSentence(s)).join(" ");
  for (const re of CTA_SPANS) out = out.replace(re, " ");
  return out.replace(/\s{2,}/g, " ").trim();
}

// Keeps the first CTA block (consecutive CTA sentences, e.g. the two-sentence
// Messi Ronaldo CTA) and drops any later CTA sentence.
export function dedupeCta(text: string): string {
  let state: "before" | "inside" | "after" = "before";
  return splitSentences(text)
    .filter((s) => {
      const cta = isShortCtaSentence(s);
      if (!cta) {
        if (state === "inside") state = "after";
        return true;
      }
      if (state === "after") return false;
      state = "inside";
      return true;
    })
    .join(" ");
}
