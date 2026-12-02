"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  getConsentCookieSnapshot,
  getCookie,
  getServerConsentCookieSnapshot,
  parseCookieConsent,
  removeCookie,
  setCookie,
  subscribeToConsentCookie,
  UI_PREFERENCES_COOKIE_NAME,
  type CookieConsent,
  writeCookieConsent,
} from "@/lib/cookies";
import {
  ArrowDownRight,
  ArrowRight,
  Bookmark,
  Camera,
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Copy,
  Heart,
  House,
  LoaderCircle,
  LogOut,
  MessageCircle,
  Plus,
  Pencil,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/firebase/auth-context";
import { clearPortugueseValidationMessage, setPortugueseValidationMessage } from "@/lib/form-validation";
import PublicLanding from "@/features/stylist/public-landing";
import StylistLogo from "@/features/stylist/stylist-logo";
import {
  addComment,
  removeCommunityComment,
  removeCommunityPost,
  reportCommunityPost,
  optimizeImageAsDataUrl,
  removeItem,
  removeOutfit,
  saveItem,
  saveOutfit,
  savePost,
  saveProfile,
  toggleLike,
  watchComments,
  watchFeed,
  watchItems,
  watchMyPostInteractions,
  watchMyPostReports,
  watchOutfits,
  watchProfile,
} from "@/lib/stylist/store";
import { defaultWardrobeSeason, isWardrobeHexColor, normalizeWardrobeColor, toOutfitPiece, wardrobeColorPalette, wardrobeSeasons } from "@/lib/stylist/types";
import type { CommunityComment, CommunityPost, CommunityPostReportReason, Outfit, OutfitPiece, Section, UserProfile, WardrobeItem } from "@/lib/stylist/types";

const navItems: { id: Section; label: string; icon: typeof House }[] = [
  { id: "inicio", label: "Visão geral", icon: House },
  { id: "closet", label: "Meu closet", icon: Shirt },
  { id: "looks", label: "Looks", icon: Sparkles },
  { id: "feed", label: "Comunidade", icon: Heart },
  { id: "perfil", label: "Meu perfil", icon: UserRound },
];

const itemCategories = ["Parte de cima", "Parte de baixo", "Calçados", "Peça única", "Acessórios"];
const categories = ["Todas", ...itemCategories];
const occasions = ["Casual", "Trabalho", "Esporte", "Festa", "Rolê", "Outro"];
const emptyDraft = { name: "", category: itemCategories[0], color: "", colorHex: "", style: "Casual", season: defaultWardrobeSeason, imageUrl: "" };
const blankProfile: UserProfile = { name: "", email: "", bio: "", photoURL: "", stylePreferences: "", colorPalette: "" };
const heroImage = "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1400&q=90";
const reportReasons: CommunityPostReportReason[] = ["Conteúdo impróprio", "Spam", "Imagem sem autorização", "Outro"];

function uid(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`;
}

function communityPieceKey(postId: string, itemId: string) {
  return `${postId}:${itemId}`;
}

function communityWardrobeItemId(postId: string, itemId: string) {
  return `community-${encodeURIComponent(postId)}-${encodeURIComponent(itemId)}`;
}

type InspectionTarget =
  | { kind: "community"; post: CommunityPost }
  | { kind: "saved"; outfit: Outfit };

function validateImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Use uma imagem nos formatos JPG, PNG ou WebP.";
  }
  if (file.size > 10 * 1024 * 1024) return "A imagem deve ter no máximo 10 MB.";
  return "";
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;

  return (
    <div className="grid gap-2 text-xs font-semibold text-[#555d50]">
      <label htmlFor={id}>{label}</label>
      <input {...props} id={id} className={`h-11 w-full rounded-sm border border-[#dfded7] bg-white px-3 text-sm font-normal text-[#252b24] outline-none transition focus:border-[#58725f] focus:ring-2 focus:ring-[#58725f]/10 ${props.className ?? ""}`} />
    </div>
  );
}

function Modal({ title, onClose, children, dismissible = true, tone = "light", wide = false }: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  dismissible?: boolean;
  tone?: "light" | "dark";
  wide?: boolean;
}) {
  useEffect(() => {
    if (!dismissible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dismissible, onClose]);

  const isDark = tone === "dark";
  return (
    <div className={`fixed inset-0 z-50 grid place-items-center p-4 backdrop-blur-[2px] ${isDark ? "bg-[#0A0A0A]/85" : "bg-[#1d251f]/45"}`} onMouseDown={(event) => { if (dismissible && event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`app-grain enter-view max-h-[90vh] w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-y-auto rounded-sm p-6 shadow-2xl sm:p-8 ${isDark ? "border border-[#292832] bg-[#101114] text-white" : "bg-[#fbfaf7]"}`}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className={`font-display text-3xl ${isDark ? "text-white" : "text-[#29362c]"}`}>{title}</h2>
          {dismissible ? <button type="button" onClick={onClose} aria-label="Fechar" className={`grid size-9 shrink-0 place-items-center rounded-full transition ${isDark ? "text-[#b8b6c2] hover:bg-[#24232b] hover:text-white" : "text-[#697165] hover:bg-[#eeede6]"}`}><X size={18} /></button> : null}
        </div>
        {children}
      </section>
    </div>
  );
}

export default function StylistWorkspace() {
  const authState = useAuth();
  return <StylistWorkspaceView key={authState.user?.uid ?? "signed-out"} authState={authState} />;
}

function StylistWorkspaceView({ authState }: { authState: ReturnType<typeof useAuth> }) {
  const pathname = usePathname();
  const router = useRouter();
  const consentSnapshot = useSyncExternalStore(
    subscribeToConsentCookie,
    getConsentCookieSnapshot,
    getServerConsentCookieSnapshot,
  );
  const consentLoaded = consentSnapshot !== getServerConsentCookieSnapshot();
  const cookieConsent = useMemo(
    () => parseCookieConsent(consentLoaded ? consentSnapshot : null),
    [consentLoaded, consentSnapshot],
  );
  const { user: currentUser, loading: authReady, enabled: firebaseEnabled, login, register, deleteAccount, logout, updateAccount } = authState;
  const section = (pathname === "/" ? "inicio" : pathname.slice(1)) as Section;
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loadedItemsUserId, setLoadedItemsUserId] = useState<string | null>(null);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [loadedOutfitsUserId, setLoadedOutfitsUserId] = useState<string | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [profile, setProfile] = useState<UserProfile>(() => currentUser
    ? { ...blankProfile, name: currentUser.displayName ?? "", email: currentUser.email ?? "", photoURL: currentUser.photoURL ?? "" }
    : blankProfile);
  const [interactionsCount, setInteractionsCount] = useState(0);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [temporaryCategoryFilter, setTemporaryCategoryFilter] = useState<string | null>(null);
  const [closetColorFilter, setClosetColorFilter] = useState<string | null>(null);
  const [closetStyleFilter, setClosetStyleFilter] = useState("Todos");
  const [closetSeasonFilter, setClosetSeasonFilter] = useState<"Todas" | (typeof wardrobeSeasons)[number]>("Todas");
  const [closetFavoritesOnly, setClosetFavoritesOnly] = useState(false);
  const [looksFavoritesOnly, setLooksFavoritesOnly] = useState(false);
  const [consentPanelOpen, setConsentPanelOpen] = useState(false);
  const [customizingConsent, setCustomizingConsent] = useState(false);
  const [interfaceConsentDraft, setInterfaceConsentDraft] = useState(false);
  const [metricsConsentDraft, setMetricsConsentDraft] = useState(false);
  const [search, setSearch] = useState("");
  const [itemModal, setItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<WardrobeItem | null>(null);
  const [lookModal, setLookModal] = useState(false);
  const [lookDraft, setLookDraft] = useState({ name: "", occasion: "Casual" });
  const [editingOutfit, setEditingOutfit] = useState<Outfit | null>(null);
  const [duplicatingOutfit, setDuplicatingOutfit] = useState<Outfit | null>(null);
  const [registering, setRegistering] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalPage, setLegalPage] = useState<"terms" | "privacy" | "cookies" | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState("");
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const [reportedPost, setReportedPost] = useState<CommunityPost | null>(null);
  const [reportReason, setReportReason] = useState<CommunityPostReportReason>(reportReasons[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [hiddenPostIds, setHiddenPostIds] = useState<string[]>([]);
  const [showHiddenPosts, setShowHiddenPosts] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sharingOutfitId, setSharingOutfitId] = useState("");
  const [postPieceMode, setPostPieceMode] = useState<"none" | "look" | "individual">("none");
  const [postSelectedItemIds, setPostSelectedItemIds] = useState<string[]>([]);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null);
  const [postError, setPostError] = useState("");
  const [isSubmittingPost, setIsSubmittingPost] = useState(false);
  const postSubmissionLock = useRef(false);
  const [savingCommunityItemsByKey, setSavingCommunityItemsByKey] = useState<Record<string, boolean>>({});
  const [savingAllCommunityItemsByPost, setSavingAllCommunityItemsByPost] = useState<Record<string, boolean>>({});
  const [pullingWholeLookByPost, setPullingWholeLookByPost] = useState<Record<string, boolean>>({});
  const [inspectionTarget, setInspectionTarget] = useState<InspectionTarget | null>(null);
  const [selectedInspectionItemIds, setSelectedInspectionItemIds] = useState<string[]>([]);
  const [pullingInspectionSelection, setPullingInspectionSelection] = useState(false);
  const [restoringOutfitPieces, setRestoringOutfitPieces] = useState<Record<string, boolean>>({});
  const savingCommunityItemLocks = useRef(new Set<string>());
  const savingAllCommunityItemsLocks = useRef(new Set<string>());
  const pullingWholeLookLocks = useRef(new Set<string>());
  const restoringOutfitPieceLocks = useRef(new Set<string>());
  const [itemDraft, setItemDraft] = useState(emptyDraft);
  const [customColorOpen, setCustomColorOpen] = useState(false);
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#6F1D3A");
  const [itemImage, setItemImage] = useState<File | null>(null);
  const [itemImagePreview, setItemImagePreview] = useState<string | null>(null);
  const itemImageInputRef = useRef<HTMLInputElement>(null);
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [itemUploadProgress, setItemUploadProgress] = useState<{ phase: "processing" | "saving"; percent: number } | null>(null);
  const [itemError, setItemError] = useState("");
  const [authError, setAuthError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState<"success" | "error">("success");
  const [busy, setBusy] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [reportingPost, setReportingPost] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState<string | null>(null);
  const [submittingCommentByPost, setSubmittingCommentByPost] = useState<Record<string, boolean>>({});
  const submittingCommentLocks = useRef(new Set<string>());

  useEffect(() => {
    if (consentLoaded && !cookieConsent) {
      removeCookie(UI_PREFERENCES_COOKIE_NAME);
    }
  }, [consentLoaded, cookieConsent]);

  useEffect(() => {
    if (!currentUser) return;
    const reportError = () => {
      setNoticeType("error");
      setNotice("Não foi possível sincronizar com o Firestore. Confira as regras do projeto.");
    };
    const stopItems = watchItems(currentUser.uid, (savedItems) => {
      setItems(savedItems);
      setLoadedItemsUserId(currentUser.uid);
    }, reportError);
    const stopOutfits = watchOutfits(currentUser.uid, (savedOutfits) => {
      setOutfits(savedOutfits);
      setLoadedOutfitsUserId(currentUser.uid);
    }, reportError);
    const stopProfile = watchProfile(currentUser.uid, (saved) => setProfile((previous) => ({ ...previous, ...saved })), reportError);
    const stopPosts = watchFeed(setPosts, reportError);
    const stopInteractions = watchMyPostInteractions(currentUser.uid, setInteractionsCount, reportError);
    const stopMyReports = watchMyPostReports(currentUser.uid, (postIds) => {
      setHiddenPostIds((previous) => Array.from(new Set([...previous, ...postIds])));
    }, reportError);
    return () => { stopItems(); stopOutfits(); stopProfile(); stopPosts(); stopInteractions(); stopMyReports(); };
  }, [currentUser]);

  useEffect(() => {
    const previews = [profileImagePreview, itemImagePreview, postImagePreview].filter((preview): preview is string => Boolean(preview));
    return () => previews.forEach((preview) => URL.revokeObjectURL(preview));
  }, [profileImagePreview, itemImagePreview, postImagePreview]);

  useEffect(() => {
    if (!commentsOpen || !currentUser) return;
    return watchComments(commentsOpen, setComments, () => {
      showNotice("Não foi possível carregar os comentários.", "error");
    });
  }, [commentsOpen, currentUser]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const displayName = currentUser?.displayName || profile.name || currentUser?.email?.split("@")[0] || "Stylist";
  const profilePhoto = profileImagePreview || profile.photoURL || currentUser?.photoURL || "/default-avatar.svg";
  const itemsLoaded = Boolean(currentUser && loadedItemsUserId === currentUser.uid);
  const outfitsLoaded = Boolean(currentUser && loadedOutfitsUserId === currentUser.uid);
  function findExistingCommunityItem(post: CommunityPost, piece: OutfitPiece, closetItems = items) {
    const linkedItem = closetItems.find((item) => item.sourcePostId === post.id && item.sourceItemId === piece.id);
    if (linkedItem) return linkedItem;
    return closetItems.find((item) => {
      if (item.sourcePostId || item.sourceItemId || item.imageUrl !== piece.imageUrl) return false;
      return item.name.trim().toLocaleLowerCase("pt-BR") === piece.name.trim().toLocaleLowerCase("pt-BR")
        && item.category.trim().toLocaleLowerCase("pt-BR") === piece.category.trim().toLocaleLowerCase("pt-BR")
        && normalizeWardrobeColor(item.color) === normalizeWardrobeColor(piece.color)
        && item.style.trim().toLocaleLowerCase("pt-BR") === piece.style.trim().toLocaleLowerCase("pt-BR");
    });
  }
  function getInspectionPieces(target: InspectionTarget): { piece: OutfitPiece; alreadyInCloset: boolean; removed: boolean; restorable: boolean }[] {
    if (target.kind === "community") {
      return target.post.items.map((piece) => ({
        piece,
        alreadyInCloset: itemsLoaded && Boolean(findExistingCommunityItem(target.post, piece)),
        removed: false,
        restorable: false,
      }));
    }
    const snapshotById = new Map((target.outfit.pieces ?? []).map((piece) => [piece.id, piece]));
    const pieceIds = Array.from(new Set([...target.outfit.itemIds, ...snapshotById.keys()]));
    return pieceIds.map((id) => {
      const item = items.find((closetItem) => closetItem.id === id);
      const piece = item ? toOutfitPiece(item) : snapshotById.get(id) ?? {
        id,
        name: "Peça removida",
        category: "",
        color: "",
        style: "",
        imageUrl: "",
      };
      return {
        piece,
        alreadyInCloset: Boolean(item),
        removed: itemsLoaded && !item,
        restorable: itemsLoaded && !item && Boolean(snapshotById.has(id)),
      };
    });
  }
  const savedCommunityLookPostIds = useMemo(
    () => new Set(outfits.flatMap((outfit) => outfit.sourcePostId ? [outfit.sourcePostId] : [])),
    [outfits],
  );
  const selectedPostItemIds = postPieceMode === "look"
    ? outfits.find((outfit) => outfit.id === sharingOutfitId)?.itemIds ?? []
    : postPieceMode === "individual" ? postSelectedItemIds : [];
  const selectedPostItems = selectedPostItemIds
    .flatMap((id) => {
      const closetItem = items.find((item) => item.id === id);
      if (closetItem) return [toOutfitPiece(closetItem)];
      const savedPiece = outfits.find((outfit) => outfit.id === sharingOutfitId)?.pieces?.find((piece) => piece.id === id);
      return savedPiece ? [savedPiece] : [];
    });
  const lookEditorSourceOutfit = editingOutfit ?? duplicatingOutfit;
  const sourceOutfitHasMissingPieces = Boolean(
    lookEditorSourceOutfit?.itemIds.some((id) => !items.some((item) => item.id === id)),
  );
  const initials = displayName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const savedCategoryFilter = cookieConsent?.interfacePreferences ? getCookie(UI_PREFERENCES_COOKIE_NAME) : null;
  const categoryFilter = temporaryCategoryFilter
    ?? (savedCategoryFilter && categories.includes(savedCategoryFilter) ? savedCategoryFilter : "Todas");
  const availableClosetColors = useMemo(() => {
    const colorNames = new Set(items.map((item) => normalizeWardrobeColor(item.color)).filter(Boolean));
    const paletteColors = wardrobeColorPalette
      .filter(({ name }) => colorNames.has(name))
      .map(({ name }) => name);
    const legacyColors = Array.from(colorNames)
      .filter((name) => !wardrobeColorPalette.some((color) => color.name === name))
      .sort((first, second) => first.localeCompare(second, "pt-BR"));
    return [...paletteColors, ...legacyColors];
  }, [items]);
  const closetStyleOptions = useMemo(
    () => Array.from(new Set([...occasions, ...items.map((item) => item.style).filter(Boolean)])),
    [items],
  );
  const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
  const filteredItems = items.filter((item) => {
    const matchesCategory = categoryFilter === "Todas" || item.category === categoryFilter;
    const matchesSearch = item.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch);
    const matchesColor = !closetColorFilter || normalizeWardrobeColor(item.color) === closetColorFilter;
    const matchesStyle = closetStyleFilter === "Todos" || item.style === closetStyleFilter;
    const matchesSeason = closetSeasonFilter === "Todas" || item.season === closetSeasonFilter;
    const matchesFavorite = !closetFavoritesOnly || item.favorite === true;
    return matchesCategory && matchesSearch && matchesColor && matchesStyle && matchesSeason && matchesFavorite;
  });
  const hasActiveClosetFilters = Boolean(
    normalizedSearch
    || categoryFilter !== "Todas"
    || closetColorFilter
    || closetStyleFilter !== "Todos"
    || closetSeasonFilter !== "Todas"
    || closetFavoritesOnly,
  );
  const favoriteCount = outfits.filter((outfit) => outfit.favorite).length;
  const visibleOutfits = outfits.filter((outfit) => !looksFavoritesOnly || outfit.favorite);
  const visiblePosts = posts.filter((post) => showHiddenPosts || !hiddenPostIds.includes(post.id));
  const inspectionPieces = inspectionTarget ? getInspectionPieces(inspectionTarget) : [];
  const inspectionPost = inspectionTarget?.kind === "community" ? inspectionTarget.post : null;
  const inspectionIsOwn = inspectionTarget?.kind === "saved" || inspectionPost?.ownerId === currentUser?.uid;
  const selectedInspectionCount = inspectionPieces.filter(({ piece, alreadyInCloset }) => (
    selectedInspectionItemIds.includes(piece.id) && !alreadyInCloset
  )).length;
  const inspectionAllPiecesSaved = Boolean(
    inspectionPost
      && itemsLoaded
      && inspectionPost.items.length > 0
      && inspectionPieces.every(({ alreadyInCloset }) => alreadyInCloset),
  );
  const inspectionLookAlreadySaved = Boolean(inspectionPost && savedCommunityLookPostIds.has(inspectionPost.id));
  const inspectionWholeLookLoading = Boolean(inspectionPost && pullingWholeLookByPost[inspectionPost.id]);
  const missingSavedLookPieces = inspectionTarget?.kind === "saved"
    ? inspectionPieces.filter(({ removed }) => removed).length
    : 0;
  const hasHiddenPosts = !showHiddenPosts && posts.some((post) => hiddenPostIds.includes(post.id));
  const greetingHour = new Date().getHours();
  const greeting = greetingHour >= 5 && greetingHour < 12
    ? "Bom dia"
    : greetingHour >= 12 && greetingHour < 18 ? "Boa tarde" : "Boa noite";

  function showNotice(message: string, type: "success" | "error" = "success") {
    setNotice(message);
    setNoticeType(type);
  }

  function navigateToSection(nextSection: Section) {
    router.push(nextSection === "inicio" ? "/" : `/${nextSection}`);
  }

  function changeCategoryFilter(nextCategory: string) {
    setTemporaryCategoryFilter(nextCategory);
    if (cookieConsent?.interfacePreferences) {
      setCookie(UI_PREFERENCES_COOKIE_NAME, nextCategory);
    }
  }

  function clearClosetFilters() {
    changeCategoryFilter("Todas");
    setSearch("");
    setClosetColorFilter(null);
    setClosetStyleFilter("Todos");
    setClosetSeasonFilter("Todas");
    setClosetFavoritesOnly(false);
  }

  function saveConsentChoice(preferences: Pick<CookieConsent, "interfacePreferences" | "metricsCommunity">) {
    const nextConsent: CookieConsent = { essential: true, ...preferences };
    if (nextConsent.interfacePreferences) {
      setCookie(UI_PREFERENCES_COOKIE_NAME, categoryFilter);
    } else {
      removeCookie(UI_PREFERENCES_COOKIE_NAME);
    }
    writeCookieConsent(nextConsent);
    setInterfaceConsentDraft(nextConsent.interfacePreferences);
    setMetricsConsentDraft(nextConsent.metricsCommunity);
    setConsentPanelOpen(false);
    setCustomizingConsent(false);
    setLegalPage(null);
  }

  function openConsentSettings() {
    setInterfaceConsentDraft(cookieConsent?.interfacePreferences ?? false);
    setMetricsConsentDraft(cookieConsent?.metricsCommunity ?? false);
    setCustomizingConsent(true);
    setConsentPanelOpen(true);
  }

  function openLegal(page: "terms" | "privacy" | "cookies") {
    setLegalPage(page);
    if (page === "cookies") {
      setInterfaceConsentDraft(cookieConsent?.interfacePreferences ?? false);
      setMetricsConsentDraft(cookieConsent?.metricsCommunity ?? false);
    }
  }

  function requireUser() {
    return currentUser;
  }

  function renderLegalModal() {
    if (!legalPage) return null;
    const titles = {
      terms: "Termos de Uso",
      privacy: "Política de Privacidade",
      cookies: "Preferências de Cookies",
    };
    return (
      <Modal title={titles[legalPage]} onClose={() => setLegalPage(null)}>
        <nav aria-label="Documentos legais" className="mb-5 flex flex-wrap gap-2 border-b border-[#24232b] pb-4">
          <button type="button" onClick={() => setLegalPage("terms")} aria-current={legalPage === "terms" ? "page" : undefined} className={`px-2 py-1 text-[10px] ${legalPage === "terms" ? "bg-[#1c1925] text-[#d4ff33]" : "text-[#a3a2ad]"}`}>Termos</button>
          <button type="button" onClick={() => setLegalPage("privacy")} aria-current={legalPage === "privacy" ? "page" : undefined} className={`px-2 py-1 text-[10px] ${legalPage === "privacy" ? "bg-[#1c1925] text-[#d4ff33]" : "text-[#a3a2ad]"}`}>Privacidade</button>
          <button type="button" onClick={() => openLegal("cookies")} aria-current={legalPage === "cookies" ? "page" : undefined} className={`px-2 py-1 text-[10px] ${legalPage === "cookies" ? "bg-[#1c1925] text-[#d4ff33]" : "text-[#a3a2ad]"}`}>Cookies</button>
        </nav>
        {legalPage === "terms" ? <div className="grid gap-4 text-xs leading-6 text-[#c2c1ca]">
          <p>O Stylist oferece ferramentas para organizar peças, criar looks e compartilhar inspirações. Ao criar uma conta ou usar os recursos autenticados, você concorda com estes termos e com a Política de Privacidade.</p>
          <h3 className="font-semibold text-white">Sua conta e conteúdo</h3>
          <p>Você é responsável por manter seus dados de acesso seguros e por publicar apenas conteúdo que possa compartilhar. As publicações, imagens e comentários ficam visíveis a pessoas autenticadas na comunidade. Você mantém os direitos sobre o conteúdo que envia e autoriza o Stylist a armazená-lo e exibi-lo apenas para operar os recursos escolhidos.</p>
          <h3 className="font-semibold text-white">Uso responsável</h3>
          <p>Não publique conteúdo ilegal, abusivo, discriminatório ou enganoso, nem envie spam ou imagens sem autorização. Denúncias podem ser analisadas para proteger a comunidade. O acesso poderá ser limitado diante de abuso ou risco à segurança.</p>
          <h3 className="font-semibold text-white">Exclusão e disponibilidade</h3>
          <p>Você pode excluir sua conta em Meu perfil. A exclusão remove os dados associados à sua conta, conforme descrito na Política de Privacidade. O serviço é oferecido no estado em que se encontra e pode ser atualizado ou ficar temporariamente indisponível para manutenção.</p>
          <p>Os termos podem ser atualizados para refletir mudanças no serviço ou na legislação. Ao continuar usando o serviço após a publicação das alterações, você declara estar ciente dos termos atualizados.</p>
        </div> : null}
        {legalPage === "privacy" ? <div className="grid gap-4 text-xs leading-6 text-[#c2c1ca]">
          <p>Esta política explica como o Stylist trata dados pessoais em conformidade com a Lei Geral de Proteção de Dados (LGPD). O operador responsável pelo serviço define a finalidade e os meios do tratamento; o Firebase/Google fornece infraestrutura de autenticação e banco de dados.</p>
          <h3 className="font-semibold text-white">Dados e finalidades</h3>
          <p>Tratamos e-mail, nome e identificador da conta; informações de perfil; fotos e descrições de peças e looks; publicações, curtidas, comentários e denúncias; e escolhas de cookies. Esses dados são usados para autenticar você, sincronizar seu closet, oferecer os recursos da comunidade, manter a segurança e respeitar suas preferências.</p>
          <h3 className="font-semibold text-white">Bases legais e compartilhamento</h3>
          <p>O tratamento necessário para fornecer a conta e as funções solicitadas se baseia na execução do serviço. Segurança e moderação podem se basear em legítimo interesse. Cookies opcionais de preferências dependem da sua escolha. Os dados são processados pelo Firebase/Google para hospedagem, autenticação e armazenamento; publicações e comentários são apresentados aos usuários autenticados.</p>
          <h3 className="font-semibold text-white">Retenção e seus direitos</h3>
          <p>Guardamos os dados enquanto a conta estiver ativa ou pelo período necessário para cumprir finalidades legítimas. Ao excluir a conta, removemos o perfil, peças, looks, publicações, comentários e denúncias vinculados, respeitados prazos técnicos de backups do provedor.</p>
          <p>Você pode solicitar a confirmação da existência de tratamento e o acesso aos dados, além de pedir a correção, a portabilidade, a anonimização, o bloqueio ou a eliminação deles. Também pode solicitar informações sobre o compartilhamento dos dados e revogar consentimentos opcionais. Edite suas informações e exclua sua conta em Meu perfil; ajuste suas preferências em Preferências de Cookies. Para outras solicitações, procure o canal oficial do operador do Stylist.</p>
        </div> : null}
        {legalPage === "cookies" ? <div className="grid gap-4 text-xs leading-6 text-[#c2c1ca]">
          <p>Usamos cookies essenciais para registrar esta escolha. Se você permitir, também salvaremos o último filtro de categoria do closet. Não há cookies de análise ativos no momento; a opção de métricas/comunidade permanece inativa até que esse recurso exista.</p>
          <fieldset className="grid gap-3 border-t border-[#24232b] pt-4">
            <legend className="sr-only">Categorias de cookies</legend>
            <label className="flex items-start gap-2 text-white"><input type="checkbox" checked disabled className="mt-1 accent-[#d4ff33]" /><span>Essenciais <span className="text-[#a3a2ad]">— necessários para salvar suas escolhas.</span></span></label>
            <label className="flex items-start gap-2 text-white"><input type="checkbox" checked={interfaceConsentDraft} onChange={(event) => setInterfaceConsentDraft(event.target.checked)} className="mt-1 accent-[#d4ff33]" /><span>Preferências de interface <span className="text-[#a3a2ad]">— lembram o último filtro do closet.</span></span></label>
            <label className="flex items-start gap-2 text-white"><input type="checkbox" checked={metricsConsentDraft} onChange={(event) => setMetricsConsentDraft(event.target.checked)} className="mt-1 accent-[#d4ff33]" /><span>Métricas/comunidade <span className="text-[#a3a2ad]">— não há cookies analíticos ativos atualmente.</span></span></label>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: interfaceConsentDraft, metricsCommunity: metricsConsentDraft })} className="bg-[#314c3c] px-3 py-2 text-xs font-semibold text-white">Salvar escolhas</button>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: false, metricsCommunity: false })} className="border border-[#34333d] px-3 py-2 text-xs font-semibold text-white">Apenas essenciais</button>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: true, metricsCommunity: true })} className="border border-[#34333d] px-3 py-2 text-xs font-semibold text-white">Aceitar todos</button>
          </div>
        </div> : null}
      </Modal>
    );
  }

  if (!navItems.some(({ id }) => id === section)) return null;

  function openItemEditor(item?: WardrobeItem) {
    if (!requireUser()) return;
    setEditingItem(item ?? null);
    setItemDraft(item ? {
      name: item.name,
      category: item.category,
      color: item.color,
      colorHex: item.colorHex ?? "",
      style: item.style,
      season: item.season,
      imageUrl: item.imageUrl,
    } : emptyDraft);
    setItemImage(null);
    setItemImagePreview(null);
    setItemError("");
    setCustomColorOpen(false);
    setCustomColorName("");
    setItemModal(true);
  }

  function openLookCreator(outfit?: Outfit, duplicate = false) {
    if (!requireUser()) return;
    const availableItemIds = outfit?.itemIds.filter((id) => items.some((item) => item.id === id)) ?? [];
    setSelected(availableItemIds);
    setEditingOutfit(outfit && !duplicate ? outfit : null);
    setDuplicatingOutfit(outfit && duplicate ? outfit : null);
    setLookDraft(outfit
      ? { name: duplicate ? `${outfit.name} (cópia)`.slice(0, 60) : outfit.name, occasion: outfit.occasion }
      : { name: "", occasion: "Casual" });
    setLookModal(true);
  }

  function inspectSavedLook(outfit: Outfit) {
    setInspectionTarget({ kind: "saved", outfit });
    setSelectedInspectionItemIds([]);
  }

  function openShareModal(outfitId?: string) {
    if (!requireUser()) return;
    const outfit = outfitId ? outfits.find((entry) => entry.id === outfitId) : undefined;
    setSharingOutfitId(outfit?.id ?? "");
    setPostPieceMode(outfit ? "look" : "none");
    setPostSelectedItemIds([]);
    setPostImage(null);
    setPostImagePreview(null);
    setPostError("");
    setSharing(true);
  }

  function toggleComments(postId: string) {
    setComments([]);
    setCommentsOpen((previous) => previous === postId ? null : postId);
  }

  function setItemImageFile(file: File | null) {
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      setItemImage(null);
      setItemImagePreview(null);
      setItemError(error);
      return;
    }
    setItemImage(file);
    setItemImagePreview(URL.createObjectURL(file));
    setItemError("");
  }

  function selectItemImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    setItemImageFile(file);
  }

  function dropItemImage(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (pendingAction !== "item") setItemImageFile(event.dataTransfer.files[0] ?? null);
  }

  function selectPostImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      setPostImage(null);
      setPostImagePreview(null);
      setPostError(error);
      event.target.value = "";
      return;
    }
    setPostImage(file);
    setPostImagePreview(URL.createObjectURL(file));
    setPostError("");
  }

  function selectProfileImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      setProfileImage(null);
      setProfileImagePreview(null);
      showNotice(error, "error");
      event.target.value = "";
      return;
    }
    setProfileImage(file);
    setProfileImagePreview(URL.createObjectURL(file));
  }

  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const user = requireUser();
    if (!user) return;
    if (!itemDraft.name.trim() || !itemDraft.color.trim() || !itemDraft.style.trim()) {
      setItemError("Preencha o nome, a cor e o estilo da peça.");
      return;
    }
    if (isWardrobeHexColor(itemDraft.color)) {
      setItemError("Informe o nome da cor, não o código hexadecimal.");
      return;
    }
    if (!editingItem && !itemImage) {
      setItemError("Selecione uma foto para adicionar a peça.");
      return;
    }
    setItemError("");
    const itemId = editingItem?.id ?? uid("item");
    setPendingAction("item");
    try {
      let imageUrl = itemDraft.imageUrl;
      if (itemImage) {
        imageUrl = await optimizeImageAsDataUrl(itemImage, setItemUploadProgress);
      }

      const item: WardrobeItem = {
        id: itemId,
        ...(editingItem?.sourcePostId ? { sourcePostId: editingItem.sourcePostId } : {}),
        ...(editingItem?.sourceItemId ? { sourceItemId: editingItem.sourceItemId } : {}),
        name: itemDraft.name.trim(),
        category: itemDraft.category,
        color: itemDraft.color.trim(),
        ...(itemDraft.colorHex ? { colorHex: itemDraft.colorHex } : {}),
        favorite: editingItem?.favorite ?? false,
        style: itemDraft.style.trim(),
        season: itemDraft.season,
        imageUrl,
        createdAt: editingItem?.createdAt ?? Date.now(),
      };
      setItemUploadProgress({ phase: "saving", percent: 100 });
      await saveItem(user.uid, item);
      setItemModal(false);
      setItemImage(null);
      setItemImagePreview(null);
      showNotice(editingItem ? "Peça atualizada com sucesso." : "Peça adicionada com sucesso.");
    } catch (error) {
      setItemError(error instanceof Error ? error.message : "Não foi possível salvar a peça. Tente novamente.");
    } finally {
      setPendingAction(null);
      setItemUploadProgress(null);
    }
  }

  async function deleteWardrobeItem(item: WardrobeItem) {
    const user = requireUser();
    if (!user) return;
    if (!window.confirm(`Remover “${item.name}” do closet?`)) return;
    try {
      await removeItem(user.uid, item);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível remover a peça.", "error");
      return;
    }
    setSelected((previous) => previous.filter((id) => id !== item.id));
    showNotice("Peça removida do closet.");
  }

  async function createOutfit() {
    const user = requireUser();
    if (!user) return;
    const sourceOutfit = editingOutfit ?? duplicatingOutfit;
    const missingPieceIds = sourceOutfit?.itemIds.filter((id) => !items.some((item) => item.id === id)) ?? [];
    if ((!selected.length && !missingPieceIds.length) || !lookDraft.name.trim()) {
      showNotice("Informe um nome e selecione ao menos uma peça para o look.", "error");
      return;
    }
    const snapshots = new Map<string, OutfitPiece>();
    selected.forEach((id) => {
      const item = items.find((closetItem) => closetItem.id === id);
      if (item) snapshots.set(id, toOutfitPiece(item));
    });
    missingPieceIds.forEach((id) => {
      const snapshot = sourceOutfit?.pieces?.find((piece) => piece.id === id);
      if (snapshot) snapshots.set(id, snapshot);
    });
    const outfit: Outfit = {
      id: editingOutfit?.id ?? uid("look"),
      ...(editingOutfit?.sourcePostId ? { sourcePostId: editingOutfit.sourcePostId } : {}),
      name: lookDraft.name.trim(),
      occasion: lookDraft.occasion,
      itemIds: [...selected, ...missingPieceIds],
      pieces: [...snapshots.values()],
      favorite: editingOutfit?.favorite ?? false,
      createdAt: editingOutfit?.createdAt ?? Date.now(),
    };
    const wasEditing = Boolean(editingOutfit);
    const wasDuplicating = Boolean(duplicatingOutfit);
    setPendingAction("look");
    try {
      await saveOutfit(user.uid, outfit);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível salvar o look.", "error");
      return;
    } finally {
      setPendingAction(null);
    }
    setSelected([]);
    setLookModal(false);
    setEditingOutfit(null);
    setDuplicatingOutfit(null);
    navigateToSection("looks");
    showNotice(wasEditing ? "Look atualizado com sucesso." : wasDuplicating ? "Look duplicado com sucesso." : "Look salvo com sucesso.");
  }

  async function toggleFavorite(outfit: Outfit) {
    const user = requireUser();
    if (!user) return;
    const updated = { ...outfit, favorite: !outfit.favorite };
    try {
      await saveOutfit(user.uid, updated);
      setOutfits((previous) => previous.map((entry) => entry.id === outfit.id ? updated : entry));
      setInspectionTarget((previous) => previous?.kind === "saved" && previous.outfit.id === outfit.id
        ? { kind: "saved", outfit: updated }
        : previous);
      showNotice(updated.favorite ? "Look adicionado aos favoritos." : "Look removido dos favoritos.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível atualizar o favorito.", "error");
    }
  }

  async function toggleFavoriteItem(item: WardrobeItem) {
    const user = requireUser();
    if (!user) return;
    const updated = { ...item, favorite: !item.favorite };
    try {
      await saveItem(user.uid, updated);
      showNotice(updated.favorite ? "Peça adicionada aos favoritos." : "Peça removida dos favoritos.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível atualizar o favorito.", "error");
    }
  }

  async function deleteOutfit(outfit: Outfit) {
    const user = requireUser();
    if (!user) return;
    if (!window.confirm(`Excluir o look “${outfit.name}”?`)) return;
    try {
      await removeOutfit(user.uid, outfit.id);
      setOutfits((previous) => previous.filter((entry) => entry.id !== outfit.id));
      if (inspectionTarget?.kind === "saved" && inspectionTarget.outfit.id === outfit.id) closeInspection();
      showNotice("Look excluído.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível excluir o look.", "error");
    }
  }

  async function restoreOutfitPiece(piece: OutfitPiece) {
    const user = requireUser();
    if (!user) return;
    if (items.some((item) => item.id === piece.id)) {
      showNotice(`“${piece.name}” já está no seu closet.`);
      return;
    }
    if (restoringOutfitPieceLocks.current.has(piece.id)) return;
    restoringOutfitPieceLocks.current.add(piece.id);
    setRestoringOutfitPieces((previous) => ({ ...previous, [piece.id]: true }));
    const restoredItem: WardrobeItem = {
      id: piece.id,
      ...(piece.sourcePostId ? { sourcePostId: piece.sourcePostId } : {}),
      ...(piece.sourceItemId ? { sourceItemId: piece.sourceItemId } : {}),
      name: piece.name,
      category: piece.category,
      color: piece.color,
      ...(piece.colorHex ? { colorHex: piece.colorHex } : {}),
      favorite: false,
      style: piece.style,
      season: piece.season ?? defaultWardrobeSeason,
      imageUrl: piece.imageUrl,
      createdAt: Date.now(),
    };
    try {
      await saveItem(user.uid, restoredItem);
      setItems((previous) => [restoredItem, ...previous.filter((item) => item.id !== restoredItem.id)]);
      showNotice(`“${piece.name}” foi restaurada no closet.`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível restaurar a peça.", "error");
    } finally {
      restoringOutfitPieceLocks.current.delete(piece.id);
      setRestoringOutfitPieces((previous) => {
        const next = { ...previous };
        delete next[piece.id];
        return next;
      });
    }
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const user = requireUser();
    if (!user) return;
    setPendingAction("profile");
    try {
      let photoURL = profile.photoURL;
      if (profileImage) {
        photoURL = await optimizeImageAsDataUrl(profileImage);
      }
      const updatedProfile = {
        ...profile,
        name: profile.name.trim(),
        email: user.email ?? profile.email,
        photoURL,
      };
      await updateAccount(updatedProfile.name);
      await saveProfile(user.uid, updatedProfile);
      setProfile(updatedProfile);
      setProfileImage(null);
      setProfileImagePreview(null);
      showNotice("Perfil atualizado.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível salvar seu perfil.", "error");
    } finally {
      setPendingAction(null);
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (registering && !termsAccepted) {
      setAuthError("Para criar sua conta, leia e aceite os Termos de Uso e a Política de Privacidade.");
      return;
    }
    setBusy(true);
    setAuthError("");
    const form = new FormData(event.currentTarget);
    const email = authEmail.trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    try {
      if (registering) {
        await register(name, email, password, termsAccepted);
      } else await login(email, password);
      router.replace("/");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Não foi possível entrar. Confira seus dados.");
    } finally { setBusy(false); }
  }

  function renderAuthContent() {
    return (
      <>
        <p className="-mt-3 mb-6 text-sm text-[#7e8176]">{registering ? "Crie sua conta para guardar suas peças e looks." : "Entre para acessar seu closet de qualquer lugar."}</p>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void submitAuth(event)} className="grid gap-4">
          {registering ? <Field label="Seu nome" name="name" autoComplete="name" required placeholder="Nome e sobrenome" /> : null}
          <Field label="E-mail" name="email" type="email" autoComplete="email" required value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="voce@email.com" />
          <Field label="Senha" name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={6} required placeholder="Mínimo de 6 caracteres" />
          {registering ? <label className="flex items-start gap-2 text-xs leading-5 text-[#555d50]"><input type="checkbox" required checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-1 shrink-0 accent-[#314c3c]" /><span>Li e concordo com os <button type="button" onClick={() => openLegal("terms")} className="font-semibold text-[#4f6b54] underline underline-offset-2">Termos de Uso</button> e a <button type="button" onClick={() => openLegal("privacy")} className="font-semibold text-[#4f6b54] underline underline-offset-2">Política de Privacidade</button>.</span></label> : null}
          {authError ? <p role="alert" className="border-l-2 border-[#c56750] bg-[#f7eae5] px-3 py-2 text-xs leading-5 text-[#914937]">{authError}</p> : null}
          <button type="submit" disabled={busy} className="mt-1 flex h-11 items-center justify-center gap-2 bg-[#314c3c] text-xs font-semibold text-white hover:bg-[#253b2d] disabled:opacity-60">{busy ? "Aguarde…" : registering ? "Criar minha conta" : "Entrar"}<ArrowRight size={15} /></button>
        </form>
        <p className="mt-5 text-center text-xs text-[#85877d]">{registering ? "Já tem conta?" : "Primeira vez por aqui?"} <button type="button" onClick={() => { setRegistering((previous) => !previous); setAuthError(""); }} className="font-semibold text-[#4f6b54] underline decoration-[#a6b5a4] underline-offset-2">{registering ? "Entrar" : "Criar conta"}</button></p>
        {!firebaseEnabled ? <p className="mt-4 border-t border-[#e6e4dc] pt-4 text-center text-[10px] leading-5 text-[#96978d]">Configure as variáveis NEXT_PUBLIC_FIREBASE no ambiente e habilite E-mail/senha no Firebase Authentication para entrar ou criar sua conta.</p> : null}
      </>
    );
  }

  async function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (postSubmissionLock.current) return;
    const user = requireUser();
    if (!user) return;
    const form = new FormData(event.currentTarget);
    const caption = String(form.get("caption") ?? "").trim();
    const pieces: OutfitPiece[] = selectedPostItems.map(({ id, name, category, color, colorHex, style, season, imageUrl }) => ({
      id,
      name,
      category,
      color,
      ...(colorHex ? { colorHex } : {}),
      style,
      season,
      imageUrl,
    }));
    if (!postImage && pieces.length === 0) {
      setPostError("Adicione uma foto ou selecione pelo menos uma peça.");
      return;
    }
    postSubmissionLock.current = true;
    setIsSubmittingPost(true);
    setPostError("");
    try {
      const imageUrl = postImage ? await optimizeImageAsDataUrl(postImage) : undefined;
      const selectedOutfit = postPieceMode === "look"
        ? outfits.find((outfit) => outfit.id === sharingOutfitId)
        : undefined;
      const post: Omit<CommunityPost, "id"> = {
        ownerId: user.uid,
        author: displayName,
        handle: user.email?.split("@")[0] ?? "",
        avatarUrl: profilePhoto,
        occasion: selectedOutfit?.occasion ?? "Estilo pessoal",
        ...(imageUrl ? { imageUrl } : {}),
        items: pieces,
        caption,
        likes: [],
        commentsCount: 0,
        createdAt: Date.now(),
      };
      await savePost(post);
      setSharing(false);
      setSharingOutfitId("");
      setPostPieceMode("none");
      setPostSelectedItemIds([]);
      setPostImage(null);
      setPostImagePreview(null);
      navigateToSection("feed");
      showNotice("Publicação criada na comunidade.");
    } catch (error) {
      setPostError(error instanceof Error ? error.message : "Não foi possível publicar. Tente novamente.");
    } finally {
      postSubmissionLock.current = false;
      setIsSubmittingPost(false);
    }
  }

  async function copyCommunityItem(post: CommunityPost, item: OutfitPiece, existingItem?: WardrobeItem, allowOwnPost = false) {
    const user = requireUser();
    if (!user || (!allowOwnPost && post.ownerId === user.uid)) return { saved: false };
    if (!itemsLoaded) return { saved: false, error: "Aguarde o carregamento do seu closet antes de importar peças." };
    const key = communityPieceKey(post.id, item.id);
    const alreadySaved = existingItem ?? findExistingCommunityItem(post, item);
    if (alreadySaved) return { saved: false, alreadyExists: true, item: alreadySaved };
    if (savingCommunityItemLocks.current.has(key)) return { saved: false, error: "Esta peça já está sendo adicionada." };

    savingCommunityItemLocks.current.add(key);
    setSavingCommunityItemsByKey((previous) => ({ ...previous, [key]: true }));
    try {
      const importedItem: WardrobeItem = {
        ...item,
        id: communityWardrobeItemId(post.id, item.id),
        sourcePostId: post.id,
        sourceItemId: item.id,
        season: item.season ?? defaultWardrobeSeason,
        createdAt: Date.now(),
      };
      await saveItem(user.uid, importedItem);
      setItems((previous) => previous.some((savedItem) => savedItem.id === importedItem.id) ? previous : [importedItem, ...previous]);
      return { saved: true, item: importedItem };
    } catch (error) {
      return {
        saved: false,
        error: error instanceof Error ? error.message : `Não foi possível salvar “${item.name}” no closet.`,
      };
    } finally {
      savingCommunityItemLocks.current.delete(key);
      setSavingCommunityItemsByKey((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  async function saveCommunityItem(post: CommunityPost, item: OutfitPiece) {
    if (savingAllCommunityItemsLocks.current.has(post.id) || pullingWholeLookLocks.current.has(post.id)) return;
    const result = await copyCommunityItem(post, item);
    if (result.saved) showNotice(`“${item.name}” foi salva no seu closet.`);
    else if (result.alreadyExists) showNotice(`“${item.name}” já está no seu closet.`);
    else if (result.error) showNotice(result.error, "error");
  }

  async function importCommunityPieces(post: CommunityPost, pieces: OutfitPiece[], allowOwnPost = false) {
    const result = { added: [] as WardrobeItem[], itemsBySourceId: new Map<string, WardrobeItem>(), errors: [] as string[] };
    const user = requireUser();
    if (!user || (!allowOwnPost && post.ownerId === user.uid)) return result;
    if (!itemsLoaded) {
      result.errors.push("Aguarde o carregamento do seu closet antes de importar peças.");
      return result;
    }
    if (savingAllCommunityItemsLocks.current.has(post.id)
      || pieces.some((piece) => savingCommunityItemLocks.current.has(communityPieceKey(post.id, piece.id)))) {
      result.errors.push("Uma importação deste look já está em andamento. Aguarde terminar.");
      return result;
    }
    savingAllCommunityItemsLocks.current.add(post.id);
    setSavingAllCommunityItemsByPost((previous) => ({ ...previous, [post.id]: true }));
    const workingItems = [...items];
    try {
      for (const piece of pieces) {
        const existingItem = findExistingCommunityItem(post, piece, workingItems);
        if (existingItem) {
          result.itemsBySourceId.set(piece.id, existingItem);
          continue;
        }
        const saveResult = await copyCommunityItem(post, piece, undefined, allowOwnPost);
        if (saveResult.item) {
          result.itemsBySourceId.set(piece.id, saveResult.item);
          if (saveResult.saved) {
            result.added.push(saveResult.item);
            workingItems.push(saveResult.item);
          }
        }
        if (saveResult.error) result.errors.push(saveResult.error);
      }
    } finally {
      savingAllCommunityItemsLocks.current.delete(post.id);
      setSavingAllCommunityItemsByPost((previous) => {
        const next = { ...previous };
        delete next[post.id];
        return next;
      });
    }
    return result;
  }

  function inspectCommunityLook(post: CommunityPost) {
    setInspectionTarget({ kind: "community", post });
    setSelectedInspectionItemIds(post.items.filter((piece) => !findExistingCommunityItem(post, piece)).map((piece) => piece.id));
  }

  function closeInspection() {
    setInspectionTarget(null);
    setSelectedInspectionItemIds([]);
    setPullingInspectionSelection(false);
  }

  async function pullSelectedInspectionPieces() {
    if (!inspectionTarget || inspectionTarget.kind !== "community" || pullingInspectionSelection || inspectionWholeLookLoading) return;
    const post = inspectionTarget.post;
    const selectedPieces = post.items.filter((piece) => (
      selectedInspectionItemIds.includes(piece.id) && !findExistingCommunityItem(post, piece)
    ));
    if (!selectedPieces.length) {
      showNotice("Selecione ao menos uma peça que ainda não esteja no seu closet.", "error");
      return;
    }
    setPullingInspectionSelection(true);
    try {
      const result = await importCommunityPieces(post, selectedPieces, true);
      if (result.errors.length) {
        showNotice(result.added.length ? `${result.added.length === 1 ? "1 peça adicionada" : `${result.added.length} peças adicionadas`}. ${result.errors[0]}` : result.errors[0], "error");
      } else if (result.added.length) {
        showNotice(result.added.length === 1 ? "1 peça nova adicionada ao seu closet." : `${result.added.length} peças novas adicionadas ao seu closet.`);
        setSelectedInspectionItemIds((previous) => previous.filter((id) => !result.itemsBySourceId.has(id)));
      } else {
        showNotice("As peças selecionadas já estão no seu closet.");
      }
    } finally {
      setPullingInspectionSelection(false);
    }
  }

  async function pullWholeCommunityLook(post: CommunityPost) {
    const user = requireUser();
    if (!user || !itemsLoaded || !outfitsLoaded || post.ownerId === user.uid || !post.items.length || pullingWholeLookLocks.current.has(post.id)) return;
    if (savingAllCommunityItemsLocks.current.has(post.id)
      || post.items.some((piece) => savingCommunityItemLocks.current.has(communityPieceKey(post.id, piece.id)))) return;
    pullingWholeLookLocks.current.add(post.id);
    setPullingWholeLookByPost((previous) => ({ ...previous, [post.id]: true }));
    try {
      const importResult = await importCommunityPieces(post, post.items);
      if (importResult.errors.length) {
        showNotice(importResult.added.length ? `${importResult.added.length === 1 ? "1 peça adicionada" : `${importResult.added.length} peças adicionadas`}. ${importResult.errors[0]}` : importResult.errors[0], "error");
        return;
      }
      if (post.items.some((piece) => !importResult.itemsBySourceId.has(piece.id))) {
        showNotice("Não foi possível localizar todas as peças para salvar este look.", "error");
        return;
      }
      const existingLook = outfits.find((outfit) => outfit.sourcePostId === post.id);
      const firstCaptionLine = post.caption.split(/\r?\n/)[0]?.trim().slice(0, 60);
      const importedLook: Outfit = {
        id: existingLook?.id ?? `community-${post.id}`,
        sourcePostId: post.id,
        name: firstCaptionLine || `Look de ${post.author}`.slice(0, 60),
        occasion: post.occasion || "Estilo pessoal",
        itemIds: post.items.map((piece) => importResult.itemsBySourceId.get(piece.id)!.id),
        pieces: post.items.map((piece) => toOutfitPiece(importResult.itemsBySourceId.get(piece.id)!)),
        favorite: existingLook?.favorite ?? false,
        createdAt: existingLook?.createdAt ?? Date.now(),
      };
      await saveOutfit(user.uid, importedLook);
      setOutfits((previous) => {
        const existingIndex = previous.findIndex((outfit) => outfit.id === importedLook.id || outfit.sourcePostId === post.id);
        return existingIndex < 0
          ? [importedLook, ...previous]
          : previous.map((outfit, index) => index === existingIndex ? importedLook : outfit);
      });
      const addedCount = importResult.added.length;
      const pieceFeedback = addedCount === 0
        ? "Nenhuma peça nova precisou ser adicionada."
        : addedCount === 1 ? "1 peça nova adicionada ao closet." : `${addedCount} peças novas adicionadas ao closet.`;
      const lookFeedback = existingLook ? "O look já estava salvo em Looks e foi atualizado." : "O look foi salvo em Looks.";
      showNotice(`${pieceFeedback} ${lookFeedback}`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível salvar o look no seu closet.", "error");
    } finally {
      pullingWholeLookLocks.current.delete(post.id);
      setPullingWholeLookByPost((previous) => {
        const next = { ...previous };
        delete next[post.id];
        return next;
      });
    }
  }

  async function likePost(post: CommunityPost) {
    const user = requireUser();
    if (!user) return;
    const liked = post.likes.includes(user.uid);
    try {
      await toggleLike(post.id, user.uid, liked);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível atualizar a curtida.", "error");
    }
  }

  async function commentOnPost(event: FormEvent<HTMLFormElement>, post: CommunityPost) {
    event.preventDefault();
    if (submittingCommentLocks.current.has(post.id)) return;
    const user = requireUser();
    if (!user) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const text = String(form.get("comment") ?? "").trim();
    if (!text) return;
    submittingCommentLocks.current.add(post.id);
    setSubmittingCommentByPost((previous) => ({ ...previous, [post.id]: true }));
    formElement.reset();
    try {
      await addComment(post.id, user.uid, displayName, initials, text);
      showNotice("Comentário enviado.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível enviar o comentário.", "error");
    } finally {
      submittingCommentLocks.current.delete(post.id);
      setSubmittingCommentByPost((previous) => {
        const next = { ...previous };
        delete next[post.id];
        return next;
      });
    }
  }

  async function deleteOwnPost(post: CommunityPost) {
    const user = requireUser();
    if (!user || post.ownerId !== user.uid) return;
    if (!window.confirm("Excluir esta publicação e todos os comentários? Esta ação não pode ser desfeita.")) return;
    try {
      await removeCommunityPost(user.uid, post.id);
      setCommentsOpen((openPostId) => openPostId === post.id ? null : openPostId);
      showNotice("Publicação excluída.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível excluir a publicação.", "error");
    }
  }

  async function deleteOwnComment(postId: string, comment: CommunityComment) {
    const user = requireUser();
    if (!user || comment.uid !== user.uid) return;
    try {
      await removeCommunityComment(postId, comment.id, user.uid);
      setComments((previous) => previous.filter((entry) => entry.id !== comment.id));
      showNotice("Comentário excluído.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível excluir o comentário.", "error");
    }
  }

  async function submitPostReport() {
    const user = requireUser();
    const post = reportedPost;
    if (!user || !post || post.ownerId === user.uid || reportingPost) return;
    setReportingPost(true);
    try {
      const result = await reportCommunityPost(post.id, user.uid, reportReason, reportDetails);
      setHiddenPostIds((previous) => previous.includes(post.id) ? previous : [...previous, post.id]);
      setShowHiddenPosts(false);
      setReportedPost(null);
      setReportDetails("");
      showNotice(result === "already-reported"
        ? "Você já denunciou esta publicação anteriormente."
        : "Denúncia enviada para análise. Obrigado por ajudar a manter a comunidade segura.");
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível enviar a denúncia.", "error");
    } finally {
      setReportingPost(false);
    }
  }

  async function confirmAccountDeletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeletingAccount(true);
    setDeleteAccountError("");
    try {
      await deleteAccount(deleteAccountPassword);
      setDeleteAccountModalOpen(false);
      setDeleteAccountPassword("");
      router.replace("/");
    } catch (error) {
      setDeleteAccountError(error instanceof Error ? error.message : "Não foi possível excluir sua conta. Tente novamente.");
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      showNotice(error instanceof Error ? error.message : "Não foi possível sair da conta.", "error");
    }
  }

  function ImageTile({ item, selectable = false }: { item: WardrobeItem; selectable?: boolean }) {
    const isSelected = selected.includes(item.id);
    const toggleSelection = () => setSelected((previous) => isSelected ? previous.filter((id) => id !== item.id) : [...previous, item.id]);
    return (
      <article className={`group relative min-w-0 ${selectable && isSelected ? "ring-2 ring-[#58725f] ring-offset-2 ring-offset-[#f5f3ed]" : ""}`}>
        <button type="button" onClick={selectable ? toggleSelection : () => openItemEditor(item)} className="relative block aspect-[4/5] w-full overflow-hidden bg-[#e7e4db] text-left" aria-label={selectable ? `${isSelected ? "Desmarcar" : "Selecionar"} ${item.name}` : `Editar ${item.name}`}>
          {itemImagePreview && editingItem?.id === item.id ? <Image src={itemImagePreview} alt={item.name} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" /> : item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-[1.035]" /> : <span className="absolute inset-0 grid place-items-center text-[#8b8c82]"><Shirt size={28} /></span>}
          {selectable ? <span className={`absolute right-3 top-3 grid size-6 place-items-center border ${isSelected ? "border-[#314c3c] bg-[#314c3c] text-white" : "border-white/80 bg-white/75 text-transparent"}`}><Check size={14} /></span> : null}
          {!selectable ? <span className="absolute bottom-3 left-3 bg-[#f7f5ef]/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#354238]">{item.color}</span> : null}
        </button>
        {!selectable ? <button type="button" onClick={() => void toggleFavoriteItem(item)} aria-label={item.favorite ? `Remover ${item.name} dos favoritos` : `Adicionar ${item.name} aos favoritos`} aria-pressed={Boolean(item.favorite)} title={item.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} className={`absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-[#0A0A0A]/75 transition ${item.favorite ? "text-[#d4ff33]" : "text-white hover:text-[#d4ff33]"}`}><Heart size={16} fill={item.favorite ? "currentColor" : "none"} /></button> : null}
        <div className="flex items-start justify-between gap-2 pt-3">
          <button type="button" onClick={selectable ? toggleSelection : () => openItemEditor(item)} className="min-w-0 text-left">
            <span className="block truncate text-sm font-semibold text-[#343b32]">{item.name}</span>
            <span className="mt-1 block text-xs text-[#85887e]">{item.category} · {item.color}</span>
            <span className="mt-1 block truncate text-[10px] text-[#94958b]">{item.season}</span>
          </button>
          {!selectable ? <button type="button" title={`Remover ${item.name}`} aria-label={`Remover ${item.name}`} onClick={() => void deleteWardrobeItem(item)} className="grid size-8 shrink-0 place-items-center text-[#8b8c82] opacity-0 transition hover:text-[#b74e3d] group-hover:opacity-100 focus:opacity-100"><X size={15} /></button> : null}
        </div>
      </article>
    );
  }

  function OutfitCard({ outfit }: { outfit: Outfit }) {
    const pieces = getInspectionPieces({ kind: "saved", outfit }).map(({ piece }) => piece);
    return (
      <article className="border-b border-[#e3e1d9] pb-5">
        <div className="grid grid-cols-3 gap-2">
          {pieces.slice(0, 3).map((piece) => <div key={piece.id} className="relative aspect-[4/5] overflow-hidden bg-[#e7e4db]">{piece.imageUrl ? <Image src={piece.imageUrl} alt={piece.name} fill unoptimized sizes="(max-width: 640px) 33vw, 20vw" className="object-cover" /> : <span className="absolute inset-0 grid place-items-center text-[#8b8c82]"><Shirt size={25} /></span>}</div>)}
          {pieces.length === 0 ? <div className="col-span-3 grid aspect-[4/2] place-items-center bg-[#e9e7df] text-sm text-[#777c70]">As peças desse look não estão mais no closet.</div> : null}
        </div>
        <div className="flex items-center justify-between gap-3 pt-4">
          <div className="min-w-0"><h3 className="truncate font-display text-xl text-[#313a30]">{outfit.name}</h3><p className="mt-1 text-xs text-[#888a80]">{outfit.occasion} · {pieces.length} {pieces.length === 1 ? "peça" : "peças"}</p></div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => inspectSavedLook(outfit)} aria-label={`Inspecionar peças de ${outfit.name}`} title="Inspecionar peças" className="grid size-9 place-items-center rounded-full border border-[#dfded7] text-[#83867c] hover:text-[#4f6b54]"><Search size={15} /></button>
            <button type="button" onClick={() => openShareModal(outfit.id)} aria-label={`Compartilhar ${outfit.name}`} title="Compartilhar look" className="grid size-9 place-items-center rounded-full border border-[#dfded7] text-[#83867c] hover:text-[#4f6b54]"><ArrowRight size={15} /></button>
            <button type="button" onClick={() => void toggleFavorite(outfit)} aria-label={outfit.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} title={outfit.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"} className={`grid size-9 place-items-center rounded-full border transition ${outfit.favorite ? "border-[#d7b2a6] bg-[#f7eae5] text-[#bd624b]" : "border-[#dfded7] text-[#83867c] hover:border-[#d7b2a6] hover:text-[#bd624b]"}`}><Heart size={16} fill={outfit.favorite ? "currentColor" : "none"} /></button>
            <button type="button" onClick={() => void deleteOutfit(outfit)} aria-label={`Excluir ${outfit.name}`} title="Excluir look" className="grid size-9 place-items-center rounded-full border border-[#dfded7] text-[#83867c] hover:text-[#b74e3d]"><Trash2 size={15} /></button>
          </div>
        </div>
      </article>
    );
  }

  const sectionTitle: Record<Section, { eyebrow: string; title: string; detail: string }> = {
    inicio: { eyebrow: "UM NOVO DIA, DO SEU JEITO", title: "Vista o que faz sentido.", detail: "Seu estilo já está aqui. Vamos encontrar novas combinações?" },
    closet: { eyebrow: "SEU ACERVO PESSOAL", title: "Meu closet", detail: `${items.length} ${items.length === 1 ? "peça" : "peças"} para vestir os seus dias.` },
    looks: { eyebrow: "COMBINAÇÕES COM INTENÇÃO", title: "Looks salvos", detail: "Ideias prontas para os dias em que o armário parece cheio demais." },
    feed: { eyebrow: "ESTILO É TROCA", title: "Inspiração que circula.", detail: "Looks reais, ideias novas e gente que veste do seu jeito." },
    perfil: { eyebrow: "DO SEU JEITO", title: "Seu perfil", detail: "Suas referências, preferências de estilo e dados da conta." },
  };

  if (authReady) {
    return <main className="grid min-h-screen place-items-center bg-[#0A0A0A] px-4" aria-label="Carregando sua conta"><div className="w-full max-w-sm"><StylistLogo className="mx-auto mb-8 h-12 w-auto border-0 bg-transparent object-contain shadow-none mix-blend-screen" priority /><div className="mx-auto mb-5 size-8 animate-spin rounded-full border-2 border-[#24232b] border-t-[#c6ff3d]" /><div className="h-4 animate-pulse bg-[#15151a]" /><div className="mx-auto mt-3 h-3 w-2/3 animate-pulse bg-[#111216]" /></div></main>;
  }

  if (!currentUser) {
    return (
      <div>
        <PublicLanding
          onOpenAuth={(mode) => {
            setRegistering(mode === "register");
            setAuthError("");
            if (mode === "register") setTermsAccepted(false);
            setAuthModalOpen(true);
          }}
          onOpenLegal={openLegal}
        />
        {authModalOpen ? (
          <Modal
            title={registering ? "Seu estilo começa aqui." : "Que bom ter você de volta."}
            onClose={() => {
              setAuthModalOpen(false);
              setAuthError("");
            }}
          >
            {renderAuthContent()}
          </Modal>
        ) : null}
        {renderLegalModal()}
      </div>
    );
  }

  return (
    <div className="app-grain min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <div className="hidden min-h-screen flex-col border-r border-[#e1dfd7] bg-[#f8f7f2] px-6 pt-5 pb-7 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <Link href="/" className="flex w-full max-w-[205px] items-center py-1 text-left" aria-label="Stylist, início">
          <StylistLogo className="h-auto w-full max-w-[205px] object-contain" fallbackClassName="text-[#344b36]" priority />
        </Link>
        <nav className="mt-5 grid gap-1" aria-label="Navegação principal">
          {navItems.map(({ id, label, icon: Icon }) => <Link key={id} href={id === "inicio" ? "/" : `/${id}`} aria-current={section === id ? "page" : undefined} className={`flex h-11 items-center gap-3 px-3 text-left text-[13px] transition ${section === id ? "bg-[#e7ebe4] font-semibold text-[#314c3c]" : "text-[#777c70] hover:bg-[#eeede7] hover:text-[#354238]"}`}><Icon size={17} strokeWidth={1.8} />{label}{id === "looks" ? <span className="ml-auto text-[11px] text-[#a1a298]">{outfits.length}</span> : null}</Link>)}
        </nav>
        <div className="mt-auto border-t border-[#e5e3dc] pt-5">
          <div className="mb-4 flex items-center gap-3">
            <Link href="/perfil" aria-label="Abrir Meu perfil" className="-m-1.5 flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg p-1.5 transition hover:bg-[#e7ebe4]">
              <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e6d5c8] text-[11px] font-semibold text-[#6a5142]"><Image src={profilePhoto} alt="" fill unoptimized sizes="36px" className="object-cover" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-[#3a4037]">{displayName}</span><span className="mt-0.5 block truncate text-[10px] text-[#8d8e84]">{currentUser?.email ?? "Seu espaço pessoal"}</span></span>
            </Link>
            <button type="button" title="Sair da conta" aria-label="Sair da conta" onClick={() => void handleLogout()} className="grid size-8 place-items-center text-[#85877d] hover:text-[#b74e3d]"><LogOut size={15} /></button>
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-[78px] items-center justify-between border-b border-[#e1dfd7] bg-[#f5f3ed]/95 px-4 backdrop-blur sm:px-8 lg:h-[66px] lg:px-12">
          <Link href="/" className="flex h-9 w-auto items-center lg:hidden" aria-label="Stylist, início"><StylistLogo className="h-9 w-auto object-contain" fallbackClassName="text-[#344b36]" priority /></Link>
          <div className="hidden items-center gap-2 text-xs text-[#96968c] lg:flex"><span>Seu espaço</span><span>/</span><span className="font-medium text-[#4b5349]">{navItems.find((item) => item.id === section)?.label}</span></div>
          <div className="ml-auto flex items-center gap-3">
            {!firebaseEnabled ? <span className="hidden items-center gap-1.5 border border-[#e4d9c3] bg-[#f5eddf] px-2.5 py-1.5 text-[10px] font-medium text-[#897047] sm:flex"><span className="size-1.5 rounded-full bg-[#c79b55]" />Firebase não configurado</span> : null}
            <button type="button" onClick={() => navigateToSection("perfil")} className="flex items-center gap-2 text-left" title={currentUser.email ?? "Perfil"}><span className="relative grid size-8 place-items-center overflow-hidden rounded-full bg-[#e6d5c8] text-[10px] font-semibold text-[#6a5142]"><Image src={profilePhoto} alt="" fill unoptimized sizes="32px" className="object-cover" /></span><ChevronDown className="hidden text-[#85877d] sm:block" size={13} /></button>
          </div>
        </header>

        <nav className="sticky top-[78px] z-20 flex overflow-x-auto border-b border-[#e5e3dc] bg-[#f8f7f2] px-3 py-2 lg:hidden" aria-label="Navegação móvel">
          {navItems.map(({ id, label, icon: Icon }) => <Link key={id} href={id === "inicio" ? "/" : `/${id}`} aria-current={section === id ? "page" : undefined} className={`flex min-h-10 shrink-0 items-center gap-2 px-3 text-xs ${section === id ? "border-b-2 border-[#48624d] font-semibold text-[#314c3c]" : "text-[#777c70]"}`}><Icon size={15} />{label}</Link>)}
          <button type="button" onClick={() => void handleLogout()} aria-label="Sair da conta" className="ml-auto grid size-10 shrink-0 place-items-center text-[#777c70]"><LogOut size={15} /></button>
        </nav>

        <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-8 sm:pt-10 lg:px-12 lg:pt-12">
          <section key={section} aria-labelledby={`page-title-${section}`} className="enter-view">
            {section === "inicio" ? <>
              <div className="mb-8 flex flex-col justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
                <div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#929287]">{sectionTitle.inicio.eyebrow}</p><h1 id="page-title-inicio" className="font-display text-[38px] leading-[1.05] tracking-tight text-[#29362c] sm:text-[48px]">Vista o que faz sentido.</h1><p className="mt-3 max-w-lg text-sm text-[#7e8176]">{greeting}, {displayName.split(" ")[0]}. Seu estilo já está aqui. Vamos encontrar novas combinações?</p></div>
                <button type="button" onClick={() => openItemEditor()} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] px-5 text-xs font-semibold text-white transition hover:bg-[#253b2d]"><Plus size={16} />Adicionar peça</button>
              </div>
              <section aria-labelledby="overview-metrics-title" className="mb-6">
                <h2 id="overview-metrics-title" className="sr-only">Resumo do seu espaço</h2>
                <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[
                  { label: "PEÇAS NO CLOSET", value: items.length, note: "no seu acervo", icon: Shirt },
                  { label: "LOOKS CRIADOS", value: outfits.length, note: "combinações salvas", icon: Sparkles },
                  { label: "LOOKS FAVORITOS", value: favoriteCount, note: "para repetir", icon: Heart },
                  { label: "INTERAÇÕES", value: interactionsCount, note: "nos seus looks", icon: ChartNoAxesColumnIncreasing },
                ].map(({ label, value, note, icon: Icon }, index) => <li key={label}><article className="border border-[#24232b] bg-[#101114] px-4 py-4 sm:px-5"><div className="flex items-center justify-between gap-2"><span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#8a8996]">{label}</span><Icon size={15} className={index % 2 === 0 ? "text-[#c6ff3d]" : "text-[#8a2be2]"} /></div><div className="mt-3 flex items-baseline justify-between gap-2"><span className="font-display text-[27px] leading-none text-white sm:text-[31px]">{value}</span><span className="text-right text-[9px] text-[#767580]">{note}</span></div></article></li>)}
                </ul>
              </section>
              <section className="hero-panel relative grid min-h-[290px] overflow-hidden sm:min-h-[340px] lg:grid-cols-[1fr_0.85fr]">
                <div className="relative z-10 flex flex-col items-start justify-center px-6 py-9 text-[#f6f1e8] sm:px-10 lg:px-12">
                  <span className="mb-5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d4d5c7]"><Sparkles size={13} />Um bom dia começa no espelho</span>
                  <h2 className="font-display max-w-md text-[36px] leading-[1.04] sm:text-[45px]">Menos peças.<br />Mais possibilidades.</h2>
                  <p className="mt-4 max-w-sm text-sm leading-6 text-[#d0d5ca]">{items.length === 0 ? "Seu closet está vazio. Adicione suas primeiras peças para começar a montar looks." : `Você já tem ${items.length} ${items.length === 1 ? "peça" : "peças"} para criar algo novo hoje.`}</p>
                  <button type="button" onClick={() => openLookCreator()} className="mt-7 flex h-11 items-center gap-3 border border-white/35 px-4 text-xs font-semibold text-white transition hover:bg-white/10">Montar um look <ArrowRight size={15} /></button>
                  <span className="absolute bottom-4 right-5 font-display text-[11px] italic text-white/50">seu estilo, em movimento</span>
                </div>
                <div className="absolute inset-y-0 right-0 -z-0 w-full sm:w-[58%] lg:relative lg:z-0 lg:w-full">
                  <Image src={heroImage} alt="Inspiração de look casual em tons naturais" fill unoptimized loading="eager" sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover object-[center_35%] opacity-35 mix-blend-luminosity sm:opacity-55 lg:opacity-90 lg:mix-blend-normal" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/70 to-transparent lg:bg-gradient-to-r lg:from-[#09090b]/40 lg:via-transparent lg:to-transparent" />
                  <div className="absolute bottom-7 right-7 hidden border border-white/40 bg-[#f5f3ed]/90 px-4 py-3 text-[#384337] sm:block lg:bottom-8 lg:right-8"><span className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#85887c]">Seu armário</span><span className="mt-1 block font-display text-[28px] leading-none">{items.length}<span className="ml-1.5 text-sm">{items.length === 1 ? "peça" : "peças"}</span></span></div>
                </div>
              </section>
              <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
                <section>
                  <div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#999a90]">PEÇAS PARA TER À MÃO</p><h2 className="mt-1 font-display text-[25px] text-[#333c32]">Peças recentes</h2></div><Link href="/closet" className="flex items-center gap-1 pb-1 text-xs font-semibold text-[#58705c]">Ver closet <ArrowRight size={13} /></Link></div>
                  {items.length ? <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">{items.slice(0, 3).map((item) => <li key={item.id}><ImageTile item={item} /></li>)}</ul> : <div className="grid min-h-44 content-center justify-items-center border border-dashed border-[#d8d7ce] px-5 py-7 text-center"><Shirt size={24} className="text-[#92968b]" /><p className="mt-3 text-xs text-[#85877d]">Seu closet começa com uma peça que você ama.</p><button type="button" onClick={() => openItemEditor()} className="mt-4 inline-flex items-center gap-2 bg-[#314c3c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#253b2d]"><Plus size={14} />Adicionar primeira peça</button></div>}
                </section>
                <section className="border-t border-[#e3e1d9] pt-6 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
                  <div className="mb-5 flex items-end justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#999a90]">SEU JEITO DE COMBINAR</p><h2 className="mt-1 font-display text-[25px] text-[#333c32]">Em destaque</h2></div><Link href="/looks" aria-label="Ver todos os looks" className="grid size-8 place-items-center rounded-full border border-[#dfded7] text-[#647061]"><ArrowDownRight size={15} /></Link></div>
                  {outfits.length ? <ul className="m-0 list-none p-0">{outfits.slice(0, 2).map((outfit) => {
                    const previews = getInspectionPieces({ kind: "saved", outfit }).slice(0, 3);
                    return <li key={outfit.id} className="mb-3 flex items-center gap-3 border-b border-[#e7e5de] pb-3">
                      <div className="flex -space-x-2">{previews.map(({ piece }) => <span key={piece.id} className="relative grid size-10 place-items-center overflow-hidden rounded-full border-2 border-[#f5f3ed] bg-[#e7e4db]">{piece.imageUrl ? <Image src={piece.imageUrl} alt="" fill unoptimized sizes="40px" className="object-cover" /> : <Shirt size={15} />}</span>)}</div>
                      <button type="button" onClick={() => inspectSavedLook(outfit)} className="min-w-0 flex-1 text-left" aria-label={`Inspecionar peças de ${outfit.name}`}>
                        <span className="block truncate text-xs font-semibold text-[#42483f]">{outfit.name}</span>
                        <span className="mt-1 block text-[10px] text-[#94958b]">{outfit.itemIds.length} {outfit.itemIds.length === 1 ? "peça" : "peças"} · {outfit.occasion}</span>
                      </button>
                      {outfit.favorite ? <Heart size={15} className="text-[#bf705c]" fill="currentColor" /> : null}
                      <button type="button" onClick={() => inspectSavedLook(outfit)} aria-label={`Inspecionar peças de ${outfit.name}`} title="Inspecionar peças" className="grid size-8 shrink-0 place-items-center rounded-full border border-[#dfded7] text-[#647061] hover:text-[#314c3c]"><Search size={14} /></button>
                    </li>;
                  })}</ul> : <div className="grid min-h-36 content-center justify-items-center border border-dashed border-[#d8d7ce] px-4 py-5 text-center"><p className="text-xs text-[#85877d]">Combine algumas peças para criar seu primeiro look.</p><button type="button" onClick={() => openLookCreator()} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#4f6b54] hover:underline">Montar primeiro look <ArrowRight size={13} /></button></div>}
                  <p className="mt-5 flex items-center gap-2 text-[11px] text-[#888b80]"><Bookmark size={13} />{favoriteCount} {favoriteCount === 1 ? "look favorito" : "looks favoritos"}</p>
                </section>
              </div>
              <section className="mt-10 border-t border-[#e3e1d9] pt-7"><div className="mb-4 flex items-center justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#999a90]">DA COMUNIDADE</p><h2 className="mt-1 font-display text-[25px] text-[#333c32]">Uma ideia para levar</h2></div><Link href="/feed" className="flex items-center gap-1 text-xs font-semibold text-[#58705c]">Abrir feed <ArrowRight size={13} /></Link></div>{visiblePosts[0] ? <div className="flex items-center gap-4 border-y border-[#e4e2db] py-4"><span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-[#e7e4db]">{visiblePosts[0].items[0]?.imageUrl ? <Image src={visiblePosts[0].items[0].imageUrl} alt="" fill unoptimized sizes="48px" className="object-cover" /> : <Shirt className="absolute inset-0 m-auto" size={18} />}</span><p className="min-w-0 flex-1 text-sm leading-6 text-[#656c61]">{visiblePosts[0].caption || `${visiblePosts[0].author} compartilhou um look para ${visiblePosts[0].occasion.toLowerCase()}.`}</p><span className="hidden text-xs font-semibold text-[#42483f] sm:block">{visiblePosts[0].author}</span></div> : <p className="border-y border-[#e4e2db] py-4 text-sm text-[#85877d]">Ainda não há publicações da comunidade.</p>}</section>
            </> : null}

            {section === "closet" ? <>
              <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#929287]">{sectionTitle.closet.eyebrow}</p><h1 id="page-title-closet" className="font-display text-[42px] leading-none text-[#29362c]">Meu closet<span className="ml-2 align-top font-sans text-[13px] font-medium text-[#9b9b90]">{items.length}</span></h1><p className="mt-3 text-sm text-[#7e8176]">{sectionTitle.closet.detail}</p></div><button type="button" onClick={() => openItemEditor()} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] px-5 text-xs font-semibold text-white hover:bg-[#253b2d]"><Plus size={16} />Adicionar peça</button></div>
              <div className="mb-6 grid gap-4 border-y border-[#e2e0d8] py-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div role="group" aria-label="Filtrar por categoria" className="flex gap-1 overflow-x-auto">
                    {categories.map((category) => <button key={category} type="button" onClick={() => changeCategoryFilter(category)} aria-pressed={categoryFilter === category} className={`shrink-0 px-3 py-2 text-xs transition ${categoryFilter === category ? "bg-[#314c3c] font-semibold text-white" : "text-[#777c70] hover:bg-[#e9e8e1]"}`}>{category}</button>)}
                  </div>
                  <label htmlFor="closet-search" className="flex h-10 items-center gap-2 border-b border-[#d9d8d0] px-2 text-[#8a8c82] lg:w-56"><Search size={15} /><input id="closet-search" aria-label="Buscar peças pelo nome" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar no closet" className="min-w-0 flex-1 bg-transparent text-xs text-[#374037] outline-none placeholder:text-[#a1a196]" /></label>
                </div>
                <div className="flex justify-end"><button type="button" aria-pressed={closetFavoritesOnly} onClick={() => setClosetFavoritesOnly((value) => !value)} className={`border px-3 py-2 text-xs transition ${closetFavoritesOnly ? "border-[#314c3c] bg-[#e7ebe4] font-semibold text-[#314c3c]" : "border-[#dfded7] text-[#777c70] hover:border-[#aab6a7]"}`}><Heart size={13} className="mr-1.5 inline" fill={closetFavoritesOnly ? "currentColor" : "none"} />Apenas favoritos</button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label htmlFor="closet-style-filter" className="grid gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#85877d]">Estilo / ocasião<select id="closet-style-filter" value={closetStyleFilter} onChange={(event) => setClosetStyleFilter(event.target.value)} className="h-10 border border-[#dfded7] bg-[#fbfaf7] px-3 text-xs font-normal normal-case tracking-normal text-[#374037] outline-none focus:border-[#58725f]"><option>Todos</option>{closetStyleOptions.filter((style) => style !== "Todos").map((style) => <option key={style}>{style}</option>)}</select></label>
                  <label htmlFor="closet-season-filter" className="grid gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#85877d]">Clima / estação<select id="closet-season-filter" value={closetSeasonFilter} onChange={(event) => {
                    const season = wardrobeSeasons.find((option) => option === event.target.value);
                    setClosetSeasonFilter(season ?? "Todas");
                  }} className="h-10 border border-[#dfded7] bg-[#fbfaf7] px-3 text-xs font-normal normal-case tracking-normal text-[#374037] outline-none focus:border-[#58725f]"><option>Todas</option>{wardrobeSeasons.map((season) => <option key={season}>{season}</option>)}</select></label>
                </div>
                <div className="flex flex-col gap-3 border-t border-[#e8e6df] pt-3 lg:flex-row lg:items-center lg:justify-between">
                  <div role="group" aria-label="Filtrar por cor" className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-[#85877d]">Cor</span>
                    <button type="button" onClick={() => setClosetColorFilter(null)} aria-pressed={!closetColorFilter} className={`px-2.5 py-1.5 text-[10px] ${!closetColorFilter ? "bg-[#e7ebe4] font-semibold text-[#314c3c]" : "text-[#777c70] hover:bg-[#eeede7]"}`}>Todas</button>
                    {availableClosetColors.map((color) => {
                      const paletteColor = wardrobeColorPalette.find((entry) => entry.name === color);
                      const customColorHex = items.find((item) => normalizeWardrobeColor(item.color) === color)?.colorHex;
                      const swatchStyle = paletteColor?.hex
                        ? { backgroundColor: paletteColor.hex }
                        : customColorHex
                          ? { backgroundColor: customColorHex }
                          : { backgroundImage: "linear-gradient(135deg, #d4ff33 0%, #8a2be2 50%, #f472b6 100%)" };
                      return <button key={color} type="button" onClick={() => setClosetColorFilter((previous) => previous === color ? null : color)} aria-label={`Filtrar pela cor ${color}`} aria-pressed={closetColorFilter === color} className={`flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] transition ${closetColorFilter === color ? "border-[#314c3c] bg-[#e7ebe4] font-semibold text-[#314c3c]" : "border-transparent text-[#777c70] hover:border-[#dfded7]"}`}><span aria-hidden="true" className="size-4 rounded-full border border-black/10" style={swatchStyle} />{color}</button>;
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-4 text-xs">
                    <span className="text-[#777c70]">Mostrando {filteredItems.length} de {items.length} {items.length === 1 ? "peça" : "peças"}</span>
                    {hasActiveClosetFilters ? <button type="button" onClick={clearClosetFilters} className="shrink-0 font-semibold text-[#4f6b54] underline underline-offset-2">Limpar filtros</button> : null}
                  </div>
                </div>
              </div>
              <section aria-labelledby="closet-items-title">
                <h2 id="closet-items-title" className="sr-only">Peças do closet</h2>
                {filteredItems.length ? <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 xl:grid-cols-4">{filteredItems.map((item) => <li key={item.id}><ImageTile item={item} /></li>)}</ul> : <div className="grid min-h-56 place-items-center border border-dashed border-[#d8d7ce] text-center"><div><Shirt className="mx-auto text-[#92968b]" size={25} /><p className="mt-3 font-display text-xl text-[#384238]">{items.length ? "Nenhuma peça encontrada." : "Seu closet ainda está vazio."}</p><p className="mt-1 text-xs text-[#888a80]">{items.length ? "Ajuste ou limpe os filtros para ver mais peças." : "Adicione uma peça para começar."}</p></div></div>}
              </section>
            </> : null}

            {section === "looks" ? <>
              <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#929287]">{sectionTitle.looks.eyebrow}</p><h1 id="page-title-looks" className="font-display text-[42px] leading-none text-[#29362c]">Looks salvos<span className="ml-2 align-top font-sans text-[13px] font-medium text-[#9b9b90]">{outfits.length}</span></h1><p className="mt-3 text-sm text-[#7e8176]">Suas combinações, prontas para qualquer ocasião.</p></div><button type="button" onClick={() => openLookCreator()} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] px-5 text-xs font-semibold text-white hover:bg-[#253b2d]"><Plus size={16} />Montar um look</button></div>
              <div className="mb-4 flex items-end justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#999a90]">SUAS COMBINAÇÕES</p><h2 className="mt-1 font-display text-[26px] text-[#333c32]">Prontas para repetir</h2></div><span className="text-xs text-[#8b8d83]">{favoriteCount} favoritos</span></div>
              <div className="mb-5 flex justify-end"><button type="button" aria-pressed={looksFavoritesOnly} onClick={() => setLooksFavoritesOnly((value) => !value)} className={`border px-3 py-2 text-xs transition ${looksFavoritesOnly ? "border-[#314c3c] bg-[#e7ebe4] font-semibold text-[#314c3c]" : "border-[#dfded7] text-[#777c70] hover:border-[#aab6a7]"}`}><Heart size={13} className="mr-1.5 inline" fill={looksFavoritesOnly ? "currentColor" : "none"} />Apenas favoritos</button></div>
              {visibleOutfits.length ? <ul className="grid gap-x-7 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{visibleOutfits.map((outfit) => <li key={outfit.id}><OutfitCard outfit={outfit} /></li>)}</ul> : <p className="border-y border-[#e3e1d9] py-8 text-sm text-[#85877d]">{looksFavoritesOnly ? "Você ainda não marcou looks como favoritos." : "Ainda não há looks salvos. Monte um look com as peças do seu closet."}</p>}
            </> : null}

            {section === "feed" ? <>
              <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#929287]">{sectionTitle.feed.eyebrow}</p><h1 id="page-title-feed" className="font-display text-[42px] leading-none text-[#29362c]">Inspiração que circula.</h1><p className="mt-3 text-sm text-[#7e8176]">{sectionTitle.feed.detail}</p></div><div className="flex flex-wrap gap-2">{showHiddenPosts && posts.some((post) => hiddenPostIds.includes(post.id)) ? <button type="button" onClick={() => setShowHiddenPosts(false)} className="h-11 border border-[#dfded7] px-4 text-xs font-semibold text-[#777c70]">Ocultar denúncias</button> : null}<button type="button" onClick={() => openShareModal()} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] px-5 text-xs font-semibold text-white hover:bg-[#253b2d]"><Plus size={16} />Nova publicação</button></div></div>
              <section aria-labelledby="community-posts-title">
              <h2 id="community-posts-title" className="sr-only">Publicações da comunidade</h2>
              {visiblePosts.length ? <ul className="grid gap-7 lg:grid-cols-2">{visiblePosts.map((post) => {
                const liked = Boolean(currentUser && post.likes.includes(currentUser.uid));
                const isOwnPost = post.ownerId === currentUser?.uid;
                const isSubmittingComment = Boolean(submittingCommentByPost[post.id]);
                const isSavingAllPieces = Boolean(savingAllCommunityItemsByPost[post.id]);
                const isPullingWholeLook = Boolean(pullingWholeLookByPost[post.id]);
                const isSavingAnyPiece = post.items.some((item) => Boolean(savingCommunityItemsByKey[communityPieceKey(post.id, item.id)]));
                const areAllPiecesSaved = itemsLoaded && post.items.length > 0 && post.items.every((item) => Boolean(findExistingCommunityItem(post, item)));
                const isLookAlreadySaved = savedCommunityLookPostIds.has(post.id);
                const formattedDate = new Date(post.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
                return <li key={post.id}><article className="min-w-0 border-y border-[#e1dfd7] py-4 sm:px-1">
                  <header className="mb-4 flex min-w-0 items-center gap-3">
                    <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8ddd2] text-[9px] font-bold text-[#685344]">
                      <Image src={post.avatarUrl || "/default-avatar.svg"} alt="" fill unoptimized sizes="40px" className="object-cover" />
                    </span>
                    <div className="min-w-0 flex-1"><h3 className="block truncate text-xs font-semibold text-[#40483e]">{post.author}</h3><span className="mt-1 flex items-center gap-1 text-[10px] text-[#999a90]"><Clock3 size={11} />{formattedDate} · {post.occasion}</span></div>
                    {isOwnPost ? <button type="button" onClick={() => void deleteOwnPost(post)} className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-[#92919C] transition hover:text-[#cf6b59]"><Trash2 size={13} />Excluir publicação</button> : <button type="button" onClick={() => { setReportedPost(post); setReportReason(reportReasons[0]); setReportDetails(""); }} className="shrink-0 text-[10px] font-medium text-[#92919C] transition hover:text-[#cf6b59]">Denunciar</button>}
                  </header>
                  {post.imageUrl ? <figure className="mb-4 overflow-hidden border border-[#24232b] bg-[#101114]"><div className="relative aspect-[4/5] bg-[#19191e]"><Image src={post.imageUrl} alt={`Foto publicada por ${post.author}`} fill unoptimized sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" /></div></figure> : null}
                  {post.caption ? <p className="mb-4 whitespace-pre-wrap text-xs leading-[1.8] text-[#a3a2ad]">{post.caption}</p> : null}
                  {post.items.length ? <>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => inspectCommunityLook(post)} className="border border-[#34333d] px-3 py-2 text-[10px] font-semibold text-[#d3d1db] hover:bg-[#19191e]">Inspecionar peças</button>
                      {isOwnPost
                        ? <span className="px-2 py-2 text-[10px] font-semibold text-[#c6ff3d]">Seu look</span>
                        : <button
                          type="button"
                          disabled={!itemsLoaded || !outfitsLoaded || isSavingAllPieces || isSavingAnyPiece || isPullingWholeLook || (areAllPiecesSaved && isLookAlreadySaved)}
                          onClick={() => void pullWholeCommunityLook(post)}
                          className="border border-[#34333d] px-3 py-2 text-[10px] font-semibold text-[#c6ff3d] hover:bg-[#19191e] disabled:opacity-50"
                        >{isPullingWholeLook ? "Puxando look…" : !itemsLoaded || !outfitsLoaded ? "Verificando closet…" : areAllPiecesSaved && isLookAlreadySaved ? "Look salvo ✓" : areAllPiecesSaved ? "Salvar look em Looks" : "Puxar look inteiro"}</button>}
                    </div>
                    <ul className={`grid gap-2 ${post.items.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                    {post.items.map((item) => {
                      const pieceKey = communityPieceKey(post.id, item.id);
                      const isSavingPiece = Boolean(savingCommunityItemsByKey[pieceKey]);
                      const isPieceSaved = itemsLoaded && Boolean(findExistingCommunityItem(post, item));
                      return <li key={item.id}><figure className="min-w-0 overflow-hidden border border-[#24232b] bg-[#101114]">
                      <div className="relative aspect-[4/5] bg-[#19191e]">{item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill unoptimized sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" /> : <Shirt className="absolute inset-0 m-auto text-[#8b8c82]" size={24} />}</div>
                      <figcaption className="grid gap-2 px-3 py-2"><span className="block truncate text-xs font-semibold text-[#f1f0f4]">{item.name}</span><span className="block truncate text-[10px] text-[#8a8996]">{item.category} · {item.color}</span>
                        {isOwnPost ? <span className="text-[10px] font-medium text-[#c6ff3d]">Sua peça</span> : <button type="button" disabled={!itemsLoaded || isPieceSaved || isSavingPiece || isSavingAllPieces || isPullingWholeLook} onClick={() => void saveCommunityItem(post, item)} className="justify-self-start text-[10px] font-semibold text-[#c6ff3d] hover:underline disabled:opacity-50">{!itemsLoaded ? "Verificando closet…" : isPieceSaved ? "Já no closet ✓" : isSavingPiece ? "Salvando…" : "+ Meu closet"}</button>}
                      </figcaption>
                    </figure></li>;
                    })}
                    </ul>
                  </> : null}
                  <div className="mt-4 flex items-center gap-5 border-t border-[#24232b] pt-3">
                    <button type="button" onClick={() => void likePost(post)} aria-label={liked ? "Descurtir publicação" : "Curtir publicação"} className={`flex items-center gap-1.5 text-xs ${liked ? "text-[#c36350]" : "text-[#82867c] hover:text-[#c36350]"}`}><Heart size={16} fill={liked ? "currentColor" : "none"} />{post.likes.length}</button>
                    <button type="button" onClick={() => toggleComments(post.id)} aria-expanded={commentsOpen === post.id} className="flex items-center gap-1.5 text-xs text-[#82867c] hover:text-[#4e6751]"><MessageCircle size={15} />{post.commentsCount} {post.commentsCount === 1 ? "comentário" : "comentários"}</button>
                  </div>
                  {commentsOpen === post.id ? <div className="mt-3">
                    {comments.length ? <ul className="mb-3 grid max-h-40 gap-3 overflow-y-auto">{comments.map((comment) => <li key={comment.id} className="flex items-start gap-2"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#25202e] text-[9px] font-bold text-[#f1f0f4]">{comment.avatar}</span><p className="min-w-0 flex-1 text-[11px] leading-5 text-[#a3a2ad]"><span className="mr-1 font-semibold text-[#f1f0f4]">{comment.author}</span>{comment.text}</p>{comment.uid === currentUser?.uid ? <button type="button" onClick={() => void deleteOwnComment(post.id, comment)} aria-label="Excluir comentário" title="Excluir comentário" className="grid size-7 shrink-0 place-items-center text-[#85877d] transition hover:text-[#cf6b59]"><Trash2 size={13} /></button> : null}</li>)}</ul> : <p className="mb-3 text-[11px] text-[#85877d]">Ainda não há comentários.</p>}
                    <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void commentOnPost(event, post)} aria-busy={isSubmittingComment} className="flex gap-2"><label className="sr-only" htmlFor={`comment-${post.id}`}>Escreva um comentário</label><input id={`comment-${post.id}`} name="comment" maxLength={240} required disabled={isSubmittingComment} placeholder="Escreva um comentário" className="min-w-0 flex-1 border-b border-[#d7d8ce] bg-transparent py-2 text-[11px] outline-none placeholder:text-[#a2a397] disabled:opacity-60" /><button type="submit" disabled={isSubmittingComment} aria-label="Enviar comentário" className="text-[11px] font-semibold text-[#4f6b54] disabled:opacity-50">Enviar</button><span role="status" className="sr-only">{isSubmittingComment ? "Enviando comentário" : ""}</span></form>
                  </div> : null}
                </article></li>;
              })}</ul> : <div className="grid min-h-56 place-items-center border border-dashed border-[#d8d7ce] text-center"><div><Heart className="mx-auto text-[#92968b]" size={25} /><p className="mt-3 font-display text-xl text-[#384238]">{hasHiddenPosts ? "Você ocultou as publicações disponíveis." : "O feed está tranquilo por enquanto."}</p><p className="mt-1 text-xs text-[#888a80]">{hasHiddenPosts ? "Você pode voltar a ver as publicações ocultadas." : "Compartilhe um look para iniciar a conversa."}</p>{hasHiddenPosts ? <button type="button" onClick={() => setShowHiddenPosts(true)} className="mt-3 text-xs font-semibold text-[#4f6b54] underline underline-offset-2">Mostrar publicações ocultas</button> : null}</div></div>}
              </section>
            </> : null}

            {section === "perfil" ? <>
              <div className="mb-8"><p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#929287]">{sectionTitle.perfil.eyebrow}</p><h1 id="page-title-perfil" className="font-display text-[42px] leading-none text-[#29362c]">Seu perfil</h1><p className="mt-3 text-sm text-[#7e8176]">{sectionTitle.perfil.detail}</p></div>
              <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr]">
                <section className="border-y border-[#e2e0d8] py-6"><div className="flex items-center gap-4"><span className="relative grid size-16 place-items-center overflow-hidden rounded-full bg-[#e6d5c8] font-display text-[22px] text-[#6a5142]"><Image src={profilePhoto} alt="" fill unoptimized sizes="64px" className="object-cover" /></span><div><h2 className="font-display text-[25px] text-[#333c32]">{displayName}</h2><p className="mt-1 text-xs text-[#8d8f84]">{currentUser?.email ?? profile.email}</p></div></div><div className="mt-4 text-sm leading-6 text-[#777c70]">{profile.bio || "Adicione uma bio para contar um pouco sobre seu estilo."}</div><div className="mt-7 grid grid-cols-2 gap-3"><div className="bg-[#eae9e2] p-4"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#929388]">Preferências</span><p className="mt-2 text-xs leading-5 text-[#384238]">{profile.stylePreferences || "Estilo ainda não informado."}</p></div><div className="bg-[#eae9e2] p-4"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#929388]">Paleta de cores</span><p className="mt-2 text-xs leading-5 text-[#384238]">{profile.colorPalette || "Paleta ainda não informada."}</p></div></div><div className="mt-5 flex justify-between border-b border-[#e3e1d9] py-3 text-xs"><span className="text-[#85877d]">Peças no closet</span><span className="font-semibold text-[#485146]">{items.length}</span></div><div className="flex justify-between border-b border-[#e3e1d9] py-3 text-xs"><span className="text-[#85877d]">Looks favoritos</span><span className="font-semibold text-[#485146]">{favoriteCount}</span></div></section>
                <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void submitProfile(event)} className="grid content-start gap-5 border-y border-[#e2e0d8] py-6">
                  <div className="mb-1"><p className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#999a90]">INFORMAÇÕES DA CONTA</p><h2 className="mt-1 font-display text-[26px] text-[#333c32]">Perfil e preferências</h2></div>
                  <Field label="Nome de exibição" required value={profile.name} onChange={(event) => setProfile((previous) => ({ ...previous, name: event.target.value }))} placeholder="Seu nome" />
                  <label htmlFor="profile-photo" className="grid gap-2 text-xs font-semibold text-[#555d50]">Foto de perfil<input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={!currentUser} onChange={selectProfileImage} className="w-full border border-[#dfded7] bg-white px-3 py-2 text-xs font-normal" />{profileImage ? <span className="text-[10px] font-normal text-[#929388]">{profileImage.name} · prévia aplicada</span> : null}</label>
                  <label htmlFor="profile-bio" className="grid gap-2 text-xs font-semibold text-[#555d50]">Bio<textarea id="profile-bio" rows={3} maxLength={240} value={profile.bio} onChange={(event) => setProfile((previous) => ({ ...previous, bio: event.target.value }))} placeholder="Conte um pouco sobre seu estilo..." className="resize-y border border-[#dfded7] bg-white px-3 py-3 text-sm font-normal text-[#252b24] outline-none focus:border-[#58725f] focus:ring-2 focus:ring-[#58725f]/10" /></label>
                  <label htmlFor="profile-style-preferences" className="grid gap-2 text-xs font-semibold text-[#555d50]">Preferências de estilo<textarea id="profile-style-preferences" rows={3} maxLength={400} value={profile.stylePreferences} onChange={(event) => setProfile((previous) => ({ ...previous, stylePreferences: event.target.value }))} placeholder="Ex.: minimalista, streetwear, clássico..." className="resize-y border border-[#dfded7] bg-white px-3 py-3 text-sm font-normal text-[#252b24] outline-none focus:border-[#58725f] focus:ring-2 focus:ring-[#58725f]/10" /></label>
                  <label htmlFor="profile-color-palette" className="grid gap-2 text-xs font-semibold text-[#555d50]">Paleta de cores<textarea id="profile-color-palette" rows={2} maxLength={240} value={profile.colorPalette} onChange={(event) => setProfile((previous) => ({ ...previous, colorPalette: event.target.value }))} placeholder="Ex.: tons terrosos, neutros, cores vibrantes..." className="resize-y border border-[#dfded7] bg-white px-3 py-3 text-sm font-normal text-[#252b24] outline-none focus:border-[#58725f] focus:ring-2 focus:ring-[#58725f]/10" /></label>
                  <div><button type="submit" disabled={pendingAction === "profile"} className="flex h-11 items-center gap-2 bg-[#314c3c] px-5 text-xs font-semibold text-white hover:bg-[#253b2d] disabled:cursor-wait disabled:opacity-60">{pendingAction === "profile" ? <><LoaderCircle size={15} className="animate-spin" />Salvando…</> : <><Check size={15} />Salvar perfil</>}</button></div>
                </form>
              </div>
              <section aria-labelledby="profile-privacy-title" className="mt-8 border-t border-[#e2e0d8] pt-5">
                <h2 id="profile-privacy-title" className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#999a90]">PRIVACIDADE E DADOS</h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  <button type="button" onClick={() => openLegal("terms")} className="text-[#4f6b54] underline underline-offset-2">Termos de Uso</button>
                  <button type="button" onClick={() => openLegal("privacy")} className="text-[#4f6b54] underline underline-offset-2">Política de Privacidade</button>
                  <button type="button" onClick={() => openLegal("cookies")} className="text-[#4f6b54] underline underline-offset-2">Preferências de Cookies</button>
                </div>
              </section>
              <section aria-labelledby="profile-danger-title" className="mt-8 border-t border-[#e2e0d8] pt-5">
                <h2 id="profile-danger-title" className="text-[9px] font-bold uppercase tracking-[0.17em] text-[#999a90]">ZONA DE PERIGO</h2>
                <p className="mt-2 max-w-xl text-xs leading-5 text-[#85877d]">Excluir sua conta remove seu perfil, closet, looks, publicações, comentários e denúncias. Essa ação é permanente.</p>
                <button type="button" onClick={() => { setDeleteAccountError(""); setDeleteAccountPassword(""); setDeleteAccountModalOpen(true); }} className="mt-3 border border-[#8b4a43]/40 px-3 py-2 text-xs font-medium text-[#a75a4c] transition hover:border-[#a75a4c] hover:bg-[#f7eae5]">Excluir minha conta</button>
              </section>
            </> : null}
          </section>
          <footer className="mt-14 flex flex-col justify-between gap-2 border-t border-[#e1dfd7] pt-5 text-[10px] text-[#a0a094] sm:flex-row"><span>stylist © 2026 · Feito para vestir a vida real.</span><span className="flex items-center gap-1.5"><span className={`size-1.5 rounded-full ${currentUser ? "bg-[#739277]" : "bg-[#c79b55]"}`} />{currentUser ? "Seus dados estão sincronizados" : "Entre para sincronizar seus dados"}</span><button type="button" onClick={() => openLegal("privacy")} className="text-left text-[#4f6b54] hover:opacity-80">Cookies e privacidade</button></footer>
        </main>
      </div>

      {notice ? <div role={noticeType === "error" ? "alert" : "status"} className={`app-grain fixed bottom-5 left-1/2 z-[60] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2 border bg-[#fbfaf7] px-4 py-3 text-xs shadow-lg ${noticeType === "error" ? "border-[#e5c4bb] text-[#914937]" : "border-[#d8ded4] text-[#3f5944]"}`}><span aria-hidden="true">{noticeType === "error" ? <CircleHelp size={15} /> : <Check size={15} />}</span>{notice}<button type="button" onClick={() => setNotice("")} aria-label="Fechar aviso" className="ml-2 text-[#85877d]"><X size={14} /></button></div> : null}
      {itemModal ? <Modal title={editingItem ? "Editar peça" : "Nova peça no closet"} onClose={() => { if (pendingAction === "item") return; setItemModal(false); setItemImage(null); setItemImagePreview(null); }}>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void submitItem(event)} className="grid gap-4">
          <Field label="Nome da peça" required autoFocus value={itemDraft.name} onChange={(event) => { setItemDraft((draft) => ({ ...draft, name: event.target.value })); setItemError(""); }} placeholder="Ex.: camisa de linho" />
          <label htmlFor="item-category" className="grid gap-2 text-xs font-semibold text-[#555d50]">Categoria<select id="item-category" value={itemDraft.category} onChange={(event) => setItemDraft((draft) => ({ ...draft, category: event.target.value }))} className="h-11 border border-[#dfded7] bg-white px-3 text-sm font-normal outline-none focus:border-[#58725f]">{itemCategories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <fieldset className="grid gap-3">
            <legend className="text-xs font-semibold text-[#555d50]">Cor predominante *</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {wardrobeColorPalette.map((color) => {
                const isSelected = normalizeWardrobeColor(itemDraft.color) === color.name;
                const swatchStyle = color.hex
                  ? { backgroundColor: color.hex }
                  : { backgroundImage: "linear-gradient(135deg, #d4ff33 0%, #8a2be2 50%, #f472b6 100%)" };
                return <button key={color.name} type="button" aria-pressed={isSelected} aria-label={color.name} onClick={() => { setItemDraft((draft) => ({ ...draft, color: color.name, colorHex: color.hex ?? "" })); setItemError(""); }} className={`grid justify-items-center gap-1.5 border px-1.5 py-2 text-[9px] leading-3 transition ${isSelected ? "border-[#314c3c] bg-[#e7ebe4] font-semibold text-[#314c3c]" : "border-[#e4e2db] text-[#777c70] hover:border-[#aab6a7]"}`}><span aria-hidden="true" className={`grid size-7 place-items-center rounded-full border ${color.name === "Preto" ? "border-white/30" : "border-black/10"} ${isSelected ? "ring-2 ring-[#314c3c] ring-offset-1" : ""}`} style={swatchStyle}>{isSelected ? <Check size={13} className={color.name === "Branco" ? "text-[#314c3c]" : "text-white"} /> : color.hex ? null : <Sparkles size={13} className="text-white" />}</span><span className="text-center">{color.name}</span></button>;
              })}
            </div>
            <button type="button" onClick={() => setCustomColorOpen((open) => !open)} className="justify-self-start text-[10px] font-semibold text-[#4f6b54] underline underline-offset-2">{customColorOpen ? "Fechar cor personalizada" : "+ Cor personalizada"}</button>
            {customColorOpen ? <div className="grid gap-3 border border-[#e4e2db] p-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
              <label htmlFor="custom-color-picker" className="grid gap-1.5 text-[10px] font-semibold text-[#555d50]">Tom<input id="custom-color-picker" type="color" value={customColorHex} onChange={(event) => setCustomColorHex(event.target.value)} className="h-10 w-14 cursor-pointer border border-[#dfded7] bg-white p-1" /></label>
              <label htmlFor="custom-color-name" className="grid gap-1.5 text-[10px] font-semibold text-[#555d50]">Nome da cor<input id="custom-color-name" maxLength={24} value={customColorName} onChange={(event) => setCustomColorName(event.target.value)} placeholder="Ex.: Bordô ou Caramelo" className="h-10 border border-[#dfded7] bg-white px-3 text-xs font-normal text-[#252b24] outline-none focus:border-[#58725f]" /></label>
              <button type="button" disabled={!customColorName.trim() || isWardrobeHexColor(customColorName)} onClick={() => { setItemDraft((draft) => ({ ...draft, color: customColorName.trim(), colorHex: customColorHex })); setCustomColorOpen(false); setItemError(""); }} className="h-10 bg-[#314c3c] px-3 text-[10px] font-semibold text-white hover:bg-[#253b2d] disabled:opacity-50">Usar esta cor</button>
            </div> : null}
            <p aria-live="polite" className="text-[10px] text-[#85877d]">{itemDraft.color ? `Cor selecionada: ${itemDraft.color}` : "Selecione uma cor para a peça."}</p>
          </fieldset>
          <label htmlFor="item-style" className="grid gap-2 text-xs font-semibold text-[#555d50]">Estilo / ocasião<select id="item-style" value={itemDraft.style} onChange={(event) => setItemDraft((draft) => ({ ...draft, style: event.target.value }))} className="h-11 border border-[#dfded7] bg-white px-3 text-sm font-normal outline-none focus:border-[#58725f]">{occasions.map((occasion) => <option key={occasion}>{occasion}</option>)}</select></label>
          <label htmlFor="item-season" className="grid gap-2 text-xs font-semibold text-[#555d50]">Clima / estação<select id="item-season" value={itemDraft.season} onChange={(event) => {
            const season = wardrobeSeasons.find((option) => option === event.target.value) ?? defaultWardrobeSeason;
            setItemDraft((draft) => ({ ...draft, season }));
          }} className="h-11 border border-[#dfded7] bg-white px-3 text-sm font-normal outline-none focus:border-[#58725f]">{wardrobeSeasons.map((season) => <option key={season}>{season}</option>)}</select></label>
          <div className="grid gap-2 text-xs font-semibold text-[#555d50]">
            <span>Foto da peça</span>
            <div onDragOver={(event) => event.preventDefault()} onDrop={dropItemImage} className={`group relative grid min-h-40 overflow-hidden border border-dashed border-[#565460] bg-[#101114] transition focus-within:ring-2 focus-within:ring-[#c6ff3d] ${pendingAction === "item" ? "opacity-60" : "hover:border-[#c6ff3d]"}`}>
              <input ref={itemImageInputRef} id="item-photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Foto da peça" disabled={pendingAction === "item"} onChange={selectItemImage} className="sr-only" />
              {itemImagePreview || itemDraft.imageUrl ? <div className="relative min-h-40 w-full"><Image src={itemImagePreview || itemDraft.imageUrl} alt={`Prévia da peça ${itemDraft.name || ""}`} fill unoptimized className="object-contain" /><button type="button" disabled={pendingAction === "item"} onClick={() => itemImageInputRef.current?.click()} className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-[#0A0A0A]/80 px-3 py-3 text-xs font-semibold text-white disabled:cursor-wait"><Camera size={15} />Trocar foto</button></div> : <label htmlFor="item-photo" className="grid min-h-40 cursor-pointer content-center justify-items-center gap-2 px-4 text-center text-xs text-[#b8b7c1]"><Camera size={25} className="text-[#c6ff3d]" /><span className="font-semibold text-white">Arraste uma foto ou clique para enviar</span><span className="text-[10px] text-[#8a8996]">JPG, PNG ou WebP · até 10 MB</span></label>}
            </div>
          </div>
          {itemUploadProgress ? <div role="status" aria-live="polite" className="grid gap-2"><div className="flex items-center justify-between gap-3 text-[11px] text-[#a3a2ad]"><span>{itemUploadProgress.phase === "processing" ? "Otimizando a foto…" : "Salvando peça…"}</span><span>{itemUploadProgress.phase === "saving" ? "" : `${itemUploadProgress.percent}%`}</span></div><div role="progressbar" aria-label="Progresso ao adicionar a peça" aria-valuemin={0} aria-valuemax={100} aria-valuenow={itemUploadProgress.percent} className="h-1.5 overflow-hidden bg-[#24232b]"><div className="h-full bg-[#314c3c] transition-[width] duration-300" style={{ width: `${itemUploadProgress.percent}%` }} /></div></div> : null}
          {itemError ? <p role="alert" className="border-l-2 border-[#c56750] bg-[#f7eae5] px-3 py-2 text-xs text-[#914937]">{itemError}</p> : null}
          <p className="-mt-1 text-[10px] leading-5 text-[#929388]">JPG, PNG ou WebP · até 10 MB. A foto será salva com segurança no seu closet.</p>
          <button type="submit" disabled={pendingAction === "item"} className="mt-2 flex h-11 items-center justify-center gap-2 bg-[#314c3c] text-xs font-semibold text-white hover:bg-[#253b2d] disabled:cursor-wait disabled:opacity-60">{pendingAction === "item" ? <><LoaderCircle size={15} className="animate-spin" />{itemUploadProgress?.phase === "processing" ? "Otimizando foto…" : "Salvando peça…"}</> : <><Check size={15} />{editingItem ? "Salvar alterações" : "Adicionar ao closet"}</>}</button>
        </form>
      </Modal> : null}

      {lookModal ? <Modal title={editingOutfit ? "Editar look" : duplicatingOutfit ? "Duplicar look" : "Monte um look"} onClose={() => { setLookModal(false); setEditingOutfit(null); setDuplicatingOutfit(null); }}>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => { event.preventDefault(); void createOutfit(); }} className="grid gap-4">
          <Field label="Nome do look" required autoFocus maxLength={60} value={lookDraft.name} onChange={(event) => setLookDraft((draft) => ({ ...draft, name: event.target.value }))} placeholder="Ex.: Sábado sem pressa" />
          <label htmlFor="look-occasion" className="grid gap-2 text-xs font-semibold text-[#555d50]">Ocasião<select id="look-occasion" value={lookDraft.occasion} onChange={(event) => setLookDraft((draft) => ({ ...draft, occasion: event.target.value }))} className="h-11 border border-[#dfded7] bg-white px-3 text-sm font-normal outline-none focus:border-[#58725f]">{occasions.map((occasion) => <option key={occasion}>{occasion}</option>)}</select></label>
          <div className="flex items-center justify-between gap-3 border-y border-[#e2e0d8] py-3"><span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#85877d]">Selecione as peças · {selected.length}</span><button type="button" onClick={() => { setLookModal(false); navigateToSection("closet"); }} className="text-[11px] font-semibold text-[#4f6b54]">Abrir closet</button></div>
          {items.length ? <ul className="grid max-h-[34vh] grid-cols-2 gap-x-4 gap-y-5 overflow-y-auto pr-1 sm:grid-cols-3">{items.map((item) => <li key={item.id}><ImageTile item={item} selectable /></li>)}</ul> : <p className="border border-dashed border-[#d8d7ce] py-8 text-center text-xs text-[#85877d]">Adicione peças ao closet antes de montar um look.</p>}
          <button type="submit" disabled={pendingAction === "look" || (!selected.length && !sourceOutfitHasMissingPieces) || !lookDraft.name.trim()} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] text-xs font-semibold text-white hover:bg-[#253b2d] disabled:cursor-not-allowed disabled:opacity-50">{pendingAction === "look" ? <><LoaderCircle size={15} className="animate-spin" />Salvando…</> : <><Check size={15} />{editingOutfit ? "Salvar alterações" : "Salvar look"}</>}</button>
        </form>
      </Modal> : null}

      {sharing ? <Modal title="Nova publicação" onClose={() => {
        if (isSubmittingPost) return;
        setSharing(false);
        setPostImage(null);
        setPostImagePreview(null);
        setPostError("");
      }} dismissible={!isSubmittingPost}>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void publishPost(event)} aria-busy={isSubmittingPost} className="grid gap-4">
          <label htmlFor="post-photo" className="grid gap-2 text-xs font-semibold text-[#555d50]">Foto principal (opcional)<input id="post-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={isSubmittingPost} onChange={selectPostImage} className="w-full border border-[#dfded7] bg-white px-3 py-2 text-xs font-normal" /></label>
          {postImagePreview ? <figure className="relative aspect-[4/3] max-h-56 overflow-hidden bg-[#19191e]"><Image src={postImagePreview} alt="Prévia da foto da publicação" fill unoptimized className="object-contain" /><button type="button" disabled={isSubmittingPost} onClick={() => { setPostImage(null); setPostImagePreview(null); }} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-[#101114]/80 text-white" aria-label="Remover foto"><X size={15} /></button></figure> : null}
          <p className="-mt-2 text-[10px] leading-5 text-[#929388]">JPG, PNG ou WebP · até 10 MB. A foto é otimizada antes de ser publicada.</p>
          <fieldset disabled={isSubmittingPost} className="grid gap-3 border-y border-[#e2e0d8] py-4 disabled:opacity-70">
            <legend className="px-1 text-xs font-semibold text-[#555d50]">Peças do closet (opcional)</legend>
            <label htmlFor="post-pieces-none" className="flex items-center gap-2 text-xs text-[#555d50]"><input id="post-pieces-none" type="radio" name="post-piece-mode" checked={postPieceMode === "none"} onChange={() => { setPostPieceMode("none"); setPostError(""); }} className="accent-[#58725f]" />Sem peças vinculadas</label>
            <label htmlFor="post-pieces-look" className="flex items-center gap-2 text-xs text-[#555d50]"><input id="post-pieces-look" type="radio" name="post-piece-mode" checked={postPieceMode === "look"} disabled={!outfits.length} onChange={() => {
              setPostPieceMode("look");
              setSharingOutfitId(outfits.some((outfit) => outfit.id === sharingOutfitId) ? sharingOutfitId : outfits[0]?.id ?? "");
              setPostError("");
            }} className="accent-[#58725f] disabled:opacity-50" />Usar um look salvo</label>
            <label htmlFor="post-pieces-individual" className="flex items-center gap-2 text-xs text-[#555d50]"><input id="post-pieces-individual" type="radio" name="post-piece-mode" checked={postPieceMode === "individual"} disabled={!items.length} onChange={() => {
              setPostPieceMode("individual");
              setPostSelectedItemIds([]);
              setPostError("");
            }} className="accent-[#58725f] disabled:opacity-50" />Escolher peças individualmente</label>
            {postPieceMode === "look" ? <div className="grid gap-3">
              <label htmlFor="post-look" className="grid gap-2 text-xs font-semibold text-[#555d50]">Look salvo<select id="post-look" value={sharingOutfitId} onChange={(event) => { setSharingOutfitId(event.target.value); setPostError(""); }} className="h-11 border border-[#dfded7] bg-white px-3 text-sm font-normal outline-none focus:border-[#58725f]">{outfits.map((outfit) => <option key={outfit.id} value={outfit.id}>{outfit.name} · {outfit.occasion}</option>)}</select></label>
              <p className="text-[10px] text-[#85877d]">{selectedPostItems.length === 1 ? "1 peça deste look será incluída." : selectedPostItems.length > 1 ? `${selectedPostItems.length} peças deste look serão incluídas.` : "Este look não tem peças disponíveis no closet."}</p>
            </div> : null}
            {postPieceMode === "individual" ? <ul className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {items.map((item) => <li key={item.id}><label htmlFor={`post-item-${item.id}`} className="flex min-w-0 cursor-pointer items-center gap-2 border border-[#e2e0d8] p-2 text-[10px] text-[#555d50]">
                <input id={`post-item-${item.id}`} type="checkbox" checked={postSelectedItemIds.includes(item.id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setPostSelectedItemIds((previous) => checked ? [...previous, item.id] : previous.filter((id) => id !== item.id));
                  setPostError("");
                }} className="shrink-0 accent-[#58725f]" />
                <span className="relative size-10 shrink-0 overflow-hidden bg-[#19191e]">{item.imageUrl ? <Image src={item.imageUrl} alt="" fill unoptimized className="object-cover" /> : null}</span>
                <span className="min-w-0"><span className="block truncate font-semibold">{item.name}</span><span className="block truncate text-[#85877d]">{item.category}</span></span>
              </label></li>)}
            </ul> : null}
          </fieldset>
          <label htmlFor="post-caption" className="grid gap-2 text-xs font-semibold text-[#555d50]">Legenda (opcional)<textarea id="post-caption" name="caption" maxLength={400} rows={3} placeholder="Conte algo sobre essa publicação..." disabled={isSubmittingPost} onChange={() => setPostError("")} className="resize-y border border-[#dfded7] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-[#58725f]" /></label>
          <p className="text-[10px] leading-5 text-[#929388]">As publicações e peças vinculadas ficam visíveis para membros autenticados da comunidade.</p>
          {postError ? <p role="alert" className="border-l-2 border-[#c56750] bg-[#f7eae5] px-3 py-2 text-xs leading-5 text-[#914937]">{postError}</p> : null}
          <button type="submit" disabled={isSubmittingPost} className="flex h-11 items-center justify-center gap-2 bg-[#314c3c] text-xs font-semibold text-white hover:bg-[#253b2d] disabled:cursor-wait disabled:opacity-60">{isSubmittingPost ? <><LoaderCircle size={15} className="animate-spin" />Otimizando e publicando…</> : <><Plus size={15} />Publicar no feed</>}</button>
        </form>
      </Modal> : null}
      {inspectionTarget ? <Modal title="Inspecionar peças do look" onClose={closeInspection} tone="dark" wide>
        <p className="-mt-3 mb-5 text-xs leading-5 text-[#aaa8b5]">
          {inspectionTarget.kind === "community"
            ? `Confira as peças de ${inspectionTarget.post.author} antes de adicioná-las ao seu closet.`
            : `Confira as peças vinculadas a “${inspectionTarget.outfit.name}”.`}
        </p>
        {missingSavedLookPieces ? <p className="mb-4 border-l-2 border-[#bf705c] bg-[#321f23] px-3 py-2 text-xs leading-5 text-[#f0b0a2]">{missingSavedLookPieces === 1 ? "Uma peça deste look foi removida do closet." : `${missingSavedLookPieces} peças deste look foram removidas do closet.`}</p> : null}
        {inspectionPieces.length ? <ul className="grid gap-3">
          {inspectionPieces.map(({ piece, alreadyInCloset, removed, restorable }) => {
            const isSelected = alreadyInCloset || selectedInspectionItemIds.includes(piece.id);
            return <li key={piece.id} className="flex items-start gap-3 border border-[#e3e1d9] p-3">
              <span className="relative size-28 shrink-0 overflow-hidden bg-[#19191e]">
                {piece.imageUrl ? <Image src={piece.imageUrl} alt={piece.name} fill unoptimized sizes="112px" className="object-cover" /> : <Shirt className="absolute inset-0 m-auto text-[#8b8c82]" size={28} />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold text-white">{piece.name}</h3>
                <p className="mt-1 text-[11px] leading-5 text-[#aaa8b5]">{piece.category || "Categoria não informada"} · {piece.color || "Cor não informada"}</p>
                <p className="text-[11px] leading-5 text-[#aaa8b5]">Estilo: {piece.style || "Não informado"} · Clima: {piece.season || "Não informado"}</p>
                <p className={`mt-1 text-[10px] font-semibold ${removed ? "text-[#f0b0a2]" : alreadyInCloset ? "text-[#d4ff33]" : "text-[#aaa8b5]"}`}>
                  {inspectionTarget.kind === "community" && !itemsLoaded
                    ? "Verificando closet…"
                    : inspectionTarget.kind === "community"
                    ? alreadyInCloset ? "No closet ✓" : "Não está no closet"
                    : inspectionTarget.kind === "saved" && !itemsLoaded
                      ? "Verificando closet…"
                      : removed ? "Peça removida do closet"
                        : alreadyInCloset ? "Já no closet ✓" : "Ainda não está no closet"}
                </p>
                {removed && restorable && inspectionTarget.kind === "saved" ? <button
                  type="button"
                  disabled={Boolean(restoringOutfitPieces[piece.id])}
                  onClick={() => void restoreOutfitPiece(piece)}
                  className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#d4ff33] hover:underline disabled:opacity-50"
                >{restoringOutfitPieces[piece.id] ? <><LoaderCircle size={12} className="animate-spin" />Restaurando…</> : <><Plus size={12} />Restaurar peça no closet</>}</button> : null}
              </div>
              {inspectionTarget.kind === "community" ? <label className="flex shrink-0 items-center gap-2 pt-1 text-[10px] text-[#555d50]">
                <input
                  type="checkbox"
                  aria-label={`Selecionar ${piece.name} para o closet`}
                  checked={isSelected}
                  disabled={!itemsLoaded || alreadyInCloset || pullingInspectionSelection || inspectionWholeLookLoading}
                  onChange={(event) => setSelectedInspectionItemIds((previous) => event.target.checked
                    ? [...previous, piece.id]
                    : previous.filter((id) => id !== piece.id))}
                  className="accent-[#d4ff33]"
                />
                <span className="text-[#aaa8b5]">Adicionar</span>
              </label> : null}
            </li>;
          })}
        </ul> : <p className="border-y border-[#292832] py-6 text-sm text-[#aaa8b5]">Este look não tem peças disponíveis para inspecionar.</p>}
        {inspectionPost ? <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button type="button" disabled={!itemsLoaded || !selectedInspectionCount || pullingInspectionSelection || inspectionWholeLookLoading} onClick={() => void pullSelectedInspectionPieces()} className="flex min-h-11 items-center justify-center gap-2 bg-[#314c3c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#253b2d] disabled:cursor-not-allowed disabled:opacity-50">
            {pullingInspectionSelection ? <><LoaderCircle size={14} className="animate-spin" />Adicionando peças…</> : selectedInspectionCount === 1 ? "Puxar 1 peça selecionada para o closet" : selectedInspectionCount > 1 ? `Puxar ${selectedInspectionCount} peças selecionadas para o closet` : "Puxar selecionadas para o closet"}
          </button>
          {!inspectionIsOwn ? <button type="button" disabled={!itemsLoaded || !outfitsLoaded || inspectionWholeLookLoading || pullingInspectionSelection || (inspectionAllPiecesSaved && inspectionLookAlreadySaved)} onClick={() => void pullWholeCommunityLook(inspectionPost)} className="min-h-11 border border-[#34333d] bg-[#101114] px-3 py-2 text-xs font-semibold text-[#c6ff3d] hover:bg-[#19191e] disabled:cursor-not-allowed disabled:opacity-50">
            {inspectionWholeLookLoading ? "Puxando look…" : !itemsLoaded || !outfitsLoaded ? "Verificando closet…" : inspectionAllPiecesSaved && inspectionLookAlreadySaved ? "Look salvo ✓" : inspectionAllPiecesSaved ? "Salvar look em Looks" : "Puxar look inteiro"}
          </button> : null}
        </div> : null}
        {inspectionTarget.kind === "saved" ? <div className="mt-6 grid gap-2 border-t border-[#292832] pt-5 sm:grid-cols-2">
          <button type="button" onClick={() => void toggleFavorite(inspectionTarget.outfit)} className="flex min-h-10 items-center justify-center gap-2 border border-[#34333d] px-3 py-2 text-xs font-semibold text-[#d4ff33] hover:bg-[#19191e]">
            <Heart size={14} fill={inspectionTarget.outfit.favorite ? "currentColor" : "none"} />
            {inspectionTarget.outfit.favorite ? "Desfavoritar look" : "Favoritar look"}
          </button>
          <button type="button" onClick={() => { openShareModal(inspectionTarget.outfit.id); closeInspection(); }} className="flex min-h-10 items-center justify-center gap-2 border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#19191e]">
            <ArrowRight size={14} />Publicar na Comunidade
          </button>
          <button type="button" onClick={() => { closeInspection(); openLookCreator(inspectionTarget.outfit, true); }} className="flex min-h-10 items-center justify-center gap-2 border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#19191e]">
            <Copy size={14} />Duplicar look
          </button>
          <button type="button" onClick={() => { closeInspection(); openLookCreator(inspectionTarget.outfit); }} className="flex min-h-10 items-center justify-center gap-2 border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#19191e]">
            <Pencil size={14} />Editar peças do look
          </button>
          <button type="button" onClick={() => void deleteOutfit(inspectionTarget.outfit)} className="flex min-h-10 items-center justify-center gap-2 border border-[#63363c] px-3 py-2 text-xs font-semibold text-[#f0b0a2] hover:bg-[#321f23] sm:col-span-2">
            <Trash2 size={14} />Excluir look
          </button>
        </div> : null}
      </Modal> : null}
      {reportedPost ? <Modal title="Denunciar publicação" onClose={() => { if (!reportingPost) setReportedPost(null); }}>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => { event.preventDefault(); void submitPostReport(); }}>
          <p className="-mt-3 mb-5 text-xs leading-5 text-[#7e8176]">Escolha o motivo que melhor descreve o problema. A publicação ficará oculta para você depois do envio.</p>
          <fieldset disabled={reportingPost} className="grid gap-3 disabled:opacity-60">
            <legend className="sr-only">Motivo da denúncia</legend>
            {reportReasons.map((reason) => <label key={reason} className="flex items-center gap-2 text-xs text-[#555d50]"><input type="radio" name="report-reason" value={reason} checked={reportReason === reason} required onChange={() => setReportReason(reason)} className="accent-[#314c3c]" />{reason}</label>)}
          </fieldset>
          <label htmlFor="report-details" className="mt-5 grid gap-2 text-xs font-semibold text-[#555d50]">Detalhes adicionais (opcional)<textarea id="report-details" value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={500} rows={3} disabled={reportingPost} placeholder="Conte mais sobre o que aconteceu..." className="resize-y border border-[#dfded7] bg-white px-3 py-3 text-sm font-normal text-[#252b24] outline-none focus:border-[#58725f] disabled:opacity-60" /></label>
          <button type="submit" disabled={reportingPost} aria-busy={reportingPost} className="mt-6 flex h-11 w-full items-center justify-center gap-2 bg-[#314c3c] text-xs font-semibold text-white hover:bg-[#253b2d] disabled:opacity-60">{reportingPost ? <><LoaderCircle size={14} className="animate-spin" />Enviando denúncia…</> : "Enviar denúncia"}</button>
        </form>
      </Modal> : null}
      {deleteAccountModalOpen ? <Modal title="Excluir sua conta?" onClose={() => { if (!deletingAccount) { setDeleteAccountModalOpen(false); setDeleteAccountError(""); } }} dismissible={!deletingAccount}>
        <p className="-mt-3 mb-4 text-xs leading-5 text-[#7e8176]">Esta ação é permanente e remove seu perfil, peças, looks, publicações, comentários e denúncias. Confirme sua senha para verificar sua identidade.</p>
        <form onInvalid={setPortugueseValidationMessage} onInput={clearPortugueseValidationMessage} onSubmit={(event) => void confirmAccountDeletion(event)} className="grid gap-4">
          <Field label="Senha atual" type="password" autoComplete="current-password" required value={deleteAccountPassword} onChange={(event) => setDeleteAccountPassword(event.target.value)} />
          {deleteAccountError ? <p role="alert" className="border-l-2 border-[#c56750] bg-[#f7eae5] px-3 py-2 text-xs leading-5 text-[#914937]">{deleteAccountError}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={deletingAccount} onClick={() => setDeleteAccountModalOpen(false)} className="h-10 border border-[#dfded7] px-4 text-xs font-semibold text-[#777c70] disabled:opacity-50">Manter minha conta</button>
            <button type="submit" disabled={deletingAccount || !deleteAccountPassword} className="h-10 bg-[#8b3e38] px-4 text-xs font-semibold text-white hover:bg-[#76332e] disabled:opacity-50">{deletingAccount ? "Excluindo…" : "Excluir permanentemente"}</button>
          </div>
        </form>
      </Modal> : null}
      {renderLegalModal()}
      {consentLoaded && (!cookieConsent || consentPanelOpen) ? <section aria-labelledby="cookie-consent-title" className="fixed bottom-4 right-4 z-[70] w-[calc(100vw-2rem)] max-w-md border border-[#24232b] bg-[#101114] p-5 text-white shadow-2xl sm:left-auto">
        <h2 id="cookie-consent-title" className="font-display text-xl text-white">Preferências de cookies</h2>
        <p className="mt-2 text-xs leading-5 text-[#a3a2ad]">Cookies essenciais salvam sua escolha. O filtro do closet só fica salvo se você permitir. Não usamos cookies de análise atualmente.</p>
        {customizingConsent ? <fieldset className="mt-4 grid gap-3 border-t border-[#24232b] pt-4">
          <legend className="sr-only">Categorias de cookies</legend>
          <label htmlFor="consent-essential" className="flex items-start gap-2 text-xs leading-5 text-white"><input id="consent-essential" type="checkbox" checked disabled className="mt-1 accent-[#c6ff3d]" /><span>Essenciais <span className="text-[#a3a2ad]">— sempre ativos para salvar esta escolha.</span></span></label>
          <label htmlFor="consent-interface" className="flex items-start gap-2 text-xs leading-5 text-white"><input id="consent-interface" type="checkbox" checked={interfaceConsentDraft} onChange={(event) => setInterfaceConsentDraft(event.target.checked)} className="mt-1 accent-[#c6ff3d]" /><span>Preferências de interface <span className="text-[#a3a2ad]">— lembram o último filtro do closet.</span></span></label>
          <label htmlFor="consent-metrics" className="flex items-start gap-2 text-xs leading-5 text-white"><input id="consent-metrics" type="checkbox" checked={metricsConsentDraft} onChange={(event) => setMetricsConsentDraft(event.target.checked)} className="mt-1 accent-[#c6ff3d]" /><span>Métricas/comunidade <span className="text-[#a3a2ad]">— não há cookies analíticos ativos no momento.</span></span></label>
        </fieldset> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          {customizingConsent ? <>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: interfaceConsentDraft, metricsCommunity: metricsConsentDraft })} className="bg-[#314c3c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#253b2d]">Salvar escolhas</button>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: true, metricsCommunity: true })} className="border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:opacity-80">Aceitar todos</button>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: false, metricsCommunity: false })} className="border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:opacity-80">Apenas essenciais</button>
            {cookieConsent ? <button type="button" onClick={() => { setConsentPanelOpen(false); setCustomizingConsent(false); }} className="px-3 py-2 text-xs text-[#a3a2ad] hover:text-[#f1f0f4]">Fechar</button> : null}
          </> : <>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: true, metricsCommunity: true })} className="bg-[#314c3c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#253b2d]">Aceitar todos</button>
            <button type="button" onClick={() => saveConsentChoice({ interfacePreferences: false, metricsCommunity: false })} className="border border-[#34333d] px-3 py-2 text-xs font-semibold text-white hover:opacity-80">Apenas essenciais</button>
            <button type="button" onClick={openConsentSettings} className="px-3 py-2 text-xs font-semibold text-[#4f6b54] hover:opacity-80">Personalizar</button>
          </>}
        </div>
      </section> : null}
    </div>
  );
}
