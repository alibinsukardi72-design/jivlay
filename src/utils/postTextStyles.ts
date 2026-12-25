export type PostTextBgId =
  | 'none'
  | 'aurora'
  | 'sunset'
  | 'ocean'
  | 'emerald'
  | 'berry'
  | 'gold'
  | 'midnight'
  | 'lavender'
  | 'coral'
  | 'lime'
  | 'solid-dark';

export type PostTextFontId =
  | 'modern'
  | 'classic'
  | 'bold'
  | 'italic'
  | 'handwriting'
  | 'mono';

export type PostTextColorId =
  | 'white'
  | 'dark'
  | 'yellow'
  | 'pink'
  | 'cyan'
  | 'violet'
  | 'emerald'
  | 'orange';

export interface PostTextBackgroundPreset {
  id: PostTextBgId;
  label: string;
  cardClass: string;
  swatchClass: string;
  defaultColor: PostTextColorId;
}

export interface PostTextFontPreset {
  id: PostTextFontId;
  label: string;
  fontClass: string;
}

export interface PostTextColorPreset {
  id: PostTextColorId;
  label: string;
  textClass: string;
  swatchClass: string;
}

export const POST_TEXT_BACKGROUNDS: PostTextBackgroundPreset[] = [
  {
    id: 'none',
    label: 'Polos',
    cardClass: '',
    swatchClass: 'bg-white/[0.08] border border-white/25',
    defaultColor: 'white',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    cardClass: 'bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-400',
    swatchClass: 'bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-400',
    defaultColor: 'white',
  },
  {
    id: 'sunset',
    label: 'Senja',
    cardClass: 'bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600',
    swatchClass: 'bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600',
    defaultColor: 'white',
  },
  {
    id: 'ocean',
    label: 'Samudra',
    cardClass: 'bg-gradient-to-br from-blue-600 via-sky-500 to-teal-400',
    swatchClass: 'bg-gradient-to-br from-blue-600 via-sky-500 to-teal-400',
    defaultColor: 'white',
  },
  {
    id: 'emerald',
    label: 'Zamrud',
    cardClass: 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600',
    swatchClass: 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600',
    defaultColor: 'white',
  },
  {
    id: 'berry',
    label: 'Berry',
    cardClass: 'bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600',
    swatchClass: 'bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600',
    defaultColor: 'white',
  },
  {
    id: 'gold',
    label: 'Emas',
    cardClass: 'bg-gradient-to-br from-amber-300 via-orange-300 to-rose-300',
    swatchClass: 'bg-gradient-to-br from-amber-300 via-orange-300 to-rose-300',
    defaultColor: 'dark',
  },
  {
    id: 'midnight',
    label: 'Malam',
    cardClass: 'bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900',
    swatchClass: 'bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900',
    defaultColor: 'white',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    cardClass: 'bg-gradient-to-br from-indigo-400 via-purple-400 to-pink-300',
    swatchClass: 'bg-gradient-to-br from-indigo-400 via-purple-400 to-pink-300',
    defaultColor: 'dark',
  },
  {
    id: 'coral',
    label: 'Koral',
    cardClass: 'bg-gradient-to-br from-rose-300 via-red-300 to-amber-200',
    swatchClass: 'bg-gradient-to-br from-rose-300 via-red-300 to-amber-200',
    defaultColor: 'dark',
  },
  {
    id: 'lime',
    label: 'Segar',
    cardClass: 'bg-gradient-to-br from-lime-300 via-emerald-300 to-teal-400',
    swatchClass: 'bg-gradient-to-br from-lime-300 via-emerald-300 to-teal-400',
    defaultColor: 'dark',
  },
  {
    id: 'solid-dark',
    label: 'Hitam',
    cardClass: 'bg-slate-950 border border-white/15',
    swatchClass: 'bg-slate-950 border border-white/25',
    defaultColor: 'white',
  },
];

export const POST_TEXT_FONTS: PostTextFontPreset[] = [
  {
    id: 'classic',
    label: 'Klasik',
    fontClass: "font-['Playfair_Display',Georgia,serif]",
  },
  {
    id: 'modern',
    label: 'Modern',
    fontClass: 'font-sans font-medium',
  },
  {
    id: 'bold',
    label: 'Tebal',
    fontClass: 'font-display font-bold',
  },
  {
    id: 'italic',
    label: 'Miring',
    fontClass: "font-['Playfair_Display',Georgia,serif] italic",
  },
  {
    id: 'handwriting',
    label: 'Tulis Tangan',
    fontClass: "font-['Caveat',cursive]",
  },
  {
    id: 'mono',
    label: 'Mesin Tik',
    fontClass: 'font-mono',
  },
];

export const POST_TEXT_COLORS: PostTextColorPreset[] = [
  {
    id: 'white',
    label: 'Putih',
    textClass: 'text-white',
    swatchClass: 'bg-white border border-slate-300/60',
  },
  {
    id: 'dark',
    label: 'Hitam',
    textClass: 'text-slate-900',
    swatchClass: 'bg-slate-900 border border-white/30',
  },
  {
    id: 'yellow',
    label: 'Kuning',
    textClass: 'text-yellow-300',
    swatchClass: 'bg-yellow-300 border border-yellow-100/40',
  },
  {
    id: 'pink',
    label: 'Pink',
    textClass: 'text-pink-300',
    swatchClass: 'bg-pink-300 border border-pink-100/40',
  },
  {
    id: 'cyan',
    label: 'Biru Muda',
    textClass: 'text-cyan-300',
    swatchClass: 'bg-cyan-300 border border-cyan-100/40',
  },
  {
    id: 'violet',
    label: 'Ungu',
    textClass: 'text-violet-200',
    swatchClass: 'bg-violet-300 border border-violet-100/40',
  },
  {
    id: 'emerald',
    label: 'Hijau',
    textClass: 'text-emerald-300',
    swatchClass: 'bg-emerald-300 border border-emerald-100/40',
  },
  {
    id: 'orange',
    label: 'Oranye',
    textClass: 'text-orange-200',
    swatchClass: 'bg-orange-300 border border-orange-100/40',
  },
];

export function getPostTextBackground(id?: string): PostTextBackgroundPreset {
  return POST_TEXT_BACKGROUNDS.find((b) => b.id === id) ?? POST_TEXT_BACKGROUNDS[0];
}

export function getPostTextFont(id?: string): PostTextFontPreset | undefined {
  if (!id) return undefined;
  return POST_TEXT_FONTS.find((f) => f.id === id);
}

export function getPostTextColor(id?: string): PostTextColorPreset | undefined {
  if (!id) return undefined;
  return POST_TEXT_COLORS.find((c) => c.id === id);
}
