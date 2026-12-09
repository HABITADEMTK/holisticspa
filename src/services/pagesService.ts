import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, FIREBASE_RUNTIME_INFO, handleFirestoreError, OperationType } from '../firebase';
import {
  buildFolderHomePageId,
  buildFolderHomeSlug,
  buildFolderPageId,
  buildFolderPageSlug,
  CORE_PAGE_IDS,
  createDefaultCustomPage,
  createDefaultFolderHomePage,
  DEFAULT_FOLDERS,
  DEFAULT_PAGES,
  getFolderSlugFromPageId,
  getPageSegmentFromPageId,
  getSlugForPageId,
  isCorePageId,
  isFolderHomePageId,
  isValidFolderSlug,
  isValidPageIdFormat,
  slugifyFolderSegment,
  slugifyPageSegment,
} from '../data/defaultPages';
import {
  CtaStyle,
  CustomPageSummary,
  FolderConfig,
  GalleryPhotoItem,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  SocialLinkItem,
} from '../types/pages';

const ALLOWED_CTA_STYLES: CtaStyle[] = ['whatsapp', 'amber', 'obsidian', 'telegram'];
const BOOTSTRAPPED_ADMIN_EMAIL = 'humanlabs002@gmail.com';
const SITE_DIRECTORY_DOC_PATH = 'site/directory';
const LOCAL_SITE_CACHE_KEY = `holisticspa_site_cache_${FIREBASE_RUNTIME_INFO.databaseId}`;

export interface SiteBackupPayload {
  version: 1;
  exportedAt: string;
  projectId: string;
  databaseId: string;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  pages: Record<PageId, PageConfig>;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1, delayMs = 700): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) throw err;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return withRetry(fn, retries - 1, delayMs * 1.5);
  }
}

export function readLocalSiteCache(): {
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
} | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(LOCAL_SITE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{
      pages: Record<PageId, Record<string, unknown>>;
      folders: unknown;
      customPages: unknown;
    }>;
    if (!parsed || typeof parsed !== 'object' || !parsed.pages) return null;
    const pages: Record<PageId, PageConfig> = { ...DEFAULT_PAGES };
    for (const [id, cfg] of Object.entries(parsed.pages)) {
      if (isValidPageIdFormat(id) && cfg && typeof cfg === 'object') {
        pages[id] = normalizePageConfig(id, cfg);
      }
    }
    return {
      pages,
      folders: sanitizeFolders(parsed.folders),
      customPages: sanitizeCustomPageSummaries(parsed.customPages),
    };
  } catch {
    return null;
  }
}

export function writeLocalSiteCache(
  pages: Record<PageId, PageConfig>,
  folders: FolderConfig[],
  customPages: CustomPageSummary[],
): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      LOCAL_SITE_CACHE_KEY,
      JSON.stringify({ pages, folders, customPages }),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function clampString(value: unknown, maxLength: number, fallback = ''): string {
  const str = typeof value === 'string' ? value : fallback;
  return str.slice(0, maxLength);
}

function sanitizeSocialLinks(items: unknown): SocialLinkItem[] {
  if (!Array.isArray(items)) return [];
  return items.slice(0, PAGE_FIELD_LIMITS.socialMaxItems).map((raw) => {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<SocialLinkItem>;
    return {
      name: clampString(item.name, PAGE_FIELD_LIMITS.socialName, 'Enlace'),
      label: clampString(item.label, PAGE_FIELD_LIMITS.socialLabel, ''),
      url: clampString(item.url, PAGE_FIELD_LIMITS.socialUrl, ''),
      platform: clampString(item.platform, PAGE_FIELD_LIMITS.socialPlatform, 'web'),
    };
  });
}

function sanitizeGalleryImages(items: unknown): GalleryPhotoItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .slice(0, PAGE_FIELD_LIMITS.galleryMaxItems)
    .map((raw) => {
      const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<GalleryPhotoItem>;
      return {
        url: clampString(item.url, PAGE_FIELD_LIMITS.galleryUrl, ''),
        caption: clampString(item.caption, PAGE_FIELD_LIMITS.galleryCaption, ''),
        linkUrl: clampString(item.linkUrl, PAGE_FIELD_LIMITS.galleryLinkUrl, ''),
      };
    })
    .filter((item) => item.url.trim().length > 0);
}

function sanitizeFolders(items: unknown): FolderConfig[] {
  if (!Array.isArray(items) || items.length === 0) {
    return DEFAULT_FOLDERS.map((f) => ({ ...f }));
  }
  const seen = new Set<string>();
  const result: FolderConfig[] = [];

  for (const raw of items) {
    if (result.length >= PAGE_FIELD_LIMITS.foldersMaxItems) break;
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<FolderConfig>;
    const folderSlug = typeof item.folderSlug === 'string' ? item.folderSlug.toLowerCase() : '';
    if (!isValidFolderSlug(folderSlug) || seen.has(folderSlug)) continue;
    seen.add(folderSlug);
    const name = clampString(item.name, PAGE_FIELD_LIMITS.folderNameMaxLength, folderSlug).trim();
    result.push({
      folderSlug,
      name: name || folderSlug,
      showInNav: typeof item.showInNav === 'boolean' ? item.showInNav : true,
    });
  }

  return result.length > 0 ? result : DEFAULT_FOLDERS.map((f) => ({ ...f }));
}

function sanitizeCustomPageSummaries(items: unknown): CustomPageSummary[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: CustomPageSummary[] = [];

  for (const raw of items) {
    if (result.length >= PAGE_FIELD_LIMITS.customPageMaxItems) break;
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<CustomPageSummary>;
    const pageId = typeof item.pageId === 'string' ? item.pageId : '';
    if (
      !pageId ||
      isCorePageId(pageId) ||
      isFolderHomePageId(pageId) ||
      !isValidPageIdFormat(pageId) ||
      seen.has(pageId)
    ) {
      continue;
    }
    const inferredFolder = getFolderSlugFromPageId(pageId);
    const folderSlug =
      typeof item.folderSlug === 'string' && isValidFolderSlug(item.folderSlug)
        ? item.folderSlug
        : inferredFolder;
    if (!folderSlug) continue;

    seen.add(pageId);
    const slug = getSlugForPageId(pageId);
    result.push({
      pageId,
      folderSlug,
      slug,
      navLabel: clampString(item.navLabel, PAGE_FIELD_LIMITS.navLabel, pageId),
      showInNav: Boolean(item.showInNav),
    });
  }

  return result;
}

export function normalizePageConfig(
  pageId: PageId,
  raw?: Record<string, unknown>,
): PageConfig {
  const fallback = isCorePageId(pageId)
    ? DEFAULT_PAGES[pageId]
    : createDefaultCustomPage(pageId);

  if (!raw) {
    return {
      ...fallback,
      socialLinks: fallback.socialLinks.map((item) => ({ ...item })),
      galleryImages: fallback.galleryImages.map((item) => ({ ...item })),
    };
  }

  const ctaStyle: CtaStyle = ALLOWED_CTA_STYLES.includes(raw.ctaStyle as CtaStyle)
    ? (raw.ctaStyle as CtaStyle)
    : fallback.ctaStyle;

  return {
    pageId,
    slug: fallback.slug,
    seoTitle: clampString(raw.seoTitle, PAGE_FIELD_LIMITS.seoTitle, fallback.seoTitle),
    navLabel: clampString(raw.navLabel, PAGE_FIELD_LIMITS.navLabel, fallback.navLabel),
    showInNav: typeof raw.showInNav === 'boolean' ? raw.showInNav : fallback.showInNav,
    brandHeader: clampString(raw.brandHeader, PAGE_FIELD_LIMITS.brandHeader, fallback.brandHeader),
    heroImage: clampString(raw.heroImage, PAGE_FIELD_LIMITS.heroImage, fallback.heroImage),
    issueTag: clampString(raw.issueTag, PAGE_FIELD_LIMITS.issueTag, fallback.issueTag),
    title: clampString(raw.title, PAGE_FIELD_LIMITS.title, fallback.title),
    brandTag: clampString(raw.brandTag, PAGE_FIELD_LIMITS.brandTag, fallback.brandTag),
    loungeTag: clampString(raw.loungeTag, PAGE_FIELD_LIMITS.loungeTag, fallback.loungeTag),
    subtitle: clampString(raw.subtitle, PAGE_FIELD_LIMITS.subtitle, fallback.subtitle),
    showPrimaryBtn:
      typeof raw.showPrimaryBtn === 'boolean' ? raw.showPrimaryBtn : fallback.showPrimaryBtn,
    primaryBtnText: clampString(
      raw.primaryBtnText,
      PAGE_FIELD_LIMITS.primaryBtnText,
      fallback.primaryBtnText,
    ),
    primaryBtnSub: clampString(
      raw.primaryBtnSub,
      PAGE_FIELD_LIMITS.primaryBtnSub,
      fallback.primaryBtnSub,
    ),
    primaryBtnUrl: clampString(
      raw.primaryBtnUrl,
      PAGE_FIELD_LIMITS.primaryBtnUrl,
      fallback.primaryBtnUrl,
    ),
    ctaStyle,
    showPhoneBtn:
      typeof raw.showPhoneBtn === 'boolean' ? raw.showPhoneBtn : fallback.showPhoneBtn,
    phoneBtnText: clampString(
      raw.phoneBtnText,
      PAGE_FIELD_LIMITS.phoneBtnText,
      fallback.phoneBtnText,
    ),
    phoneNumber: clampString(
      raw.phoneNumber,
      PAGE_FIELD_LIMITS.phoneNumber,
      fallback.phoneNumber,
    ),
    secondaryLinkText: clampString(
      raw.secondaryLinkText,
      PAGE_FIELD_LIMITS.secondaryLinkText,
      fallback.secondaryLinkText,
    ),
    secondaryLinkUrl: clampString(
      raw.secondaryLinkUrl,
      PAGE_FIELD_LIMITS.secondaryLinkUrl,
      fallback.secondaryLinkUrl,
    ),
    footerNote: clampString(raw.footerNote, PAGE_FIELD_LIMITS.footerNote, fallback.footerNote),
    showSocialBar:
      typeof raw.showSocialBar === 'boolean' ? raw.showSocialBar : fallback.showSocialBar,
    socialLinks: Array.isArray(raw.socialLinks)
      ? sanitizeSocialLinks(raw.socialLinks)
      : fallback.socialLinks.map((item) => ({ ...item })),
    showGallery:
      typeof raw.showGallery === 'boolean' ? raw.showGallery : fallback.showGallery,
    galleryTitle: clampString(
      raw.galleryTitle,
      PAGE_FIELD_LIMITS.galleryTitle,
      fallback.galleryTitle,
    ),
    galleryImages: Array.isArray(raw.galleryImages)
      ? sanitizeGalleryImages(raw.galleryImages)
      : fallback.galleryImages.map((item) => ({ ...item })),
  };
}

export async function fetchSiteDirectory(): Promise<{
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  existsInCloud: boolean;
}> {
  try {
    const snap = await withRetry(() => getDoc(doc(db, 'site', 'directory')));
    if (!snap.exists()) {
      return {
        folders: DEFAULT_FOLDERS.map((f) => ({ ...f })),
        customPages: [],
        existsInCloud: false,
      };
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      folders: sanitizeFolders(data.folders),
      customPages: sanitizeCustomPageSummaries(data.customPages),
      existsInCloud: true,
    };
  } catch {
    return {
      folders: DEFAULT_FOLDERS.map((f) => ({ ...f })),
      customPages: [],
      existsInCloud: false,
    };
  }
}

export async function saveSiteDirectory(
  folders: FolderConfig[],
  customPages: CustomPageSummary[],
  user: User,
): Promise<{ folders: FolderConfig[]; customPages: CustomPageSummary[] }> {
  const cleanFolders = sanitizeFolders(folders);
  const cleanPages = sanitizeCustomPageSummaries(customPages);
  const docRef = doc(db, 'site', 'directory');
  try {
    const existing = await getDoc(docRef);
    const payload = {
      folders: cleanFolders,
      customPages: cleanPages,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, payload);
    }
    return { folders: cleanFolders, customPages: cleanPages };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_DIRECTORY_DOC_PATH);
  }
}

export async function fetchPageConfig(pageId: PageId): Promise<PageConfig | null> {
  if (!isValidPageIdFormat(pageId)) return null;
  const docPath = `pages/${pageId}`;
  try {
    const snap = await withRetry(() => getDoc(doc(db, 'pages', pageId)));
    if (!snap.exists()) {
      if (isCorePageId(pageId)) return normalizePageConfig(pageId);
      if (isFolderHomePageId(pageId)) return normalizePageConfig(pageId);
      return null;
    }
    return normalizePageConfig(pageId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function fetchAllSiteData(extraPageId?: PageId): Promise<{
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
}> {
  const { folders, customPages } = await fetchSiteDirectory();
  const pageIds = new Set<PageId>([
    ...CORE_PAGE_IDS,
    ...folders.map((folder) => buildFolderHomePageId(folder.folderSlug)),
    ...customPages.map((entry) => entry.pageId),
  ]);
  if (extraPageId && isValidPageIdFormat(extraPageId)) {
    pageIds.add(extraPageId);
  }

  const results = await Promise.all(
    Array.from(pageIds).map(async (pageId) => {
      try {
        const cfg = await fetchPageConfig(pageId);
        return [pageId, cfg] as const;
      } catch {
        return [
          pageId,
          isCorePageId(pageId) || isFolderHomePageId(pageId)
            ? normalizePageConfig(pageId)
            : null,
        ] as const;
      }
    }),
  );

  const pages: Record<PageId, PageConfig> = {};
  for (const [pageId, cfg] of results) {
    if (cfg) {
      pages[pageId] = cfg;
    }
  }

  writeLocalSiteCache(pages, folders, customPages);
  return { pages, folders, customPages };
}

/**
 * Admin-only full discovery: lists all saved documents in /pages directly from Cloud Firestore
 * and merges any previously saved folders or custom pages that may be missing from /site/directory.
 */
export async function fetchAllSiteDataForAdmin(extraPageId?: PageId): Promise<{
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  cloudPagesCount: number;
}> {
  const base = await fetchAllSiteData(extraPageId);
  const pages: Record<PageId, PageConfig> = { ...base.pages };
  const folderMap = new Map<string, FolderConfig>(
    base.folders.map((f) => [f.folderSlug, { ...f }]),
  );
  const customMap = new Map<string, CustomPageSummary>(
    base.customPages.map((p) => [p.pageId, { ...p }]),
  );

  let cloudPagesCount = 0;

  try {
    const snap = await withRetry(() => getDocs(query(collection(db, 'pages'), limit(100))));
    cloudPagesCount = snap.size;

    for (const docSnap of snap.docs) {
      const pageId = docSnap.id;
      if (!isValidPageIdFormat(pageId)) continue;
      const cfg = normalizePageConfig(pageId, docSnap.data() as Record<string, unknown>);
      pages[pageId] = cfg;

      if (isFolderHomePageId(pageId)) {
        const folderSlug = pageId.slice(4);
        if (isValidFolderSlug(folderSlug) && !folderMap.has(folderSlug)) {
          folderMap.set(folderSlug, {
            folderSlug,
            name: (cfg.navLabel || cfg.title || folderSlug).slice(
              0,
              PAGE_FIELD_LIMITS.folderNameMaxLength,
            ),
            showInNav: cfg.showInNav,
          });
        }
      } else if (!isCorePageId(pageId)) {
        const folderSlug = getFolderSlugFromPageId(pageId);
        if (folderSlug) {
          if (!folderMap.has(folderSlug)) {
            folderMap.set(folderSlug, {
              folderSlug,
              name: folderSlug.slice(0, PAGE_FIELD_LIMITS.folderNameMaxLength),
              showInNav: true,
            });
          }
          if (!customMap.has(pageId)) {
            customMap.set(pageId, {
              pageId,
              folderSlug,
              slug: cfg.slug,
              navLabel: cfg.navLabel || cfg.title || pageId,
              showInNav: cfg.showInNav,
            });
          }
        }
      }
    }
  } catch {
    // Keep base data if list fails
  }

  const folders = Array.from(folderMap.values());
  const customPages = Array.from(customMap.values());
  writeLocalSiteCache(pages, folders, customPages);

  return { pages, folders, customPages, cloudPagesCount };
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
}

export async function savePageConfig(
  config: PageConfig,
  user: User,
  currentFolders?: FolderConfig[],
  currentCustomPages?: CustomPageSummary[],
): Promise<{
  page: PageConfig;
  folders?: FolderConfig[];
  customPages?: CustomPageSummary[];
}> {
  const clean = normalizePageConfig(config.pageId, config as unknown as Record<string, unknown>);
  const docPath = `pages/${clean.pageId}`;
  const docRef = doc(db, 'pages', clean.pageId);

  try {
    const existingSnap = await getDoc(docRef);
    const existingData = existingSnap.exists()
      ? (existingSnap.data() as Record<string, unknown>)
      : null;

    // Use full setDoc while preserving immutable pageId, slug, and createdAt.
    // This cleanly strips any deprecated legacy fields (like old map fields) so schema upgrades never fail.
    const fullDocument = {
      pageId: clean.pageId,
      slug: clean.slug,
      seoTitle: clean.seoTitle,
      navLabel: clean.navLabel,
      showInNav: clean.showInNav,
      brandHeader: clean.brandHeader,
      heroImage: clean.heroImage,
      issueTag: clean.issueTag,
      title: clean.title,
      brandTag: clean.brandTag,
      loungeTag: clean.loungeTag,
      subtitle: clean.subtitle,
      showPrimaryBtn: clean.showPrimaryBtn,
      primaryBtnText: clean.primaryBtnText,
      primaryBtnSub: clean.primaryBtnSub,
      primaryBtnUrl: clean.primaryBtnUrl,
      ctaStyle: clean.ctaStyle,
      showPhoneBtn: clean.showPhoneBtn,
      phoneBtnText: clean.phoneBtnText,
      phoneNumber: clean.phoneNumber,
      secondaryLinkText: clean.secondaryLinkText,
      secondaryLinkUrl: clean.secondaryLinkUrl,
      footerNote: clean.footerNote,
      showSocialBar: clean.showSocialBar,
      socialLinks: clean.socialLinks,
      showGallery: clean.showGallery,
      galleryTitle: clean.galleryTitle,
      galleryImages: clean.galleryImages,
      updatedBy: user.uid,
      createdAt: existingData?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(docRef, fullDocument);

    // Keep /site/directory synchronized when saving a custom sub-page or folder homepage
    let nextFolders: FolderConfig[] | undefined;
    let nextCustomPages: CustomPageSummary[] | undefined;

    if (isFolderHomePageId(clean.pageId)) {
      const folderSlug = clean.pageId.slice(4);
      const dir =
        currentFolders && currentCustomPages
          ? { folders: currentFolders, customPages: currentCustomPages }
          : await fetchSiteDirectory();
      const updatedFolders = dir.folders.map((f) =>
        f.folderSlug === folderSlug
          ? {
              ...f,
              name: (clean.navLabel || f.name).slice(0, PAGE_FIELD_LIMITS.folderNameMaxLength),
              showInNav: clean.showInNav,
            }
          : f,
      );
      const savedDir = await saveSiteDirectory(updatedFolders, dir.customPages, user);
      nextFolders = savedDir.folders;
      nextCustomPages = savedDir.customPages;
    } else if (!isCorePageId(clean.pageId)) {
      const folderSlug = getFolderSlugFromPageId(clean.pageId);
      if (folderSlug) {
        const dir =
          currentFolders && currentCustomPages
            ? { folders: currentFolders, customPages: currentCustomPages }
            : await fetchSiteDirectory();
        const nextSummary: CustomPageSummary = {
          pageId: clean.pageId,
          folderSlug,
          slug: clean.slug,
          navLabel: clean.navLabel || clean.title || clean.pageId,
          showInNav: clean.showInNav,
        };
        const existsInDir = dir.customPages.some((item) => item.pageId === clean.pageId);
        const updatedCustom = existsInDir
          ? dir.customPages.map((item) => (item.pageId === clean.pageId ? nextSummary : item))
          : [...dir.customPages, nextSummary];
        const savedDir = await saveSiteDirectory(dir.folders, updatedCustom, user);
        nextFolders = savedDir.folders;
        nextCustomPages = savedDir.customPages;
      }
    }

    return { page: clean, folders: nextFolders, customPages: nextCustomPages };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function createFolder(
  params: {
    name: string;
    slugInput?: string;
    showInNav?: boolean;
  },
  user: User,
  existingFolders: FolderConfig[],
  existingCustomPages: CustomPageSummary[],
): Promise<{
  folder: FolderConfig;
  homePage: PageConfig;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
}> {
  if (existingFolders.length >= PAGE_FIELD_LIMITS.foldersMaxItems) {
    throw new Error(`Máximo ${PAGE_FIELD_LIMITS.foldersMaxItems} carpetas permitidas.`);
  }

  const folderSlug = slugifyFolderSegment(params.slugInput || params.name);
  if (!folderSlug) {
    throw new Error(
      'Escribe un nombre o ruta válida para la carpeta (solo letras, números y guiones).',
    );
  }

  if (existingFolders.some((f) => f.folderSlug === folderSlug)) {
    throw new Error(`Ya existe una carpeta con la ruta /${folderSlug}.`);
  }

  const displayName = (params.name.trim() || folderSlug).slice(
    0,
    PAGE_FIELD_LIMITS.folderNameMaxLength,
  );
  const newFolder: FolderConfig = {
    folderSlug,
    name: displayName,
    showInNav: params.showInNav !== undefined ? params.showInNav : true,
  };

  const folderHome = createDefaultFolderHomePage(folderSlug, displayName, {
    showInNav: newFolder.showInNav,
  });

  const nextFolders = [...existingFolders, newFolder];
  const savedDir = await saveSiteDirectory(nextFolders, existingCustomPages, user);
  const savedHome = await savePageConfig(folderHome, user, savedDir.folders, savedDir.customPages);

  return {
    folder: newFolder,
    homePage: savedHome.page,
    folders: savedHome.folders || savedDir.folders,
    customPages: savedHome.customPages || savedDir.customPages,
  };
}

export async function updateFolder(
  oldFolderSlug: string,
  updates: {
    name: string;
    newFolderSlug?: string;
    showInNav: boolean;
  },
  user: User,
  existingFolders: FolderConfig[],
  existingCustomPages: CustomPageSummary[],
  existingPages: Record<PageId, PageConfig>,
): Promise<{
  folder: FolderConfig;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  updatedPages: Record<PageId, PageConfig>;
  removedPageIds: PageId[];
}> {
  const targetSlug = updates.newFolderSlug
    ? slugifyFolderSegment(updates.newFolderSlug)
    : oldFolderSlug;

  if (!targetSlug) {
    throw new Error('Ruta de carpeta inválida.');
  }

  const isRenamingSlug = targetSlug !== oldFolderSlug;
  if (isRenamingSlug && oldFolderSlug === 'puebla') {
    throw new Error(
      'La ruta base /puebla mantiene compatibilidad con tus landings 1 a 5; puedes editar su nombre visible o añadir nuevas carpetas.',
    );
  }
  if (isRenamingSlug && existingFolders.some((f) => f.folderSlug === targetSlug)) {
    throw new Error(`Ya existe una carpeta con la ruta /${targetSlug}.`);
  }

  const cleanName = (updates.name.trim() || targetSlug).slice(
    0,
    PAGE_FIELD_LIMITS.folderNameMaxLength,
  );

  const updatedFolder: FolderConfig = {
    folderSlug: targetSlug,
    name: cleanName,
    showInNav: updates.showInNav,
  };

  const nextFolders = existingFolders.map((f) =>
    f.folderSlug === oldFolderSlug ? updatedFolder : f,
  );

  const updatedPages: Record<PageId, PageConfig> = {};
  const removedPageIds: PageId[] = [];
  let nextCustomPages = [...existingCustomPages];

  const oldHomeId = buildFolderHomePageId(oldFolderSlug);
  const newHomeId = buildFolderHomePageId(targetSlug);
  const currentHome =
    existingPages[oldHomeId] || createDefaultFolderHomePage(oldFolderSlug, cleanName);

  if (!isRenamingSlug) {
    const savedDir = await saveSiteDirectory(nextFolders, nextCustomPages, user);
    const updatedHome: PageConfig = {
      ...currentHome,
      navLabel: cleanName,
      showInNav: updates.showInNav,
    };
    const resHome = await savePageConfig(updatedHome, user, savedDir.folders, savedDir.customPages);
    updatedPages[resHome.page.pageId] = resHome.page;
    return {
      folder: updatedFolder,
      folders: resHome.folders || savedDir.folders,
      customPages: resHome.customPages || savedDir.customPages,
      updatedPages,
      removedPageIds,
    };
  }

  // Slug migration for custom folder: migrate folder homepage and all child pages
  const migratedHome: PageConfig = {
    ...currentHome,
    pageId: newHomeId,
    slug: buildFolderHomeSlug(targetSlug),
    navLabel: cleanName,
    showInNav: updates.showInNav,
  };

  const childSummaries = existingCustomPages.filter((p) => p.folderSlug === oldFolderSlug);
  const migratedSummaries: CustomPageSummary[] = [];

  for (const child of childSummaries) {
    const seg = getPageSegmentFromPageId(child.pageId);
    if (!seg) continue;
    const newChildId = buildFolderPageId(targetSlug, seg);
    const newChildSlug = buildFolderPageSlug(targetSlug, seg);
    const existingChild = existingPages[child.pageId] || createDefaultCustomPage(child.pageId);
    const migratedChild: PageConfig = {
      ...existingChild,
      pageId: newChildId,
      slug: newChildSlug,
    };
    await savePageConfig(migratedChild, user, nextFolders, nextCustomPages);
    updatedPages[newChildId] = migratedChild;
    migratedSummaries.push({
      pageId: newChildId,
      folderSlug: targetSlug,
      slug: newChildSlug,
      navLabel: migratedChild.navLabel,
      showInNav: migratedChild.showInNav,
    });
    try {
      await deleteDoc(doc(db, 'pages', child.pageId));
    } catch {
      // Ignore if doc did not exist yet
    }
    removedPageIds.push(child.pageId);
  }

  nextCustomPages = [
    ...existingCustomPages.filter((p) => p.folderSlug !== oldFolderSlug),
    ...migratedSummaries,
  ];

  const savedDir = await saveSiteDirectory(nextFolders, nextCustomPages, user);
  const savedHome = await savePageConfig(migratedHome, user, savedDir.folders, savedDir.customPages);
  updatedPages[newHomeId] = savedHome.page;

  try {
    await deleteDoc(doc(db, 'pages', oldHomeId));
  } catch {
    // Ignore if old folder home doc was not created yet
  }
  removedPageIds.push(oldHomeId);

  return {
    folder: updatedFolder,
    folders: savedHome.folders || savedDir.folders,
    customPages: savedHome.customPages || savedDir.customPages,
    updatedPages,
    removedPageIds,
  };
}

export async function deleteFolder(
  folderSlug: string,
  user: User,
  existingFolders: FolderConfig[],
  existingCustomPages: CustomPageSummary[],
): Promise<{
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  removedPageIds: PageId[];
}> {
  if (folderSlug === 'puebla') {
    throw new Error('La carpeta principal Puebla no se puede eliminar.');
  }
  if (existingFolders.length <= 1) {
    throw new Error('Debe existir al menos una carpeta activa.');
  }

  const removedPageIds: PageId[] = [];
  const homeId = buildFolderHomePageId(folderSlug);
  try {
    await deleteDoc(doc(db, 'pages', homeId));
  } catch {
    // Ignore if not saved in Firestore yet
  }
  removedPageIds.push(homeId);

  const children = existingCustomPages.filter((p) => p.folderSlug === folderSlug);
  for (const child of children) {
    try {
      await deleteDoc(doc(db, 'pages', child.pageId));
    } catch {
      // Ignore if not saved yet
    }
    removedPageIds.push(child.pageId);
  }

  const nextFolders = existingFolders.filter((f) => f.folderSlug !== folderSlug);
  const nextCustomPages = existingCustomPages.filter((p) => p.folderSlug !== folderSlug);
  const savedDir = await saveSiteDirectory(nextFolders, nextCustomPages, user);

  return {
    folders: savedDir.folders,
    customPages: savedDir.customPages,
    removedPageIds,
  };
}

export async function createCustomPage(
  params: {
    folderSlug: string;
    name: string;
    slugInput?: string;
    heroImage?: string;
    showInNav?: boolean;
    brandHeader?: string;
  },
  user: User,
  existingFolders: FolderConfig[],
  existingCustomPages: CustomPageSummary[],
): Promise<{
  page: PageConfig;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
}> {
  if (existingCustomPages.length >= PAGE_FIELD_LIMITS.customPageMaxItems) {
    throw new Error(`Máximo ${PAGE_FIELD_LIMITS.customPageMaxItems} páginas personalizadas.`);
  }

  const folderSlug = isValidFolderSlug(params.folderSlug) ? params.folderSlug : 'puebla';
  const baseSegment = slugifyPageSegment(params.slugInput || params.name);
  if (!baseSegment) {
    throw new Error('Escribe un nombre o ruta válida (letras y números).');
  }

  let candidateSegment = baseSegment;
  let candidateId = buildFolderPageId(folderSlug, candidateSegment);
  const usedIds = new Set<string>([
    ...CORE_PAGE_IDS,
    ...existingCustomPages.map((p) => p.pageId),
  ]);

  if (usedIds.has(candidateId)) {
    let suffix = 2;
    while (
      usedIds.has(buildFolderPageId(folderSlug, `${baseSegment.slice(0, 28)}-${suffix}`)) &&
      suffix < 99
    ) {
      suffix += 1;
    }
    candidateSegment = `${baseSegment.slice(0, 28)}-${suffix}`;
    candidateId = buildFolderPageId(folderSlug, candidateSegment);
  }

  const folderObj = existingFolders.find((f) => f.folderSlug === folderSlug);
  const folderDisplay = folderObj?.name || folderSlug;
  const displayName = params.name.trim() || candidateSegment;
  const pageConfig = createDefaultCustomPage(candidateId, {
    slug: buildFolderPageSlug(folderSlug, candidateSegment),
    navLabel: displayName.slice(0, PAGE_FIELD_LIMITS.navLabel),
    seoTitle: `${displayName} | ${folderDisplay}`.slice(0, PAGE_FIELD_LIMITS.seoTitle),
    title: displayName.slice(0, PAGE_FIELD_LIMITS.title),
    brandHeader: (params.brandHeader || folderDisplay.toUpperCase()).slice(
      0,
      PAGE_FIELD_LIMITS.brandHeader,
    ),
    heroImage: params.heroImage?.trim()
      ? params.heroImage.trim().slice(0, PAGE_FIELD_LIMITS.heroImage)
      : undefined,
    showInNav: Boolean(params.showInNav),
  });

  const saved = await savePageConfig(pageConfig, user, existingFolders, existingCustomPages);
  return {
    page: saved.page,
    folders: saved.folders || existingFolders,
    customPages: saved.customPages || existingCustomPages,
  };
}

export async function deleteCustomPage(
  pageId: PageId,
  user: User,
  existingFolders: FolderConfig[],
  existingCustomPages: CustomPageSummary[],
): Promise<CustomPageSummary[]> {
  if (isCorePageId(pageId) || isFolderHomePageId(pageId)) {
    throw new Error('Las páginas principales o portadas de carpeta no se pueden eliminar aquí.');
  }

  const docPath = `pages/${pageId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId));
    const nextList = existingCustomPages.filter((item) => item.pageId !== pageId);
    const saved = await saveSiteDirectory(existingFolders, nextList, user);
    return saved.customPages;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export function buildSiteBackupPayload(
  pages: Record<PageId, PageConfig>,
  folders: FolderConfig[],
  customPages: CustomPageSummary[],
): SiteBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    projectId: FIREBASE_RUNTIME_INFO.projectId,
    databaseId: FIREBASE_RUNTIME_INFO.databaseId,
    folders: sanitizeFolders(folders),
    customPages: sanitizeCustomPageSummaries(customPages),
    pages,
  };
}

export async function restoreSiteBackup(
  rawBackup: unknown,
  user: User,
): Promise<{
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  restoredCount: number;
}> {
  if (!rawBackup || typeof rawBackup !== 'object') {
    throw new Error('Archivo de respaldo inválido.');
  }
  const obj = rawBackup as Partial<SiteBackupPayload>;
  if (!obj.pages || typeof obj.pages !== 'object') {
    throw new Error('El respaldo no contiene páginas válidas.');
  }

  const folders = sanitizeFolders(obj.folders);
  const customPages = sanitizeCustomPageSummaries(obj.customPages);
  const savedDir = await saveSiteDirectory(folders, customPages, user);

  const restoredPages: Record<PageId, PageConfig> = {};
  let restoredCount = 0;

  for (const [pageId, rawPage] of Object.entries(obj.pages)) {
    if (!isValidPageIdFormat(pageId) || !rawPage || typeof rawPage !== 'object') continue;
    const normalized = normalizePageConfig(pageId, rawPage as unknown as Record<string, unknown>);
    const res = await savePageConfig(
      normalized,
      user,
      savedDir.folders,
      savedDir.customPages,
    );
    restoredPages[pageId] = res.page;
    restoredCount += 1;
  }

  writeLocalSiteCache(restoredPages, savedDir.folders, savedDir.customPages);

  return {
    pages: restoredPages,
    folders: savedDir.folders,
    customPages: savedDir.customPages,
    restoredCount,
  };
}
