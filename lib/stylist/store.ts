import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  collectionGroup,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { isWardrobeHexColor, normalizeWardrobeColor, normalizeWardrobeSeason, toOutfitPiece } from "./types";
import type { CommunityComment, CommunityPost, Outfit, OutfitPiece, UserProfile, WardrobeItem } from "./types";

const maxImageDataUrlLength = 150 * 1024;
const maxCommunityPostBytes = 850 * 1024;
const maxCommentDeletesPerBatch = 10;
export const AUTO_HIDE_REPORTS_THRESHOLD = 3;

function database() {
  if (!db) throw new Error("O Firebase não está configurado neste ambiente.");
  return db;
}

function normalizePostItems(value: unknown): OutfitPiece[] {
  if (!Array.isArray(value)) return [];
  const items = new Map<string, OutfitPiece>();
  value.forEach((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return;
    const data = entry as Record<string, unknown>;
    if (typeof data.id !== "string" || !data.id) return;
    const rawColor = typeof data.color === "string" ? data.color : "";
    const color = normalizeWardrobeColor(rawColor);
    items.set(data.id, {
      id: data.id,
      name: typeof data.name === "string" ? data.name : "Peça",
      category: typeof data.category === "string" ? data.category : "",
      color,
      ...(typeof data.colorHex === "string"
        ? { colorHex: data.colorHex }
        : color === "Cor personalizada" && isWardrobeHexColor(rawColor)
          ? { colorHex: rawColor }
          : {}),
      style: typeof data.style === "string" ? data.style : "",
      ...(typeof data.season === "string" ? { season: normalizeWardrobeSeason(data.season) } : {}),
      imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
      ...(typeof data.sourcePostId === "string" ? { sourcePostId: data.sourcePostId } : {}),
      ...(typeof data.sourceItemId === "string" ? { sourceItemId: data.sourceItemId } : {}),
    });
  });
  return Array.from(items.values());
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Não foi possível converter a imagem otimizada."));
    };
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem otimizada."));
    reader.readAsDataURL(blob);
  });
}

export async function optimizeImageAsDataUrl(
  file: File,
  onProgress?: (progress: { phase: "processing"; percent: number }) => void,
) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use uma imagem nos formatos JPG, PNG ou WebP.");
  }
  if (file.size > 10 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 10 MB.");

  onProgress?.({ phase: "processing", percent: 5 });
  const image = new Image();
  const previewUrl = URL.createObjectURL(file);
  image.src = previewUrl;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(previewUrl);
    throw new Error("Não foi possível abrir esta imagem. Tente outro arquivo.");
  }

  onProgress?.({ phase: "processing", percent: 20 });
  const maxDimension = 1200;
  const originalWidth = image.naturalWidth;
  const originalHeight = image.naturalHeight;
  const minimumScale = Math.min(1, 360 / Math.max(originalWidth, originalHeight));
  let scale = Math.min(1, maxDimension / Math.max(originalWidth, originalHeight));
  let quality = 0.78;
  const canvas = document.createElement("canvas");
  URL.revokeObjectURL(previewUrl);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    canvas.width = Math.max(1, Math.round(originalWidth * scale));
    canvas.height = Math.max(1, Math.round(originalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const compressedImage = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error("Não foi possível comprimir a imagem.")),
        "image/webp",
        quality,
      );
    });
    const mimeType = compressedImage.type || "image/png";
    const dataUrlLength = `data:${mimeType};base64,`.length + 4 * Math.ceil(compressedImage.size / 3);
    if (dataUrlLength <= maxImageDataUrlLength) {
      const dataUrl = await blobToDataUrl(compressedImage);
      if (dataUrl.length <= maxImageDataUrlLength) {
        onProgress?.({ phase: "processing", percent: 95 });
        return dataUrl;
      }
    }

    onProgress?.({ phase: "processing", percent: Math.min(90, 30 + attempt * 7) });
    if (scale > minimumScale) {
      const shrinkFactor = Math.max(0.55, Math.min(0.9, Math.sqrt(maxImageDataUrlLength / dataUrlLength) * 0.9));
      scale = Math.max(minimumScale, scale * shrinkFactor);
    } else {
      quality = Math.max(0.4, quality - 0.08);
    }
  }

  throw new Error("A foto ficou grande mesmo após a otimização. Escolha outra imagem.");
}

export function watchItems(uid: string, onItems: (items: WardrobeItem[]) => void, onError: (error: Error) => void): Unsubscribe {
  const ref = collection(database(), "users", uid, "clothes");
  return onSnapshot(query(ref, orderBy("createdAt", "desc")), (snapshot) => {
    onItems(snapshot.docs.map((entry) => {
      const data = entry.data();
      const rawColor = typeof data.color === "string" ? data.color : "";
      const normalizedColor = normalizeWardrobeColor(rawColor);
      return {
        ...data,
        id: entry.id,
        color: normalizedColor,
        ...(typeof data.colorHex === "string"
          ? { colorHex: data.colorHex }
          : normalizedColor === "Cor personalizada" && isWardrobeHexColor(rawColor)
            ? { colorHex: rawColor }
            : {}),
        season: normalizeWardrobeSeason(data.season),
      } as WardrobeItem;
    }));
  }, onError);
}

export function watchOutfits(uid: string, onOutfits: (outfits: Outfit[]) => void, onError: (error: Error) => void): Unsubscribe {
  const ref = collection(database(), "users", uid, "outfits");
  return onSnapshot(query(ref, orderBy("createdAt", "desc")), (snapshot) => {
    onOutfits(snapshot.docs.map((entry) => {
      const data = entry.data();
      return {
        ...data,
        id: entry.id,
        itemIds: Array.isArray(data.itemIds) ? data.itemIds.filter((id): id is string => typeof id === "string") : [],
        ...(Array.isArray(data.pieces) ? { pieces: normalizePostItems(data.pieces) } : {}),
      } as Outfit;
    }));
  }, onError);
}

export function watchMyPostInteractions(uid: string, onCount: (count: number) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(database(), "community_posts"), where("ownerId", "==", uid)), (snapshot) => {
    onCount(snapshot.docs.reduce((total, entry) => {
      const post = entry.data();
      const likes = Array.isArray(post.likes) ? post.likes.length : 0;
      const comments = typeof post.commentsCount === "number" ? post.commentsCount : 0;
      return total + likes + comments;
    }, 0));
  }, onError);
}

export function watchProfile(uid: string, onProfile: (profile: Partial<UserProfile>) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(doc(database(), "users", uid), (snapshot) => {
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    if (Object.prototype.hasOwnProperty.call(data, "height") || Object.prototype.hasOwnProperty.call(data, "weight")) {
      void updateDoc(doc(database(), "users", uid), { height: deleteField(), weight: deleteField() }).catch((error: unknown) => {
        onError(error instanceof Error ? error : new Error("Não foi possível remover campos antigos do perfil."));
      });
    }
    onProfile({
      name: typeof data.name === "string" ? data.name : "",
      email: typeof data.email === "string" ? data.email : "",
      bio: typeof data.bio === "string" ? data.bio : "",
      photoURL: typeof data.photoURL === "string" ? data.photoURL : "",
      ...(typeof data.createdAt === "number" ? { createdAt: data.createdAt } : {}),
      stylePreferences: typeof data.stylePreferences === "string" ? data.stylePreferences : "",
      colorPalette: typeof data.colorPalette === "string" ? data.colorPalette : "",
    });
  }, onError);
}

export function watchFeed(onPosts: (posts: CommunityPost[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(database(), "community_posts"), orderBy("createdAt", "desc")), (snapshot) => {
    const uniquePosts = new Map<string, CommunityPost>();
    const seenContent = new Set<string>();
    snapshot.docs.forEach((entry) => {
      const data = entry.data();
      const caption = typeof data.caption === "string" ? data.caption.trim() : "";
      const author = typeof data.author === "string" ? data.author.trim() : "";
      if (data.demo === true || data.isDemo === true || /^demo(?:nstração)?$/i.test(caption) || /^demo$/i.test(author)) return;
      const reportsCount = typeof data.reportsCount === "number" ? data.reportsCount : 0;
      if (data.hiddenByModeration === true || reportsCount >= AUTO_HIDE_REPORTS_THRESHOLD) return;
      if (uniquePosts.has(entry.id)) return;
      const post = {
        ...data,
        id: entry.id,
        reportsCount,
        imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : undefined,
        items: normalizePostItems(data.items),
        caption: typeof data.caption === "string" ? data.caption : "",
        likes: Array.isArray(data.likes) ? data.likes : [],
        commentsCount: typeof data.commentsCount === "number" ? data.commentsCount : 0,
      } as CommunityPost;
      const contentKey = JSON.stringify([
        post.ownerId,
        post.caption.trim().toLocaleLowerCase("pt-BR"),
        post.occasion,
        post.imageUrl ?? "",
        post.items.map((item) => [item?.name ?? "", item?.category ?? "", item?.color ?? ""]),
      ]);
      if (seenContent.has(contentKey)) return;
      seenContent.add(contentKey);
      uniquePosts.set(entry.id, post);
    });
    onPosts(Array.from(uniquePosts.values()));
  }, onError);
}

export function watchMyPostReports(uid: string, onPostIds: (postIds: string[]) => void, onError: (error: Error) => void): Unsubscribe {
  const reports = collection(database(), "post_reports");
  return onSnapshot(query(reports, where("reportedBy", "==", uid)), (snapshot) => {
    const postIds = new Set<string>();
    snapshot.docs.forEach((entry) => {
      const postId = entry.data().postId;
      if (typeof postId === "string") postIds.add(postId);
    });
    onPostIds(Array.from(postIds));
  }, onError);
}

export function watchComments(postId: string, onComments: (comments: CommunityComment[]) => void, onError: (error: Error) => void): Unsubscribe {
  const comments = collection(database(), "community_posts", postId, "comments");
  return onSnapshot(query(comments, orderBy("createdAt", "asc")), (snapshot) => {
    onComments(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }) as CommunityComment));
  }, onError);
}

export async function saveProfile(uid: string, profile: UserProfile) {
  await setDoc(doc(database(), "users", uid), profile);
}

export async function saveItem(uid: string, item: WardrobeItem) {
  const { id, ...data } = item;
  if (data.imageUrl.startsWith("data:") && data.imageUrl.length > maxImageDataUrlLength) {
    throw new Error("A foto otimizada excede o limite seguro para salvar no Firestore.");
  }
  const ref = collection(database(), "users", uid, "clothes");
  try {
    await setDoc(doc(ref, id), data);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "";
    const messages: Record<string, string> = {
      "permission-denied": "O Firestore recusou a gravação. Publique firestore.rules no Firebase e confira sua sessão.",
      "firestore/permission-denied": "O Firestore recusou a gravação. Confira as regras de acesso e entre novamente.",
      "unauthenticated": "Sua sessão expirou. Entre novamente para salvar a peça.",
      "firestore/unauthenticated": "Sua sessão expirou. Entre novamente para salvar a peça.",
      "unavailable": "O Firestore está indisponível. Verifique sua conexão e tente novamente.",
      "firestore/unavailable": "O Firestore está indisponível. Verifique sua conexão e tente novamente.",
      "resource-exhausted": "O limite de gravações do Firestore foi atingido.",
      "firestore/resource-exhausted": "O limite de gravações do Firestore foi atingido.",
    };
    throw new Error(messages[code] ?? (error instanceof Error ? error.message : "Não foi possível salvar a peça no Firestore."));
  }
}

export async function removeItem(uid: string, item: WardrobeItem) {
  const outfits = collection(database(), "users", uid, "outfits");
  const referencingOutfits = await getDocs(query(outfits, where("itemIds", "array-contains", item.id)));
  const batch = writeBatch(database());
  batch.delete(doc(database(), "users", uid, "clothes", item.id));
  referencingOutfits.docs.forEach((outfit) => {
    batch.update(outfit.ref, { pieces: arrayUnion(toOutfitPiece(item)) });
  });
  await batch.commit();
}

export async function saveOutfit(uid: string, outfit: Outfit) {
  const { id, ...data } = outfit;
  await setDoc(doc(database(), "users", uid, "outfits", id), data, { merge: true });
}

export async function removeOutfit(uid: string, outfitId: string) {
  await deleteDoc(doc(database(), "users", uid, "outfits", outfitId));
}

export async function savePost(post: Omit<CommunityPost, "id">) {
  const postSize = new TextEncoder().encode(JSON.stringify(post)).byteLength;
  if (postSize > maxCommunityPostBytes) {
    throw new Error("A publicação ficou grande demais. Selecione menos peças ou imagens menores.");
  }
  await addDoc(collection(database(), "community_posts"), post);
}

export async function removeCommunityPost(ownerId: string, postId: string) {
  const db = database();
  const postRef = doc(db, "community_posts", postId);
  const post = await getDoc(postRef);
  if (!post.exists() || post.data().ownerId !== ownerId) {
    throw new Error("Esta publicação não existe ou não pertence à sua conta.");
  }
  const comments = await getDocs(collection(postRef, "comments"));
  for (let index = 0; index < comments.docs.length; index += maxCommentDeletesPerBatch) {
    const batch = writeBatch(db);
    comments.docs.slice(index, index + maxCommentDeletesPerBatch).forEach((comment) => batch.delete(comment.ref));
    await batch.commit();
  }
  await deleteDoc(postRef);
}

export async function removeCommunityComment(postId: string, commentId: string, uid: string) {
  const db = database();
  const postRef = doc(db, "community_posts", postId);
  const commentRef = doc(postRef, "comments", commentId);
  await runTransaction(db, async (transaction) => {
    const [postSnapshot, commentSnapshot] = await Promise.all([
      transaction.get(postRef),
      transaction.get(commentRef),
    ]);
    if (!postSnapshot.exists() || !commentSnapshot.exists()) {
      throw new Error("Este comentário já foi removido.");
    }
    if (commentSnapshot.data().uid !== uid) {
      throw new Error("Você só pode excluir os próprios comentários.");
    }
    const commentsCount = postSnapshot.data().commentsCount;
    if (typeof commentsCount !== "number" || commentsCount < 1) {
      throw new Error("Não foi possível atualizar a contagem de comentários. Tente novamente.");
    }
    transaction.delete(commentRef);
    transaction.update(postRef, { commentsCount: increment(-1), lastCommentId: commentId });
  });
}

export async function reportCommunityPost(
  postId: string,
  reportedBy: string,
  reason: "Conteúdo impróprio" | "Spam" | "Imagem sem autorização" | "Outro",
  details = "",
): Promise<"reported" | "already-reported"> {
  const db = database();
  const reports = collection(db, "post_reports");
  const reportId = `${postId}_${reportedBy}`;
  const reportRef = doc(db, "post_reports", reportId);
  const postRef = doc(db, "community_posts", postId);
  try {
    const existingReports = await getDocs(query(reports, where("reportedBy", "==", reportedBy)));
    if (existingReports.docs.some((entry) => entry.data().postId === postId)) return "already-reported";

    return await runTransaction(db, async (transaction) => {
      const [reportSnapshot, postSnapshot] = await Promise.all([
        transaction.get(reportRef),
        transaction.get(postRef),
      ]);
      if (reportSnapshot.exists()) return "already-reported";
      if (!postSnapshot.exists()) throw new Error("Esta publicação não está mais disponível para denúncia.");

      const post = postSnapshot.data();
      if (post.ownerId === reportedBy) throw new Error("Você não pode denunciar sua própria publicação.");
      if (typeof post.ownerId !== "string" || !post.ownerId) throw new Error("Não foi possível identificar a autoria desta publicação.");

      const previousCount = typeof post.reportsCount === "number" && Number.isFinite(post.reportsCount)
        ? post.reportsCount
        : 0;
      const nextCount = previousCount + 1;
      const cleanDetails = details.trim().slice(0, 500);
      transaction.set(reportRef, {
        postId,
        postAuthorUid: post.ownerId,
        reportedBy,
        reason,
        ...(cleanDetails ? { details: cleanDetails } : {}),
        createdAt: serverTimestamp(),
      });
      transaction.update(postRef, {
        reportsCount: increment(1),
        lastReportedAt: serverTimestamp(),
        ...(nextCount >= AUTO_HIDE_REPORTS_THRESHOLD
          ? { hiddenByModeration: true, moderationStatus: "under_review" }
          : {}),
      });
      return "reported";
    });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "";
    const messages: Record<string, string> = {
      "permission-denied": "Não foi possível enviar a denúncia por falta de permissão. Confira as regras do Firestore.",
      "firestore/permission-denied": "Não foi possível enviar a denúncia por falta de permissão. Confira as regras do Firestore.",
      unauthenticated: "Sua sessão expirou. Entre novamente para denunciar esta publicação.",
      "firestore/unauthenticated": "Sua sessão expirou. Entre novamente para denunciar esta publicação.",
      unavailable: "O Firestore está indisponível. Verifique sua conexão e tente novamente.",
      "firestore/unavailable": "O Firestore está indisponível. Verifique sua conexão e tente novamente.",
    };
    if (messages[code]) throw new Error(messages[code]);
    throw error instanceof Error ? error : new Error("Não foi possível enviar a denúncia. Tente novamente.");
  }
}

export async function deleteAccountData(uid: string) {
  const db = database();
  const [clothes, outfits, ownPosts, authoredComments, reports] = await Promise.all([
    getDocs(collection(db, "users", uid, "clothes")),
    getDocs(collection(db, "users", uid, "outfits")),
    getDocs(query(collection(db, "community_posts"), where("ownerId", "==", uid))),
    getDocs(query(collectionGroup(db, "comments"), where("uid", "==", uid))),
    getDocs(query(collection(db, "post_reports"), where("reportedBy", "==", uid))),
  ]);
  const references = [
    ...clothes.docs.map((entry) => entry.ref),
    ...outfits.docs.map((entry) => entry.ref),
    ...authoredComments.docs.map((entry) => entry.ref),
    ...reports.docs.map((entry) => entry.ref),
  ];
  for (let index = 0; index < references.length; index += 450) {
    const batch = writeBatch(db);
    references.slice(index, index + 450).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  for (const post of ownPosts.docs) {
    const comments = await getDocs(collection(post.ref, "comments"));
    const otherAuthorsComments = comments.docs.filter((comment) => comment.data().uid !== uid);
    for (let index = 0; index < otherAuthorsComments.length; index += maxCommentDeletesPerBatch) {
      const batch = writeBatch(db);
      otherAuthorsComments.slice(index, index + maxCommentDeletesPerBatch).forEach((comment) => batch.delete(comment.ref));
      await batch.commit();
    }
  }

  for (let index = 0; index < ownPosts.docs.length; index += 450) {
    const batch = writeBatch(db);
    ownPosts.docs.slice(index, index + 450).forEach((post) => batch.delete(post.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, "users", uid));
}

export async function toggleLike(postId: string, uid: string, liked: boolean) {
  await updateDoc(doc(database(), "community_posts", postId), {
    likes: liked ? arrayRemove(uid) : arrayUnion(uid),
  });
}

export async function addComment(postId: string, uid: string, author: string, avatar: string, text: string) {
  const db = database();
  const postRef = doc(db, "community_posts", postId);
  const commentRef = doc(collection(postRef, "comments"));
  const batch = writeBatch(db);
  batch.set(commentRef, { uid, author, avatar, text, createdAt: Date.now() });
  batch.update(postRef, {
    commentsCount: increment(1),
    lastCommentId: commentRef.id,
  });
  await batch.commit();
}
