import {
  CorePageId,
  FolderConfig,
  PageConfig,
  PageId,
  PageMetaDescriptor,
  PageSlug,
  SocialLinkItem,
} from '../types/pages';

export const RESERVED_FOLDER_SLUGS = new Set([
  'api',
  'uploads',
  'assets',
  'src',
  'dir',
  'home',
]);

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

export const DEFAULT_FOLDERS: FolderConfig[] = [
  {
    folderSlug: 'puebla',
    name: 'Puebla',
    showInNav: true,
  },
];

export const CORE_PAGE_IDS: CorePageId[] = [
  'home',
  'dir_puebla',
  'puebla_landing1',
  'puebla_landing2',
  'puebla_landing3',
  'puebla_landing4',
  'puebla_landing5',
];

export const PAGE_DIRECTORY: PageMetaDescriptor[] = [
  {
    pageId: 'home',
    folderSlug: null,
    slug: '/',
    shortLabel: 'Holistic Spa',
    adminTitle: 'Holistic Spa (/)',
    isPresentation: true,
    isFolderHome: false,
    isCore: true,
  },
  {
    pageId: 'dir_puebla',
    folderSlug: 'puebla',
    slug: '/puebla',
    shortLabel: 'Inicio Puebla',
    adminTitle: 'Puebla · Portada (/puebla)',
    isPresentation: true,
    isFolderHome: true,
    isCore: true,
  },
  {
    pageId: 'puebla_landing1',
    folderSlug: 'puebla',
    slug: '/puebla/landing1',
    shortLabel: 'Landing 1',
    adminTitle: 'Puebla · Landing 1',
    isPresentation: false,
    isFolderHome: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing2',
    folderSlug: 'puebla',
    slug: '/puebla/landing2',
    shortLabel: 'Landing 2',
    adminTitle: 'Puebla · Landing 2',
    isPresentation: false,
    isFolderHome: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing3',
    folderSlug: 'puebla',
    slug: '/puebla/landing3',
    shortLabel: 'Landing 3',
    adminTitle: 'Puebla · Landing 3',
    isPresentation: false,
    isFolderHome: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing4',
    folderSlug: 'puebla',
    slug: '/puebla/landing4',
    shortLabel: 'Landing 4',
    adminTitle: 'Puebla · Landing 4',
    isPresentation: false,
    isFolderHome: false,
    isCore: true,
  },
  {
    pageId: 'puebla_landing5',
    folderSlug: 'puebla',
    slug: '/puebla/landing5',
    shortLabel: 'Landing 5',
    adminTitle: 'Puebla · Landing 5',
    isPresentation: false,
    isFolderHome: false,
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

const DEFAULT_OPTIONAL_MODULES = {
  showPrimaryBtn: true,
  showPhoneBtn: false,
  phoneBtnText: 'Llamar ahora',
  phoneNumber: '',
};

export function formatPhoneHref(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'Contacto Directo',
    primaryBtnSub: 'Escríbenos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Explorar Puebla',
    secondaryLinkUrl: '/puebla',
    footerNote: 'Holistic Spa · Todos los derechos reservados',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Directorio Visual',
    galleryImages: [],
  },
  dir_puebla: {
    pageId: 'dir_puebla',
    slug: '/puebla',
    seoTitle: 'Puebla | Holistic Spa',
    navLabel: 'Puebla',
    showInNav: true,
    brandHeader: 'PUEBLA',
    heroImage: COVER_PRESETS[1].url,
    issueTag: 'Directorio Puebla · Página de Inicio',
    title: 'Puebla',
    brandTag: '+ privado',
    loungeTag: '· Directorio Oficial',
    subtitle:
      'Página de presentación oficial de la carpeta Puebla. Activa la galería para enlazar a cada contacto de Puebla o personaliza los botones de contacto, teléfono y mapa.',
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp Puebla',
    primaryBtnSub: 'Atención directa en Puebla',
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a Holistic Spa',
    secondaryLinkUrl: '/',
    footerNote: 'Holistic Spa · Directorio Puebla',
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    showGallery: false,
    galleryTitle: 'Directorio Puebla',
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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000001',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a Puebla',
    secondaryLinkUrl: '/puebla',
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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000002',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a Puebla',
    secondaryLinkUrl: '/puebla',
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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000003',
    ctaStyle: 'amber',
    secondaryLinkText: 'Volver a Puebla',
    secondaryLinkUrl: '/puebla',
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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000004',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a Puebla',
    secondaryLinkUrl: '/puebla',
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
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000005',
    ctaStyle: 'telegram',
    secondaryLinkText: 'Volver a Puebla',
    secondaryLinkUrl: '/puebla',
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

export function isValidFolderSlug(slug: string): boolean {
  return (
    /^[a-z0-9][a-z0-9-]{0,23}$/.test(slug) && !RESERVED_FOLDER_SLUGS.has(slug)
  );
}

export function isValidPageIdFormat(pageId: string): boolean {
  return /^(home|dir_[a-z0-9][a-z0-9-]{0,23}|[a-z0-9][a-z0-9-]{0,23}_[a-z0-9][a-z0-9-]{0,31})$/.test(
    pageId,
  );
}

export function isFolderHomePageId(pageId: string): boolean {
  return /^dir_[a-z0-9][a-z0-9-]{0,23}$/.test(pageId);
}

export function slugifyFolderSegment(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');

  if (!clean || !isValidFolderSlug(clean)) {
    return '';
  }
  return clean;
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

export function buildFolderHomePageId(folderSlug: string): PageId {
  return `dir_${folderSlug}`;
}

export function buildFolderHomeSlug(folderSlug: string): PageSlug {
  return `/${folderSlug}`;
}

export function buildFolderPageId(folderSlug: string, pageSegment: string): PageId {
  return `${folderSlug}_${pageSegment}`;
}

export function buildFolderPageSlug(folderSlug: string, pageSegment: string): PageSlug {
  return `/${folderSlug}/${pageSegment}`;
}

export function getFolderSlugFromPageId(pageId: PageId): string | null {
  if (pageId === 'home') return null;
  if (pageId.startsWith('dir_')) {
    const slug = pageId.slice(4);
    return isValidFolderSlug(slug) ? slug : null;
  }
  const idx = pageId.indexOf('_');
  if (idx > 0) {
    const folder = pageId.slice(0, idx);
    return isValidFolderSlug(folder) ? folder : null;
  }
  return null;
}

export function getPageSegmentFromPageId(pageId: PageId): string | null {
  if (pageId === 'home' || pageId.startsWith('dir_')) return null;
  const idx = pageId.indexOf('_');
  if (idx > 0 && idx < pageId.length - 1) {
    return pageId.slice(idx + 1);
  }
  return null;
}

export function getSlugForPageId(pageId: PageId): PageSlug {
  if (pageId === 'home') return '/';
  if (pageId.startsWith('dir_')) {
    return `/${pageId.slice(4)}`;
  }
  const idx = pageId.indexOf('_');
  if (idx > 0 && idx < pageId.length - 1) {
    return `/${pageId.slice(0, idx)}/${pageId.slice(idx + 1)}`;
  }
  return '/';
}

export function resolvePageIdFromPath(pathname: string): PageId {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (normalized === '/') {
    return 'home';
  }
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 1) {
    const folder = segments[0];
    if (isValidFolderSlug(folder)) {
      return buildFolderHomePageId(folder);
    }
  }
  if (segments.length === 2) {
    const [folder, pageSeg] = segments;
    if (isValidFolderSlug(folder) && /^[a-z0-9][a-z0-9-]{0,31}$/.test(pageSeg)) {
      return buildFolderPageId(folder, pageSeg);
    }
  }
  return 'home';
}

function titleCaseFromSlug(slugPart: string): string {
  return (
    slugPart
      .replace(/-/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'Nueva Página'
  );
}

export function createDefaultFolderHomePage(
  folderSlug: string,
  folderName?: string,
  overrides?: Partial<PageConfig>,
): PageConfig {
  const display = (folderName?.trim() || titleCaseFromSlug(folderSlug)).slice(0, 32);
  const pageId = buildFolderHomePageId(folderSlug);
  const slug = buildFolderHomeSlug(folderSlug);

  return {
    pageId,
    slug,
    seoTitle: `${display} | Holistic Spa`,
    navLabel: display,
    showInNav: true,
    brandHeader: display.toUpperCase(),
    heroImage: COVER_PRESETS[0].url,
    issueTag: `Directorio ${display} · Página de Inicio`,
    title: display,
    brandTag: '+ privado',
    loungeTag: '· Directorio Oficial',
    subtitle: `Página de presentación oficial para la carpeta ${display}. Personaliza portada, galería interactiva, botones de contacto y llamada telefónica desde el editor.`,
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'Contacto Directo',
    primaryBtnSub: `Atención en ${display}`,
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: 'Volver a Holistic Spa',
    secondaryLinkUrl: '/',
    footerNote: `Holistic Spa · Directorio ${display}`,
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS.map((item) => ({ ...item })),
    showGallery: false,
    galleryTitle: `Directorio ${display}`,
    galleryImages: [],
    ...overrides,
  };
}

export function createDefaultCustomPage(
  pageId: PageId,
  overrides?: Partial<PageConfig>,
): PageConfig {
  if (isFolderHomePageId(pageId)) {
    const folderSlug = pageId.slice(4);
    return createDefaultFolderHomePage(folderSlug, undefined, overrides);
  }

  const slug = getSlugForPageId(pageId);
  const folderSlug = getFolderSlugFromPageId(pageId) || 'puebla';
  const pageSeg = getPageSegmentFromPageId(pageId) || pageId;
  const formattedName = titleCaseFromSlug(pageSeg);
  const formattedFolder = titleCaseFromSlug(folderSlug);

  return {
    pageId,
    slug,
    seoTitle: `${formattedName} | ${formattedFolder}`,
    navLabel: formattedName.slice(0, 32),
    showInNav: false,
    brandHeader: formattedFolder.toUpperCase(),
    heroImage: COVER_PRESETS[0].url,
    issueTag: `${formattedFolder} · Acceso Directo`,
    title: formattedName,
    brandTag: '+ exclusivo',
    loungeTag: '· Página Oficial',
    subtitle: `Espacio privado personalizable en ${formattedFolder}. Conecta directamente por WhatsApp, llamada telefónica o redes oficiales.`,
    ...DEFAULT_OPTIONAL_MODULES,
    primaryBtnText: 'WhatsApp',
    primaryBtnSub: 'Platiquemos por WhatsApp',
    primaryBtnUrl: 'https://wa.me/522220000000',
    ctaStyle: 'whatsapp',
    secondaryLinkText: `Volver a ${formattedFolder}`,
    secondaryLinkUrl: `/${folderSlug}`,
    footerNote: `${formattedFolder} · ${formattedName} · Página Oficial`,
    showSocialBar: true,
    socialLinks: DEFAULT_SOCIAL_LINKS.map((item) => ({ ...item })),
    showGallery: false,
    galleryTitle: 'Galería de fotos',
    galleryImages: [],
    ...overrides,
  };
}
