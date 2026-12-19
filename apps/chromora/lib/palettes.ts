// Palette library: curated + deterministic infinite generation + search/filter engine.
import { colorName, colorFamily, hexToHsl, hexDistance, parseColor, normalizeHex, isWarm, psychology, type Family } from "./color";
import { generatePalette, mulberry32, hashString, assignRoles, scorePalette, type Mode } from "./harmony";

export type Palette = {
  id: string; name: string; category: string; tags: string[]; colors: string[];
  source: "curated" | "generated" | "custom" | "community"; creator: string; createdAt: number; // epoch days
};
export type Category = { id: string; name: string; blurb: string; swatch: string[]; tint: string };

export const CATEGORIES: Category[] = [
  { id: "minimal", name: "Minimal & Clean", blurb: "Quiet neutrals with room to breathe", swatch: ["#F7F5F0", "#E8E4DB", "#C9C3B6", "#6B665E", "#1F1D1A"], tint: "#C9C3B6" },
  { id: "modern", name: "Modern & Contemporary", blurb: "Confident product-grade color", swatch: ["#635BFF", "#A5A0FF", "#FFB86B", "#F8F7FF", "#25233A"], tint: "#635BFF" },
  { id: "luxury", name: "Luxury & Premium", blurb: "Deep tones, gold and restraint", swatch: ["#0B0B0D", "#1C1A17", "#B8924A", "#E6CF9B", "#F5EEDC"], tint: "#B8924A" },
  { id: "dark", name: "Dark & Moody", blurb: "Nocturnal palettes with glowing accents", swatch: ["#0D1117", "#161B22", "#21262D", "#58A6FF", "#C9D1D9"], tint: "#58A6FF" },
  { id: "pastel", name: "Pastel Dreams", blurb: "Soft, airy and gently sweet", swatch: ["#F8C8DC", "#FDE2E4", "#E2ECE9", "#BEE1E6", "#DFE7FD"], tint: "#F8C8DC" },
  { id: "vibrant", name: "Vibrant & Bold", blurb: "Saturated, loud and joyful", swatch: ["#FF006E", "#FB5607", "#FFBE0B", "#8338EC", "#3A86FF"], tint: "#FF006E" },
  { id: "nature", name: "Nature Inspired", blurb: "Forests, lakes and wild meadows", swatch: ["#1B4332", "#2D6A4F", "#52B788", "#B7E4C7", "#D8F3DC"], tint: "#52B788" },
  { id: "earthy", name: "Earthy & Organic", blurb: "Clay, moss, sand and spice", swatch: ["#8C3B2A", "#C8643F", "#E3A857", "#F2D8B0", "#5A3E2B"], tint: "#C8643F" },
  { id: "retro", name: "Retro & Vintage", blurb: "Mid-century warmth and nostalgia", swatch: ["#264653", "#2A9D8F", "#E9C46A", "#F4A261", "#E76F51"], tint: "#E9C46A" },
  { id: "futuristic", name: "Futuristic", blurb: "Neon on deep space", swatch: ["#0A0F1F", "#1B2A4A", "#00E5FF", "#FF2E97", "#B6FF00"], tint: "#00E5FF" },
  { id: "corporate", name: "Corporate & Professional", blurb: "Trustworthy, ordered, board-ready", swatch: ["#0B2545", "#13315C", "#134074", "#8DA9C4", "#EEF4ED"], tint: "#134074" },
  { id: "creative", name: "Creative & Artistic", blurb: "Gallery, print and studio energy", swatch: ["#1E1E1E", "#F2C14E", "#E4572E", "#2E86AB", "#F5F0E6"], tint: "#E4572E" },
  { id: "neutrals", name: "Elegant Neutrals", blurb: "Stone, sand and soft taupe", swatch: ["#F5F1EA", "#E3DBCF", "#C9BBA8", "#8E7F6D", "#3D342B"], tint: "#C9BBA8" },
  { id: "warm", name: "Warm & Cozy", blurb: "Firelight, honey and cinnamon", swatch: ["#3D1C00", "#8A3B12", "#E07B39", "#F5B971", "#FFF0D6"], tint: "#E07B39" },
  { id: "cool", name: "Cool & Calm", blurb: "Glacial blues and sea glass", swatch: ["#0B2A4A", "#1D5A8C", "#5BA4D6", "#B7DDF2", "#F0F9FF"], tint: "#5BA4D6" },
  { id: "mono", name: "Monochromatic", blurb: "One hue, five tones", swatch: ["#1E1B4B", "#312E81", "#4F46E5", "#A5B4FC", "#EEF2FF"], tint: "#4F46E5" },
  { id: "gradient", name: "Gradient Collections", blurb: "Colors made to blend", swatch: ["#FF512F", "#DD2476", "#F09819", "#FFD452"], tint: "#DD2476" },
  { id: "seasonal", name: "Seasonal Collections", blurb: "Spring bloom to winter frost", swatch: ["#FFB7C5", "#CDEAC0", "#FFF1C1", "#B8E0D2", "#F4A6C0"], tint: "#FFB7C5" },
];
export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[1];

// name | category | colors | extra tags
const RAW = `
Paper Studio|minimal|F7F5F0 E8E4DB C9C3B6 6B665E 1F1D1A|editorial,portfolio
Quiet Linen|minimal|FAFAF7 ECEAE4 D3D0C7 9A968C 2E2C29|website,beige
Soft Chalk|minimal|F4F4F2 DADAD6 B8B8B2 7A7A76 242422|presentation
Oat Milk|minimal|FBF8F3 EFE7DA D9C9B1 8C7B66 3A322A|beige,cafe
Cloud Mono|minimal|FFFFFF F1F3F5 DEE2E6 868E96 212529|dashboard,saas
Single Ink Accent|minimal|FAF9F7 E9E7E2 D8D5CE 6C63FF 1F1F1F|portfolio,website
Indigo Studio|modern|635BFF A5A0FF FFB86B F8F7FF 25233A|saas,website,fintech
Electric Mint|modern|0F172A 1E293B 10B981 6EE7B7 F1F5F9|saas,dashboard
Citrus Tech|modern|111827 F97316 FDBA74 FFF7ED 4B5563|startup,app
Cobalt Pop|modern|1D4ED8 60A5FA E0F2FE F59E0B 0B1220|landing,saas
Rosewood Studio|modern|2D1B2E E0457B F6A5C0 FCEEF3 5B3A5A|agency,brand
Graphite Lime|modern|18181B 3F3F46 A3E635 ECFCCB FAFAFA|dashboard,developer
Black Gold|luxury|0B0B0D 1C1A17 B8924A E6CF9B F5EEDC|gold,brand
Velvet Emerald|luxury|0A2F26 14513F C9A85C EFE3C2 F8F3E6|gold,hotel
Midnight Bordeaux|luxury|1B0A12 4A1424 8C2F4A D6B67A F6EBDD|wine,fashion
Royal Sapphire|luxury|0B1B3A 1B3B73 C6A15B EADFC4 FAF6EC|gold,jewelry
Opal Noir|luxury|12101A 2B2540 7C6BA8 D9C9A3 F3EEE3|perfume
Champagne Rose|luxury|3A2A2E 9E6B6F D9AFA4 F2DCCF FBF3EC|wedding,beauty
Nightfall|dark|0D1117 161B22 21262D 58A6FF C9D1D9|dashboard,developer
Obsidian Violet|dark|0E0B16 1B1530 33264F 8B5CF6 E9E3FF|dark mode,purple
Ember Dark|dark|120B0B 2A1414 5C2A22 FF6B3D FFD9C7|poster
Deep Sea Dark|dark|06141B 0B2A36 11495C 22B8CF D6F5FA|dashboard,ocean
Graphite Mint|dark|101214 1B1F23 2B3137 3DDC97 E6EAEE|developer,terminal
Midnight Plum|dark|14091A 2A1236 4A1F5E E040FB F5D9FF|music,event
Cotton Candy|pastel|FFD6E0 FFEFCF FDFFB6 CAFFBF 9BF6FF|kids,sweet
Macaron|pastel|F8C8DC FDE2E4 E2ECE9 BEE1E6 DFE7FD|cafe,bakery
Sorbet Morning|pastel|FFDAB9 FFC8DD FFAFCC BDE0FE A2D2FF|social media
Lavender Haze|pastel|E6DEF7 D0C1EE B8A5E3 F6EEFC 8C7AB8|lavender,soft
Mint Cream|pastel|D8F3DC B7E4C7 95D5B2 F1FAEE A8DADC|wellness,spa
Peach Fizz|pastel|FFE5D9 FFCAD4 F4ACB7 9D8189 D8E2DC|wedding,beauty
Pop Riot|vibrant|FF006E FB5607 FFBE0B 8338EC 3A86FF|poster,youth
Tropical Punch|vibrant|F72585 B5179E 7209B7 3A0CA3 4CC9F0|party,festival
Citrus Burst|vibrant|FF9F1C FFBF69 CBF3F0 2EC4B6 E71D36|food,summer
Neon Carnival|vibrant|FF3CAC 784BA0 2B86C5 00F5D4 FEE440|event,music
Solar Flare|vibrant|FF4800 FF8500 FFB700 FFD60A 003566|sport,energy
Jewel Box|vibrant|00A896 02C39A F0F3BD 05668D 028090|brand,fresh
Deep Forest|nature|1B4332 2D6A4F 52B788 B7E4C7 D8F3DC|forest,green
Alpine Lake|nature|0B3C49 2E7D8C 8FC1B5 D9E8DD F4F1E8|lake,travel
Meadow|nature|283618 606C38 FEFAE0 DDA15E BC6C25|organic,farm
Coastline|nature|03045E 0077B6 00B4D8 90E0EF CAF0F8|ocean blue,beach
Wildflower|nature|5F0F40 9A031E FB8B24 E36414 0F4C5C|garden,floral
Mossy Stone|nature|3A4F41 5F7A61 A3B18A DAD7CD EDEAE0|forest green,calm
Terracotta Sun|earthy|8C3B2A C8643F E3A857 F2D8B0 5A3E2B|sunset orange,clay
Desert Clay|earthy|6B4F3A A67B5B D4B896 EDE0D0 3E2C20|interior,beige
Olive Grove|earthy|2E2A1B 4A4E2A 7C8148 B5B97F E6E4C8|organic,food
Spice Market|earthy|3C2415 7F2F1B B5532D D98E3A F0C987|food,restaurant
Adobe|earthy|3F4A3C 7D8F69 B35A3C D9A07A F0D9B5|interior,boho
Canyon Dusk|earthy|5E3023 895737 C08552 DEB887 F3E9DC|interior,warm
70s Sunset|retro|264653 2A9D8F E9C46A F4A261 E76F51|sunset orange,poster
Diner Booth|retro|1D3557 457B9D A8DADC F1FAEE E63946|poster,diner
Cassette|retro|233D4D 619B8A A1C181 FCCA46 FE7F2D|music,album
Atomic Age|retro|003049 D62828 F77F00 FCBF49 EAE2B7|poster,vintage
Vintage Postcard|retro|3D405B 81B29A F2CC8F E07A5F F4F1DE|travel,editorial
Mod Rec Room|retro|355070 6D597A B56576 E56B6F EAAC8B|interior,album
Cyber Grid|futuristic|0A0F1F 1B2A4A 00E5FF FF2E97 B6FF00|neon,gaming
Neon Horizon|futuristic|0B0A1F 2E1A5C 7B2FF7 F107A3 00F0FF|synthwave,neon
Hologram|futuristic|0A1020 3A86FF 8338EC 00F5D4 E0FBFC|ai,tech
Ion Drive|futuristic|050816 11183B 4361EE 4CC9F0 CDF3FF|space,tech
Terminal Green|futuristic|020B05 0B2E13 00CC55 7CFFB2 D6FFE6|developer,terminal
Chrome Dawn|futuristic|12121C 3D3D5C 9A8CFF FF8AD8 F0F0FF|ai,product
Boardroom Navy|corporate|0B2545 13315C 134074 8DA9C4 EEF4ED|presentation,business
Trust Blue|corporate|003B73 0074B7 60A3D9 BFD7ED F5F9FC|fintech,bank
Ledger Green|corporate|0B3D2E 1B6B4F 5BA583 D4E8DC F7FAF8|finance,bank
Slate & Teal|corporate|1F2933 3E4C59 0E7C86 7BC8C5 F0F4F8|healthcare,saas
Executive Wine|corporate|3B1C32 6A1B4D 9C4668 D9C2CC F7F3F5|consulting,legal
Steel Orange|corporate|22303C 4A6572 F9AA33 E8EDF1 FFFFFF|industrial,logistics
Gouache|creative|1D3557 457B9D A8DADC F1FAEE E63946|illustration,poster
Atelier|creative|2B2D42 8D99AE EDF2F4 EF233C D90429|editorial,poster
Riso Sunrise|creative|FF6F91 FF9671 FFC75F F9F871 008F7A|print,illustration
Bauhaus Study|creative|1E1E1E F2C14E E4572E 2E86AB F5F0E6|poster,design
Ink & Watercolor|creative|22223B 4A4E69 9A8C98 C9ADA7 F2E9E4|illustration,editorial
Gallery Pop|creative|7400B8 5E60CE 56CFE1 80FFDB FF99C8|art,social media
Warm Stone|neutrals|F5F1EA E3DBCF C9BBA8 8E7F6D 3D342B|beige,interior
Greige|neutrals|F2EFEA D9D3CA B5ADA1 8A8378 4A453E|interior,minimal
Sandstone|neutrals|F7F0E6 E6D5BC CDB08A A18462 5C4A33|beige,brand
Pebble|neutrals|F3F4F1 DCDDD8 BFC0B9 8E8F88 3B3C38|portfolio,minimal
Mocha Cream|neutrals|FAF3EB E8D5C4 C7A98F 8B6B52 3E2C22|coffee,cafe
Ash Rose|neutrals|F5EFEE E0D0CE C3A9A6 8E6F6D 453433|beauty,wedding
Golden Hour|warm|3D1C00 8A3B12 E07B39 F5B971 FFF0D6|sunset orange,cozy
Cinnamon Spice|warm|5C1F0F A63D1E E0773F F4B678 FCEBD4|autumn,food
Fireside|warm|2B0D0A 7A1F18 D1451F F59A3D FFD9A0|poster,cozy
Peachy Keen|warm|B5483A FF9A76 FFB48F FFD3B6 FFE7D1|beauty,social media
Autumn Ember|warm|6A040F 9D0208 DC2F02 F48C06 FFBA08|poster,sport
Honeyed Toast|warm|4A2C17 8A5A2B C98B3E EBC57C FAEBC8|bakery,cafe
Arctic|cool|0B2A4A 1D5A8C 5BA4D6 B7DDF2 F0F9FF|ocean blue,fintech
Glacier|cool|0F3D4A 1E7A8C 6CC0CC C7EBEF F3FBFC|healthcare,spa
Twilight Blue|cool|1B1F4B 3D4A8F 7B8BD6 C7CEF2 F1F2FC|night,app
Sea Glass|cool|2F5D62 5E8B7E A7C4BC DFEEEA F5FAF8|wellness,calm
Frost Violet|cool|2A2D5E 5B5FA8 9A9EE0 D6D8F7 F5F5FF|saas,app
Mist|cool|34495E 5D7B95 8FB0C7 C9DCE8 F1F6FA|corporate,calm
Indigo Ladder|mono|1E1B4B 312E81 4F46E5 A5B4FC EEF2FF|indigo,purple
Rose Ladder|mono|4C0519 9F1239 E11D48 FDA4AF FFF1F2|rose,pink
Emerald Ladder|mono|022C22 065F46 10B981 6EE7B7 ECFDF5|emerald,green
Amber Ladder|mono|451A03 92400E D97706 FCD34D FFFBEB|amber,orange
Sky Ladder|mono|082F49 075985 0EA5E9 7DD3FC F0F9FF|sky,blue
Violet Ladder|mono|2E1065 5B21B6 8B5CF6 C4B5FD F5F3FF|violet,purple
Sunset Blend|gradient|FF512F DD2476 F09819 FFD452|sunset orange,hero
Aurora|gradient|0F2027 2C5364 00C9A7 92FE9D|northern lights,hero
Cotton Sky|gradient|A1C4FD C2E9FB FBC2EB A6C1EE|soft,background
Berry Smoothie|gradient|4568DC B06AB3 F093FB F5576C|hero,social media
Ocean Drive|gradient|185A9D 2193B0 6DD5ED 43CEA2|ocean blue,hero
Lava Lamp|gradient|7F00FF E100FF FF512F F09819|bold,background
Spring Bloom|seasonal|FFB7C5 CDEAC0 FFF1C1 B8E0D2 F4A6C0|spring,floral
Summer Pool|seasonal|00B4D8 48CAE4 CAF0F8 FFD166 EF476F|summer,beach
Autumn Harvest|seasonal|6B2D0F B5541C E39A3D 8A9A5B F3E3C3|autumn,fall
Winter Frost|seasonal|1B2A41 324A5F 7AA5C7 CCD9E6 F4F8FB|winter,snow
Holiday Evergreen|seasonal|0B3D2E A4161A F4D58D FFF8E7 1D1D1D|christmas,holiday
Monsoon|seasonal|2F4858 33658A 86BBD8 F6AE2D F26419|rain,travel
`;
const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const EPOCH = Math.floor(Date.UTC(2026, 0, 1) / 86400000);

export const CURATED: Palette[] = RAW.trim().split("\n").map((line, i) => {
  const [name, category, cols, extra] = line.split("|");
  const colors = cols.split(" ").map((h) => "#" + h);
  return { id: "c-" + slug(name), name, category, tags: [...(extra ? extra.split(",") : [])], colors, source: "curated", creator: "Chromora Editors", createdAt: EPOCH + 300 + i };
});

// ---- Derived facets & tags -------------------------------------------------
export type Meta = { avgL: number; avgS: number; warmRatio: number; dark: boolean; families: Family[]; names: string[]; derived: string[] };
const metaCache = new Map<string, Meta>();
export function metaOf(p: Palette): Meta {
  const hit = metaCache.get(p.id); if (hit) return hit;
  const hs = p.colors.map(hexToHsl);
  const avgL = hs.reduce((a, c) => a + c.l, 0) / hs.length, avgS = hs.reduce((a, c) => a + c.s, 0) / hs.length;
  const warmRatio = p.colors.filter(isWarm).length / p.colors.length;
  const families = [...new Set(p.colors.map(colorFamily))];
  const names = p.colors.map(colorName);
  const derived: string[] = [];
  derived.push(avgL < 45 ? "dark" : avgL > 68 ? "light" : "balanced");
  derived.push(warmRatio >= 0.6 ? "warm" : warmRatio <= 0.3 ? "cool" : "mixed temperature");
  if (avgS > 62) derived.push("bold", "vibrant", "energetic"); else if (avgS < 22) derived.push("neutral", "muted", "calm"); else derived.push("balanced");
  if (avgL > 72 && avgS < 60) derived.push("soft", "airy");
  const m = { avgL, avgS, warmRatio, dark: avgL < 45, families, names, derived };
  metaCache.set(p.id, m); return m;
}
const MOOD_BY_CAT: Record<string, string[]> = {
  minimal: ["calm", "clean", "quiet", "refined"], modern: ["confident", "fresh", "product", "saas", "website", "dashboard"], luxury: ["elegant", "premium", "gold", "refined", "sophisticated"],
  dark: ["moody", "dramatic", "dark mode", "night"], pastel: ["soft", "dreamy", "playful", "sweet"], vibrant: ["energetic", "bold", "joyful", "loud"],
  nature: ["fresh", "organic", "natural", "calm"], earthy: ["organic", "cozy", "grounded", "natural"], retro: ["nostalgic", "vintage", "playful", "70s"],
  futuristic: ["tech", "neon", "sci-fi", "ai"], corporate: ["professional", "trustworthy", "business", "presentation", "corporate"], creative: ["artistic", "expressive", "poster", "illustration"],
  neutrals: ["elegant", "timeless", "calm", "interior"], warm: ["cozy", "inviting", "warm"], cool: ["calm", "serene", "cool"], mono: ["focused", "tonal", "minimal"],
  gradient: ["smooth", "hero", "background"], seasonal: ["seasonal", "holiday"],
};
export function tagsOf(p: Palette): string[] {
  const m = metaOf(p); return [...new Set([...p.tags, ...(MOOD_BY_CAT[p.category] ?? []), ...m.derived])];
}

// ---- Infinite generator ----------------------------------------------------
type Spec = { modes: Mode[]; hue?: [number, number]; sat?: [number, number]; light?: [number, number]; pred?: (c: string[]) => boolean; count?: number[] };
const avgOf = (c: string[], k: "l" | "s") => c.reduce((a, x) => a + hexToHsl(x)[k], 0) / c.length;
const SPECS: Record<string, Spec> = {
  minimal: { modes: ["monochromatic", "muted"], sat: [5, 16], light: [55, 75], pred: (c) => avgOf(c, "s") < 24 },
  modern: { modes: ["triadic", "split", "analogous", "complementary"], sat: [55, 85], light: [48, 60], pred: (c) => avgOf(c, "s") > 30 },
  luxury: { modes: ["luxury"] },
  dark: { modes: ["monochromatic", "analogous", "complementary"], sat: [25, 55], light: [14, 30], pred: (c) => avgOf(c, "l") < 42 && avgOf(c, "s") < 52 },
  pastel: { modes: ["pastel"] },
  vibrant: { modes: ["vibrant"] },
  nature: { modes: ["analogous", "earthy", "monochromatic"], hue: [70, 180], sat: [30, 60], light: [35, 55] },
  earthy: { modes: ["earthy"] },
  retro: { modes: ["triadic", "split", "analogous"], sat: [38, 62], light: [42, 58], pred: (c) => avgOf(c, "s") > 28 && avgOf(c, "s") < 62 },
  futuristic: { modes: ["triadic", "split", "complementary"], hue: [165, 330], sat: [80, 100], light: [52, 60], pred: (c) => c.some((x) => hexToHsl(x).l < 14) },
  corporate: { modes: ["analogous", "monochromatic", "complementary"], hue: [195, 235], sat: [45, 70], light: [30, 45] },
  creative: { modes: ["random", "tetradic", "triadic"], sat: [50, 80], light: [45, 60] },
  neutrals: { modes: ["monochromatic"], hue: [18, 50], sat: [8, 22], light: [45, 65], pred: (c) => avgOf(c, "s") < 24 },
  warm: { modes: ["warm"] }, cool: { modes: ["cool"] }, mono: { modes: ["monochromatic"] }, gradient: { modes: ["gradient"], count: [4, 5] },
  seasonal: { modes: ["pastel", "earthy", "warm", "cool"] },
};
const ADJ: Record<string, string[]> = {
  minimal: ["Quiet", "Pure", "Still", "Soft", "Plain", "Gentle", "Sparse", "Calm"], modern: ["Modern", "Fresh", "Crisp", "Lumen", "Prime", "Sleek", "Bright", "Vivid"],
  luxury: ["Gilded", "Velvet", "Regal", "Noble", "Opulent", "Silken", "Grand", "Imperial"], dark: ["Midnight", "Shadow", "Nocturne", "Eclipse", "Dusk", "Obsidian", "Hushed", "Umbral"],
  pastel: ["Dreamy", "Sugared", "Whisper", "Cloudy", "Blush", "Tender", "Airy", "Milky"], vibrant: ["Electric", "Blazing", "Neon", "Radiant", "Fierce", "Jolly", "Zesty", "Bold"],
  nature: ["Wild", "Verdant", "Misty", "Evergreen", "Mossy", "Dewy", "Leafy", "Woodland"], earthy: ["Sunbaked", "Rustic", "Dusty", "Ochre", "Clay", "Terra", "Harvest", "Weathered"],
  retro: ["Groovy", "Vintage", "Retro", "Mod", "Atomic", "Jukebox", "Polaroid", "Disco"], futuristic: ["Quantum", "Cyber", "Ion", "Hyper", "Neo", "Photon", "Orbital", "Synth"],
  corporate: ["Executive", "Trusted", "Steady", "Prime", "Ledger", "Summit", "Charter", "Anchor"], creative: ["Studio", "Atelier", "Canvas", "Muse", "Gallery", "Sketch", "Inked", "Palette"],
  neutrals: ["Soft", "Linen", "Stone", "Plush", "Muted", "Tailored", "Honed", "Timeless"], warm: ["Toasty", "Golden", "Cozy", "Amber", "Glowing", "Sunlit", "Spiced", "Hearth"],
  cool: ["Crystal", "Frosted", "Serene", "Tidal", "Glassy", "Calm", "Polar", "Misted"], mono: ["Tonal", "Single", "Shaded", "Layered", "Gradated", "Pure", "Ladder", "Echo"],
  gradient: ["Flowing", "Drift", "Merge", "Blend", "Cascade", "Fade", "Aura", "Haze"], seasonal: ["Spring", "Summer", "Autumn", "Winter", "Festive", "Seasonal", "Solstice", "Equinox"],
};
const CREATORS = ["Maya Lindqvist", "Arjun Rao", "Lena Okafor", "Tomás Vidal", "Hana Kobayashi", "Noor Haddad", "Elio Rossi", "Priya Nair", "Jonas Berg", "Ines Duarte", "Kofi Mensah", "Mira Petrova", "Sam Whitlock", "Yuki Tanaka"];

function inRange(c: string, s: Spec) {
  const h = hexToHsl(c);
  return (!s.hue || (h.h >= s.hue[0] && h.h <= s.hue[1]));
}
export function generatedPalette(cat: string, index: number): Palette {
  const spec = SPECS[cat] ?? SPECS.modern;
  let best: string[] = [], bs = -1;
  for (let attempt = 0; attempt < 14; attempt++) {
    const seed = hashString(cat) + index * 9973 + attempt * 104729;
    const r = mulberry32(seed);
    const mode = spec.modes[Math.floor(r() * spec.modes.length)];
    const count = spec.count ? spec.count[Math.floor(r() * spec.count.length)] : [4, 5, 5, 5, 6][Math.floor(r() * 5)];
    let base: string | undefined;
    if (spec.hue || spec.sat || spec.light) {
      const hue = spec.hue ? spec.hue[0] + r() * (spec.hue[1] - spec.hue[0]) : r() * 360;
      const sat = spec.sat ? spec.sat[0] + r() * (spec.sat[1] - spec.sat[0]) : 60;
      const light = spec.light ? spec.light[0] + r() * (spec.light[1] - spec.light[0]) : 50;
      base = normalizeHex(rgbHex(hue, sat, light))!;
    }
    let cols = generatePalette({ mode, count, base, seed: seed ^ 0x5bd1e995 });
    if (cat === "seasonal") cols = seasonal(index, cols);
    if (cat === "futuristic") cols = futuristic(cols, r);
    const loudMax = ["vibrant", "futuristic", "creative", "gradient", "retro", "seasonal"].includes(cat) ? 5 : 2;
    const loud = cols.filter((c) => { const h = hexToHsl(c); return h.s > 60 && h.l > 28 && h.l < 72; }).length;
    const ok = loud <= loudMax && (!spec.pred || spec.pred(cols)) && (!spec.hue || cols.filter((c) => inRange(c, spec)).length >= 1 || cat === "futuristic");
    const sc = scorePalette(cols) + (ok ? 40 : 0);
    if (sc > bs) { bs = sc; best = cols; }
    if (ok && scorePalette(cols) >= 60) { best = cols; break; }
  }
  const r2 = mulberry32(hashString(cat + "n") + index);
  const roles = assignRoles(best);
  const adj = (ADJ[cat] ?? ADJ.modern)[Math.floor(r2() * 8)];
  const noun = colorName(r2() > 0.5 ? roles.primary : roles.accent);
  const colors = orderPalette(best);
  return { id: `g-${cat}-${index}`, name: `${adj} ${noun}`, category: cat, tags: [], colors, source: "generated", creator: CREATORS[Math.floor(r2() * CREATORS.length)], createdAt: EPOCH + 330 + index };
}
function rgbHex(h: number, s: number, l: number) { return hslHex(h, s, l); }
import { hslToHex as hslHex } from "./color";
function orderPalette(cols: string[]) {
  // dark → light reads naturally as a ramp; keep gradient order for smooth blends
  return [...cols].sort((a, b) => hexToHsl(a).l - hexToHsl(b).l);
}
function seasonal(i: number, cols: string[]) { return cols; }
function futuristic(cols: string[], r: () => number) {
  const out = [...cols];
  out[0] = hslHex(230 + r() * 40, 55, 6 + r() * 5);
  if (out.length > 2) out[1] = hslHex(230 + r() * 40, 45, 14 + r() * 6);
  return out;
}

export function hexesToId(colors: string[]) { return "h-" + colors.map((c) => c.replace("#", "").toLowerCase()).join("-"); }
export function paletteFromHexes(colors: string[], extra: Partial<Palette> = {}): Palette {
  const roles = assignRoles(colors);
  const m = colors.map(hexToHsl);
  const avgL = m.reduce((a, c) => a + c.l, 0) / m.length;
  const cat = extra.category ?? "creative";
  return { id: hexesToId(colors), name: extra.name ?? `${(ADJ[cat] ?? ADJ.modern)[hashString(colors.join()) % 8]} ${colorName(roles.primary)}`, category: cat, tags: extra.tags ?? [avgL < 38 ? "dark" : "custom"], colors, source: extra.source ?? "custom", creator: extra.creator ?? "You", createdAt: extra.createdAt ?? Math.floor(Date.now() / 86400000) };
}
const curatedMap = new Map(CURATED.map((p) => [p.id, p]));
export function getPalette(id: string): Palette | null {
  if (curatedMap.has(id)) return curatedMap.get(id)!;
  let m = id.match(/^g-([a-z]+)-(\d+)$/);
  if (m && SPECS[m[1]]) return generatedPalette(m[1], +m[2]);
  m = id.match(/^h-((?:[0-9a-f]{6}-?){2,10})$/i);
  if (m) { const cols = id.slice(2).split("-").map((h) => "#" + h.toUpperCase()); return paletteFromHexes(cols); }
  return null;
}

// ---- Stats (deterministic pseudo-engagement) -------------------------------
export type Stats = { likes: number; saves: number; views: number; copies: number; trend: number };
export function statsOf(p: Palette): Stats {
  const r = mulberry32(hashString(p.id));
  const boost = p.source === "curated" ? 6 : 1;
  const likes = Math.floor((40 + r() ** 2.2 * 4200) * boost * 0.4);
  const saves = Math.floor(likes * (0.35 + r() * 0.5));
  const views = Math.floor(likes * (14 + r() * 26));
  const copies = Math.floor(likes * (1.1 + r() * 2.4));
  const day = Math.floor(Date.now() / 86400000);
  const trend = mulberry32(hashString(p.id + ":" + Math.floor(day / 3)))() * (0.5 + Math.log10(likes + 10) / 4);
  return { likes, saves, views, copies, trend };
}
export const fmtCount = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n));

// ---- Search & filtering ----------------------------------------------------
export type SortKey = "featured" | "popular" | "newest" | "saved" | "trending";
export type Filters = {
  q?: string; category?: string; count?: number | null; tone?: "any" | "warm" | "cool"; theme?: "any" | "light" | "dark";
  brightness?: [number, number]; saturation?: [number, number]; sort?: SortKey;
};
const SYN: Record<string, string[]> = {
  ocean: ["blue", "teal", "sea", "coast", "lake", "cool"], sea: ["ocean", "blue", "teal"], sunset: ["orange", "coral", "pink", "warm", "red", "golden"], sunrise: ["orange", "pink", "warm", "yellow"],
  forest: ["green", "nature", "pine", "moss", "evergreen"], leaf: ["green"], lavender: ["purple", "lilac", "violet", "soft", "pastel"], purple: ["violet", "lilac", "indigo", "plum"],
  gold: ["golden", "luxury", "amber", "yellow"], luxury: ["gold", "premium", "elegant", "velvet"], beige: ["neutral", "sand", "cream", "oat", "stone", "linen"], minimalist: ["minimal", "clean", "neutral"],
  corporate: ["professional", "business", "navy", "trust", "presentation"], professional: ["corporate", "business", "trust"], saas: ["modern", "app", "dashboard", "product", "website"],
  startup: ["modern", "saas", "pitch"], dashboard: ["dark", "modern", "saas", "data"], presentation: ["corporate", "business", "slides"], premium: ["luxury", "gold", "elegant"],
  dark: ["night", "midnight", "moody"], night: ["dark", "midnight"], pastel: ["soft", "dreamy"], soft: ["pastel", "gentle"], cozy: ["warm", "earthy", "autumn"], vintage: ["retro", "70s"],
  neon: ["futuristic", "cyber", "vibrant"], tech: ["futuristic", "modern", "ai"], pink: ["rose", "blush", "magenta", "coral"], red: ["crimson", "scarlet", "ruby", "wine"], blue: ["navy", "cobalt", "sapphire", "azure", "sky"],
  green: ["emerald", "mint", "sage", "olive", "jade", "forest"], brown: ["coffee", "chocolate", "clay", "earthy"], orange: ["amber", "tangerine", "terracotta", "sunset"], yellow: ["gold", "lemon", "mustard", "honey"],
  autumn: ["fall", "harvest", "earthy", "orange"], fall: ["autumn"], winter: ["frost", "snow", "cool"], summer: ["sun", "pool", "bright"], spring: ["bloom", "floral", "pastel"],
};
const STOP = new Set(["and", "the", "a", "of", "for", "colors", "color", "colours", "combinations", "combination", "palette", "palettes", "beautiful", "best", "website", "design"]);
const catById = new Map(CATEGORIES.map((c) => [c.id, c]));
const textCache = new Map<string, string>();
function haystack(p: Palette) {
  let t = textCache.get(p.id);
  if (!t) { const m = metaOf(p); t = [p.name, catById.get(p.category)?.name ?? "", ...tagsOf(p), ...m.names, ...m.families, p.colors.join(" ")].join(" ").toLowerCase(); textCache.set(p.id, t); }
  return t;
}
export function matchScore(p: Palette, q: string): number {
  const raw = q.trim().toLowerCase();
  if (!raw) return 1;
  const col = parseColor(raw);
  if (col) { const d = Math.min(...p.colors.map((c) => hexDistance(c, col))); return d < 22 ? 22 - d : 0; }
  const hay = haystack(p);
  const toks = raw.split(/[^a-z0-9#]+/).filter((t) => t && !STOP.has(t));
  if (!toks.length) return 1;
  let total = 0, matched = 0;
  for (const t of toks) {
    let s = 0;
    if (hay.includes(t)) s = 3;
    else for (const alt of SYN[t] ?? []) if (hay.includes(alt)) { s = Math.max(s, 1.2); }
    if (/^#?[0-9a-f]{3,6}$/.test(t) && hay.includes(t.replace("#", ""))) s = 5;
    if (p.name.toLowerCase().includes(t)) s += 2;
    if (s > 0) matched++;
    total += s;
  }
  return matched / toks.length >= 0.5 ? total * (matched / toks.length) : 0;
}

export function passes(p: Palette, f: Filters): boolean {
  if (f.category && f.category !== "all" && p.category !== f.category) return false;
  if (f.count && p.colors.length !== f.count) return false;
  const m = metaOf(p);
  if (f.tone === "warm" && m.warmRatio < 0.55) return false;
  if (f.tone === "cool" && m.warmRatio > 0.4) return false;
  if (f.theme === "dark" && !m.dark) return false;
  if (f.theme === "light" && m.avgL < 52) return false;
  if (f.brightness && (m.avgL < f.brightness[0] || m.avgL > f.brightness[1])) return false;
  if (f.saturation && (m.avgS < f.saturation[0] || m.avgS > f.saturation[1])) return false;
  return true;
}

const poolCache: Palette[] = [];
const perCat = new Map<string, number>();
/** Deterministic interleaved stream: all curated first (round-robin by category), then generated palettes. */
export function getPool(size: number): Palette[] {
  if (poolCache.length === 0) {
    const byCat = CATEGORIES.map((c) => CURATED.filter((p) => p.category === c.id));
    for (let i = 0; i < 6; i++) for (const arr of byCat) if (arr[i]) poolCache.push(arr[i]);
  }
  while (poolCache.length < size) {
    const k = poolCache.length - CURATED.length;
    const cat = CATEGORIES[k % CATEGORIES.length].id;
    const idx = perCat.get(cat) ?? 0; perCat.set(cat, idx + 1);
    poolCache.push(generatedPalette(cat, idx));
  }
  return poolCache.slice(0, size);
}
const SORTS: Record<Exclude<SortKey, "featured">, (p: Palette) => number> = {
  popular: (p) => statsOf(p).likes, saved: (p) => statsOf(p).saves, newest: (p) => p.createdAt, trending: (p) => statsOf(p).trend,
};
export function queryPalettes(f: Filters, limit: number, extra: Palette[] = []): { items: Palette[]; hasMore: boolean } {
  const MAX = 12000;
  let scan = Math.max(240, limit * 3);
  const hasQ = !!f.q?.trim();
  const sort = f.sort ?? "featured";
  for (;;) {
    const pool = [...extra, ...getPool(scan)].filter((p) => passes(p, f));
    let scored = pool.map((p) => ({ p, s: hasQ ? matchScore(p, f.q!) : 1 })).filter((x) => x.s > 0);
    if (hasQ && sort === "featured") scored.sort((a, b) => b.s - a.s);
    else if (sort !== "featured") scored.sort((a, b) => SORTS[sort](b.p) - SORTS[sort](a.p));
    const enough = scored.length > limit || scan >= MAX;
    if (enough) return { items: scored.slice(0, limit).map((x) => x.p), hasMore: scored.length > limit || (scan < MAX && sort === "featured" && !hasQ) };
    scan = Math.min(MAX, scan * 2);
  }
}

export function paletteForColor(hex: string, n = 6): Palette[] {
  return getPool(900).map((p) => ({ p, d: Math.min(...p.colors.map((c) => hexDistance(c, hex))) })).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.p);
}
export { psychology };
