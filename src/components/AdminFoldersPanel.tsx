import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  FilePlus2,
  Folder,
  FolderPlus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildFolderHomePageId,
  buildFolderHomeSlug,
  PAGE_DIRECTORY,
  slugifyFolderSegment,
} from '../data/defaultPages';
import {
  CustomPageSummary,
  FolderConfig,
  PAGE_FIELD_LIMITS,
  PageConfig,
  PageId,
  PageSlug,
} from '../types/pages';

interface AdminFoldersPanelProps {
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  pages: Record<PageId, PageConfig>;
  busy: boolean;
  onCreateFolder: (params: {
    name: string;
    slugInput?: string;
    showInNav: boolean;
  }) => Promise<void>;
  onUpdateFolder: (
    oldFolderSlug: string,
    updates: { name: string; newFolderSlug?: string; showInNav: boolean },
  ) => Promise<void>;
  onDeleteFolder: (folderSlug: string) => Promise<void>;
  onEditFolderHome: (folderSlug: string) => void;
  onStartNewPageInFolder: (folderSlug: string) => void;
  onOpenFolderUrl: (slug: PageSlug) => void;
}

export const AdminFoldersPanel: React.FC<AdminFoldersPanelProps> = ({
  folders,
  customPages,
  pages,
  busy,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onEditFolderHome,
  onStartNewPageInFolder,
  onOpenFolderUrl,
}) => {
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newShowInNav, setNewShowInNav] = useState(true);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSlugInput, setEditSlugInput] = useState('');
  const [editShowInNav, setEditShowInNav] = useState(true);

  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  const previewNewSlug = slugifyFolderSegment(newSlug || newName);

  const countPagesInFolder = (folderSlug: string): number => {
    const coreCount = PAGE_DIRECTORY.filter(
      (entry) => entry.folderSlug === folderSlug && !entry.isFolderHome,
    ).length;
    const customCount = customPages.filter((p) => p.folderSlug === folderSlug).length;
    return coreCount + customCount;
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    await onCreateFolder({
      name: newName.trim(),
      slugInput: newSlug.trim() || newName.trim(),
      showInNav: newShowInNav,
    });
    setNewName('');
    setNewSlug('');
    setNewShowInNav(true);
  };

  const startEditing = (folder: FolderConfig) => {
    setEditingSlug(folder.folderSlug);
    setEditName(folder.name);
    setEditSlugInput(folder.folderSlug);
    setEditShowInNav(folder.showInNav);
    setConfirmDeleteSlug(null);
  };

  const handleSaveEdit = async (oldFolderSlug: string) => {
    if (!editName.trim() || busy) return;
    await onUpdateFolder(oldFolderSlug, {
      name: editName.trim(),
      newFolderSlug: oldFolderSlug === 'puebla' ? undefined : editSlugInput.trim(),
      showInNav: editShowInNav,
    });
    setEditingSlug(null);
  };

  const handleConfirmDelete = async (folderSlug: string) => {
    await onDeleteFolder(folderSlug);
    setConfirmDeleteSlug(null);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
      {/* Intro Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
          <Folder className="w-4 h-4" />
          <span>Directorios y Carpetas del Sitio</span>
        </div>
        <p className="text-xs text-neutral-400 leading-relaxed max-w-2xl">
          Crea o modifica carpetas por ciudad, sede o categoría (por ejemplo{' '}
          <span className="font-mono text-neutral-300">/puebla</span>,{' '}
          <span className="font-mono text-neutral-300">/cdmx</span>,{' '}
          <span className="font-mono text-neutral-300">/queretaro</span>). Cada carpeta cuenta con
          su propia página de presentación editable y puede contener múltiples landings.
        </p>
      </div>

      {/* Create New Folder Form */}
      <form
        onSubmit={handleCreateSubmit}
        className="p-4 sm:p-5 rounded-xl border border-amber-500/35 bg-neutral-900/50 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <FolderPlus className="w-4 h-4 text-amber-400" />
            <span>Añadir nueva carpeta</span>
          </div>
          <span className="text-[11px] text-neutral-500 tabular-nums">
            {folders.length}/{PAGE_FIELD_LIMITS.foldersMaxItems} carpetas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Nombre visible de la carpeta
            </label>
            <input
              type="text"
              maxLength={PAGE_FIELD_LIMITS.folderNameMaxLength}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. CDMX, Guadalajara, Cholula"
              className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Ruta de la carpeta (URL)
            </label>
            <div className="flex items-center rounded-lg bg-neutral-950 border border-neutral-800 focus-within:border-amber-400 overflow-hidden">
              <span className="px-2.5 text-xs font-mono text-neutral-500 shrink-0">/</span>
              <input
                type="text"
                maxLength={PAGE_FIELD_LIMITS.folderSlugMaxLength}
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder={previewNewSlug || 'cdmx'}
                className="w-full py-2 pr-2.5 bg-transparent text-xs font-mono text-amber-200 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newShowInNav}
                onChange={(e) => setNewShowInNav(e.target.checked)}
                className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
              />
              <span>Mostrar en menú</span>
            </label>

            <button
              type="submit"
              disabled={
                busy ||
                !newName.trim() ||
                folders.length >= PAGE_FIELD_LIMITS.foldersMaxItems
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{busy ? 'Creando...' : 'Crear carpeta'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Existing Folders List */}
      <div className="space-y-3">
        {folders.map((folder) => {
          const isDefaultPuebla = folder.folderSlug === 'puebla';
          const isEditing = editingSlug === folder.folderSlug;
          const isConfirmingDelete = confirmDeleteSlug === folder.folderSlug;
          const homeId = buildFolderHomePageId(folder.folderSlug);
          const homeSlug = buildFolderHomeSlug(folder.folderSlug);
          const homePage = pages[homeId];
          const childCount = countPagesInFolder(folder.folderSlug);

          return (
            <div
              key={folder.folderSlug}
              className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 sm:p-5 space-y-4"
            >
              {isEditing ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                        Nombre visible
                      </label>
                      <input
                        type="text"
                        maxLength={PAGE_FIELD_LIMITS.folderNameMaxLength}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-700 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                        Ruta URL {isDefaultPuebla ? '(fija para landings 1–5)' : '(editable)'}
                      </label>
                      <div className="flex items-center rounded-lg bg-neutral-950 border border-neutral-800 overflow-hidden">
                        <span className="px-2.5 text-xs font-mono text-neutral-500">/</span>
                        <input
                          type="text"
                          maxLength={PAGE_FIELD_LIMITS.folderSlugMaxLength}
                          value={editSlugInput}
                          disabled={isDefaultPuebla}
                          onChange={(e) => setEditSlugInput(e.target.value)}
                          className="w-full py-2 pr-2.5 bg-transparent text-xs font-mono text-amber-200 focus:outline-none disabled:text-neutral-500"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-neutral-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editShowInNav}
                          onChange={(e) => setEditShowInNav(e.target.checked)}
                          className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
                        />
                        <span>En menú superior</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(folder.folderSlug)}
                          disabled={busy || !editName.trim()}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold cursor-pointer disabled:opacity-40"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Guardar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSlug(null)}
                          className="p-1.5 rounded-lg bg-neutral-800 text-neutral-300 hover:text-white cursor-pointer"
                          aria-label="Cancelar edición"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-neutral-950 border border-neutral-800 flex items-center justify-center shrink-0">
                      <Folder className="w-5 h-5 text-amber-400" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-white truncate">
                          {folder.name}
                        </h4>
                        <span className="text-[11px] font-mono text-amber-300 bg-neutral-950 border border-neutral-800 px-2 py-0.5 rounded">
                          {homeSlug}
                        </span>
                        {!folder.showInNav ? (
                          <span className="text-[10px] text-neutral-400 bg-neutral-950 border border-neutral-800 px-2 py-0.5 rounded">
                            Oculta en menú
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-neutral-400 truncate">
                        Portada: <span className="text-neutral-200">{homePage?.title || folder.name}</span>{' '}
                        · {childCount} {childCount === 1 ? 'página interior' : 'páginas interiores'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditFolderHome(folder.folderSlug)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Editar portada</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartNewPageInFolder(folder.folderSlug)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs font-medium text-neutral-200 hover:border-amber-400/60 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      <span>Nueva página</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenFolderUrl(homeSlug)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors cursor-pointer"
                      title={`Abrir ${homeSlug}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditing(folder)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors cursor-pointer disabled:opacity-40"
                      title="Modificar carpeta"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    {!isDefaultPuebla ? (
                      isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-red-800/80 bg-red-950/50 text-xs">
                          <span className="text-red-200">
                            ¿Eliminar carpeta{childCount > 0 ? ` y ${childCount} pág.` : ''}?
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(folder.folderSlug)}
                            disabled={busy}
                            className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(null)}
                            className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlug(folder.folderSlug)}
                          disabled={busy}
                          className="p-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-red-400 hover:border-red-900/70 transition-colors cursor-pointer disabled:opacity-40"
                          title="Eliminar carpeta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
