import { GroupCategory } from '../types/jivlay';

export const GROUP_CATEGORIES: readonly GroupCategory[] = [
  'Pengajian',
  'Info Wilayah',
  'Komunitas',
  'Ojek dan Transportasi',
  'UMKM dan Jualan',
  'Pendidikan',
  'Kesehatan',
  'Olahraga',
  'Hobi',
  'Sosial dan Kemanusiaan',
] as const;

export const GROUP_FORBIDDEN_ERROR =
  'Nama atau keterangan grup mengandung kata yang tidak diperbolehkan.';

export const GROUP_POST_FORBIDDEN_ERROR =
  'Isi postingan mengandung kata yang tidak diperbolehkan.';

export const GROUP_MAX_NAME_LENGTH = 80;
export const GROUP_MAX_DESCRIPTION_LENGTH = 600;
export const GROUP_MAX_POST_LENGTH = 2000;
export const GROUP_REPORT_REVIEW_THRESHOLD = 5;

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '2': 'z',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '|': 'i',
  '+': 't',
  '(': 'c',
  '€': 'e',
};

/**
 * Unambiguous forbidden terms checked BOTH on normalized tokens AND on
 * space/separator-stripped text (catches "j u d i", "j.u-d_i", "n4rk0b4", "juuudiii").
 */
const STREAM_FORBIDDEN_TERMS: readonly string[] = [
  // Sexual / Pornography
  'bokep',
  'porno',
  'pornografi',
  'ngentot',
  'entot',
  'kontol',
  'memek',
  'jembut',
  'pepek',
  'tetek',
  'bugil',
  'telanjang',
  'colmek',
  'masturbasi',
  'onani',
  'pelacur',
  'lonte',
  'perek',
  'psk',
  'prostitusi',
  'openbo',
  'esekesek',
  'mesum',
  'cabul',
  'perkosa',
  'pemerkosaan',
  'pedofil',
  'incest',
  'hentai',
  'blowjob',
  'handjob',
  'gangbang',
  'dildo',
  'condom',
  'kondom',
  'sange',
  'ngewe',
  'ewean',
  'onlyfans',
  'pornhub',
  'xvideos',
  'xnxx',
  // Violence / Terror
  'pembunuhan',
  'membunuh',
  'bunuhdiri',
  'bacok',
  'gorok',
  'mutilasi',
  'teroris',
  'terorisme',
  'radikalisme',
  'bantai',
  'pembantaian',
  'penyiksaan',
  'siksa',
  'penganiayaan',
  'tawuran',
  'sadis',
  // Gambling
  'judi',
  'judol',
  'judionline',
  'slotgacor',
  'slotonline',
  'togel',
  'totomacau',
  'kasino',
  'casino',
  'maxwin',
  'jackpot',
  'taruhan',
  'bandarjudi',
  'bandartogel',
  'sabungayam',
  'sbobet',
  'pragmatic',
  'zeusgacor',
  'spgacor',
  'bonusnewmember',
  'depo5k',
  'depo10k',
  'rtpslot',
  // Drugs / Narcotics
  'narkoba',
  'narkotika',
  'ganja',
  'ekstasi',
  'heroin',
  'kokain',
  'morfin',
  'psikotropika',
  'pilkoplo',
  'sabusabu',
  'nyabu',
  'nyimeng',
  'cimeng',
  'gelek',
  'inex',
  'putaw',
  'amfetamin',
  'metamfetamin',
  'obatkeras',
  // Fraud / Scams
  'penipu',
  'penipuan',
  'menipu',
  'ditipu',
  'tipuan',
  'scam',
  'scammer',
  'phishing',
  'phising',
  'carding',
  'hackakun',
  'jebolrekening',
  'pinjolilegal',
  'investasibodong',
  'arisanbodong',
  'moneygame',
  'skemaponzi',
  'ponzi',
  'jualrekening',
  'jualktp',
  'jasaretas',
  'bobolbank',
  'uangpalsu',
];

/**
 * Terms that could appear as innocent substrings inside normal words
 * (e.g. "sabun" contains "sabu", "lombok" contains "bom", "brokoli" contains "coli").
 * Matched strictly against whole tokens OR merged sequences of separated single characters
 * (e.g. "b o m", "s a b u", "s 3 k s").
 */
const TOKEN_ONLY_FORBIDDEN_TERMS: readonly string[] = [
  'sex',
  'seks',
  'seksi',
  'sexy',
  'porn',
  'nude',
  'boob',
  'boobs',
  'dick',
  'cock',
  'pussy',
  'fuck',
  'bitch',
  'anal',
  'oral',
  'coli',
  'bo',
  'vcs',
  'bug',
  'bunuh',
  'mati',
  'bom',
  'slot',
  'gacor',
  'bet',
  'betting',
  'poker',
  'domino',
  'qq',
  'sabu',
  'shabu',
  'weed',
  'meth',
  'cocaine',
  'lsd',
  'tipu',
  'hoax',
  'fraud',
  'scam',
  'babi',
  'anjing',
  'bangsat',
  'bajingan',
  'goblok',
  'tolol',
  'kampret',
  'asu',
];

function applyLeetMap(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

function collapseRepeats(input: string): string {
  // Collapse 2+ consecutive identical letters into 1 (e.g. "juuudiii" -> "judi", "sslot" -> "slot")
  return input.replace(/(.)\1+/g, '$1');
}

function normalizeBase(text: string): string {
  return applyLeetMap(
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );
}

/**
 * Joins runs of single/short separated characters so patterns like "j u d i",
 * "s.e.k.s", "b-0-k-3-p", "n 4 r k 0 b 4" turn into contiguous tokens.
 */
function mergeSeparatedShortTokens(rawTokens: string[]): string[] {
  const merged: string[] = [];
  let buffer = '';
  for (const tok of rawTokens) {
    if (tok.length <= 2) {
      buffer += tok;
    } else {
      if (buffer.length >= 2) {
        merged.push(buffer);
      }
      buffer = '';
      merged.push(tok);
    }
  }
  if (buffer.length >= 2) {
    merged.push(buffer);
  }
  return merged;
}

export interface ProfanityCheckResult {
  blocked: boolean;
  matchedTerm?: string;
}

/**
 * Hardened Indonesian & English moderation filter covering:
 * sexual content, violence, gambling, drugs, and fraud/scams.
 * Catches spaced letters ("j u d i"), punctuation separators ("j.u-d_i"),
 * repeated letters ("juuudiii"), and leetspeak ("n4rk0b4", "b0k3p").
 */
export function checkGroupForbiddenWords(text: string): ProfanityCheckResult {
  if (!text || !text.trim()) return { blocked: false };

  const normalized = normalizeBase(text);

  // Split into alphanumeric-only letter tokens (preserving separators as boundaries)
  const rawTokens = normalized
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const expandedTokens = new Set<string>();
  for (const tok of rawTokens) {
    expandedTokens.add(tok);
    expandedTokens.add(collapseRepeats(tok));
  }
  for (const tok of mergeSeparatedShortTokens(rawTokens)) {
    expandedTokens.add(tok);
    expandedTokens.add(collapseRepeats(tok));
  }

  // Also check punctuation-glued single tokens like "j.u.d.i" or "s_3_k_s"
  const whitespaceParts = normalized.split(/\s+/).filter(Boolean);
  for (const part of whitespaceParts) {
    const lettersOnly = part.replace(/[^a-z]/g, '');
    if (lettersOnly) {
      expandedTokens.add(lettersOnly);
      expandedTokens.add(collapseRepeats(lettersOnly));
    }
  }

  // Check token-only list strictly against complete normalized tokens
  for (const term of TOKEN_ONLY_FORBIDDEN_TERMS) {
    const collapsedTerm = collapseRepeats(term);
    if (expandedTokens.has(term) || expandedTokens.has(collapsedTerm)) {
      return { blocked: true, matchedTerm: term };
    }
  }

  // Check unambiguous terms against both tokens AND full separator-stripped stream
  const fullStream = normalized.replace(/[^a-z]/g, '');
  const collapsedStream = collapseRepeats(fullStream);

  for (const term of STREAM_FORBIDDEN_TERMS) {
    const collapsedTerm = collapseRepeats(term);
    if (
      expandedTokens.has(term) ||
      expandedTokens.has(collapsedTerm) ||
      fullStream.includes(term) ||
      collapsedStream.includes(collapsedTerm)
    ) {
      return { blocked: true, matchedTerm: term };
    }
  }

  // Catch repeated "x" / "b o" / "open bo" across token boundaries
  if (expandedTokens.has('open') && expandedTokens.has('bo')) {
    return { blocked: true, matchedTerm: 'open bo' };
  }

  return { blocked: false };
}

export function isValidGroupCategory(value: string): value is GroupCategory {
  return (GROUP_CATEGORIES as readonly string[]).includes(value);
}
