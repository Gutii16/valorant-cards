/**
 * Fast, accent- and leetspeak-aware Spanish + English profanity & hate-speech filter
 * for user-editable profile fields (bio, collectorTitle) and trade notes.
 */

const BLOCKED_WORDS: readonly string[] = [
  // Spanish profanity & insults
  "puta",
  "puto",
  "putas",
  "putos",
  "putada",
  "hijoputa",
  "hdp",
  "gilipollas",
  "subnormal",
  "retrasado",
  "retrasada",
  "mongolo",
  "mongola",
  "maricon",
  "marica",
  "maricones",
  "bollera",
  "cabron",
  "cabrona",
  "cabrones",
  "capullo",
  "capullos",
  "joder",
  "follar",
  "follada",
  "follado",
  "polla",
  "pollas",
  "cipote",
  "cono",
  "coño",
  "chocho",
  "zorra",
  "zorras",
  "perra",
  "pendejo",
  "pendeja",
  "culero",
  "culera",
  "verga",
  "vergas",
  "chinga",
  "chingar",
  "chingada",
  "mierda",
  "cagada",
  "soplapollas",
  "comepollas",
  "chupapollas",
  "mamaguevo",
  "malparido",
  "gonorrea",
  "sudaca",
  "panchito",
  "moro",
  "gitano",
  "nazi",
  "hitler",
  "violador",
  "violar",
  "pedofilo",
  "pedofila",
  "suicidate",
  "matate",
  // English severe profanity & slurs
  "fuck",
  "fucker",
  "fucking",
  "motherfucker",
  "bitch",
  "bitches",
  "cunt",
  "dick",
  "cock",
  "pussy",
  "whore",
  "slut",
  "faggot",
  "fag",
  "nigger",
  "nigga",
  "retard",
  "retarded",
  "kys",
  "kill yourself",
];

function normalizeForProfanityCheck(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents (á->a, ñ->n)
    .replace(/0/g, "o")
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1") // collapse "puuuuta" -> "puuta"
    .replace(/\s+/g, " ")
    .trim();
}

function collapseAllRepeats(word: string): string {
  return word.replace(/(.)\1+/g, "$1");
}

const SINGLE_WORD_SET = new Set(
  BLOCKED_WORDS.filter((w) => !w.includes(" ")).map((w) =>
    w
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
  ),
);

const COLLAPSED_WORD_SET = new Set(Array.from(SINGLE_WORD_SET, (w) => collapseAllRepeats(w)));

const MULTI_WORD_PHRASES = BLOCKED_WORDS.filter((w) => w.includes(" ")).map((w) =>
  normalizeForProfanityCheck(w),
);

export function containsProfanity(text: string): boolean {
  if (!text || text.trim().length === 0) return false;
  const normalized = normalizeForProfanityCheck(text);
  if (!normalized) return false;

  for (const phrase of MULTI_WORD_PHRASES) {
    if (normalized.includes(phrase)) return true;
  }

  const tokens = normalized.split(" ");
  let singleLetterRun = "";
  for (const token of tokens) {
    if (!token) continue;
    if (token.length === 1) {
      singleLetterRun += token;
      if (singleLetterRun.length >= 3 && SINGLE_WORD_SET.has(singleLetterRun)) return true;
      const collapsedRun = collapseAllRepeats(singleLetterRun);
      if (collapsedRun.length >= 4 && COLLAPSED_WORD_SET.has(collapsedRun)) return true;
    } else {
      singleLetterRun = "";
    }
    if (SINGLE_WORD_SET.has(token)) return true;
    const collapsed = collapseAllRepeats(token);
    if (collapsed.length >= 4 && COLLAPSED_WORD_SET.has(collapsed)) return true;
  }

  return false;
}

export const PROFANITY_ERROR_MESSAGE =
  "El texto contiene palabras no permitidas en la comunidad GutaCrew.";
