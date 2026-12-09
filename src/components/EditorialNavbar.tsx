import React, { useState } from 'react';
import { ArrowUpRight, Menu, MessageCircle, Phone, Send, X } from 'lucide-react';
import {
  buildFolderHomePageId,
  buildFolderHomeSlug,
  formatPhoneHref,
  getFolderSlugFromPageId,
  PAGE_DIRECTORY,
} from '../data/defaultPages';
import {
  ClickTrackEvent,
  CtaStyle,
  CustomPageSummary,
  FolderConfig,
  PageConfig,
  PageId,
  PageSlug,
} from '../types/pages';

interface EditorialNavbarProps {
  config: PageConfig;
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  currentSlug: PageSlug;
  onNavigate: (slug: PageSlug) => void;
  onOpenAdmin: () => void;
  onTrackClick?: (event: ClickTrackEvent) => void;
}

interface NavLinkEntry {
  pageId: PageId;
  slug: PageSlug;
  label: string;
}

function getHeaderCtaClasses(style: CtaStyle): string {
  switch (style) {
    case 'whatsapp':
      return 'bg-emerald-600 hover:bg-emerald-500 text-white';
    case 'telegram':
      return 'bg-sky-600 hover:bg-sky-500 text-white';
    case 'obsidian':
      return 'bg-white hover:bg-neutral-200 text-neutral-950';
    case 'amber':
    default:
      return 'bg-amber-500 hover:bg-amber-400 text-neutral-950';
  }
}

function renderCtaIcon(style: CtaStyle) {
  if (style === 'whatsapp') {
    return <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
  if (style === 'telegram') {
    return <Send className="w-4 h-4 shrink-0" aria-hidden="true" />;
  }
  return <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />;
}

export const EditorialNavbar: React.FC<EditorialNavbarProps> = ({
  config,
  pages,
  folders,
  customPages,
  currentSlug,
  onNavigate,
  onOpenAdmin,
  onTrackClick,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeFolderSlug = getFolderSlugFromPageId(config.pageId);

  const getPagesForFolder = (folderSlug: string): NavLinkEntry[] => {
    const coreChildren =
      folderSlug === 'puebla'
        ? PAGE_DIRECTORY.filter((item) => !item.isPresentation && item.folderSlug === 'puebla')
            .filter((item) => (pages[item.pageId] ? pages[item.pageId].showInNav : true))
            .map((entry) => ({
              pageId: entry.pageId,
              slug: entry.slug,
              label: pages[entry.pageId]?.navLabel?.trim() || entry.shortLabel,
            }))
        : [];

    const customChildren = customPages
      .filter((entry) => entry.folderSlug === folderSlug)
      .filter((entry) => {
        const livePage = pages[entry.pageId];
        return livePage ? livePage.showInNav : entry.showInNav;
      })
      .map((entry) => ({
        pageId: entry.pageId,
        slug: entry.slug,
        label: pages[entry.pageId]?.navLabel?.trim() || entry.navLabel || entry.slug,
      }));

    return [...coreChildren, ...customChildren];
  };

  const visibleFolders = folders.filter((f) => {
    const homeId = buildFolderHomePageId(f.folderSlug);
    const liveHome = pages[homeId];
    return liveHome ? liveHome.showInNav : f.showInNav;
  });

  // Build clean context-aware desktop navigation
  let desktopNavEntries: NavLinkEntry[] = [];
  if (!activeFolderSlug) {
    // Root homepage (/): show visible folders, plus Puebla's landings if only 1 folder exists
    const folderLinks = visibleFolders.map((f) => {
      const homeId = buildFolderHomePageId(f.folderSlug);
      return {
        pageId: homeId,
        slug: buildFolderHomeSlug(f.folderSlug),
        label: pages[homeId]?.navLabel?.trim() || f.name,
      };
    });

    if (visibleFolders.length === 1) {
      desktopNavEntries = [...folderLinks, ...getPagesForFolder(visibleFolders[0].folderSlug)];
    } else {
      desktopNavEntries = folderLinks;
    }
  } else {
    // Inside a folder (/<folder> or /<folder>/<page>): show folder home + its visible pages
    const folderObj = folders.find((f) => f.folderSlug === activeFolderSlug);
    const folderHomeId = buildFolderHomePageId(activeFolderSlug);
    const folderHomeLabel =
      pages[folderHomeId]?.navLabel?.trim() || folderObj?.name || activeFolderSlug;

    desktopNavEntries = [
      {
        pageId: 'home',
        slug: '/',
        label: pages.home?.navLabel?.trim() || 'Holistic Spa',
      },
      {
        pageId: folderHomeId,
        slug: buildFolderHomeSlug(activeFolderSlug),
        label: folderHomeLabel,
      },
      ...getPagesForFolder(activeFolderSlug),
    ];
  }

  const showPrimaryCta = config.showPrimaryBtn && Boolean(config.primaryBtnUrl.trim());
  const phoneHref = formatPhoneHref(config.phoneNumber);
  const showHeaderPhone = !showPrimaryCta && config.showPhoneBtn && Boolean(phoneHref);

  const handleLinkClick = (e: React.MouseEvent, slug: PageSlug) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(slug);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-neutral-950/85 backdrop-blur-md border-b border-neutral-800/80">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex items-center justify-between gap-6 h-16 sm:h-20">
          {/* Zone 1: Editable brand wordmark (hidden admin access trigger on click) */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="font-display-editorial text-2xl sm:text-3xl font-bold tracking-wider text-white hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm bg-transparent border-0 p-0 text-left"
          >
            {config.brandHeader || 'HOLISTIC SPA'}
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-300 overflow-x-auto"
          >
            {desktopNavEntries.map((entry) => {
              const active = entry.slug === currentSlug;
              return (
                <a
                  key={entry.pageId}
                  href={entry.slug}
                  onClick={(e) => handleLinkClick(e, entry.slug)}
                  aria-current={active ? 'page' : undefined}
                  className={`transition-colors whitespace-nowrap shrink-0 max-w-[160px] truncate py-1 border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                    active
                      ? 'text-white border-amber-400'
                      : 'text-neutral-300 hover:text-white border-transparent hover:border-amber-400/70'
                  }`}
                >
                  {entry.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Optional primary CTA or phone CTA + mobile drawer button */}
          <div className="flex items-center gap-3 shrink-0">
            {showPrimaryCta ? (
              <a
                href={config.primaryBtnUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onTrackClick?.({
                    pageId: config.pageId,
                    buttonKey: 'primary_cta',
                    label: config.primaryBtnText || 'Contacto',
                    platform: config.ctaStyle,
                    url: config.primaryBtnUrl,
                  });
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${getHeaderCtaClasses(
                  config.ctaStyle,
                )}`}
              >
                {renderCtaIcon(config.ctaStyle)}
                <span className="truncate max-w-[140px]">
                  {config.primaryBtnText || 'Contacto'}
                </span>
              </a>
            ) : showHeaderPhone ? (
              <a
                href={phoneHref}
                onClick={() => {
                  onTrackClick?.({
                    pageId: config.pageId,
                    buttonKey: 'phone_cta',
                    label: config.phoneBtnText || 'Llamar',
                    platform: 'phone',
                    url: phoneHref,
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-neutral-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-[140px]">
                  {config.phoneBtnText || 'Llamar'}
                </span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-neutral-800 text-neutral-200 hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile navigation drawer grouped by folders */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-neutral-800 bg-neutral-950 px-5 py-4 max-h-[75vh] overflow-y-auto">
          <nav className="flex flex-col space-y-3" aria-label="Navegación móvil">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              aria-current={currentSlug === '/' ? 'page' : undefined}
              className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                currentSlug === '/'
                  ? 'bg-neutral-900 text-amber-300'
                  : 'text-neutral-200 hover:bg-neutral-900/60 hover:text-white'
              }`}
            >
              <span className="truncate pr-3">
                {pages.home?.navLabel?.trim() || 'Holistic Spa'}
              </span>
              <span className="text-xs text-neutral-500 font-mono shrink-0">/</span>
            </a>

            {visibleFolders.map((folder) => {
              const homeId = buildFolderHomePageId(folder.folderSlug);
              const homeSlug = buildFolderHomeSlug(folder.folderSlug);
              const homeLabel = pages[homeId]?.navLabel?.trim() || folder.name;
              const childPages = getPagesForFolder(folder.folderSlug);
              const homeActive = currentSlug === homeSlug;

              return (
                <div key={folder.folderSlug} className="space-y-1 pt-1 border-t border-neutral-800/70">
                  <a
                    href={homeSlug}
                    onClick={(e) => handleLinkClick(e, homeSlug)}
                    aria-current={homeActive ? 'page' : undefined}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                      homeActive
                        ? 'bg-neutral-900 text-amber-300'
                        : 'text-neutral-200 hover:bg-neutral-900/60 hover:text-white'
                    }`}
                  >
                    <span className="truncate pr-3">{homeLabel}</span>
                    <span className="text-xs text-neutral-500 font-mono shrink-0">{homeSlug}</span>
                  </a>

                  {childPages.length > 0 ? (
                    <div className="pl-3 space-y-0.5">
                      {childPages.map((entry) => {
                        const active = entry.slug === currentSlug;
                        return (
                          <a
                            key={entry.pageId}
                            href={entry.slug}
                            onClick={(e) => handleLinkClick(e, entry.slug)}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                              active
                                ? 'bg-neutral-900 text-amber-300'
                                : 'text-neutral-400 hover:bg-neutral-900/60 hover:text-white'
                            }`}
                          >
                            <span className="truncate pr-3">{entry.label}</span>
                            <span className="text-[11px] text-neutral-600 font-mono shrink-0">
                              {entry.slug}
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
};
