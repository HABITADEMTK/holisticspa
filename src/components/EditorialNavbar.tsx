import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Menu,
  MessageCircle,
  Phone,
  Search,
  Send,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  buildFolderHomePageId,
  buildFolderHomeSlug,
  formatPhoneHref,
  getFolderSlugFromPageId,
  getPageSegmentFromPageId,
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

interface NavPageEntry {
  pageId: PageId;
  slug: PageSlug;
  segment: string;
  label: string;
  title: string;
  folderSlug: string;
  folderLabel: string;
}

interface FolderMenuGroup {
  folderSlug: string;
  homePageId: PageId;
  homeSlug: PageSlug;
  label: string;
  pages: NavPageEntry[];
  isActiveFolder: boolean;
}

const MAX_DESKTOP_DIRECT_FOLDERS = 4;
const FOLDER_SEARCH_THRESHOLD = 8;

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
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
  const [openDesktopMenu, setOpenDesktopMenu] = useState<string | null>(null);
  const [desktopSearch, setDesktopSearch] = useState('');
  const [overflowActiveFolder, setOverflowActiveFolder] = useState<string | null>(null);
  const [expandedMobileFolders, setExpandedMobileFolders] = useState<Record<string, boolean>>({});
  const [mobileSearch, setMobileSearch] = useState('');

  const headerRef = useRef<HTMLElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const searchInputFocusedRef = useRef<boolean>(false);

  const activeFolderSlug = getFolderSlugFromPageId(config.pageId);

  const clearHoverCloseTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverCloseTimer();
  }, []);

  // Close desktop dropdowns on outside click or Escape key
  useEffect(() => {
    if (!openDesktopMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenDesktopMenu(null);
        setDesktopSearch('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDesktopMenu(null);
        setDesktopSearch('');
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDesktopMenu]);

  // Expand the currently active folder by default when opening the mobile drawer
  useEffect(() => {
    if (mobileMenuOpen && activeFolderSlug) {
      setExpandedMobileFolders((prev) => ({
        ...prev,
        [activeFolderSlug]: true,
      }));
    }
  }, [mobileMenuOpen, activeFolderSlug]);

  // Build folder-grouped navigation model
  const folderGroups: FolderMenuGroup[] = useMemo(() => {
    const visibleFolders = folders.filter((folder) => {
      const homeId = buildFolderHomePageId(folder.folderSlug);
      const liveHome = pages[homeId];
      return liveHome ? liveHome.showInNav : folder.showInNav;
    });

    return visibleFolders.map((folder) => {
      const homeId = buildFolderHomePageId(folder.folderSlug);
      const homeSlug = buildFolderHomeSlug(folder.folderSlug);
      const folderLabel = pages[homeId]?.navLabel?.trim() || folder.name;
      const seenIds = new Set<PageId>();
      const childEntries: NavPageEntry[] = [];

      if (folder.folderSlug === 'puebla') {
        for (const item of PAGE_DIRECTORY) {
          if (item.isPresentation || item.folderSlug !== 'puebla') continue;
          const livePage = pages[item.pageId];
          const isVisible = livePage ? livePage.showInNav : true;
          if (!isVisible || seenIds.has(item.pageId)) continue;
          seenIds.add(item.pageId);
          childEntries.push({
            pageId: item.pageId,
            slug: item.slug,
            segment: getPageSegmentFromPageId(item.pageId) || item.slug.replace(/^\//, ''),
            label: livePage?.navLabel?.trim() || item.shortLabel,
            title: livePage?.title?.trim() || item.shortLabel,
            folderSlug: folder.folderSlug,
            folderLabel,
          });
        }
      }

      for (const entry of customPages) {
        if (entry.folderSlug !== folder.folderSlug) continue;
        if (seenIds.has(entry.pageId)) continue;
        const livePage = pages[entry.pageId];
        const isVisible = livePage ? livePage.showInNav : entry.showInNav;
        if (!isVisible) continue;
        seenIds.add(entry.pageId);
        childEntries.push({
          pageId: entry.pageId,
          slug: entry.slug,
          segment: getPageSegmentFromPageId(entry.pageId) || entry.slug.replace(/^\//, ''),
          label: livePage?.navLabel?.trim() || entry.navLabel || entry.slug,
          title: livePage?.title?.trim() || entry.navLabel || entry.slug,
          folderSlug: folder.folderSlug,
          folderLabel,
        });
      }

      return {
        folderSlug: folder.folderSlug,
        homePageId: homeId,
        homeSlug,
        label: folderLabel,
        pages: childEntries,
        isActiveFolder: activeFolderSlug === folder.folderSlug,
      };
    });
  }, [folders, pages, customPages, activeFolderSlug]);

  // Split desktop folders cleanly so the top bar never overflows horizontally
  const { primaryDesktopFolders, overflowDesktopFolders } = useMemo(() => {
    if (folderGroups.length <= MAX_DESKTOP_DIRECT_FOLDERS) {
      return {
        primaryDesktopFolders: folderGroups,
        overflowDesktopFolders: [] as FolderMenuGroup[],
      };
    }

    // Reserve 1 slot for "Más" when there are > 4 folders, keeping active folder surfaced
    const directLimit = MAX_DESKTOP_DIRECT_FOLDERS - 1;
    const primary = folderGroups.slice(0, directLimit);
    let overflow = folderGroups.slice(directLimit);

    if (
      activeFolderSlug &&
      !primary.some((group) => group.folderSlug === activeFolderSlug)
    ) {
      const activeIdx = overflow.findIndex((group) => group.folderSlug === activeFolderSlug);
      if (activeIdx >= 0) {
        const [activeGroup] = overflow.splice(activeIdx, 1);
        const displaced = primary.pop();
        primary.push(activeGroup);
        if (displaced) {
          overflow = [displaced, ...overflow];
        }
      }
    }

    return {
      primaryDesktopFolders: primary,
      overflowDesktopFolders: overflow,
    };
  }, [folderGroups, activeFolderSlug]);

  // Ensure overflow folder preview selects the first overflow folder by default
  useEffect(() => {
    if (openDesktopMenu === '__more__') {
      const exists = overflowDesktopFolders.some(
        (group) => group.folderSlug === overflowActiveFolder,
      );
      if (!exists && overflowDesktopFolders.length > 0) {
        setOverflowActiveFolder(overflowDesktopFolders[0].folderSlug);
      }
    }
  }, [openDesktopMenu, overflowDesktopFolders, overflowActiveFolder]);

  const totalVisibleChildPages = useMemo(
    () => folderGroups.reduce((acc, group) => acc + group.pages.length, 0),
    [folderGroups],
  );

  // Clean, concise label for the root home link
  const rawHomeNavLabel = pages.home?.navLabel?.trim() || '';
  const brandHeaderClean = (config.brandHeader || 'HOLISTIC SPA').trim().toLowerCase();
  const homeLinkLabel =
    rawHomeNavLabel && rawHomeNavLabel.toLowerCase() !== brandHeaderClean
      ? rawHomeNavLabel
      : 'Inicio';

  const showPrimaryCta = config.showPrimaryBtn && Boolean(config.primaryBtnUrl.trim());
  const phoneHref = formatPhoneHref(config.phoneNumber);
  const showHeaderPhone = !showPrimaryCta && config.showPhoneBtn && Boolean(phoneHref);

  const openMenuImmediately = (menuKey: string) => {
    clearHoverCloseTimer();
    if (openDesktopMenu !== menuKey) {
      setDesktopSearch('');
    }
    setOpenDesktopMenu(menuKey);
  };

  const scheduleMenuClose = () => {
    clearHoverCloseTimer();
    if (searchInputFocusedRef.current || desktopSearch.trim().length > 0) {
      return;
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenDesktopMenu(null);
      setDesktopSearch('');
    }, 180);
  };

  const handleDirectNavigate = (
    e: React.MouseEvent,
    slug: PageSlug,
    options?: { keepDesktopMenu?: string | null; closeMobile?: boolean },
  ) => {
    e.preventDefault();
    if (options?.closeMobile !== false) {
      setMobileMenuOpen(false);
    }
    if (options?.keepDesktopMenu !== undefined) {
      clearHoverCloseTimer();
      setOpenDesktopMenu(options.keepDesktopMenu);
      setDesktopSearch('');
    } else {
      setOpenDesktopMenu(null);
      setDesktopSearch('');
    }
    onNavigate(slug);
  };

  const handleFolderTitleClick = (e: React.MouseEvent, group: FolderMenuGroup) => {
    e.preventDefault();
    clearHoverCloseTimer();

    // Navigate directly to the folder presentation page AND unfold its child pages
    const alreadyOnFolderHome = currentSlug === group.homeSlug;
    if (group.pages.length === 0) {
      setOpenDesktopMenu(null);
      setDesktopSearch('');
      onNavigate(group.homeSlug);
      return;
    }

    if (alreadyOnFolderHome && openDesktopMenu === group.folderSlug) {
      // Clicking again while already on the folder home closes the dropdown cleanly
      setOpenDesktopMenu(null);
      setDesktopSearch('');
    } else {
      setOpenDesktopMenu(group.folderSlug);
      setDesktopSearch('');
      if (!alreadyOnFolderHome) {
        onNavigate(group.homeSlug);
      }
    }
  };

  const getFilteredPages = (items: NavPageEntry[], query: string): NavPageEntry[] => {
    const clean = normalizeSearchText(query);
    if (!clean) return items;
    return items.filter(
      (item) =>
        normalizeSearchText(item.label).includes(clean) ||
        normalizeSearchText(item.title).includes(clean) ||
        normalizeSearchText(item.segment).includes(clean) ||
        normalizeSearchText(item.slug).includes(clean),
    );
  };

  const getPanelSizing = (count: number) => {
    if (count > 18) {
      return {
        panelWidth: 'w-[660px] max-w-[calc(100vw-2rem)]',
        gridCols: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
      };
    }
    if (count > 6) {
      return {
        panelWidth: 'w-[460px] max-w-[calc(100vw-2rem)]',
        gridCols: 'grid-cols-1 sm:grid-cols-2',
      };
    }
    return {
      panelWidth: 'w-72 max-w-[calc(100vw-2rem)]',
      gridCols: 'grid-cols-1',
    };
  };

  const getPanelAlignment = (index: number, total: number, hasOverflowMenu: boolean) => {
    if (total === 1 && !hasOverflowMenu) return 'left-1/2 -translate-x-1/2';
    if (index === 0) return 'left-0';
    if (!hasOverflowMenu && index === total - 1) return 'right-0';
    return 'left-1/2 -translate-x-1/2';
  };

  // Global mobile search results across all folders and pages
  const mobileGlobalResults = useMemo(() => {
    const clean = normalizeSearchText(mobileSearch);
    if (!clean) return null;

    const matchedFolders = folderGroups.filter(
      (group) =>
        normalizeSearchText(group.label).includes(clean) ||
        normalizeSearchText(group.folderSlug).includes(clean),
    );

    const matchedPages: NavPageEntry[] = [];
    for (const group of folderGroups) {
      for (const page of group.pages) {
        if (
          normalizeSearchText(page.label).includes(clean) ||
          normalizeSearchText(page.title).includes(clean) ||
          normalizeSearchText(page.segment).includes(clean) ||
          normalizeSearchText(group.label).includes(clean)
        ) {
          matchedPages.push(page);
        }
      }
    }

    return { matchedFolders, matchedPages };
  }, [mobileSearch, folderGroups]);

  const activeOverflowGroup =
    overflowDesktopFolders.find((group) => group.folderSlug === overflowActiveFolder) ||
    overflowDesktopFolders[0] ||
    null;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800/80"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex items-center justify-between gap-6 lg:gap-8 h-16 sm:h-20">
          {/* Zone 1: Editable brand wordmark (hidden admin access trigger on click) */}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="font-display-editorial text-2xl sm:text-3xl font-bold tracking-wider text-white hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm bg-transparent border-0 p-0 text-left"
          >
            {config.brandHeader || 'HOLISTIC SPA'}
          </button>

          {/* Zone 2: Clean single-row folder-grouped navigation */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-neutral-300"
          >
            {/* Root presentation link */}
            <a
              href="/"
              onClick={(e) => handleDirectNavigate(e, '/')}
              aria-current={currentSlug === '/' ? 'page' : undefined}
              className={`transition-colors whitespace-nowrap shrink-0 max-w-[140px] truncate py-1 border-b focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                currentSlug === '/'
                  ? 'text-white border-amber-400'
                  : 'text-neutral-300 hover:text-white border-transparent hover:border-amber-400/70'
              }`}
            >
              {homeLinkLabel}
            </a>

            {/* Primary folder items with hover + click dropdown menus */}
            {primaryDesktopFolders.map((group, idx) => {
              const isOpen = openDesktopMenu === group.folderSlug;
              const hasChildren = group.pages.length > 0;
              const filteredChildren = getFilteredPages(group.pages, desktopSearch);
              const { panelWidth, gridCols } = getPanelSizing(group.pages.length);
              const alignmentClass = getPanelAlignment(
                idx,
                primaryDesktopFolders.length,
                overflowDesktopFolders.length > 0,
              );
              const showSearchBox = group.pages.length > FOLDER_SEARCH_THRESHOLD;

              return (
                <div
                  key={group.folderSlug}
                  className="relative flex items-center"
                  onMouseEnter={() => {
                    if (hasChildren) {
                      openMenuImmediately(group.folderSlug);
                    }
                  }}
                  onMouseLeave={scheduleMenuClose}
                >
                  <div
                    className={`flex items-center border-b transition-colors ${
                      group.isActiveFolder || isOpen
                        ? 'border-amber-400 text-white'
                        : 'border-transparent text-neutral-300 hover:text-white hover:border-amber-400/70'
                    }`}
                  >
                    <a
                      href={group.homeSlug}
                      onClick={(e) => handleFolderTitleClick(e, group)}
                      aria-current={currentSlug === group.homeSlug ? 'page' : undefined}
                      aria-expanded={hasChildren ? isOpen : undefined}
                      className="py-1 pr-1 whitespace-nowrap shrink-0 max-w-[150px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
                    >
                      {group.label}
                    </a>

                    {hasChildren ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearHoverCloseTimer();
                          if (isOpen) {
                            setOpenDesktopMenu(null);
                            setDesktopSearch('');
                          } else {
                            setOpenDesktopMenu(group.folderSlug);
                            setDesktopSearch('');
                          }
                        }}
                        aria-label={
                          isOpen
                            ? `Cerrar páginas de ${group.label}`
                            : `Ver páginas de ${group.label}`
                        }
                        aria-expanded={isOpen}
                        className="inline-flex items-center justify-center pl-0.5 pr-1 py-1 text-neutral-400 hover:text-amber-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            isOpen ? 'rotate-180 text-amber-300' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </div>

                  {/* Folder Pages Dropdown Panel */}
                  <AnimatePresence>
                    {isOpen && hasChildren ? (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        onMouseEnter={clearHoverCloseTimer}
                        onMouseLeave={scheduleMenuClose}
                        className={`absolute top-full pt-3 z-50 ${alignmentClass} ${panelWidth}`}
                      >
                        <div className="bg-neutral-950/98 backdrop-blur-xl border border-neutral-800 rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden">
                          {/* Folder Header */}
                          <div className="px-4 py-3 border-b border-neutral-800/80 flex items-center justify-between gap-4">
                            <div className="min-w-0 flex items-baseline gap-2">
                              <span className="text-sm font-semibold text-white truncate">
                                {group.label}
                              </span>
                              <span className="text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                                ·{' '}
                                {desktopSearch.trim()
                                  ? `${filteredChildren.length} de ${group.pages.length}`
                                  : `${group.pages.length} ${
                                      group.pages.length === 1 ? 'página' : 'páginas'
                                    }`}
                              </span>
                            </div>

                            <a
                              href={group.homeSlug}
                              onClick={(e) => handleDirectNavigate(e, group.homeSlug)}
                              className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                                currentSlug === group.homeSlug
                                  ? 'text-amber-300'
                                  : 'text-neutral-300 hover:text-amber-300'
                              }`}
                            >
                              <span>
                                {currentSlug === group.homeSlug ? 'En portada' : 'Ver portada'}
                              </span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          </div>

                          {/* Built-in filter bar when folder holds > 8 pages (scales to 100+) */}
                          {showSearchBox ? (
                            <div className="px-4 py-2.5 border-b border-neutral-800/70 bg-neutral-900/40">
                              <div className="relative flex items-center">
                                <Search
                                  className="w-3.5 h-3.5 text-neutral-500 absolute left-3 pointer-events-none"
                                  aria-hidden="true"
                                />
                                <input
                                  type="text"
                                  value={desktopSearch}
                                  onChange={(e) => setDesktopSearch(e.target.value)}
                                  onFocus={() => {
                                    searchInputFocusedRef.current = true;
                                  }}
                                  onBlur={() => {
                                    searchInputFocusedRef.current = false;
                                  }}
                                  placeholder={`Buscar en ${group.label}...`}
                                  aria-label={`Buscar páginas en ${group.label}`}
                                  className="w-full pl-8 pr-8 py-1.5 text-xs bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/80 transition-colors"
                                />
                                {desktopSearch ? (
                                  <button
                                    type="button"
                                    onClick={() => setDesktopSearch('')}
                                    aria-label="Limpiar búsqueda"
                                    className="absolute right-2 p-1 text-neutral-500 hover:text-neutral-200 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ) : null}

                          {/* Pages List / Multi-column Directory Grid */}
                          <div className="p-2.5 max-h-[360px] overflow-y-auto">
                            {filteredChildren.length > 0 ? (
                              <div className={`grid ${gridCols} gap-1`}>
                                {filteredChildren.map((entry) => {
                                  const isCurrent = entry.slug === currentSlug;
                                  return (
                                    <a
                                      key={entry.pageId}
                                      href={entry.slug}
                                      onClick={(e) => handleDirectNavigate(e, entry.slug)}
                                      aria-current={isCurrent ? 'page' : undefined}
                                      className={`group/item flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                        isCurrent
                                          ? 'bg-neutral-900 text-amber-300'
                                          : 'text-neutral-200 hover:bg-neutral-900/80 hover:text-white'
                                      }`}
                                    >
                                      <span className="min-w-0 flex flex-col">
                                        <span className="text-xs sm:text-[13px] font-medium truncate">
                                          {entry.label}
                                        </span>
                                        <span
                                          className={`text-[11px] font-mono truncate ${
                                            isCurrent
                                              ? 'text-amber-400/70'
                                              : 'text-neutral-500 group-hover/item:text-neutral-400'
                                          }`}
                                        >
                                          /{entry.segment}
                                        </span>
                                      </span>
                                      <ArrowUpRight
                                        className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                                          isCurrent
                                            ? 'opacity-100 text-amber-300'
                                            : 'opacity-0 group-hover/item:opacity-80 text-neutral-400'
                                        }`}
                                        aria-hidden="true"
                                      />
                                    </a>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="py-8 px-4 text-center space-y-2">
                                <p className="text-xs text-neutral-400">
                                  Sin coincidencias para «{desktopSearch}»
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setDesktopSearch('')}
                                  className="text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                                >
                                  Mostrar todas
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}

            {/* Overflow "Más" folder menu when there are > 4 visible folders */}
            {overflowDesktopFolders.length > 0 ? (
              <div
                className="relative flex items-center"
                onMouseEnter={() => openMenuImmediately('__more__')}
                onMouseLeave={scheduleMenuClose}
              >
                <button
                  type="button"
                  onClick={() => {
                    clearHoverCloseTimer();
                    if (openDesktopMenu === '__more__') {
                      setOpenDesktopMenu(null);
                      setDesktopSearch('');
                    } else {
                      setOpenDesktopMenu('__more__');
                      setDesktopSearch('');
                    }
                  }}
                  aria-expanded={openDesktopMenu === '__more__'}
                  className={`inline-flex items-center gap-1 py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm ${
                    openDesktopMenu === '__more__'
                      ? 'text-white border-amber-400'
                      : 'text-neutral-300 hover:text-white border-transparent hover:border-amber-400/70'
                  }`}
                >
                  <span>Más</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      openDesktopMenu === '__more__' ? 'rotate-180 text-amber-300' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {openDesktopMenu === '__more__' ? (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      onMouseEnter={clearHoverCloseTimer}
                      onMouseLeave={scheduleMenuClose}
                      className="absolute top-full right-0 pt-3 z-50 w-[560px] max-w-[calc(100vw-2rem)]"
                    >
                      <div className="bg-neutral-950/98 backdrop-blur-xl border border-neutral-800 rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden grid grid-cols-12">
                        {/* Left column: overflow folder list */}
                        <div className="col-span-5 border-r border-neutral-800/80 p-2 max-h-[380px] overflow-y-auto bg-neutral-900/30">
                          <div className="px-2.5 py-1.5 text-[11px] font-medium text-neutral-500">
                            Otras carpetas · {overflowDesktopFolders.length}
                          </div>
                          <div className="space-y-0.5">
                            {overflowDesktopFolders.map((group) => {
                              const selected =
                                activeOverflowGroup?.folderSlug === group.folderSlug;
                              return (
                                <a
                                  key={group.folderSlug}
                                  href={group.homeSlug}
                                  onMouseEnter={() => {
                                    setOverflowActiveFolder(group.folderSlug);
                                    setDesktopSearch('');
                                  }}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setOverflowActiveFolder(group.folderSlug);
                                    if (group.pages.length === 0) {
                                      setOpenDesktopMenu(null);
                                    }
                                    onNavigate(group.homeSlug);
                                  }}
                                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                                    selected
                                      ? 'bg-neutral-900 text-amber-300 font-medium'
                                      : 'text-neutral-300 hover:bg-neutral-900/60 hover:text-white'
                                  }`}
                                >
                                  <span className="truncate">{group.label}</span>
                                  <span className="flex items-center gap-1 text-[11px] text-neutral-500 tabular-nums shrink-0">
                                    <span>{group.pages.length}</span>
                                    <ChevronRight className="w-3 h-3" aria-hidden="true" />
                                  </span>
                                </a>
                              );
                            })}
                          </div>
                        </div>

                        {/* Right column: selected overflow folder pages */}
                        <div className="col-span-7 flex flex-col max-h-[380px]">
                          {activeOverflowGroup ? (
                            <>
                              <div className="px-4 py-3 border-b border-neutral-800/80 flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white truncate">
                                  {activeOverflowGroup.label}
                                </span>
                                <a
                                  href={activeOverflowGroup.homeSlug}
                                  onClick={(e) =>
                                    handleDirectNavigate(e, activeOverflowGroup.homeSlug)
                                  }
                                  className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0"
                                >
                                  <span>Ver portada</span>
                                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                </a>
                              </div>

                              {activeOverflowGroup.pages.length > FOLDER_SEARCH_THRESHOLD ? (
                                <div className="px-3 py-2 border-b border-neutral-800/70">
                                  <div className="relative flex items-center">
                                    <Search
                                      className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 pointer-events-none"
                                      aria-hidden="true"
                                    />
                                    <input
                                      type="text"
                                      value={desktopSearch}
                                      onChange={(e) => setDesktopSearch(e.target.value)}
                                      onFocus={() => {
                                        searchInputFocusedRef.current = true;
                                      }}
                                      onBlur={() => {
                                        searchInputFocusedRef.current = false;
                                      }}
                                      placeholder={`Buscar en ${activeOverflowGroup.label}...`}
                                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/80"
                                    />
                                    {desktopSearch ? (
                                      <button
                                        type="button"
                                        onClick={() => setDesktopSearch('')}
                                        aria-label="Limpiar búsqueda"
                                        className="absolute right-2 p-0.5 text-neutral-500 hover:text-neutral-200 cursor-pointer"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              ) : null}

                              <div className="p-2 overflow-y-auto flex-1 space-y-0.5">
                                {(() => {
                                  const list = getFilteredPages(
                                    activeOverflowGroup.pages,
                                    desktopSearch,
                                  );
                                  if (activeOverflowGroup.pages.length === 0) {
                                    return (
                                      <p className="text-xs text-neutral-500 px-2.5 py-6 text-center">
                                        Esta carpeta solo tiene portada por ahora.
                                      </p>
                                    );
                                  }
                                  if (list.length === 0) {
                                    return (
                                      <p className="text-xs text-neutral-500 px-2.5 py-6 text-center">
                                        Sin coincidencias para «{desktopSearch}».
                                      </p>
                                    );
                                  }
                                  return list.map((entry) => {
                                    const isCurrent = entry.slug === currentSlug;
                                    return (
                                      <a
                                        key={entry.pageId}
                                        href={entry.slug}
                                        onClick={(e) => handleDirectNavigate(e, entry.slug)}
                                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                                          isCurrent
                                            ? 'bg-neutral-900 text-amber-300 font-medium'
                                            : 'text-neutral-300 hover:bg-neutral-900/70 hover:text-white'
                                        }`}
                                      >
                                        <span className="truncate">{entry.label}</span>
                                        <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                                          /{entry.segment}
                                        </span>
                                      </a>
                                    );
                                  });
                                })()}
                              </div>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : null}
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
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setMobileSearch('');
              }}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-neutral-800 text-neutral-200 hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile navigation drawer: collapsible folders + instant search for large directories */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-t border-neutral-800 bg-neutral-950 px-5 py-4 max-h-[80vh] overflow-y-auto"
          >
            {/* Global mobile quick search when site has > 8 pages */}
            {totalVisibleChildPages > FOLDER_SEARCH_THRESHOLD ? (
              <div className="mb-3">
                <div className="relative flex items-center">
                  <Search
                    className="w-4 h-4 text-neutral-500 absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={mobileSearch}
                    onChange={(e) => setMobileSearch(e.target.value)}
                    placeholder="Buscar carpeta o página..."
                    aria-label="Buscar carpeta o página"
                    className="w-full pl-9 pr-9 py-2.5 text-sm bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/80"
                  />
                  {mobileSearch ? (
                    <button
                      type="button"
                      onClick={() => setMobileSearch('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-2.5 p-1 text-neutral-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {mobileGlobalResults ? (
              <nav className="flex flex-col space-y-2" aria-label="Resultados de búsqueda">
                {mobileGlobalResults.matchedFolders.length === 0 &&
                mobileGlobalResults.matchedPages.length === 0 ? (
                  <p className="text-sm text-neutral-400 py-6 text-center">
                    Sin resultados para «{mobileSearch}»
                  </p>
                ) : (
                  <>
                    {mobileGlobalResults.matchedFolders.map((group) => (
                      <a
                        key={group.homePageId}
                        href={group.homeSlug}
                        onClick={(e) => handleDirectNavigate(e, group.homeSlug)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold text-neutral-100 bg-neutral-900/60 hover:bg-neutral-900"
                      >
                        <span className="flex items-center gap-2 truncate pr-3">
                          <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                          <span className="truncate">{group.label}</span>
                        </span>
                        <span className="text-xs text-neutral-500 font-mono shrink-0">
                          {group.homeSlug}
                        </span>
                      </a>
                    ))}

                    {mobileGlobalResults.matchedPages.map((entry) => {
                      const active = entry.slug === currentSlug;
                      return (
                        <a
                          key={entry.pageId}
                          href={entry.slug}
                          onClick={(e) => handleDirectNavigate(e, entry.slug)}
                          className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors ${
                            active
                              ? 'bg-neutral-900 text-amber-300 font-medium'
                              : 'text-neutral-200 hover:bg-neutral-900/60'
                          }`}
                        >
                          <span className="min-w-0 pr-3">
                            <span className="block truncate">{entry.label}</span>
                            <span className="block text-[11px] text-neutral-500 truncate">
                              {entry.folderLabel} · /{entry.segment}
                            </span>
                          </span>
                          <ArrowUpRight className="w-4 h-4 text-neutral-500 shrink-0" />
                        </a>
                      );
                    })}
                  </>
                )}
              </nav>
            ) : (
              <nav className="flex flex-col space-y-2" aria-label="Navegación móvil">
                <a
                  href="/"
                  onClick={(e) => handleDirectNavigate(e, '/')}
                  aria-current={currentSlug === '/' ? 'page' : undefined}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    currentSlug === '/'
                      ? 'bg-neutral-900 text-amber-300'
                      : 'text-neutral-200 hover:bg-neutral-900/60 hover:text-white'
                  }`}
                >
                  <span className="truncate pr-3">{homeLinkLabel}</span>
                  <span className="text-xs text-neutral-500 font-mono shrink-0">/</span>
                </a>

                {folderGroups.map((group) => {
                  const isExpanded = Boolean(expandedMobileFolders[group.folderSlug]);
                  const homeActive = currentSlug === group.homeSlug;
                  const hasChildren = group.pages.length > 0;

                  return (
                    <div
                      key={group.folderSlug}
                      className="pt-2 border-t border-neutral-800/70 space-y-1"
                    >
                      <div className="flex items-center gap-1">
                        <a
                          href={group.homeSlug}
                          onClick={(e) => {
                            e.preventDefault();
                            if (hasChildren && !isExpanded) {
                              // Navigate to folder presentation page AND unfold its pages
                              setExpandedMobileFolders((prev) => ({
                                ...prev,
                                [group.folderSlug]: true,
                              }));
                              onNavigate(group.homeSlug);
                            } else {
                              setMobileMenuOpen(false);
                              onNavigate(group.homeSlug);
                            }
                          }}
                          aria-current={homeActive ? 'page' : undefined}
                          className={`flex-1 min-w-0 flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                            homeActive || group.isActiveFolder
                              ? 'bg-neutral-900 text-amber-300'
                              : 'text-neutral-200 hover:bg-neutral-900/60 hover:text-white'
                          }`}
                        >
                          <span className="truncate pr-2">{group.label}</span>
                          <span className="text-xs text-neutral-500 font-normal tabular-nums shrink-0">
                            {hasChildren
                              ? `${group.pages.length} ${
                                  group.pages.length === 1 ? 'página' : 'páginas'
                                }`
                              : group.homeSlug}
                          </span>
                        </a>

                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMobileFolders((prev) => ({
                                ...prev,
                                [group.folderSlug]: !prev[group.folderSlug],
                              }))
                            }
                            aria-label={
                              isExpanded
                                ? `Ocultar páginas de ${group.label}`
                                : `Desplegar páginas de ${group.label}`
                            }
                            aria-expanded={isExpanded}
                            className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-neutral-400 hover:text-amber-300 hover:bg-neutral-900 transition-colors cursor-pointer shrink-0"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-150 ${
                                isExpanded ? 'rotate-180 text-amber-300' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        ) : null}
                      </div>

                      {hasChildren && isExpanded ? (
                        <div className="pl-3 pt-0.5 space-y-0.5 max-h-[38vh] overflow-y-auto">
                          <a
                            href={group.homeSlug}
                            onClick={(e) => handleDirectNavigate(e, group.homeSlug)}
                            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                              homeActive
                                ? 'bg-neutral-900/90 text-amber-300'
                                : 'text-neutral-300 hover:bg-neutral-900/60 hover:text-white'
                            }`}
                          >
                            <span>Portada de {group.label}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </a>

                          {group.pages.map((entry) => {
                            const active = entry.slug === currentSlug;
                            return (
                              <a
                                key={entry.pageId}
                                href={entry.slug}
                                onClick={(e) => handleDirectNavigate(e, entry.slug)}
                                aria-current={active ? 'page' : undefined}
                                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                                  active
                                    ? 'bg-neutral-900 text-amber-300'
                                    : 'text-neutral-400 hover:bg-neutral-900/60 hover:text-white'
                                }`}
                              >
                                <span className="truncate pr-3">{entry.label}</span>
                                <span className="text-[11px] text-neutral-600 font-mono shrink-0">
                                  /{entry.segment}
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
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
};
