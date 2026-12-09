import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import {
  createDefaultCustomPage,
  DEFAULT_FOLDERS,
  DEFAULT_PAGES,
  getSlugForPageId,
  isCorePageId,
  resolvePageIdFromPath,
} from './data/defaultPages';
import {
  fetchAllSiteData,
  fetchPageConfig,
  readLocalSiteCache,
  writeLocalSiteCache,
} from './services/pagesService';
import { trackButtonClick } from './services/analyticsService';
import {
  ClickTrackEvent,
  CustomPageSummary,
  FolderConfig,
  PageConfig,
  PageId,
  PageSlug,
} from './types/pages';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EditorialHeroPage } from './components/EditorialHeroPage';
import { AdminEditorModal } from './components/AdminEditorModal';

function AppShell() {
  const [currentPageId, setCurrentPageId] = useState<PageId>(() =>
    resolvePageIdFromPath(window.location.pathname),
  );
  const [initialCache] = useState(() => readLocalSiteCache());
  const [pages, setPages] = useState<Record<PageId, PageConfig>>(() =>
    initialCache ? { ...DEFAULT_PAGES, ...initialCache.pages } : { ...DEFAULT_PAGES },
  );
  const [folders, setFolders] = useState<FolderConfig[]>(() =>
    initialCache ? initialCache.folders : DEFAULT_FOLDERS.map((f) => ({ ...f })),
  );
  const [customPages, setCustomPages] = useState<CustomPageSummary[]>(() =>
    initialCache ? initialCache.customPages : [],
  );
  const [loadingPage, setLoadingPage] = useState<boolean>(true);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  // Track Firebase authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPageId(resolvePageIdFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Keyboard shortcut Ctrl+Shift+E / Cmd+Shift+E to open admin panel
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setAdminOpen(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  // Fetch core pages, folders, folder homepages, and custom pages from Cloud Firestore on startup
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    fetchAllSiteData(currentPageId)
      .then(({ pages: loadedPages, folders: loadedFolders, customPages: loadedCustom }) => {
        if (!active) return;
        setPages((prev) => ({ ...prev, ...loadedPages }));
        setFolders(loadedFolders);
        setCustomPages(loadedCustom);
      })
      .catch(() => {
        // Keep cached/default copy if network is temporarily unavailable
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // If navigating to a deep-linked folder or custom page not yet in state, fetch it on demand
  useEffect(() => {
    if (pages[currentPageId] || isCorePageId(currentPageId)) return;
    let active = true;
    setLoadingPage(true);
    fetchPageConfig(currentPageId)
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          setPages((prev) => ({ ...prev, [loaded.pageId]: loaded }));
        }
      })
      .catch(() => {
        // Keep fallback
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });
    return () => {
      active = false;
    };
  }, [currentPageId, pages]);

  const currentConfig: PageConfig =
    pages[currentPageId] ||
    (isCorePageId(currentPageId)
      ? DEFAULT_PAGES[currentPageId]
      : createDefaultCustomPage(currentPageId));
  const currentSlug = getSlugForPageId(currentPageId);

  // Synchronize browser document title with current page SEO title
  useEffect(() => {
    document.title = currentConfig.seoTitle || 'Holistic Spa';
  }, [currentConfig.seoTitle]);

  const handleNavigate = useCallback((slug: PageSlug) => {
    const nextId = resolvePageIdFromPath(slug);
    const normalizedSlug = getSlugForPageId(nextId);
    if (window.location.pathname !== normalizedSlug) {
      window.history.pushState({}, '', normalizedSlug);
    }
    setCurrentPageId(nextId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePageSaved = useCallback(
    (
      updated: PageConfig,
      nextFolders?: FolderConfig[],
      nextCustomPages?: CustomPageSummary[],
    ) => {
      setPages((prev) => {
        const merged = { ...prev, [updated.pageId]: updated };
        writeLocalSiteCache(merged, nextFolders ?? folders, nextCustomPages ?? customPages);
        return merged;
      });
      if (nextFolders) setFolders(nextFolders);
      if (nextCustomPages) setCustomPages(nextCustomPages);
    },
    [folders, customPages],
  );

  const handlePagesUpdatedBulk = useCallback(
    (
      updatedPagesMap: Record<PageId, PageConfig>,
      removedPageIds: PageId[],
      nextFolders: FolderConfig[],
      nextCustomPages: CustomPageSummary[],
    ) => {
      setPages((prev) => {
        const next = { ...prev, ...updatedPagesMap };
        for (const id of removedPageIds) {
          delete next[id];
        }
        writeLocalSiteCache(next, nextFolders, nextCustomPages);
        return next;
      });
      setFolders(nextFolders);
      setCustomPages(nextCustomPages);

      if (removedPageIds.includes(currentPageId)) {
        if (window.location.pathname !== '/') {
          window.history.pushState({}, '', '/');
        }
        setCurrentPageId('home');
      }
    },
    [currentPageId],
  );

  const handlePageDeleted = useCallback(
    (deletedPageId: PageId, nextCustomPages: CustomPageSummary[]) => {
      setPages((prev) => {
        const next = { ...prev };
        delete next[deletedPageId];
        writeLocalSiteCache(next, folders, nextCustomPages);
        return next;
      });
      setCustomPages(nextCustomPages);
      if (currentPageId === deletedPageId) {
        if (window.location.pathname !== '/') {
          window.history.pushState({}, '', '/');
        }
        setCurrentPageId('home');
      }
    },
    [currentPageId, folders],
  );

  const handleAllSiteDataLoaded = useCallback(
    (
      loadedPages: Record<PageId, PageConfig>,
      loadedFolders: FolderConfig[],
      loadedCustom: CustomPageSummary[],
    ) => {
      setPages((prev) => {
        const merged = { ...prev, ...loadedPages };
        writeLocalSiteCache(merged, loadedFolders, loadedCustom);
        return merged;
      });
      setFolders(loadedFolders);
      setCustomPages(loadedCustom);
    },
    [],
  );

  const handleTrackClick = useCallback((event: ClickTrackEvent) => {
    void trackButtonClick(event);
  }, []);

  return (
    <>
      <EditorialHeroPage
        config={currentConfig}
        pages={pages}
        folders={folders}
        customPages={customPages}
        currentSlug={currentSlug}
        loading={loadingPage}
        onNavigate={handleNavigate}
        onOpenAdmin={() => setAdminOpen(true)}
        onTrackClick={handleTrackClick}
      />

      <AdminEditorModal
        isOpen={adminOpen}
        initialPageId={currentPageId}
        pages={pages}
        folders={folders}
        customPages={customPages}
        user={user}
        authReady={authReady}
        onClose={() => setAdminOpen(false)}
        onPageSaved={handlePageSaved}
        onPagesUpdatedBulk={handlePagesUpdatedBulk}
        onPageDeleted={handlePageDeleted}
        onAllSiteDataLoaded={handleAllSiteDataLoaded}
        onNavigate={handleNavigate}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
