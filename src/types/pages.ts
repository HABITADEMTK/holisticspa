export type PageId =
  | 'home'
  | 'puebla_landing1'
  | 'puebla_landing2'
  | 'puebla_landing3'
  | 'puebla_landing4'
  | 'puebla_landing5';

export type PageSlug =
  | '/'
  | '/puebla/landing1'
  | '/puebla/landing2'
  | '/puebla/landing3'
  | '/puebla/landing4'
  | '/puebla/landing5';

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
}

export interface PageConfig {
  pageId: PageId;
  slug: PageSlug;
  seoTitle: string;
  navLabel: string;
  brandHeader: string;
  heroImage: string;
  issueTag: string;
  title: string;
  brandTag: string;
  loungeTag: string;
  subtitle: string;
  primaryBtnText: string;
  primaryBtnSub: string;
  primaryBtnUrl: string;
  ctaStyle: CtaStyle;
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
  slug: PageSlug;
  shortLabel: string;
  adminTitle: string;
  isPresentation: boolean;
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
} as const;
