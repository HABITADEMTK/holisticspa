import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import {
  createDefaultCustomPage,
  DEFAULT_PAGES,
  getSlugForPageId,
  isCorePageId,
  resolvePageIdFromPath,
} from './data/defaultPages';
import { fetchAllSiteData, fetchPageConfig } from './services/pagesService';
import { trackButtonClick } from './services/analyticsService';
import {
  ClickTrackEvent,
  CustomPageSummary,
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
  const [pages, setPages] = useState<Record<PageId, PageConfig>>(() => ({
    ...DEFAULT_PAGES,
  }));
  const [customPages, setCustomPages] = useState<CustomPageSummary[]>([]);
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

  // Fetch core pages + custom pages directory on startup
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    fetchAllSiteData(currentPageId)
      .then(({ pages: loadedPages, customPages: loadedCustom }) => {
        if (!active) return;
        setPages((prev) => ({ ...prev, ...loadedPages }));
        setCustomPages(loadedCustom);
      })
      .catch(() => {
        // Fallback smoothly to default copy if network/rules are unavailable
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // If navigating to a deep-linked custom page not yet in state, fetch it on demand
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
    (updated: PageConfig, nextCustomPages?: CustomPageSummary[]) => {
      setPages((prev) => ({ ...prev, [updated.pageId]: updated }));
      if (nextCustomPages) {
        setCustomPages(nextCustomPages);
      }
    },
    [],
  );

  const handlePageDeleted = useCallback(
    (deletedPageId: PageId, nextCustomPages: CustomPageSummary[]) => {
      setPages((prev) => {
        const next = { ...prev };
        delete next[deletedPageId];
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
    [currentPageId],
  );

  const handleAllSiteDataLoaded = useCallback(
    (loadedPages: Record<PageId, PageConfig>, loadedCustom: CustomPageSummary[]) => {
      setPages((prev) => ({ ...prev, ...loadedPages }));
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
        customPages={customPages}
        user={user}
        authReady={authReady}
        onClose={() => setAdminOpen(false)}
        onPageSaved={handlePageSaved}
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
