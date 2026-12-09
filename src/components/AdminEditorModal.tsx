import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Link2,
  LogOut,
  MessageCircle,
  Phone,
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
  buildFolderHomePageId,
  buildFolderHomeSlug,
  COVER_PRESETS,
  createDefaultCustomPage,
  createDefaultFolderHomePage,
  DEFAULT_PAGES,
  formatPhoneHref,
  getFolderSlugFromPageId,
  getSlugForPageId,
  isCorePageId,
  isFolderHomePageId,
  PAGE_DIRECTORY,
  resolvePageIdFromPath,
  slugifyPageSegment,
} from '../data/defaultPages';
import {
  buildSiteBackupPayload,
  checkIsAdmin,
  createCustomPage,
  createFolder,
  deleteCustomPage,
  deleteFolder,
  fetchAllSiteDataForAdmin,
  restoreSiteBackup,
  savePageConfig,
  updateFolder,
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
  FolderConfig,
  GalleryPhotoItem,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  PageSlug,
  SocialLinkItem,
  TrackedButtonKey,
} from '../types/pages';
import { AdminClickAnalyticsPanel } from './AdminClickAnalyticsPanel';
import { AdminFoldersPanel } from './AdminFoldersPanel';

interface AdminEditorModalProps {
  isOpen: boolean;
  initialPageId: PageId;
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  user: User | null;
  authReady: boolean;
  onClose: () => void;
  onPageSaved: (
    updated: PageConfig,
    nextFolders?: FolderConfig[],
    nextCustomPages?: CustomPageSummary[],
  ) => void;
  onPagesUpdatedBulk: (
    updatedPagesMap: Record<PageId, PageConfig>,
    removedPageIds: PageId[],
    nextFolders: FolderConfig[],
    nextCustomPages: CustomPageSummary[],
  ) => void;
  onPageDeleted: (deletedPageId: PageId, nextCustomPages: CustomPageSummary[]) => void;
  onAllSiteDataLoaded: (
    loadedPages: Record<PageId, PageConfig>,
    loadedFolders: FolderConfig[],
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
  folders,
  customPages,
  user,
  authReady,
  onClose,
  onPageSaved,
  onPagesUpdatedBulk,
  onPageDeleted,
  onAllSiteDataLoaded,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'editor' | 'folders' | 'analytics'>('editor');
  const [selectedPageId, setSelectedPageId] = useState<PageId>(initialPageId);
  const [folderFilter, setFolderFilter] = useState<string>('all');

  const getPageOrFallback = (pageId: PageId): PageConfig => {
    if (pages[pageId]) return pages[pageId];
    if (isCorePageId(pageId)) return DEFAULT_PAGES[pageId];
    if (isFolderHomePageId(pageId)) {
      const fSlug = pageId.slice(4);
      const folderObj = folders.find((f) => f.folderSlug === fSlug);
      return createDefaultFolderHomePage(fSlug, folderObj?.name || fSlug);
    }
    return createDefaultCustomPage(pageId);
  };

  const [draft, setDraft] = useState<PageConfig>(() =>
    clonePageConfig(getPageOrFallback(initialPageId)),
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [checkingRole, setCheckingRole] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [folderBusy, setFolderBusy] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadingGallery, setUploadingGallery] = useState<boolean>(false);
  const [restoringBackup, setRestoringBackup] = useState<boolean>(false);
  const [cloudPagesCount, setCloudPagesCount] = useState<number | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Dynamic new page creator UI state
  const [showNewPageForm, setShowNewPageForm] = useState<boolean>(false);
  const [newPageFolderSlug, setNewPageFolderSlug] = useState<string>(
    folders[0]?.folderSlug || 'puebla',
  );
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
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPageId(initialPageId);
    setDraft(clonePageConfig(getPageOrFallback(initialPageId)));
    setFeedback(null);
    setShowNewPageForm(false);
    setConfirmDeletePage(false);
    const currentFolder = getFolderSlugFromPageId(initialPageId);
    setNewPageFolderSlug(currentFolder || folders[0]?.folderSlug || 'puebla');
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
          const {
            pages: loadedPages,
            folders: loadedFolders,
            customPages: loadedCustom,
            cloudPagesCount: savedCount,
          } = await fetchAllSiteDataForAdmin(initialPageId);
          if (active) {
            setCloudPagesCount(savedCount);
            onAllSiteDataLoaded(loadedPages, loadedFolders, loadedCustom);
          }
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
    const entries: {
      pageId: PageId;
      slug: PageSlug;
      label: string;
      folderSlug: string | null;
      isCore: boolean;
      isFolderHome: boolean;
    }[] = [];

    // 1. Root presentation page
    entries.push({
      pageId: 'home',
      slug: '/',
      label: pages.home?.navLabel?.trim() || 'Holistic Spa',
      folderSlug: null,
      isCore: true,
      isFolderHome: false,
    });

    // 2. For each folder: its presentation homepage (/folder), then core landings (for puebla), then custom sub-pages
    for (const folder of folders) {
      const homeId = buildFolderHomePageId(folder.folderSlug);
      const homeSlug = buildFolderHomeSlug(folder.folderSlug);
      entries.push({
        pageId: homeId,
        slug: homeSlug,
        label: pages[homeId]?.navLabel?.trim() || folder.name,
        folderSlug: folder.folderSlug,
        isCore: isCorePageId(homeId),
        isFolderHome: true,
      });

      const coreChildren = PAGE_DIRECTORY.filter(
        (entry) => entry.folderSlug === folder.folderSlug && !entry.isFolderHome,
      );
      for (const coreChild of coreChildren) {
        entries.push({
          pageId: coreChild.pageId,
          slug: coreChild.slug,
          label: pages[coreChild.pageId]?.navLabel?.trim() || coreChild.shortLabel,
          folderSlug: folder.folderSlug,
          isCore: true,
          isFolderHome: false,
        });
      }

      const customChildren = customPages.filter((p) => p.folderSlug === folder.folderSlug);
      for (const child of customChildren) {
        entries.push({
          pageId: child.pageId,
          slug: child.slug,
          label: pages[child.pageId]?.navLabel?.trim() || child.navLabel || child.slug,
          folderSlug: folder.folderSlug,
          isCore: false,
          isFolderHome: false,
        });
      }
    }

    return entries;
  }, [pages, folders, customPages]);

  const filteredPages = useMemo(() => {
    if (folderFilter === 'all') return allAvailablePages;
    if (folderFilter === '__root__') {
      return allAvailablePages.filter((p) => p.pageId === 'home');
    }
    return allAvailablePages.filter((p) => p.folderSlug === folderFilter);
  }, [allAvailablePages, folderFilter]);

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
  const isSelectedFolderHome = isFolderHomePageId(selectedPageId);
  const canDeleteSelectedPage = !isSelectedCore && !isSelectedFolderHome;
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

  // Folder CRUD handlers
  const handleCreateFolder = async (params: {
    name: string;
    slugInput?: string;
    showInNav: boolean;
  }) => {
    if (!user || !isAdmin) return;
    setFolderBusy(true);
    setFeedback(null);
    try {
      const res = await createFolder(params, user, folders, customPages);
      onPageSaved(res.homePage, res.folders, res.customPages);
      setFeedback({
        type: 'success',
        text: `Carpeta «${res.folder.name}» creada con portada en /${res.folder.folderSlug}.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo crear la carpeta.',
      });
    } finally {
      setFolderBusy(false);
    }
  };

  const handleUpdateFolder = async (
    oldFolderSlug: string,
    updates: { name: string; newFolderSlug?: string; showInNav: boolean },
  ) => {
    if (!user || !isAdmin) return;
    setFolderBusy(true);
    setFeedback(null);
    try {
      const res = await updateFolder(
        oldFolderSlug,
        updates,
        user,
        folders,
        customPages,
        pages,
      );
      onPagesUpdatedBulk(res.updatedPages, res.removedPageIds, res.folders, res.customPages);
      if (res.removedPageIds.includes(selectedPageId)) {
        setSelectedPageId(buildFolderHomePageId(res.folder.folderSlug));
      }
      setFeedback({
        type: 'success',
        text: `Carpeta «${res.folder.name}» (/${res.folder.folderSlug}) actualizada correctamente.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo actualizar la carpeta.',
      });
    } finally {
      setFolderBusy(false);
    }
  };

  const handleDeleteFolder = async (folderSlug: string) => {
    if (!user || !isAdmin) return;
    setFolderBusy(true);
    setFeedback(null);
    try {
      const res = await deleteFolder(folderSlug, user, folders, customPages);
      onPagesUpdatedBulk({}, res.removedPageIds, res.folders, res.customPages);
      if (res.removedPageIds.includes(selectedPageId)) {
        setSelectedPageId('home');
      }
      if (folderFilter === folderSlug) {
        setFolderFilter('all');
      }
      setFeedback({
        type: 'success',
        text: `Carpeta /${folderSlug} y sus páginas interiores eliminadas.`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo eliminar la carpeta.',
      });
    } finally {
      setFolderBusy(false);
    }
  };

  const handleCreateCustomPage = async () => {
    if (!user || !isAdmin) return;
    const trimmedName = newPageName.trim();
    if (!trimmedName) {
      setFeedback({ type: 'error', text: 'Escribe un nombre para la nueva página.' });
      return;
    }

    const targetFolder = newPageFolderSlug || folders[0]?.folderSlug || 'puebla';
    setCreatingPage(true);
    setFeedback(null);
    try {
      const folderObj = folders.find((f) => f.folderSlug === targetFolder);
      const result = await createCustomPage(
        {
          folderSlug: targetFolder,
          name: trimmedName,
          slugInput: newPageSlugInput.trim() || trimmedName,
          showInNav: newPageShowInNav,
          brandHeader: (folderObj?.name || 'HOLISTIC SPA').toUpperCase(),
        },
        user,
        folders,
        customPages,
      );
      onPageSaved(result.page, result.folders, result.customPages);
      setSelectedPageId(result.page.pageId);
      setFolderFilter(targetFolder);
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
      const currentFolder =
        getFolderSlugFromPageId(selectedPageId) || folders[0]?.folderSlug || 'puebla';
      const folderObj = folders.find((f) => f.folderSlug === currentFolder);
      const suggestedName = photo.caption.trim() || `Perfil ${customPages.length + 1}`;
      const created = await createCustomPage(
        {
          folderSlug: currentFolder,
          name: suggestedName,
          slugInput: suggestedName,
          heroImage: photo.url,
          showInNav: false,
          brandHeader: (folderObj?.name || draft.brandHeader || 'HOLISTIC SPA').toUpperCase(),
        },
        user,
        folders,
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

      const savedCurrent = await savePageConfig(
        nextDraft,
        user,
        created.folders,
        created.customPages,
      );
      onPageSaved(
        created.page,
        savedCurrent.folders || created.folders,
        savedCurrent.customPages || created.customPages,
      );
      onPageSaved(
        savedCurrent.page,
        savedCurrent.folders || created.folders,
        savedCurrent.customPages || created.customPages,
      );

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
    if (!user || !isAdmin || !canDeleteSelectedPage) return;
    setDeletingPage(true);
    setFeedback(null);
    try {
      const nextCustomPages = await deleteCustomPage(
        selectedPageId,
        user,
        folders,
        customPages,
      );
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

  const handleExportBackup = () => {
    try {
      const payload = buildSiteBackupPayload(pages, folders, customPages);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `holisticspa-respaldo-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setFeedback({
        type: 'success',
        text: 'Respaldo descargado en formato JSON con todas las carpetas y páginas.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'No se pudo generar el archivo de respaldo.' });
    }
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !isAdmin) return;
    setRestoringBackup(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const restored = await restoreSiteBackup(parsed, user);
      onAllSiteDataLoaded(restored.pages, restored.folders, restored.customPages);
      setCloudPagesCount(restored.restoredCount);
      setFeedback({
        type: 'success',
        text: `Respaldo restaurado en la nube (${restored.restoredCount} páginas y ${restored.folders.length} carpetas).`,
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'No se pudo restaurar el respaldo.',
      });
    } finally {
      setRestoringBackup(false);
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const handleResetDefaults = () => {
    const def = isCorePageId(selectedPageId)
      ? DEFAULT_PAGES[selectedPageId]
      : isFolderHomePageId(selectedPageId)
        ? createDefaultFolderHomePage(
            selectedPageId.slice(4),
            folders.find((f) => f.folderSlug === selectedPageId.slice(4))?.name ||
              selectedPageId.slice(4),
          )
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
      const result = await savePageConfig(draft, user, folders, customPages);
      onPageSaved(result.page, result.folders, result.customPages);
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
  const previewPhoneHref = formatPhoneHref(draft.phoneNumber);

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
              Gestiona carpetas, portadas, botones de contacto, llamadas, galerías y contadores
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
                  <span>Páginas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('folders')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === 'folders'
                      ? 'bg-amber-500 text-neutral-950'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>Carpetas</span>
                  <span
                    className={`tabular-nums px-1.5 py-0.2 rounded text-[11px] ${
                      activeTab === 'folders'
                        ? 'bg-neutral-950/20 text-neutral-950'
                        : 'bg-neutral-950 text-amber-300'
                    }`}
                  >
                    {folders.length}
                  </span>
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
                Inicia sesión con la cuenta de administrador autorizada para gestionar carpetas,
                páginas, botones de contacto, galerías y contadores de clics.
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
            <div className="sm:hidden px-4 py-2.5 border-b border-neutral-800 bg-neutral-950 flex items-center gap-1.5 shrink-0">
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
                <span>Páginas</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('folders')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  activeTab === 'folders'
                    ? 'bg-amber-500 text-neutral-950'
                    : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Carpetas ({folders.length})</span>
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
                <span>Clics ({totalSiteClicks})</span>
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

            {activeTab === 'folders' ? (
              <AdminFoldersPanel
                folders={folders}
                customPages={customPages}
                pages={pages}
                busy={folderBusy}
                onCreateFolder={handleCreateFolder}
                onUpdateFolder={handleUpdateFolder}
                onDeleteFolder={handleDeleteFolder}
                onEditFolderHome={(folderSlug) => {
                  setFolderFilter(folderSlug);
                  setSelectedPageId(buildFolderHomePageId(folderSlug));
                  setActiveTab('editor');
                }}
                onStartNewPageInFolder={(folderSlug) => {
                  setFolderFilter(folderSlug);
                  setNewPageFolderSlug(folderSlug);
                  setShowNewPageForm(true);
                  setActiveTab('editor');
                }}
                onOpenFolderUrl={(slug) => {
                  onNavigate(slug);
                  onClose();
                }}
              />
            ) : activeTab === 'analytics' ? (
              <AdminClickAnalyticsPanel
                pages={pages}
                folders={folders}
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
                {/* Folder Filter + Page Selector Strip + New Page Creator */}
                <div className="px-5 sm:px-7 py-3 border-b border-neutral-800 bg-neutral-900/50 space-y-2.5 shrink-0">
                  {/* Folder filter chips */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setFolderFilter('all')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          folderFilter === 'all'
                            ? 'bg-neutral-200 text-neutral-950'
                            : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
                        }`}
                      >
                        Todas ({allAvailablePages.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFolderFilter('__root__');
                          setSelectedPageId('home');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          folderFilter === '__root__'
                            ? 'bg-neutral-200 text-neutral-950 font-semibold'
                            : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
                        }`}
                      >
                        Inicio (/)
                      </button>
                      {folders.map((folder) => {
                        const activeFolder = folderFilter === folder.folderSlug;
                        return (
                          <button
                            key={folder.folderSlug}
                            type="button"
                            onClick={() => setFolderFilter(folder.folderSlug)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              activeFolder
                                ? 'bg-neutral-200 text-neutral-950 font-semibold'
                                : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
                            }`}
                          >
                            <Folder className="w-3 h-3" />
                            <span>{folder.name}</span>
                            <span className="opacity-70 font-mono">/{folder.folderSlug}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setActiveTab('folders')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-amber-300 border border-dashed border-amber-500/40 hover:bg-amber-500/10 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FolderPlus className="w-3 h-3" />
                        <span>Carpetas</span>
                      </button>
                    </div>
                  </div>

                  {/* Page tabs + URL Actions */}
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                      {filteredPages.map((entry) => {
                        const active = entry.pageId === selectedPageId;
                        return (
                          <button
                            key={entry.pageId}
                            type="button"
                            onClick={() => setSelectedPageId(entry.pageId)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-amber-500 text-neutral-950'
                                : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
                            }`}
                          >
                            {entry.isFolderHome ? (
                              <Folder className="w-3 h-3 opacity-80" />
                            ) : null}
                            <span>{entry.label}</span>
                            {entry.isFolderHome ? (
                              <span
                                className={`text-[10px] font-mono ${
                                  active ? 'text-neutral-950/75' : 'text-amber-300/80'
                                }`}
                              >
                                Portada
                              </span>
                            ) : null}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          if (!showNewPageForm && folderFilter !== 'all' && folderFilter !== '__root__') {
                            setNewPageFolderSlug(folderFilter);
                          }
                          setShowNewPageForm((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-dashed border-amber-500/60 text-amber-300 hover:bg-amber-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

                  {/* Inline New Custom Page Creator (Folder-aware) */}
                  {showNewPageForm ? (
                    <div className="p-4 rounded-xl border border-amber-500/35 bg-neutral-950 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                          Carpeta destino
                        </label>
                        <select
                          value={newPageFolderSlug}
                          onChange={(e) => setNewPageFolderSlug(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-amber-200 focus:outline-none focus:border-amber-400"
                        >
                          {folders.map((folder) => (
                            <option key={folder.folderSlug} value={folder.folderSlug}>
                              {folder.name} (/{folder.folderSlug})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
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
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                          Ruta personalizada (opcional)
                        </label>
                        <div className="flex items-center rounded-lg bg-neutral-900 border border-neutral-800 focus-within:border-amber-400 overflow-hidden">
                          <span className="px-2 text-[11px] font-mono text-neutral-500 shrink-0">
                            /{newPageFolderSlug}/
                          </span>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.slugSegmentMaxLength}
                            value={newPageSlugInput}
                            onChange={(e) => setNewPageSlugInput(e.target.value)}
                            placeholder={previewSlugSegment || 'nueva-pagina'}
                            className="w-full py-2 pr-2 bg-transparent text-xs font-mono text-amber-200 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-neutral-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newPageShowInNav}
                            onChange={(e) => setNewPageShowInNav(e.target.checked)}
                            className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                          />
                          <span>En menú</span>
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowNewPageForm(false)}
                            className="px-2.5 py-2 rounded-lg border border-neutral-800 text-xs text-neutral-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCreateCustomPage()}
                            disabled={creatingPage}
                            className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {creatingPage ? 'Creando...' : 'Crear'}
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
                        {selectedPageId !== 'home' ? (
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
                            Título del encabezado (ej. HOLISTIC SPA / PUEBLA)
                          </label>
                          <input
                            type="text"
                            maxLength={PAGE_FIELD_LIMITS.brandHeader}
                            value={draft.brandHeader}
                            onChange={(e) => setDraft({ ...draft, brandHeader: e.target.value })}
                            placeholder="HOLISTIC SPA"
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

                    {/* 3. Primary Contact Button + Phone Call Button */}
                    <div className="space-y-5">
                      {/* 3A. Primary Contact CTA */}
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white">
                            03. Botón Principal de Contacto (WhatsApp / Enlace Directo)
                          </h3>
                          <div className="flex items-center gap-3">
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
                            <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={draft.showPrimaryBtn}
                                onChange={(e) =>
                                  setDraft({ ...draft, showPrimaryBtn: e.target.checked })
                                }
                                className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                              />
                              <span>Habilitar botón</span>
                            </label>
                          </div>
                        </div>

                        {draft.showPrimaryBtn ? (
                          <div className="space-y-4">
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
                                onChange={(e) =>
                                  setDraft({ ...draft, primaryBtnUrl: e.target.value })
                                }
                                placeholder="https://wa.me/522220000000"
                                className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-900 border border-emerald-500/40 text-sm font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                              />
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-500">
                            El botón principal de contacto está deshabilitado en esta página y no se
                            mostrará en portada ni en la barra superior.
                          </p>
                        )}
                      </div>

                      {/* 3B. Optional Phone Call Button */}
                      <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/40 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-white">
                            <Phone className="w-4 h-4 text-emerald-400" />
                            <span>Botón para Llamar por Teléfono</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('analytics');
                                void loadClickCounters();
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-neutral-800 bg-neutral-950 text-[11px] text-sky-300 hover:border-sky-500/60 transition-colors cursor-pointer tabular-nums"
                            >
                              <BarChart3 className="w-3 h-3" />
                              <span>{getCountForButton('phone_cta')} clics</span>
                            </button>
                            <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={draft.showPhoneBtn}
                                onChange={(e) =>
                                  setDraft({ ...draft, showPhoneBtn: e.target.checked })
                                }
                                className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                              />
                              <span>Habilitar llamada</span>
                            </label>
                          </div>
                        </div>

                        {draft.showPhoneBtn ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                                Texto del botón de llamada
                              </label>
                              <input
                                type="text"
                                maxLength={PAGE_FIELD_LIMITS.phoneBtnText}
                                value={draft.phoneBtnText}
                                onChange={(e) =>
                                  setDraft({ ...draft, phoneBtnText: e.target.value })
                                }
                                placeholder="Llamar ahora"
                                className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-950 border border-neutral-800 text-sm text-white focus:outline-none focus:border-amber-400"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                                Número de teléfono (con lada)
                              </label>
                              <input
                                type="tel"
                                maxLength={PAGE_FIELD_LIMITS.phoneNumber}
                                value={draft.phoneNumber}
                                onChange={(e) =>
                                  setDraft({ ...draft, phoneNumber: e.target.value })
                                }
                                placeholder="+52 222 123 4567"
                                className="w-full px-3.5 py-2.5 rounded-lg bg-neutral-950 border border-neutral-800 text-sm font-mono text-emerald-200 focus:outline-none focus:border-emerald-400"
                              />
                              {previewPhoneHref ? (
                                <p className="text-[11px] text-neutral-500 font-mono mt-1">
                                  Enlace directo: {previewPhoneHref}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-neutral-500">
                            Activa esta opción para mostrar un botón de llamada telefónica directa
                            junto al contacto principal.
                          </p>
                        )}
                      </div>
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 4. Footer & Social Links */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="text-sm font-semibold text-white">
                          04. Pie de Página y Botones de Contacto / Redes
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.showSocialBar}
                            onChange={(e) =>
                              setDraft({ ...draft, showSocialBar: e.target.checked })
                            }
                            className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                          />
                          <span>Habilitar botones de redes y contacto</span>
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
                      ) : (
                        <p className="text-xs text-neutral-500">
                          La barra inferior de redes y botones de contacto está deshabilitada en
                          esta página.
                        </p>
                      )}
                    </div>

                    <hr className="border-neutral-800/80" />

                    {/* 5. Optional Editable Photo Gallery (with Page Linking) */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <h3 className="text-sm font-semibold text-white">
                          05. Galería de Fotos y Enlaces por Imagen
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer select-none">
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
                                dispositivo y opcionalmente vincula cada imagen a una carpeta, a una
                                página del sitio o crea una página nueva para ella.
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
                                              <option
                                                value=""
                                                className="bg-neutral-950 text-neutral-300"
                                              >
                                                Al hacer clic: solo ampliar imagen
                                              </option>
                                              <optgroup
                                                label="Portadas y Directorios"
                                                className="bg-neutral-950 text-neutral-400"
                                              >
                                                {allAvailablePages
                                                  .filter(
                                                    (p) =>
                                                      p.pageId !== selectedPageId &&
                                                      (p.pageId === 'home' || p.isFolderHome),
                                                  )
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
                                              <optgroup
                                                label="Páginas interiores"
                                                className="bg-neutral-950 text-neutral-400"
                                              >
                                                {allAvailablePages
                                                  .filter(
                                                    (p) =>
                                                      p.pageId !== selectedPageId &&
                                                      p.pageId !== 'home' &&
                                                      !p.isFolderHome,
                                                  )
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
                          La galería está oculta en esta página. Actívala para mostrar fotos debajo
                          de la portada y enlazar cada imagen a una carpeta o página personalizable.
                        </p>
                      )}
                    </div>

                    {/* Delete Custom Page Danger Zone (Custom sub-pages only) */}
                    {canDeleteSelectedPage ? (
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
                            {draft.brandTag || draft.loungeTag ? (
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

                          {/* Action Buttons Preview */}
                          <div className="pt-1 flex flex-wrap items-center gap-2">
                            {draft.showPrimaryBtn && draft.primaryBtnText ? (
                              <div
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold ${getPreviewCtaClass(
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
                            ) : null}

                            {draft.showPhoneBtn && previewPhoneHref ? (
                              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/25 bg-neutral-950/75 text-white text-xs font-semibold">
                                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{draft.phoneBtnText || 'Llamar ahora'}</span>
                              </div>
                            ) : null}
                          </div>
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
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setActiveTab('folders')}
                              className="text-[11px] text-neutral-400 hover:text-amber-300 font-medium cursor-pointer"
                            >
                              Carpetas
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowNewPageForm(true)}
                              className="text-[11px] text-amber-300 hover:text-amber-200 font-medium cursor-pointer"
                            >
                              + Página
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                          {allAvailablePages.map((entry) => (
                            <div
                              key={entry.pageId}
                              className="flex items-center justify-between text-xs gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedPageId(entry.pageId)}
                                className={`text-left truncate cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                                  entry.pageId === selectedPageId
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-neutral-400 hover:text-neutral-200'
                                }`}
                              >
                                {entry.isFolderHome ? (
                                  <Folder className="w-3 h-3 shrink-0 opacity-75" />
                                ) : null}
                                <span className="truncate">{entry.label}</span>
                              </button>
                              <span className="font-mono text-[11px] text-neutral-500 shrink-0">
                                {entry.slug}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Cloud Backup & Restore Controls */}
                      <div className="p-3.5 rounded-xl border border-neutral-800/80 bg-neutral-950 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-neutral-200">
                            Respaldo en la nube
                          </span>
                          <span className="text-[11px] text-emerald-400 tabular-nums">
                            {cloudPagesCount !== null
                              ? `${cloudPagesCount} pág. guardadas`
                              : 'Firestore activo'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            ref={backupInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportBackupFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={handleExportBackup}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-800 bg-neutral-900 text-xs text-neutral-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Exportar JSON</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => backupInputRef.current?.click()}
                            disabled={restoringBackup}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-800 bg-neutral-900 text-xs text-neutral-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{restoringBackup ? 'Restaurando...' : 'Restaurar JSON'}</span>
                          </button>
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
