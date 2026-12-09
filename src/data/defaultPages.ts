import {
  CorePageId,
  PageConfig,
  PageId,
  PageMetaDescriptor,
  PageSlug,
  SocialLinkItem,
} from '../types/pages';

export const COVER_PRESETS = [
  {
    id: 'penthouse',
    label: 'Penthouse Crepúsculo',
    url: '/src/assets/images/puebla_landing_2_1796792726866.jpg',
  },
  {
    id: 'patio',
    label: 'Patio Colonial Puebla',
    url: '/src/assets/images/puebla_landing_1_1796792727600.jpg',
  },
  {
    id: 'terraza',
    label: 'Terraza Catedral',
    url: '/src/assets/images/puebla_landing_3_1796792728757.jpg',
  },
  {
    id: 'bronce',
    label: 'Estudio Bronce',
    url: '/src/assets/images/puebla_landing_4_1796792729406.jpg',
  },
  {
    id: 'galeria',
    label: 'Salón Nocturno',
    url: '/src/assets/images/puebla_landing_5_1796792729900.jpg',
  },
] as const;

export const CORE_PAGE_IDS: CorePageId[] = [
  'home',
  'puebla_landing1',
  'puebla_landing2',
  'puebla_landing3',
  'puebla_landing4',
  'puebla_landing5',
];

export const PAGE_DIRECTORY: PageMetaDescriptor[] = [
  {
    pageId: 'home',
    slug: '/',
    shortLabel: 'Holistic Spa',
    adminTitle: 'Holistic Spa (/)',
    isPresentation: true,
    isCore: true,
  },
  {
    pageId: 'puebla_landing1',
    slug: '/puebla/landing1',
    shortLabel: 'Landing 1',
    adminTitle: 'Puebla · Landing 1',
    isPresentation: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing2',
    slug: '/puebla/landing2',
    shortLabel: 'Landing 2',
    adminTitle: 'Puebla · Landing 2',
    isPresentation: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing3',
    slug: '/puebla/landing3',
    shortLabel: 'Landing 3',
    adminTitle: 'Puebla · Landing 3',
    isPresentation: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing4',
    slug: '/puebla/landing4',
    shortLabel: 'Landing 4',
    adminTitle: 'Puebla · Landing 4',
    isPresentation: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing5',
    slug: '/puebla/landing5',
    shortLabel: 'Landing 5',
    adminTitle: 'Puebla · Landing 5',
    isPresentation: false,
    isCore: true,
  },
];

export const DEFAULT_SOCIAL_LINKS: SocialLinkItem[] = [
  {
    name: 'Instagram',
    label: 'Perfil oficial',
    url: 'https://instagram.com',
    platform: 'instagram',
  },
  {
    name: 'TikTok',
    label: 'Clips y novedades',
    url: 'https://tiktok.com',
    platform: 'tiktok',
  },
  {
    name: 'Telegram',
    label: 'Canal directo',
    url: 'https://t.me',
    platform: 'telegram',
  },
  {
    name: 'WhatsApp',
    label: 'Atención personal',
    url: 'https://wa.me/522220000000',
    platform: 'whatsapp',
  },
];

export const DEFAULT_PAGES: Record<CorePageId, PageConfig> = {
  home: {
    pageId: 'home',
    slug: '/',
    seoTitle: 'Holistic Spa',
    navLabel: 'Holistic Spa',
    showInNav: false,
    brandHeader: 'HOLISTIC SPA',
    heroImage: COVER_PRESETS[0].url,
    issueTag: 'Holistic Spa · Presentación Oficial',
    title: 'Holistic Spa',
    brandTag: '+ privado',
    loungeTag: '· Página Oficial',
    subtitle:
      'Bienvenido a Holistic Spa. Cambia esta fotografía de portada, los encabezados y los accesos directos desde el panel de edición en cualquier momento.',
    primaryBtnText: 'Contacto Directo',
    primaryBtnSub: 'Escríbenos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Ir a Puebla Landing 1',
    secondaryLinkUrl: '/puebla/landing1',
    footerNote: 'Holistic Spa · Todos los derechos reservados',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Directorio Visual',
    galleryImages: [],
  },
  puebla_landing1: {
    pageId: 'puebla_landing1',
    slug: '/puebla/landing1',
    seoTitle: 'Puebla Landing 1 | Acceso Directo',
    navLabel: 'Landing 1',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[1].url,
    issueTag: 'Puebla · Edición 01 · Acceso Directo',
    title: 'Puebla Landing 01',
    brandTag: '+ exclusivo',
    loungeTag: '· Official Page',
    subtitle:
      'Bienvenido a este espacio privado en Puebla. Conecta directamente por WhatsApp para recibir atención personalizada, disponibilidad e información actualizada.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000001',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: 'Puebla · Landing 01 · Página Oficial',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
  },
  puebla_landing2: {
    pageId: 'puebla_landing2',
    slug: '/puebla/landing2',
    seoTitle: 'Puebla Landing 2 | Acceso Directo',
    navLabel: 'Landing 2',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[2].url,
    issueTag: 'Puebla · Edición 02 · Acceso Directo',
    title: 'Puebla Landing 02',
    brandTag: '+ exclusivo',
    loungeTag: '· Official Page',
    subtitle:
      'Una experiencia pensada para conectar sin intermediarios en Puebla. Personaliza la fotografía de portada, el mensaje principal y tu enlace directo desde el editor.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000002',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: 'Puebla · Landing 02 · Página Oficial',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
  },
  puebla_landing3: {
    pageId: 'puebla_landing3',
    slug: '/puebla/landing3',
    seoTitle: 'Puebla Landing 3 | Acceso Directo',
    navLabel: 'Landing 3',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[3].url,
    issueTag: 'Puebla · Edición 03 · Acceso Directo',
    title: 'Puebla Landing 03',
    brandTag: '+ exclusivo',
    loungeTag: '· Official Page',
    subtitle:
      'Página de destino independiente bajo el apartado Puebla. Ideal para campañas específicas con portada propia, textos a medida y botón de conversación directa.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000003',
    ctaStyle: 'amber',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: 'Puebla · Landing 03 · Página Oficial',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
  },
  puebla_landing4: {
    pageId: 'puebla_landing4',
    slug: '/puebla/landing4',
    seoTitle: 'Puebla Landing 4 | Acceso Directo',
    navLabel: 'Landing 4',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[4].url,
    issueTag: 'Puebla · Edición 04 · Acceso Directo',
    title: 'Puebla Landing 04',
    brandTag: '+ exclusivo',
    loungeTag: '· Official Page',
    subtitle:
      'Espacio oficial privado con atención directa en Puebla. Edita cada texto, selecciona tu imagen de portada y configura tu enlace de WhatsApp o Telegram en segundos.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000004',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: 'Puebla · Landing 04 · Página Oficial',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
  },
  puebla_landing5: {
    pageId: 'puebla_landing5',
    slug: '/puebla/landing5',
    seoTitle: 'Puebla Landing 5 | Acceso Directo',
    navLabel: 'Landing 5',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[0].url,
    issueTag: 'Puebla · Edición 05 · Acceso Directo',
    title: 'Puebla Landing 05',
    brandTag: '+ exclusivo',
    loungeTag: '· Official Page',
    subtitle:
      'Quinta página independiente lista para personalizarse por completo. Ajusta portada, encabezados, enlaces de contacto y redes oficiales desde el panel de control.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000005',
    ctaStyle: 'telegram',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: 'Puebla · Landing 05 · Página Oficial',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
  },
};

export function isCorePageId(pageId: string): pageId is CorePageId {
  return (CORE_PAGE_IDS as string[]).includes(pageId);
}

export function isValidPageIdFormat(pageId: string): boolean {
  return /^(home|puebla_[a-z0-9][a-z0-9-]{0,31})$/.test(pageId);
}

export function slugifyPageSegment(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');

  if (!clean || !/^[a-z0-9]/.test(clean)) {
    return '';
  }
  return clean;
}

export function buildCustomPageId(segment: string): PageId {
  return `puebla_${segment}`;
}

export function buildCustomPageSlug(segment: string): PageSlug {
  return `/puebla/${segment}`;
}

export function getSlugForPageId(pageId: PageId): PageSlug {
  if (isCorePageId(pageId)) {
    return DEFAULT_PAGES[pageId].slug;
  }
  if (pageId.startsWith('puebla_')) {
    return `/puebla/${pageId.slice('puebla_'.length)}`;
  }
  return '/';
}

export function resolvePageIdFromPath(pathname: string): PageId {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (normalized === '/') {
    return 'home';
  }
  if (normalized.startsWith('/puebla/')) {
    const segment = normalized.slice('/puebla/'.length);
    if (/^[a-z0-9][a-z0-9-]{0,31}$/.test(segment)) {
      return `puebla_${segment}`;
    }
  }
  return 'home';
}

export function createDefaultCustomPage(
  pageId: PageId,
  overrides?: Partial<PageConfig>,
): PageConfig {
  const slug = getSlugForPageId(pageId);
  const rawName = pageId.startsWith('puebla_')
    ? pageId.slice('puebla_'.length).replace(/-/g, ' ')
    : pageId;
  const formattedName = rawName
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || 'Nueva Página';

  return {
    pageId,
    slug,
    seoTitle: `${formattedName} | Puebla Editorial`,
    navLabel: formattedName.slice(0, 32),
    showInNav: false,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[0].url,
    issueTag: 'Puebla · Acceso Directo',
    title: formattedName,
    brandTag: '+ exclusivo',
    loungeTag: '· Página Oficial',
    subtitle:
      'Espacio privado personalizable en Puebla. Conecta directamente por WhatsApp o redes oficiales para atención personalizada.',
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a la portada',
    secondaryLinkUrl: '/',
    footerNote: `Puebla · ${formattedName} · Página Oficial`,
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS.map((item) => ({ ...item })),
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
    ...overrides,
  };
}
