import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  buildCustomPageId,
  buildCustomPageSlug,
  CORE_PAGE_IDS,
  createDefaultCustomPage,
  DEFAULT_PAGES,
  getSlugForPageId,
  isCorePageId,
  isValidPageIdFormat,
  slugifyPageSegment,
} from '../data/defaultPages';
import {
  CtaStyle,
  CustomPageSummary,
  GalleryPhotoItem,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  SocialLinkItem,
} from '../types/pages';

const ALLOWED_CTA_STYLES: CtaStyle[] = ['whatsapp', 'amber', 'obsidian', 'telegram'];
const BOOTSTRAPPED_ADMIN_EMAIL = 'humanlabs002@gmail.com';
const SITE_DIRECTORY_DOC_PATH = 'site/directory';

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

function sanitizeCustomPageSummaries(items: unknown): CustomPageSummary[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: CustomPageSummary[] = [];

  for (const raw of items) {
    if (result.length >= PAGE_FIELD_LIMITS.customPageMaxItems) break;
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<CustomPageSummary>;
    const pageId = typeof item.pageId === 'string' ? item.pageId : '';
    if (!pageId || isCorePageId(pageId) || !isValidPageIdFormat(pageId) || seen.has(pageId)) {
      continue;
    }
    seen.add(pageId);
    const slug = getSlugForPageId(pageId);
    result.push({
      pageId,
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
    showInNav:
      typeof raw.showInNav === 'boolean' ? raw.showInNav : fallback.showInNav,
    brandHeader: clampString(raw.brandHeader, PAGE_FIELD_LIMITS.brandHeader, fallback.brandHeader),
    heroImage: clampString(raw.heroImage, PAGE_FIELD_LIMITS.heroImage, fallback.heroImage),
    issueTag: clampString(raw.issueTag, PAGE_FIELD_LIMITS.issueTag, fallback.issueTag),
    title: clampString(raw.title, PAGE_FIELD_LIMITS.title, fallback.title),
    brandTag: clampString(raw.brandTag, PAGE_FIELD_LIMITS.brandTag, fallback.brandTag),
    loungeTag: clampString(raw.loungeTag, PAGE_FIELD_LIMITS.loungeTag, fallback.loungeTag),
    subtitle: clampString(raw.subtitle, PAGE_FIELD_LIMITS.subtitle, fallback.subtitle),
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

export async function fetchSiteDirectory(): Promise<CustomPageSummary[]> {
  try {
    const snap = await getDoc(doc(db, 'site', 'directory'));
    if (!snap.exists()) return [];
    const data = snap.data() as Record<string, unknown>;
    return sanitizeCustomPageSummaries(data.customPages);
  } catch {
    return [];
  }
}

export async function saveSiteDirectory(
  customPages: CustomPageSummary[],
  user: User,
): Promise<CustomPageSummary[]> {
  const cleanList = sanitizeCustomPageSummaries(customPages);
  const docRef = doc(db, 'site', 'directory');
  try {
    const existing = await getDoc(docRef);
    const payload = {
      customPages: cleanList,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, payload);
    }
    return cleanList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_DIRECTORY_DOC_PATH);
  }
}

export async function fetchPageConfig(pageId: PageId): Promise<PageConfig | null> {
  if (!isValidPageIdFormat(pageId)) return null;
  const docPath = `pages/${pageId}`;
  try {
    const snap = await getDoc(doc(db, 'pages', pageId));
    if (!snap.exists()) {
      return isCorePageId(pageId) ? normalizePageConfig(pageId) : null;
    }
    return normalizePageConfig(pageId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function fetchAllSiteData(extraPageId?: PageId): Promise<{
  pages: Record<PageId, PageConfig>;
  customPages: CustomPageSummary[];
}> {
  const customPages = await fetchSiteDirectory();
  const pageIds = new Set<PageId>([
    ...CORE_PAGE_IDS,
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
        return [pageId, isCorePageId(pageId) ? normalizePageConfig(pageId) : null] as const;
      }
    }),
  );

  const pages: Record<PageId, PageConfig> = {};
  for (const [pageId, cfg] of results) {
    if (cfg) {
      pages[pageId] = cfg;
    }
  }

  return { pages, customPages };
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
}

export async function savePageConfig(
  config: PageConfig,
  user: User,
  currentCustomPages?: CustomPageSummary[],
): Promise<{ page: PageConfig; customPages?: CustomPageSummary[] }> {
  const clean = normalizePageConfig(config.pageId, config as unknown as Record<string, unknown>);
  const docPath = `pages/${clean.pageId}`;
  const docRef = doc(db, 'pages', clean.pageId);

  try {
    const existingSnap = await getDoc(docRef);
    const mutableFields = {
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
      primaryBtnText: clean.primaryBtnText,
      primaryBtnSub: clean.primaryBtnSub,
      primaryBtnUrl: clean.primaryBtnUrl,
      ctaStyle: clean.ctaStyle,
      secondaryLinkText: clean.secondaryLinkText,
      secondaryLinkUrl: clean.secondaryLinkUrl,
      footerNote: clean.footerNote,
      showSocialBar: clean.showSocialBar,
      socialLinks: clean.socialLinks,
      showGallery: clean.showGallery,
      galleryTitle: clean.galleryTitle,
      galleryImages: clean.galleryImages,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        pageId: clean.pageId,
        slug: clean.slug,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }

    // Keep /site/directory synchronized when saving a custom page
    let updatedDirectory: CustomPageSummary[] | undefined;
    if (!isCorePageId(clean.pageId)) {
      const baseList = currentCustomPages ?? (await fetchSiteDirectory());
      const nextSummary: CustomPageSummary = {
        pageId: clean.pageId,
        slug: clean.slug,
        navLabel: clean.navLabel || clean.title || clean.pageId,
        showInNav: clean.showInNav,
      };
      const existsInDir = baseList.some((item) => item.pageId === clean.pageId);
      const nextList = existsInDir
        ? baseList.map((item) => (item.pageId === clean.pageId ? nextSummary : item))
        : [...baseList, nextSummary];
      updatedDirectory = await saveSiteDirectory(nextList, user);
    }

    return { page: clean, customPages: updatedDirectory };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function createCustomPage(
  params: {
    name: string;
    slugInput?: string;
    heroImage?: string;
    showInNav?: boolean;
    brandHeader?: string;
  },
  user: User,
  existingCustomPages: CustomPageSummary[],
): Promise<{ page: PageConfig; customPages: CustomPageSummary[] }> {
  if (existingCustomPages.length >= PAGE_FIELD_LIMITS.customPageMaxItems) {
    throw new Error(`Máximo ${PAGE_FIELD_LIMITS.customPageMaxItems} páginas personalizadas.`);
  }

  const baseSegment = slugifyPageSegment(params.slugInput || params.name);
  if (!baseSegment) {
    throw new Error('Escribe un nombre o ruta válida (letras y números).');
  }

  let candidateSegment = baseSegment;
  let candidateId = buildCustomPageId(candidateSegment);
  const usedIds = new Set<string>([
    ...CORE_PAGE_IDS,
    ...existingCustomPages.map((p) => p.pageId),
  ]);

  if (usedIds.has(candidateId)) {
    let suffix = 2;
    while (usedIds.has(buildCustomPageId(`${baseSegment.slice(0, 28)}-${suffix}`)) && suffix < 99) {
      suffix += 1;
    }
    candidateSegment = `${baseSegment.slice(0, 28)}-${suffix}`;
    candidateId = buildCustomPageId(candidateSegment);
  }

  const displayName = params.name.trim() || candidateSegment;
  const pageConfig = createDefaultCustomPage(candidateId, {
    slug: buildCustomPageSlug(candidateSegment),
    navLabel: displayName.slice(0, PAGE_FIELD_LIMITS.navLabel),
    seoTitle: `${displayName} | ${params.brandHeader || 'Puebla Editorial'}`.slice(
      0,
      PAGE_FIELD_LIMITS.seoTitle,
    ),
    title: displayName.slice(0, PAGE_FIELD_LIMITS.title),
    brandHeader: (params.brandHeader || 'PUEBLA').slice(0, PAGE_FIELD_LIMITS.brandHeader),
    heroImage: params.heroImage?.trim()
      ? params.heroImage.trim().slice(0, PAGE_FIELD_LIMITS.heroImage)
      : undefined,
    showInNav: Boolean(params.showInNav),
  });

  const saved = await savePageConfig(pageConfig, user, existingCustomPages);
  return {
    page: saved.page,
    customPages: saved.customPages || existingCustomPages,
  };
}

export async function deleteCustomPage(
  pageId: PageId,
  user: User,
  existingCustomPages: CustomPageSummary[],
): Promise<CustomPageSummary[]> {
  if (isCorePageId(pageId)) {
    throw new Error('Las páginas principales del sitio no se pueden eliminar.');
  }

  const docPath = `pages/${pageId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId));
    const nextList = existingCustomPages.filter((item) => item.pageId !== pageId);
    return await saveSiteDirectory(nextList, user);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
