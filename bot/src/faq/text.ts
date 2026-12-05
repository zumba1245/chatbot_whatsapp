const STOP_WORDS = new Set([
  "a",
  "al",
  "algo",
  "algun",
  "alguna",
  "algunas",
  "algunos",
  "buenas",
  "buenos",
  "con",
  "de",
  "del",
  "dias",
  "el",
  "en",
  "es",
  "esa",
  "ese",
  "eso",
  "esta",
  "estan",
  "estas",
  "este",
  "esto",
  "estos",
  "favor",
  "gracias",
  "la",
  "las",
  "le",
  "les",
  "lo",
  "los",
  "mi",
  "mis",
  "noches",
  "o",
  "para",
  "pero",
  "por",
  "que",
  "se",
  "ser",
  "sin",
  "son",
  "su",
  "sus",
  "tardes",
  "tu",
  "tus",
  "un",
  "una",
  "unas",
  "unos",
  "y",
]);

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function tokenizeText(value: string): string[] {
  return normalizeText(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}
