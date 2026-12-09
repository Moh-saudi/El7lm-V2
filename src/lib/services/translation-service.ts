/**
 * Translation service for opportunities and platform entities
 * Translates Arabic text into en, fr, es, pt with UTF-8 safe chunking (<=200 chars)
 * so MyMemory's 500-byte query limit is never exceeded and provider error banners never leak.
 */

export interface TranslatedFields {
  title: string;
  description: string;
  requirements?: string;
}

export type OpportunityTranslations = Record<'en' | 'fr' | 'es' | 'pt', TranslatedFields>;

const TARGET_LANGUAGES = ['en', 'fr', 'es', 'pt'] as const;

// Arabic UTF-8 uses 2 bytes/char; keeping chunks <= 200 chars stays safely under MyMemory's 500-byte limit.
const MAX_CHUNK_CHARS = 200;

const PROVIDER_ERROR_PATTERNS = [
  /MYMEMORY WARNING/i,
  /QUERY LENGTH LIMIT/i,
  /MAX ALLOWED QUERY/i,
  /QUOTA FINISHED/i,
  /INVALID LANGUAGE PAIR/i,
  /PLEASE SELECT TWO DISTINCT LANGUAGES/i,
];

function isProviderErrorText(value: string): boolean {
  return PROVIDER_ERROR_PATTERNS.some((re) => re.test(value));
}

/**
 * Split long text into <= maxChars chunks while preserving paragraph breaks and sentence boundaries.
 */
function splitIntoSafeChunks(text: string, maxChars = MAX_CHUNK_CHARS): { chunk: string; separator: string }[] {
  const lines = text.split(/(\r?\n)/);
  const items: { chunk: string; separator: string }[] = [];

  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i] ?? '';
    const newlineSep = lines[i + 1] ?? '';

    if (!line.trim()) {
      if (newlineSep && items.length > 0) {
        items[items.length - 1].separator += newlineSep;
      }
      continue;
    }

    if (line.length <= maxChars) {
      items.push({ chunk: line, separator: newlineSep });
      continue;
    }

    // Split long line on sentence punctuation or commas/spaces
    const sentences = line.split(/(?<=[.!?؟،؛,])\s+/);
    let current = '';

    const pushSegment = (seg: string, sep: string) => {
      if (seg.length <= maxChars) {
        items.push({ chunk: seg, separator: sep });
        return;
      }
      // Hard word-wrap if a single clause exceeds maxChars
      const words = seg.split(/\s+/);
      let buf = '';
      for (const w of words) {
        const next = buf ? `${buf} ${w}` : w;
        if (next.length > maxChars && buf) {
          items.push({ chunk: buf, separator: ' ' });
          buf = w;
        } else {
          buf = next;
        }
      }
      if (buf) items.push({ chunk: buf, separator: sep });
    };

    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentence = sentences[sIdx];
      const next = current ? `${current} ${sentence}` : sentence;
      if (next.length > maxChars && current) {
        pushSegment(current, ' ');
        current = sentence;
      } else {
        current = next;
      }
    }
    if (current) {
      pushSegment(current, newlineSep);
    }
  }

  return items;
}

async function translateSingleChunk(chunk: string, targetLang: string, sourceLang: string): Promise<string> {
  const trimmed = chunk.trim();
  if (!trimmed) return chunk;

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=${sourceLang}|${targetLang}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 86400 },
    });

    if (res.ok) {
      const data = await res.json();
      const statusNum = Number(data?.responseStatus ?? 200);
      const translated = data?.responseData?.translatedText;
      if (
        statusNum === 200 &&
        translated &&
        typeof translated === 'string' &&
        !isProviderErrorText(translated)
      ) {
        return translated.trim();
      }
    }
  } catch (err) {
    console.warn(`[translateText] Chunk translation failed for ${targetLang}:`, err);
  }

  return trimmed;
}

/**
 * Translate a text string of arbitrary length safely without triggering 500-byte limits.
 */
export async function translateText(text: string, targetLang: string, sourceLang = 'ar'): Promise<string> {
  if (!text || !text.trim()) return '';
  if (targetLang === sourceLang) return text;

  const chunks = splitIntoSafeChunks(text.trim(), MAX_CHUNK_CHARS);
  if (chunks.length === 0) return '';

  const translatedParts: string[] = [];
  for (const { chunk, separator } of chunks) {
    const translatedChunk = await translateSingleChunk(chunk, targetLang, sourceLang);
    translatedParts.push(translatedChunk + separator);
  }

  return translatedParts.join('').trim();
}

/**
 * Translate all text fields of an opportunity into all supported platform languages
 */
export async function translateOpportunityFields(
  title: string,
  description?: string | null,
  requirements?: string | null
): Promise<OpportunityTranslations> {
  const result: Partial<OpportunityTranslations> = {};

  await Promise.all(
    TARGET_LANGUAGES.map(async (lang) => {
      const [tTitle, tDesc, tReq] = await Promise.all([
        translateText(title, lang),
        description ? translateText(description, lang) : Promise.resolve(''),
        requirements ? translateText(requirements, lang) : Promise.resolve(undefined),
      ]);

      result[lang] = {
        title: tTitle || title,
        description: tDesc || (description ?? ''),
        ...(tReq ? { requirements: tReq } : {}),
      };
    })
  );

  return result as OpportunityTranslations;
}
