export type Section = "inicio" | "closet" | "looks" | "feed" | "perfil";

export const wardrobeColorPalette = [
  { name: "Preto", hex: "#111111" },
  { name: "Branco", hex: "#F5F5F5" },
  { name: "Cinza", hex: "#808080" },
  { name: "Bege / Off-white", hex: "#D8CBB8" },
  { name: "Marrom", hex: "#6F4E37" },
  { name: "Azul-marinho", hex: "#1E3A8A" },
  { name: "Azul-claro", hex: "#60A5FA" },
  { name: "Verde", hex: "#22C55E" },
  { name: "Verde-oliva", hex: "#556B2F" },
  { name: "Vermelho", hex: "#EF4444" },
  { name: "Rosa", hex: "#F472B6" },
  { name: "Amarelo", hex: "#EAB308" },
  { name: "Roxo", hex: "#A855F7" },
  { name: "Estampado / Outro", hex: null },
] as const;

export type StandardWardrobeColor = (typeof wardrobeColorPalette)[number]["name"];

export const wardrobeSeasons = [
  "Versátil (Todo ano)",
  "Calor / Leve",
  "Meia-estação",
  "Frio / Pesado",
] as const;

export type WardrobeSeason = (typeof wardrobeSeasons)[number];
export const defaultWardrobeSeason: WardrobeSeason = wardrobeSeasons[0];

const legacyWardrobeColorAliases: Record<string, StandardWardrobeColor> = {
  preto: "Preto",
  black: "Preto",
  "#111111": "Preto",
  branco: "Branco",
  white: "Branco",
  "#f5f5f5": "Branco",
  cinza: "Cinza",
  gray: "Cinza",
  grey: "Cinza",
  "#808080": "Cinza",
  bege: "Bege / Off-white",
  creme: "Bege / Off-white",
  "bege / off white": "Bege / Off-white",
  "off white": "Bege / Off-white",
  "#d8cbb8": "Bege / Off-white",
  marrom: "Marrom",
  brown: "Marrom",
  "#6f4e37": "Marrom",
  "azul marinho": "Azul-marinho",
  navy: "Azul-marinho",
  "#1e3a8a": "Azul-marinho",
  "azul claro": "Azul-claro",
  "#60a5fa": "Azul-claro",
  verde: "Verde",
  green: "Verde",
  "#22c55e": "Verde",
  "verde oliva": "Verde-oliva",
  olive: "Verde-oliva",
  "#556b2f": "Verde-oliva",
  vermelho: "Vermelho",
  red: "Vermelho",
  "#ef4444": "Vermelho",
  rosa: "Rosa",
  pink: "Rosa",
  "#f472b6": "Rosa",
  amarelo: "Amarelo",
  yellow: "Amarelo",
  "#eab308": "Amarelo",
  roxo: "Roxo",
  purple: "Roxo",
  "#a855f7": "Roxo",
  estampado: "Estampado / Outro",
  outro: "Estampado / Outro",
};

function normalizeColorKey(color: string) {
  return color.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_-]/g, " ").replace(/\s+/g, " ");
}

export function isWardrobeHexColor(color: string) {
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color.trim());
}

export function normalizeWardrobeColor(color: string): string {
  const trimmedColor = color.trim();
  return legacyWardrobeColorAliases[normalizeColorKey(trimmedColor)]
    ?? (isWardrobeHexColor(trimmedColor) ? "Cor personalizada" : trimmedColor);
}

export function normalizeWardrobeSeason(season: unknown): WardrobeSeason {
  return wardrobeSeasons.find((option) => option === season) ?? defaultWardrobeSeason;
}

export type WardrobeItem = {
  id: string;
  sourcePostId?: string;
  sourceItemId?: string;
  name: string;
  category: string;
  color: string;
  colorHex?: string;
  favorite?: boolean;
  style: string;
  season: WardrobeSeason;
  imageUrl: string;
  createdAt: number;
};

export type Outfit = {
  id: string;
  sourcePostId?: string;
  name: string;
  occasion: string;
  itemIds: string[];
  pieces?: OutfitPiece[];
  favorite: boolean;
  createdAt: number;
};

export type UserProfile = {
  name: string;
  email: string;
  bio: string;
  photoURL: string;
  createdAt?: number;
  stylePreferences: string;
  colorPalette: string;
};

export type OutfitPiece = Pick<WardrobeItem, "id" | "name" | "category" | "color" | "colorHex" | "style" | "imageUrl"> & {
  season?: WardrobeSeason;
  sourcePostId?: string;
  sourceItemId?: string;
};

export function toOutfitPiece(item: WardrobeItem): OutfitPiece {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    color: item.color,
    ...(item.colorHex ? { colorHex: item.colorHex } : {}),
    style: item.style,
    season: item.season,
    imageUrl: item.imageUrl,
    ...(item.sourcePostId ? { sourcePostId: item.sourcePostId } : {}),
    ...(item.sourceItemId ? { sourceItemId: item.sourceItemId } : {}),
  };
}

export type CommunityComment = {
  id: string;
  uid: string;
  author: string;
  avatar: string;
  text: string;
  createdAt: number;
};

export type CommunityPost = {
  id: string;
  ownerId: string;
  author: string;
  handle: string;
  avatarUrl: string;
  occasion: string;
  imageUrl?: string;
  items: OutfitPiece[];
  caption: string;
  likes: string[];
  commentsCount: number;
  reportsCount?: number;
  hiddenByModeration?: boolean;
  moderationStatus?: "under_review";
  lastReportedAt?: unknown;
  createdAt: number;
};

export type CommunityPostReportReason =
  | "Conteúdo impróprio"
  | "Spam"
  | "Imagem sem autorização"
  | "Outro";
