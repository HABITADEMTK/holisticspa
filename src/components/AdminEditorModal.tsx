import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FilePlus2,
  Image as ImageIcon,
  Layers,
  Link2,
  LogOut,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  COVER_PRESETS,
  createDefaultCustomPage,
  DEFAULT_PAGES,
  getSlugForPageId,
  isCorePageId,
  PAGE_DIRECTORY,
  resolvePageIdFromPath,
  slugifyPageSegment,
} from '../data/defaultPages';
import {
  checkIsAdmin,
  createCustomPage,
  deleteCustomPage,
  fetchAllSiteData,
  savePageConfig,
} from '../services/pagesService';
import {
  fetchAllClickCounters,
  makeCounterId,
  resetClickCounter,
  resetClickCountersBatch,
} from '../services/analyticsService';
import {
  ClickCounterRecord,
  CtaStyle,
  CustomPageSummary,
  GalleryPhotoItem,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  PageSlug,
  SocialLinkItem,
  TrackedButtonKey,
} from '../types/pages';
import { AdminClickAnalyticsPanel } from './AdminClickAnalyticsPanel';

interface AdminEditorModalProps {
  isOpen: boolean;
  initialPageId: PageId;
  pages: Record<PageId, PageConfig>;
  customPages: CustomPageSummary[];
  user: User | null;
  authReady: boolean;
  onClose: () => void;
  onPageSaved: (updated: PageConfig, nextCustomPages?: CustomPageSummary[]) => void;
  onPageDeleted: (deletedPageId: PageId, nextCustomPages: CustomPageSummary[]) => void;
  onAllSiteDataLoaded: (
    loadedPages: Record<PageId, PageConfig>,
    loadedCustom: CustomPageSummary[],
  ) => void;
  onNavigate: (slug: PageSlug) => void;
}

const CTA_STYLE_OPTIONS: { value: CtaStyle; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp Verde' },
  { value: 'amber', label: 'Ámbar Editorial' },
  { value: 'telegram', label: 'Telegram Azul' },
  { value: 'obsidian', label: 'Blanco Contraste' },
];

const PLATFORM_OPTIONS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'web', label: 'Sitio Web' },
  { value: 'other', label: 'Otro' },
];

function getPreviewCtaClass(style: CtaStyle): string {
  switch (style) {
    case 'whatsapp':
      return 'bg-emerald-600 text-white';
    case 'telegram':
      return 'bg-sky-600 text-white';
    case 'obsidian':
      return 'bg-white text-neutral-950';
    case 'amber':
    default:
      return 'bg-amber-500 text-neutral-950';
  }
}

function clonePageConfig(source: PageConfig): PageConfig {
  return {
    ...source,
    socialLinks: source.socialLinks.map((item) => ({ ...item })),
    galleryImages: source.galleryImages.map((item) => ({
      url: item.url,
      caption: item.caption,
      linkUrl: item.linkUrl || '',
    })),
  };
}

export const AdminEditorModal: React.FC<AdminEditorModalProps> = ({
  isOpen,
  initialPageId,
  pages,
  customPages,
  user,
  authReady,
  onClose,
  onPageSaved,
  onPageDeleted,
  onAllSiteDataLoaded,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'editor' | 'analytics'>('editor');
  const [selectedPageId, setSelectedPageId] = useState<PageId>(initialPageId);
  const [draft, setDraft] = useState<PageConfig>(() =>
    clonePageConfig(
      pages[initialPageId] ||
        (isCorePageId(initialPageId)
          ? DEFAULT_PAGES[initialPageId]
          : createDefaultCustomPage(initialPageId)),
    ),
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [checkingRole, setCheckingRole] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadingGallery, setUploadingGallery] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Dynamic new page creator UI state
  const [showNewPageForm, setShowNewPageForm] = useState<boolean>(false);
  const [newPageName, setNewPageName] = useState<string>('');
  const [newPageSlugInput, setNewPageSlugInput] = useState<string>('');
  const [newPageShowInNav, setNewPageShowInNav] = useState<boolean>(false);
  const [creatingPage, setCreatingPage] = useState<boolean>(false);
  const [confirmDeletePage, setConfirmDeletePage] = useState<boolean>(false);
  const [deletingPage, setDeletingPage] = useState<boolean>(false);
  const [creatingPhotoPageIdx, setCreatingPhotoPageIdx] = useState<number | null>(null);

  // Admin-only click analytics state
  const [clickCounters, setClickCounters] = useState<ClickCounterRecord[]>([]);
  const [loadingCounters, setLoadingCounters] = useState<boolean>(false);
  const [resettingCounterId, setResettingCounterId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const getPageOrFallback = (pageId: PageId): PageConfig => {
    if (pages[pageId]) return pages[pageId];
    if (isCorePageId(pageId)) return DEFAULT_PAGES[pageId];
    return createDefaultCustomPage(pageId);
  };

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPageId(initialPageId);
    setDraft(clonePageConfig(getPageOrFallback(initialPageId)));
    setFeedback(null);
    setShowNewPageForm(false);
    setConfirmDeletePage(false);
  }, [isOpen, initialPageId]);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(clonePageConfig(getPageOrFallback(selectedPageId)));
    setFeedback(null);
    setConfirmDeletePage(false);
  }, [selectedPageId, pages, isOpen]);

  const loadClickCounters = async () => {
    setLoadingCounters(true);
    try {
      const records = await fetchAllClickCounters();
      setClickCounters(records);
    } catch {
      // Keep existing state if fetch fails
    } finally {
      setLoadingCounters(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !authReady) return;
    let active = true;
    const verify = async () => {
      if (!user) {
        if (active) {
          setIsAdmin(false);
          setCheckingRole(false);
        }
        return;
      }
      setCheckingRole(true);
      const allowed = await checkIsAdmin(user);
      if (!active) return;
      setIsAdmin(allowed);
      setCheckingRole(false);

      if (allowed) {
        try {
          const { pages: loadedPages, customPages: loadedCustom } =
            await fetchAllSiteData(initialPageId);
          if (active) onAllSiteDataLoaded(loadedPages, loadedCustom);
        } catch {
          // Keep current state if fetch fails
        }
        if (active) {
          void loadClickCounters();
        }
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [isOpen, authReady, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const allAvailablePages = useMemo(() => {
    const core = PAGE_DIRECTORY.map((entry) => ({
      pageId: entry.pageId,
      slug: entry.slug,
      label: pages[entry.pageId]?.navLabel?.trim() || entry.shortLabel,
      isCore: true,
    }));
    const custom = customPages.map((entry) => ({
      pageId: entry.pageId,
      slug: entry.slug,
      label: pages[entry.pageId]?.navLabel?.trim() || entry.navLabel || entry.slug,
      isCore: false,
    }));
    return [...core, ...custom];
  }, [pages, customPages]);

  const counterLookup = useMemo(() => {
    const map = new Map<string, ClickCounterRecord>();
    for (const c of clickCounters) {
      map.set(c.counterId, c);
    }
    return map;
  }, [clickCounters]);

  const totalSiteClicks = useMemo(
    () => clickCounters.reduce((sum, c) => sum + c.count, 0),
    [clickCounters],
  );

  if (!isOpen) return null;

  const isSelectedCore = isCorePageId(selectedPageId);
  const currentSlug = draft.slug || getSlugForPageId(selectedPageId);
  const fullUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${currentSlug}` : currentSlug;

  const getCountForButton = (buttonKey: TrackedButtonKey): number => {
    return counterLookup.get(makeCounterId(selectedPageId, buttonKey))?.count ?? 0;
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'No se pudo iniciar sesión.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdmin(false);
    setClickCounters([]);
    setFeedback(null);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: 'No se pudo copiar la dirección al portapapeles.' });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', text: 'Selecciona una imagen válida (JPG, PNG o WebP).' });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, fileName: file.name }),
      });

      const payload = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !payload.url) {
        throw new Error(payload.error || 'No se pudo subir la imagen.');
      }

      setDraft((prev) => ({ ...prev, heroImage: payload.url! }));
      setFeedback({
        type: 'success',
        text: 'Fotografía subida. Haz clic en «Guardar cambios» para publicarla.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Error al subir la fotografía.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSocialChange = (
    index: number,
    field: keyof SocialLinkItem,
    value: string,
  ) => {
    setDraft((prev) => {
      const updated = prev.socialLinks.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      );
      return { ...prev, socialLinks: updated };
    });
  };

  const handleAddSocialLink = () => {
    if (draft.socialLinks.length >= PAGE_FIELD_LIMITS.socialMaxItems) return;
    setDraft((prev) => ({
      ...prev,
      socialLinks: [
        ...prev.socialLinks,
        { name: 'Instagram', label: 'Perfil oficial', url: 'https://', platform: 'instagram' },
      ],
    }));
  };

  const handleRemoveSocialLink = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, idx) => idx !== index),
    }));
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const remainingSlots = PAGE_FIELD_LIMITS.galleryMaxItems - draft.galleryImages.length;
    if (remainingSlots <= 0) {
      setFeedback({
        type: 'error',
        text: `Máximo ${PAGE_FIELD_LIMITS.galleryMaxItems} fotografías por página.`,
      });
      return;
    }

    const filesToUpload = fileList.slice(0, remainingSlots);
    setUploadingGallery(true);
    setFeedback(null);

    try {
      const uploadedItems: GalleryPhotoItem[] = [];
      for (const file of filesToUpload) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}.`));
          reader.readAsDataURL(file);
        });

        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, fileName: file.name }),
        });

        const payload = (await response.json()) as { url?: string; error?: string };
        if (!response.ok || !payload.url) {
          throw new Error(payload.error || `Error al subir ${file.name}.`);
        }

        uploadedItems.push({ url: payload.url, caption: '', linkUrl: '' });
      }

      if (uploadedItems.length > 0) {
        setDraft((prev) => ({
          ...prev,
          showGallery: true,
          galleryImages: [...prev.galleryImages, ...uploadedItems].slice(
            0,
            PAGE_FIELD_LIMITS.galleryMaxItems,
          ),
        }));
        setFeedback({
          type: 'success',
          text: `${uploadedItems.length} ${
            uploadedItems.length === 1 ? 'foto añadida' : 'fotos añadidas'
          } a la galería. Haz clic en «Guardar cambios» para publicar.`,
        });
      }
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Error al subir fotos a la galería.',
      });
    } finally {
      setUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleAddGalleryPhotoByUrl = (initialUrl = '') => {
    if (draft.galleryImages.length >= PAGE_FIELD_LIMITS.galleryMaxItems) return;
    setDraft((prev) => ({
      ...prev,
      showGallery: true,
      galleryImages: [...prev.galleryImages, { url: initialUrl, caption: '', linkUrl: '' }],
    }));
  };

  const handleGalleryPhotoChange = (
    index: number,
    field: keyof GalleryPhotoItem,
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const handleMoveGalleryPhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.galleryImages.length) return;
    setDraft((prev) => {
      const next = [...prev.galleryImages];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, galleryImages: next };
    });
  };

  const handleRemoveGalleryPhoto = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.filter((_, idx) => idx !== index),
    }));
  };

  const handleCreateCustomPage = async () => {
    if (!user || !isAdmin) return;
    const trimmedName = newPageName.trim();
    if (!trimmedName) {
      setFeedback({ type: 'error', text: 'Escribe un nombre para la nueva página.' });
      return;
    }

    setCreatingPage(true);
    setFeedback(null);
    try {
      const result = await createCustomPage(
        {
          name: trimmedName,
          slugInput: newPageSlugInput.trim() || trimmedName,
          showInNav: newPageShowInNav,
          brandHeader: pages.home?.brandHeader || 'PUEBLA',
        },
        user,
        customPages,
      );
      onPageSaved(result.page, result.customPages);
      setSelectedPageId(result.page.pageId);
      setShowNewPageForm(false);
      setNewPageName('');
      setNewPageSlugInput('');
      setNewPageShowInNav(false);
      setFeedback({
        type: 'success',
        text: `Página creada en ${result.page.slug}. Ya puedes personalizarla o vincularla desde la galería.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear la página.',
      });
    } finally {
      setCreatingPage(false);
    }
  };

  const handleCreateAndLinkPageFromPhoto = async (photoIdx: number) => {
    if (!user || !isAdmin) return;
    const photo = draft.galleryImages[photoIdx];
    if (!photo) return;

    setCreatingPhotoPageIdx(photoIdx);
    setFeedback(null);
    try {
      const suggestedName = photo.caption.trim() || `Perfil ${customPages.length + 1}`;
      const created = await createCustomPage(
        {
          name: suggestedName,
          slugInput: suggestedName,
          heroImage: photo.url,
          showInNav: false,
          brandHeader: pages.home?.brandHeader || draft.brandHeader || 'PUEBLA',
        },
        user,
        customPages,
      );

      // Update draft photo to point to the newly created page and save current page immediately
      const nextDraft: PageConfig = {
        ...draft,
        showGallery: true,
        galleryImages: draft.galleryImages.map((item, idx) =>
          idx === photoIdx ? { ...item, linkUrl: created.page.slug } : item,
        ),
      };
      setDraft(nextDraft);

      const savedCurrent = await savePageConfig(nextDraft, user, created.customPages);
      onPageSaved(created.page, savedCurrent.customPages || created.customPages);
      onPageSaved(savedCurrent.page, savedCurrent.customPages || created.customPages);

      setFeedback({
        type: 'success',
        text: `Página ${created.page.slug} creada y vinculada a esta foto. Puedes editarla con «Editar destino».`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear y vincular la página.',
      });
    } finally {
      setCreatingPhotoPageIdx(null);
    }
  };

  const handleDeleteCurrentCustomPage = async () => {
    if (!user || !isAdmin || isSelectedCore) return;
    setDeletingPage(true);
    setFeedback(null);
    try {
      const nextCustomPages = await deleteCustomPage(selectedPageId, user, customPages);
      onPageDeleted(selectedPageId, nextCustomPages);
      setSelectedPageId('home');
      setConfirmDeletePage(false);
      setFeedback({
        type: 'success',
        text: 'Página personalizada eliminada correctamente.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo eliminar la página.',
      });
    } finally {
      setDeletingPage(false);
    }
  };

  const handleResetDefaults = () => {
    const def = isCorePageId(selectedPageId)
      ? DEFAULT_PAGES[selectedPageId]
      : createDefaultCustomPage(selectedPageId);
    setDraft(clonePageConfig(def));
    setFeedback({
      type: 'success',
      text: 'Valores predeterminados cargados en el borrador. Guarda para aplicar.',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;

    setSaving(true);
    setFeedback(null);
    try {
      const result = await savePageConfig(draft, user, customPages);
      onPageSaved(result.page, result.customPages);
      setFeedback({
        type: 'success',
        text: `Cambios publicados correctamente en ${result.page.slug}.`,
      });
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : 'Error al guardar cambios.';
      setFeedback({
        type: 'error',
        text: rawMsg.includes('permission')
          ? 'Permisos insuficientes para guardar en Firestore.'
          : 'No se pudieron guardar los cambios. Intenta de nuevo.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetSingleCounter = async (counterId: string) => {
    setResettingCounterId(counterId);
    setFeedback(null);
    try {
      await resetClickCounter(counterId);
      await loadClickCounters();
      setFeedback({ type: 'success', text: 'Contador reiniciado a 0 correctamente.' });
    } catch {
      setFeedback({ type: 'error', text: 'No se pudo reiniciar el contador.' });
    } finally {
      setResettingCounterId(null);
    }
  };

  const handleResetMultipleCounters = async (counterIds: string[], scopeLabel: string) => {
    if (counterIds.length === 0) return;
    setResettingCounterId('BATCH');
    setFeedback(null);
    try {
      await resetClickCountersBatch(counterIds);
      await loadClickCounters();
      setFeedback({
        type: 'success',
        text: `Contadores reiniciados a 0 en ${scopeLabel}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'No se pudieron reiniciar los contadores.' });
    } finally {
      setResettingCounterId(null);
    }
  };

  const previewSlugSegment = slugifyPageSegment(newPageSlugInput || newPageName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-editor-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-6xl bg-neutral-950 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-neutral-800 bg-neutral-950 shrink-0">
          <div className="min-w-0">
            <h2
              id="admin-editor-title"
              className="font-display-editorial text-2xl text-white tracking-wide truncate"
            >
              Panel de Administración
            </h2>
            <p className="text-xs text-neutral-400 truncate">
              Edita portadas, añade páginas vinculadas a la galería y revisa contadores de clics
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user && isAdmin ? (
              <div className="hidden sm:flex items-center rounded-lg border border-neutral-800 bg-neutral-900/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === 'editor'
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Editor de Páginas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('analytics');
                    void loadClickCounters();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === 'analytics'
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Contadores</span>
                  <span
                    className={`tabular-nums px-1.5 py-0.2 rounded text-[11px] ${
                      activeTab === 'analytics'
                        ? 'bg-neutral-950/20 text-neutral-950'
                        : 'bg-neutral-950 text-amber-300'
                    }`}
                  >
                    {totalSiteClicks}
                  </span>
                </button>
              </div>
            ) : null}

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-800 text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Cerrar sesión</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de administración"
              className="w-10 h-10 rounded-lg border border-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-900 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate or Full Workspace */}
        {!authReady || checkingRole ? (
          <div className="p-12 text-center text-sm text-neutral-400">
            Verificando sesión de administrador...
          </div>
        ) : !user ? (
          <div className="p-8 sm:p-14 flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6">
            <div className="w-12 h-12 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-amber-400" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-white">Acceso de Administrador</h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Inicia sesión con la cuenta de administrador autorizada para gestionar las páginas,
                la galería interactiva y ver o reiniciar los contadores de clics.
              </p>
            </div>
            {feedback?.type === 'error' ? (
              <div className="w-full p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                {feedback.text}
              </div>
            ) : null}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={authLoading}
              className="w-full px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {authLoading ? 'Conectando...' : 'Iniciar sesión con Google'}
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="p-8 sm:p-14 flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-5">
            <h3 className="text-lg font-semibold text-white">Acceso restringido</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Has iniciado sesión como{' '}
              <span className="text-neutral-200 font-medium">{user.email}</span>. Solo la cuenta
              de administrador autorizada puede acceder a este panel.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-5 py-2.5 rounded-lg border border-neutral-700 text-sm text-neutral-200 hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              Cambiar de cuenta
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Mobile Workspace Mode Switcher */}
            <div className="sm:hidden px-5 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'editor'
                    ? 'bg-amber-500 text-neutral-950'
                    : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Editor</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('analytics');
                  void loadClickCounters();
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'analytics'
                    ? 'bg-amber-500 text-neutral-950'
                    : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Contadores ({totalSiteClicks})</span>
              </button>
            </div>

            {/* Feedback Toast Banner */}
            {feedback ? (
              <div
                className={`px-5 sm:px-7 py-2.5 text-xs font-medium border-b shrink-0 ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-800/70 text-emerald-200'
                    : 'bg-red-950/60 border-red-800/70 text-red-200'
                }`}
              >
                {feedback.text}
              </div>
            ) : null}

            {activeTab === 'analytics' ? (
              <AdminClickAnalyticsPanel
                pages={pages}
                customPages={customPages}
                counters={clickCounters}
                loading={loadingCounters}
                resettingId={resettingCounterId}
                onRefresh={() => void loadClickCounters()}
                onResetSingle={handleResetSingleCounter}
                onResetMultiple={handleResetMultipleCounters}
                onSelectPageToEdit={(pageId) => {
                  setSelectedPageId(pageId);
                  setActiveTab('editor');
                }}
              />
            ) : (
              <>
                {/* Page Selector Strip + New Page Creator */}
                <div className="px-5 sm:px-7 py-3 border-b border-neutral-800 bg-neutral-900/50 space-y-3 shrink-0">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                      {allAvailablePages.map((entry) => {
                        const active = entry.pageId === selectedPageId;
                        return (
                          <button
                            key={entry.pageId}
                            type="button"
                            onClick={() => setSelectedPageId(entry.pageId)}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-neutral-950'
                                : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
                            }`}
                          >
                            {entry.label}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => setShowNewPageForm((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-dashed border-amber-500/60 text-amber-300 hover:bg-amber-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>Nueva página</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono text-neutral-400 bg-neutral-950 border border-neutral-800 px-3 py-1.5 rounded-lg truncate max-w-[200px]">
                        {currentSlug}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs text-neutral-200 hover:border-neutral-600 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar URL</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(currentSlug);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs text-neutral-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline New Custom Page Creator */}
                  {showNewPageForm ? (
                    <div className="p-4 rounded-xl border border-amber-500/35 bg-neutral-950 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                          Nombre de la nueva página
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.navLabel}
                          value={newPageName}
                          onChange={(e) => setNewPageName(e.target.value)}
                          placeholder="Ej. Sofía Spa o Masaje VIP"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                          Ruta personalizada (opcional)
                        </label>
                        <div className="flex items-center rounded-lg bg-neutral-900 border border-neutral-800 focus-within:border-amber-400 overflow-hidden">
                          <span className="px-2.5 text-[11px] font-mono text-neutral-500 shrink-0">
                            /puebla/
                          </span>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.slugSegmentMaxLength}
                            value={newPageSlugInput}
                            onChange={(e) => setNewPageSlugInput(e.target.value)}
                            placeholder={previewSlugSegment || 'nueva-pagina'}
                            className="w-full py-2 pr-2.5 bg-transparent text-xs font-mono text-amber-200 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newPageShowInNav}
                            onChange={(e) => setNewPageShowInNav(e.target.checked)}
                            className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                          />
                          <span>En menú superior</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowNewPageForm(false)}
                            className="px-3 py-2 rounded-lg border border-neutral-800 text-xs text-neutral-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCreateCustomPage()}
                            disabled={creatingPage}
                            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {creatingPage ? 'Creando...' : 'Crear página'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Main Two-Column Editor + Live Preview */}
                <form
                  onSubmit={handleSubmit}
                  className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-neutral-800"
                >
                  {/* Left 7 Cols: Editable Form Controls */}
                  <div className="lg:col-span-7 p-5 sm:p-7 space-y-8">
                    {/* 1. Cover Image Section */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          01. Fotografía de Portada
                        </h3>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-amber-400 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-400" />
                          <span>{uploading ? 'Subiendo...' : 'Subir foto'}</span>
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="heroImageInput"
                          className="block text-xs font-medium text-neutral-300 mb-1.5"
                        >
                          URL o ruta de la imagen de portada
                        </label>
                        <input
                          id="heroImageInput"
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.heroImage}
                          value={draft.heroImage}
                          onChange={(e) => setDraft({ ...draft, heroImage: e.target.value })}
                          placeholder="https://... o /uploads/mi-portada.jpg"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      {/* Curated Cover Presets */}
                      <div className="space-y-2">
                        <span className="block text-xs text-neutral-400">
                          O elige una portada editorial prediseñada:
                        </span>
                        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                          {COVER_PRESETS.map((preset) => {
                            const selected = draft.heroImage === preset.url;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setDraft({ ...draft, heroImage: preset.url })}
                                className={`group relative aspect-[16/10] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                                  selected
                                    ? 'border-amber-400 ring-2 ring-amber-400/30'
                                    : 'border-neutral-800 hover:border-neutral-600'
                                }`}
                                title={preset.label}
                              >
                                <img
                                  src={preset.url}
                                  alt={preset.label}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[10px] text-neutral-200 px-1.5 py-0.5 truncate">
                                  {preset.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 2. Texts & Editorial Copy */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">02. Textos y Etiquetas</h3>
                        {!isSelectedCore ? (
                          <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={draft.showInNav}
                              onChange={(e) =>
                                setDraft({ ...draft, showInNav: e.target.checked })
                              }
                              className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                            />
                            <span>Mostrar en menú superior</span>
                          </label>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Título del encabezado (ej. PUEBLA)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.brandHeader}
                            value={draft.brandHeader}
                            onChange={(e) => setDraft({ ...draft, brandHeader: e.target.value })}
                            placeholder="PUEBLA"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Etiqueta de navegación / nombre corto
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.navLabel}
                            value={draft.navLabel}
                            onChange={(e) => setDraft({ ...draft, navLabel: e.target.value })}
                            placeholder="Landing 1"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-amber-200 focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                          Título de pestaña del navegador (SEO)
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.seoTitle}
                          value={draft.seoTitle}
                          onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                          Etiqueta superior (kicker editorial)
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.issueTag}
                          value={draft.issueTag}
                          onChange={(e) => setDraft({ ...draft, issueTag: e.target.value })}
                          placeholder="Edición Especial · Acceso Directo"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                          Título principal de portada
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.title}
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Acento caligráfico (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.brandTag}
                            value={draft.brandTag}
                            onChange={(e) => setDraft({ ...draft, brandTag: e.target.value })}
                            placeholder="+ exclusivo"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-amber-300 focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Subtítulo corto (opcional)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.loungeTag}
                            value={draft.loungeTag}
                            onChange={(e) => setDraft({ ...draft, loungeTag: e.target.value })}
                            placeholder="· Official Page"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-neutral-300">
                            Descripción / texto de presentación
                          </label>
                          <span className="text-[11px] text-neutral-500 tabular-nums">
                            {draft.subtitle.length}/{PAGE_FIELD_LIMITS.subtitle}
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          maxLength={PAGE_FIELD_LIMITS.subtitle}
                          value={draft.subtitle}
                          onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white leading-relaxed focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 3. Primary Call to Action */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          03. Botón de Acción Principal (WhatsApp / Enlace Directo)
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('analytics');
                            void loadClickCounters();
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-neutral-800 bg-neutral-900 text-[11px] text-emerald-300 hover:border-emerald-500/60 transition-colors cursor-pointer tabular-nums"
                        >
                          <BarChart3 className="w-3 h-3" />
                          <span>{getCountForButton('primary_cta')} clics</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {CTA_STYLE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setDraft({ ...draft, ctaStyle: opt.value })}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              draft.ctaStyle === opt.value
                                ? 'border-amber-400 bg-neutral-900 text-white'
                                : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Texto principal del botón
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.primaryBtnText}
                            value={draft.primaryBtnText}
                            onChange={(e) =>
                              setDraft({ ...draft, primaryBtnText: e.target.value })
                            }
                            placeholder="WhatsApp"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Subtexto del botón
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.primaryBtnSub}
                            value={draft.primaryBtnSub}
                            onChange={(e) =>
                              setDraft({ ...draft, primaryBtnSub: e.target.value })
                            }
                            placeholder="Platiquemos por WhatsApp"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                          Enlace directo (wa.link, wa.me, t.me o URL externa)
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.primaryBtnUrl}
                          value={draft.primaryBtnUrl}
                          onChange={(e) => setDraft({ ...draft, primaryBtnUrl: e.target.value })}
                          placeholder="https://wa.me/522220000000"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-emerald-500/40 text-sm font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 4. Footer & Social Links */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="text-sm font-semibold text-white">
                          04. Pie de Página y Enlaces Oficiales
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.showSocialBar}
                            onChange={(e) =>
                              setDraft({ ...draft, showSocialBar: e.target.checked })
                            }
                            className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                          />
                          <span>Mostrar barra de redes</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Enlace secundario en pie (texto)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.secondaryLinkText}
                            value={draft.secondaryLinkText}
                            onChange={(e) =>
                              setDraft({ ...draft, secondaryLinkText: e.target.value })
                            }
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                            Enlace secundario en pie (URL o ruta)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.secondaryLinkUrl}
                            value={draft.secondaryLinkUrl}
                            onChange={(e) =>
                              setDraft({ ...draft, secondaryLinkUrl: e.target.value })
                            }
                            placeholder="/ o https://..."
                            className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm font-mono text-white focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                          Nota de pie de página
                        </label>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.footerNote}
                          value={draft.footerNote}
                          onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      {draft.showSocialBar ? (
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-neutral-400">
                              Redes y accesos ({draft.socialLinks.length}/
                              {PAGE_FIELD_LIMITS.socialMaxItems})
                            </span>
                            <button
                              type="button"
                              onClick={handleAddSocialLink}
                              disabled={
                                draft.socialLinks.length >= PAGE_FIELD_LIMITS.socialMaxItems
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-900 text-xs text-neutral-200 hover:border-amber-400 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Agregar enlace</span>
                            </button>
                          </div>

                          <div className="space-y-2.5">
                            {draft.socialLinks.map((item, idx) => {
                              const slotClicks = getCountForButton(
                                `social_${idx}` as TrackedButtonKey,
                              );
                              return (
                                <div
                                  key={idx}
                                  className="p-3 rounded-xl bg-neutral-900/70 border border-neutral-800 space-y-2"
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                    <select
                                      value={item.platform}
                                      onChange={(e) =>
                                        handleSocialChange(idx, 'platform', e.target.value)
                                      }
                                      className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-amber-400"
                                    >
                                      {PLATFORM_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      maxLength={PAGE_FIELD_LIMITS.socialName}
                                      value={item.name}
                                      onChange={(e) =>
                                        handleSocialChange(idx, 'name', e.target.value)
                                      }
                                      placeholder="Nombre"
                                      className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-amber-400"
                                    />
                                    <input
                                      type="text"
                                      maxLength={PAGE_FIELD_LIMITS.socialLabel}
                                      value={item.label}
                                      onChange={(e) =>
                                        handleSocialChange(idx, 'label', e.target.value)
                                      }
                                      placeholder="Etiqueta corta"
                                      className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 focus:outline-none focus:border-amber-400"
                                    />
                                    <div className="sm:col-span-4 flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        maxLength={PAGE_FIELD_LIMITS.socialUrl}
                                        value={item.url}
                                        onChange={(e) =>
                                          handleSocialChange(idx, 'url', e.target.value)
                                        }
                                        placeholder="https://..."
                                        className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-200 focus:outline-none focus:border-amber-400"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveSocialLink(idx)}
                                        aria-label="Eliminar enlace"
                                        className="p-2 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-neutral-950 transition-colors cursor-pointer shrink-0"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-neutral-500 px-0.5">
                                    <span>Botón #{idx + 1}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveTab('analytics');
                                        void loadClickCounters();
                                      }}
                                      className="inline-flex items-center gap-1 text-amber-300/90 hover:text-amber-300 cursor-pointer tabular-nums"
                                    >
                                      <BarChart3 className="w-3 h-3" />
                                      <span>{slotClicks} clics</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 5. Optional Editable Photo Gallery (with Page Linking) */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="text-sm font-semibold text-white">
                          05. Galería de Fotos y Enlaces por Imagen
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.showGallery}
                            onChange={(e) =>
                              setDraft({ ...draft, showGallery: e.target.checked })
                            }
                            className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                          />
                          <span>Activar galería en esta página</span>
                        </label>
                      </div>

                      {draft.showGallery ? (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                              Título de la galería
                            </label>
                            <input
                              type="text"
                              maxLength={PAGE_FIELD_LIMITS.galleryTitle}
                              value={draft.galleryTitle}
                              onChange={(e) =>
                                setDraft({ ...draft, galleryTitle: e.target.value })
                              }
                              placeholder="Galería de fotos"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-neutral-400 tabular-nums">
                              Fotografías ({draft.galleryImages.length}/
                              {PAGE_FIELD_LIMITS.galleryMaxItems})
                            </span>

                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                ref={galleryInputRef}
                                type="file"
                                multiple
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleGalleryUpload}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => galleryInputRef.current?.click()}
                                disabled={
                                  uploadingGallery ||
                                  draft.galleryImages.length >= PAGE_FIELD_LIMITS.galleryMaxItems
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-amber-400 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                              >
                                <Upload className="w-3.5 h-3.5 text-amber-400" />
                                <span>
                                  {uploadingGallery ? 'Subiendo...' : 'Subir foto(s)'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAddGalleryPhotoByUrl('')}
                                disabled={
                                  draft.galleryImages.length >= PAGE_FIELD_LIMITS.galleryMaxItems
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-900 text-xs text-neutral-200 hover:border-amber-400 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Agregar URL</span>
                              </button>
                            </div>
                          </div>

                          {draft.galleryImages.length === 0 ? (
                            <div className="p-5 rounded-xl border border-dashed border-neutral-800 bg-neutral-900/30 text-center space-y-2">
                              <p className="text-xs text-neutral-400">
                                Aún no hay fotos en la galería de esta página. Sube fotos desde tu
                                dispositivo y opcionalmente vincula cada imagen a una página del
                                sitio o crea una página nueva para ella.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {draft.galleryImages.map((photo, idx) => {
                                const currentLink = photo.linkUrl?.trim() || '';
                                const matchesKnownPage = allAvailablePages.some(
                                  (p) => p.slug === currentLink,
                                );
                                const isCustomExternalUrl =
                                  currentLink.length > 0 && !matchesKnownPage;
                                const selectValue = !currentLink
                                  ? ''
                                  : matchesKnownPage
                                    ? currentLink
                                    : '__custom_url__';

                                const linkedPageId =
                                  currentLink.startsWith('/') && matchesKnownPage
                                    ? resolvePageIdFromPath(currentLink)
                                    : null;

                                return (
                                  <div
                                    key={idx}
                                    className="flex items-start gap-3 p-3.5 rounded-xl bg-neutral-900/70 border border-neutral-800"
                                  >
                                    <div className="w-16 h-20 rounded-lg overflow-hidden bg-neutral-950 border border-neutral-800 shrink-0 flex items-center justify-center">
                                      {photo.url ? (
                                        <img
                                          src={photo.url}
                                          alt={photo.caption || `Foto ${idx + 1}`}
                                          referrerPolicy="no-referrer"
                                          className="w-full h-full object-cover object-top"
                                        />
                                      ) : (
                                        <ImageIcon className="w-5 h-5 text-neutral-700" />
                                      )}
                                    </div>

                                    <div className="flex-1 min-w-0 space-y-2">
                                      <input
                                        type="text"
                                        maxLength={PAGE_FIELD_LIMITS.galleryUrl}
                                        value={photo.url}
                                        onChange={(e) =>
                                          handleGalleryPhotoChange(idx, 'url', e.target.value)
                                        }
                                        placeholder="URL de la foto (/uploads/... o https://...)"
                                        className="w-full px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-mono text-neutral-200 focus:outline-none focus:border-amber-400"
                                      />
                                      <input
                                        type="text"
                                        maxLength={PAGE_FIELD_LIMITS.galleryCaption}
                                        value={photo.caption}
                                        onChange={(e) =>
                                          handleGalleryPhotoChange(idx, 'caption', e.target.value)
                                        }
                                        placeholder="Título o pie de foto (opcional)"
                                        className="w-full px-2.5 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-amber-400"
                                      />

                                      {/* Click Destination Selector */}
                                      <div className="pt-1 space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <div className="flex-1 min-w-[180px] flex items-center gap-1.5 rounded-lg bg-neutral-950 border border-neutral-800 px-2.5">
                                            <Link2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                            <select
                                              value={selectValue}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                if (val === '__custom_url__') {
                                                  handleGalleryPhotoChange(
                                                    idx,
                                                    'linkUrl',
                                                    'https://',
                                                  );
                                                } else {
                                                  handleGalleryPhotoChange(idx, 'linkUrl', val);
                                                }
                                              }}
                                              className="w-full py-2 bg-transparent text-xs text-amber-200 focus:outline-none"
                                            >
                                              <option value="" className="bg-neutral-950 text-neutral-300">
                                                Al hacer clic: solo ampliar imagen
                                              </option>
                                              <optgroup
                                                label="Páginas del sitio"
                                                className="bg-neutral-950 text-neutral-400"
                                              >
                                                {allAvailablePages
                                                  .filter((p) => p.pageId !== selectedPageId)
                                                  .map((p) => (
                                                    <option
                                                      key={p.pageId}
                                                      value={p.slug}
                                                      className="bg-neutral-950 text-white"
                                                    >
                                                      Ir a: {p.label} ({p.slug})
                                                    </option>
                                                  ))}
                                              </optgroup>
                                              <option
                                                value="__custom_url__"
                                                className="bg-neutral-950 text-amber-300"
                                              >
                                                Enlace externo personalizado (URL)
                                              </option>
                                            </select>
                                          </div>

                                          {linkedPageId ? (
                                            <button
                                              type="button"
                                              onClick={() => setSelectedPageId(linkedPageId)}
                                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap"
                                            >
                                              <span>Editar destino</span>
                                              <ArrowUpRight className="w-3 h-3" />
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void handleCreateAndLinkPageFromPhoto(idx)
                                              }
                                              disabled={creatingPhotoPageIdx !== null}
                                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-neutral-700 bg-neutral-950 text-[11px] font-semibold text-neutral-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                                            >
                                              <FilePlus2 className="w-3 h-3 text-amber-400" />
                                              <span>
                                                {creatingPhotoPageIdx === idx
                                                  ? 'Creando...'
                                                  : 'Crear página nueva'}
                                              </span>
                                            </button>
                                          )}
                                        </div>

                                        {isCustomExternalUrl ? (
                                          <input
                                            type="text"
                                            maxLength={PAGE_FIELD_LIMITS.galleryLinkUrl}
                                            value={photo.linkUrl}
                                            onChange={(e) =>
                                              handleGalleryPhotoChange(
                                                idx,
                                                'linkUrl',
                                                e.target.value,
                                              )
                                            }
                                            placeholder="https://... o /puebla/mi-pagina"
                                            className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-amber-500/40 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
                                          />
                                        ) : null}
                                      </div>
                                    </div>

                                    <div className="flex flex-col items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleMoveGalleryPhoto(idx, -1)}
                                        disabled={idx === 0}
                                        aria-label="Subir foto"
                                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-950 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveGalleryPhoto(idx, 1)}
                                        disabled={idx === draft.galleryImages.length - 1}
                                        aria-label="Bajar foto"
                                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-950 disabled:opacity-30 cursor-pointer"
                                      >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveGalleryPhoto(idx)}
                                        aria-label="Eliminar foto"
                                        className="p-1.5 rounded-md text-neutral-500 hover:text-red-400 hover:bg-neutral-950 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-500">
                          La galería está oculta en esta página. Actívala para mostrar fotos
                          debajo de la portada y, si lo deseas, enlazar cada imagen a su propia
                          página personalizable.
                        </p>
                      )}
                    </div>

                    {/* Delete Custom Page Danger Zone (Custom pages only) */}
                    {!isSelectedCore ? (
                      <>
                        <hr className="border-neutral-800/80" />
                        <div className="p-4 rounded-xl border border-red-900/50 bg-red-950/20 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-red-200">
                              Eliminar esta página personalizada
                            </div>
                            <div className="text-[11px] text-neutral-400">
                              Quita {currentSlug} del sitio y del directorio.
                            </div>
                          </div>
                          {confirmDeletePage ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleDeleteCurrentCustomPage()}
                                disabled={deletingPage}
                                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                              >
                                {deletingPage ? 'Eliminando...' : 'Confirmar eliminación'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePage(false)}
                                className="px-3 py-1.5 rounded-lg bg-neutral-800 text-xs text-neutral-200 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePage(true)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-800/70 text-xs font-semibold text-red-300 hover:bg-red-950/60 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar página</span>
                            </button>
                          )}
                        </div>
                      </>
                    ) : null}
                  </div>

                  {/* Right 5 Cols: Live Preview & Publish Controls */}
                  <div className="lg:col-span-5 p-5 sm:p-7 bg-neutral-900/35 flex flex-col justify-between gap-6">
                    <div className="space-y-4 lg:sticky lg:top-6">
                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        <span className="font-semibold text-neutral-200">Vista previa en vivo</span>
                        <span className="font-mono">{currentSlug}</span>
                      </div>

                      {/* Miniature Hero Preview */}
                      <div className="relative rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 aspect-[16/11] flex items-end">
                        {draft.heroImage ? (
                          <img
                            src={draft.heroImage}
                            alt="Vista previa de portada"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-neutral-900">
                            <ImageIcon className="w-8 h-8 text-neutral-700" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/55 to-neutral-950/20" />
                        <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/45 to-transparent" />

                        <div className="relative z-10 p-5 space-y-2.5 w-full">
                          {draft.issueTag ? (
                            <div className="flex items-center gap-2 text-[10px] text-amber-300 font-medium">
                              <span className="w-4 h-px bg-amber-400" />
                              <span className="truncate">{draft.issueTag}</span>
                            </div>
                          ) : null}

                          <div>
                            <div className="font-display-editorial text-2xl sm:text-3xl font-bold text-white leading-none">
                              {draft.title || 'Sin título'}
                            </div>
                            {(draft.brandTag || draft.loungeTag) ? (
                              <div className="flex items-baseline gap-2 mt-1">
                                {draft.brandTag ? (
                                  <span className="font-script-editorial text-xl text-amber-400 font-bold">
                                    {draft.brandTag}
                                  </span>
                                ) : null}
                                {draft.loungeTag ? (
                                  <span className="text-[11px] text-neutral-300 truncate">
                                    {draft.loungeTag}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>

                          {draft.subtitle ? (
                            <p className="text-[11px] text-neutral-300 line-clamp-2 max-w-sm leading-relaxed">
                              {draft.subtitle}
                            </p>
                          ) : null}

                          {draft.primaryBtnText ? (
                            <div className="pt-1">
                              <div
                                className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-bold ${getPreviewCtaClass(
                                  draft.ctaStyle,
                                )}`}
                              >
                                {draft.ctaStyle === 'whatsapp' ? (
                                  <MessageCircle className="w-3.5 h-3.5" />
                                ) : draft.ctaStyle === 'telegram' ? (
                                  <Send className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                )}
                                <div className="text-left leading-tight">
                                  <div>{draft.primaryBtnText}</div>
                                  {draft.primaryBtnSub ? (
                                    <div className="text-[9px] font-medium opacity-90">
                                      {draft.primaryBtnSub}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Gallery Status Preview */}
                      {draft.showGallery ? (
                        <div className="p-3.5 rounded-xl border border-neutral-800/80 bg-neutral-950 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-neutral-200 truncate">
                              {draft.galleryTitle || 'Galería de fotos'}
                            </span>
                            <span className="text-[11px] text-amber-300 tabular-nums shrink-0">
                              {draft.galleryImages.filter((p) => p.url.trim()).length} fotos
                            </span>
                          </div>
                          {draft.galleryImages.filter((p) => p.url.trim()).length > 0 ? (
                            <div className="grid grid-cols-4 gap-1.5">
                              {draft.galleryImages
                                .filter((p) => p.url.trim())
                                .slice(0, 4)
                                .map((photo, idx) => (
                                  <div
                                    key={idx}
                                    className="relative aspect-[4/5] rounded-md overflow-hidden bg-neutral-900 border border-neutral-800"
                                  >
                                    <img
                                      src={photo.url}
                                      alt={photo.caption || `Vista previa ${idx + 1}`}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover object-top"
                                    />
                                    {photo.linkUrl?.trim() ? (
                                      <span className="absolute top-1 right-1 w-4 h-4 rounded bg-amber-500 text-neutral-950 flex items-center justify-center">
                                        <ArrowUpRight className="w-2.5 h-2.5" />
                                      </span>
                                    ) : null}
                                  </div>
                                ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-neutral-500">
                              Agrega fotos en la sección 05 para mostrarlas aquí.
                            </p>
                          )}
                        </div>
                      ) : null}

                      {/* Quick Summary of all active routes */}
                      <div className="p-4 rounded-xl border border-neutral-800/80 bg-neutral-950 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-neutral-200">
                            Rutas activas ({allAvailablePages.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowNewPageForm(true)}
                            className="text-[11px] text-amber-300 hover:text-amber-200 font-medium cursor-pointer"
                          >
                            + Añadir
                          </button>
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {allAvailablePages.map((entry) => (
                            <div
                              key={entry.pageId}
                              className="flex items-center justify-between text-xs gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedPageId(entry.pageId)}
                                className={`text-left truncate cursor-pointer transition-colors ${
                                  entry.pageId === selectedPageId
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-neutral-400 hover:text-neutral-200'
                                }`}
                              >
                                {entry.label}
                              </button>
                              <span className="font-mono text-[11px] text-neutral-500 shrink-0">
                                {entry.slug}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          type="button"
                          onClick={handleResetDefaults}
                          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neutral-800 text-xs font-semibold text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restablecer</span>
                        </button>

                        <button
                          type="submit"
                          disabled={saving || uploading || uploadingGallery}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-4 h-4" />
                          <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
