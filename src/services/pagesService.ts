import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_PAGES, PAGE_DIRECTORY } from '../data/defaultPages';
import {
  CtaStyle,
  GalleryPhotoItem,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  SocialLinkItem,
} from '../types/pages';

const ALLOWED_CTA_STYLES: CtaStyle[] = ['whatsapp', 'amber', 'obsidian', 'telegram'];
const BOOTSTRAPPED_ADMIN_EMAIL = 'humanlabs002@gmail.com';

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
      };
    })
    .filter((item) => item.url.trim().length > 0);
}

function normalizePageConfig(pageId: PageId, raw?: Record<string, unknown>): PageConfig {
  const fallback = DEFAULT_PAGES[pageId];
  if (!raw) {
    return {
      ...fallback,
      socialLinks: [...fallback.socialLinks],
      galleryImages: [...fallback.galleryImages],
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
      : [...fallback.socialLinks],
    showGallery:
      typeof raw.showGallery === 'boolean' ? raw.showGallery : fallback.showGallery,
    galleryTitle: clampString(
      raw.galleryTitle,
      PAGE_FIELD_LIMITS.galleryTitle,
      fallback.galleryTitle,
    ),
    galleryImages: Array.isArray(raw.galleryImages)
      ? sanitizeGalleryImages(raw.galleryImages)
      : [...fallback.galleryImages],
  };
}

export async function fetchPageConfig(pageId: PageId): Promise<PageConfig> {
  const docPath = `pages/${pageId}`;
  try {
    const snap = await getDoc(doc(db, 'pages', pageId));
    if (!snap.exists()) {
      return normalizePageConfig(pageId);
    }
    return normalizePageConfig(pageId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function fetchAllPageConfigs(): Promise<Record<PageId, PageConfig>> {
  const entries = await Promise.all(
    PAGE_DIRECTORY.map(async ({ pageId }) => {
      const cfg = await fetchPageConfig(pageId);
      return [pageId, cfg] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<PageId, PageConfig>;
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
}

export async function savePageConfig(config: PageConfig, user: User): Promise<PageConfig> {
  const clean = normalizePageConfig(config.pageId, config as unknown as Record<string, unknown>);
  const docPath = `pages/${clean.pageId}`;
  const docRef = doc(db, 'pages', clean.pageId);

  try {
    const existingSnap = await getDoc(docRef);
    const mutableFields = {
      seoTitle: clean.seoTitle,
      navLabel: clean.navLabel,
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

    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
