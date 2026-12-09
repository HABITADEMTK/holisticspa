import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import {
  DEFAULT_PAGES,
  getSlugForPageId,
  resolvePageIdFromPath,
} from './data/defaultPages';
import { fetchAllPageConfigs } from './services/pagesService';
import { PageConfig, PageId, PageSlug } from './types/pages';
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

  // Fetch all 6 page configs on startup so custom nav labels are immediately reflected everywhere
  useEffect(() => {
    let active = true;
    setLoadingPage(true);
    fetchAllPageConfigs()
      .then((loaded) => {
        if (!active) return;
        setPages(loaded);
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

  const currentConfig = pages[currentPageId] || DEFAULT_PAGES[currentPageId];
  const currentSlug = getSlugForPageId(currentPageId);

  // Synchronize browser document title with current page SEO title
  useEffect(() => {
    document.title = currentConfig.seoTitle || 'Puebla Editorial';
  }, [currentConfig.seoTitle]);

  const handleNavigate = useCallback((slug: PageSlug) => {
    const nextId = resolvePageIdFromPath(slug);
    if (window.location.pathname !== slug) {
      window.history.pushState({}, '', slug);
    }
    setCurrentPageId(nextId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePageSaved = useCallback((updated: PageConfig) => {
    setPages((prev) => ({ ...prev, [updated.pageId]: updated }));
  }, []);

  const handleAllPagesLoaded = useCallback((loaded: Record<PageId, PageConfig>) => {
    setPages(loaded);
  }, []);

  return (
    <>
      <EditorialHeroPage
        config={currentConfig}
        pages={pages}
        currentSlug={currentSlug}
        loading={loadingPage}
        onNavigate={handleNavigate}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <AdminEditorModal
        isOpen={adminOpen}
        initialPageId={currentPageId}
        pages={pages}
        user={user}
        authReady={authReady}
        onClose={() => setAdminOpen(false)}
        onPageSaved={handlePageSaved}
        onAllPagesLoaded={handleAllPagesLoaded}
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
