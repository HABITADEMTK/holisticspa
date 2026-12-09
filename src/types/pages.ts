export type CorePageId =
  | 'home'
  | 'dir_puebla'
  | 'puebla_landing1'
  | 'puebla_landing2'
  | 'puebla_landing3'
  | 'puebla_landing4'
  | 'puebla_landing5';

export type PageId = CorePageId | string;

export type PageSlug = string;

export type CtaStyle = 'whatsapp' | 'amber' | 'obsidian' | 'telegram';

export interface SocialLinkItem {
  name: string;
  label: string;
  url: string;
  platform: string;
}

export interface GalleryPhotoItem {
  url: string;
  caption: string;
  linkUrl: string;
}

export interface FolderConfig {
  folderSlug: string;
  name: string;
  showInNav: boolean;
}

export interface CustomPageSummary {
  pageId: PageId;
  folderSlug: string;
  slug: PageSlug;
  navLabel: string;
  showInNav: boolean;
}

export interface PageConfig {
  pageId: PageId;
  slug: PageSlug;
  seoTitle: string;
  navLabel: string;
  showInNav: boolean;
  brandHeader: string;
  heroImage: string;
  issueTag: string;
  title: string;
  brandTag: string;
  loungeTag: string;
  subtitle: string;
  showPrimaryBtn: boolean;
  primaryBtnText: string;
  primaryBtnSub: string;
  primaryBtnUrl: string;
  ctaStyle: CtaStyle;
  showPhoneBtn: boolean;
  phoneBtnText: string;
  phoneNumber: string;
  secondaryLinkText: string;
  secondaryLinkUrl: string;
  footerNote: string;
  showSocialBar: boolean;
  socialLinks: SocialLinkItem[];
  showGallery: boolean;
  galleryTitle: string;
  galleryImages: GalleryPhotoItem[];
}

export interface PageMetaDescriptor {
  pageId: PageId;
  folderSlug: string | null;
  slug: PageSlug;
  shortLabel: string;
  adminTitle: string;
  isPresentation: boolean;
  isFolderHome: boolean;
  isCore: boolean;
}

export type TrackedButtonKey =
  | 'primary_cta'
  | 'phone_cta'
  | 'secondary_link'
  | 'social_0'
  | 'social_1'
  | 'social_2'
  | 'social_3'
  | 'social_4'
  | 'social_5'
  | 'social_6'
  | 'social_7';

export interface ClickTrackEvent {
  pageId: PageId;
  buttonKey: TrackedButtonKey;
  label: string;
  platform: string;
  url: string;
}

export interface ClickCounterRecord {
  counterId: string;
  pageId: PageId;
  buttonKey: TrackedButtonKey;
  label: string;
  platform: string;
  url: string;
  count: number;
  updatedAtMs: number | null;
  lastResetAtMs: number | null;
}

/**
 * Verbatim validation limits synchronized with firebase-blueprint.json and firestore.rules
 */
export const PAGE_FIELD_LIMITS = {
  seoTitle: 120,
  navLabel: 32,
  brandHeader: 60,
  heroImage: 500,
  issueTag: 80,
  title: 120,
  brandTag: 60,
  loungeTag: 80,
  subtitle: 600,
  primaryBtnText: 60,
  primaryBtnSub: 100,
  primaryBtnUrl: 300,
  phoneBtnText: 60,
  phoneNumber: 32,
  secondaryLinkText: 60,
  secondaryLinkUrl: 300,
  footerNote: 160,
  socialMaxItems: 8,
  socialName: 40,
  socialLabel: 60,
  socialUrl: 300,
  socialPlatform: 30,
  galleryTitle: 80,
  galleryMaxItems: 12,
  galleryUrl: 500,
  galleryCaption: 120,
  galleryLinkUrl: 300,
  foldersMaxItems: 20,
  folderNameMaxLength: 32,
  folderSlugMaxLength: 24,
  customPageMaxItems: 80,
  slugSegmentMaxLength: 32,
  counterLabel: 80,
  counterPlatform: 30,
  counterUrl: 300,
} as const;
