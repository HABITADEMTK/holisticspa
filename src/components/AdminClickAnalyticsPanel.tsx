import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Globe,
  Instagram,
  MessageCircle,
  Phone,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  Video,
} from 'lucide-react';
import {
  buildFolderHomePageId,
  getSlugForPageId,
  PAGE_DIRECTORY,
} from '../data/defaultPages';
import {
  ClickCounterRecord,
  CustomPageSummary,
  FolderConfig,
  PageConfig,
  PageId,
  TrackedButtonKey,
} from '../types/pages';

interface AdminClickAnalyticsPanelProps {
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  counters: ClickCounterRecord[];
  loading: boolean;
  resettingId: string | null;
  onRefresh: () => void;
  onResetSingle: (counterId: string) => Promise<void>;
  onResetMultiple: (counterIds: string[], scopeLabel: string) => Promise<void>;
  onSelectPageToEdit: (pageId: PageId) => void;
}

interface DisplayCounterRow {
  counterId: string;
  pageId: PageId;
  buttonKey: TrackedButtonKey;
  slotLabel: string;
  label: string;
  platform: string;
  url: string;
  count: number;
  updatedAtMs: number | null;
  lastResetAtMs: number | null;
  existsInDb: boolean;
}

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

function getPlatformIcon(platform: string, buttonKey?: TrackedButtonKey) {
  if (buttonKey === 'phone_cta' || platform.toLowerCase() === 'phone') {
    return <Phone className="w-4 h-4 text-emerald-300" />;
  }
  const key = platform.toLowerCase();
  if (key.includes('insta')) return <Instagram className="w-4 h-4 text-amber-400" />;
  if (key.includes('whats')) return <MessageCircle className="w-4 h-4 text-emerald-400" />;
  if (key.includes('tele')) return <Send className="w-4 h-4 text-sky-400" />;
  if (key.includes('tik') || key.includes('you')) return <Video className="w-4 h-4 text-neutral-300" />;
  if (key.includes('web') || key.includes('site')) return <Globe className="w-4 h-4 text-neutral-300" />;
  if (key === 'amber' || key === 'obsidian') return <ArrowUpRight className="w-4 h-4 text-amber-300" />;
  return <Share2 className="w-4 h-4 text-neutral-400" />;
}

function getSlotFriendlyName(buttonKey: TrackedButtonKey): string {
  if (buttonKey === 'primary_cta') return 'Botón principal';
  if (buttonKey === 'phone_cta') return 'Botón de llamada';
  if (buttonKey === 'secondary_link') return 'Enlace secundario';
  const idx = Number(buttonKey.replace('social_', ''));
  return Number.isFinite(idx) ? `Botón enlace #${idx + 1}` : 'Enlace';
}

export const AdminClickAnalyticsPanel: React.FC<AdminClickAnalyticsPanelProps> = ({
  pages,
  folders,
  customPages,
  counters,
  loading,
  resettingId,
  onRefresh,
  onResetSingle,
  onResetMultiple,
  onSelectPageToEdit,
}) => {
  const [filterPageId, setFilterPageId] = useState<string>('all');
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const orderedPageIds = useMemo(() => {
    const core = PAGE_DIRECTORY.map((entry) => entry.pageId);
    const folderHomes = folders.map((f) => buildFolderHomePageId(f.folderSlug));
    const custom = customPages.map((entry) => entry.pageId);
    const known = new Set<string>([...core, ...folderHomes, ...custom]);
    const extra = counters
      .map((c) => c.pageId)
      .filter((id) => !known.has(id));
    return Array.from(new Set([...core, ...folderHomes, ...custom, ...extra]));
  }, [folders, customPages, counters]);

  const counterMap = useMemo(() => {
    const map = new Map<string, ClickCounterRecord>();
    for (const record of counters) {
      map.set(record.counterId, record);
    }
    return map;
  }, [counters]);

  // Build full structured rows per page (combining configured buttons + any recorded DB counters)
  const groupedByPage = useMemo(() => {
    return orderedPageIds.map((pageId) => {
      const cfg = pages[pageId];
      const rows: DisplayCounterRow[] = [];
      const seenKeys = new Set<string>();

      const pushSlot = (
        buttonKey: TrackedButtonKey,
        fallbackLabel: string,
        fallbackPlatform: string,
        fallbackUrl: string,
      ) => {
        const counterId = `${pageId}__${buttonKey}`;
        seenKeys.add(counterId);
        const rec = counterMap.get(counterId);
        rows.push({
          counterId,
          pageId,
          buttonKey,
          slotLabel: getSlotFriendlyName(buttonKey),
          label: rec?.label || fallbackLabel || getSlotFriendlyName(buttonKey),
          platform: rec?.platform || fallbackPlatform || 'web',
          url: rec?.url || fallbackUrl || '',
          count: rec?.count ?? 0,
          updatedAtMs: rec?.updatedAtMs ?? null,
          lastResetAtMs: rec?.lastResetAtMs ?? null,
          existsInDb: Boolean(rec),
        });
      };

      if (cfg) {
        if (cfg.showPrimaryBtn && cfg.primaryBtnUrl.trim()) {
          pushSlot(
            'primary_cta',
            cfg.primaryBtnText || 'Botón principal',
            cfg.ctaStyle,
            cfg.primaryBtnUrl,
          );
        }
        if (cfg.showPhoneBtn && cfg.phoneNumber.trim()) {
          pushSlot(
            'phone_cta',
            cfg.phoneBtnText || 'Llamar ahora',
            'phone',
            `tel:${cfg.phoneNumber.trim()}`,
          );
        }
        if (cfg.showSocialBar) {
          cfg.socialLinks.forEach((link, idx) => {
            if (!link.url.trim()) return;
            pushSlot(
              `social_${idx}` as TrackedButtonKey,
              link.name || `Enlace ${idx + 1}`,
              link.platform || link.name.toLowerCase(),
              link.url,
            );
          });
        }
        if (cfg.secondaryLinkText.trim() && cfg.secondaryLinkUrl.trim()) {
          pushSlot(
            'secondary_link',
            cfg.secondaryLinkText,
            'secondary',
            cfg.secondaryLinkUrl,
          );
        }
      }

      // Include any previously tracked counter on this page whose button was later disabled/removed
      counters
        .filter((rec) => rec.pageId === pageId && !seenKeys.has(rec.counterId))
        .forEach((rec) => {
          rows.push({
            counterId: rec.counterId,
            pageId: rec.pageId,
            buttonKey: rec.buttonKey,
            slotLabel: getSlotFriendlyName(rec.buttonKey),
            label: rec.label,
            platform: rec.platform,
            url: rec.url,
            count: rec.count,
            updatedAtMs: rec.updatedAtMs,
            lastResetAtMs: rec.lastResetAtMs,
            existsInDb: true,
          });
        });

      const pageTotal = rows.reduce((sum, r) => sum + r.count, 0);
      const resettableIds = rows
        .filter((r) => r.existsInDb && r.count > 0)
        .map((r) => r.counterId);

      return {
        pageId,
        slug: cfg?.slug || getSlugForPageId(pageId),
        pageTitle: cfg?.navLabel?.trim() || cfg?.title?.trim() || pageId,
        rows,
        pageTotal,
        resettableIds,
      };
    });
  }, [orderedPageIds, pages, counters, counterMap]);

  const visibleGroups = useMemo(() => {
    if (filterPageId === 'all') return groupedByPage;
    return groupedByPage.filter((g) => g.pageId === filterPageId);
  }, [groupedByPage, filterPageId]);

  const totalClicks = counters.reduce((sum, c) => sum + c.count, 0);
  const primaryClicks = counters
    .filter((c) => c.buttonKey === 'primary_cta')
    .reduce((sum, c) => sum + c.count, 0);
  const phoneClicks = counters
    .filter((c) => c.buttonKey === 'phone_cta')
    .reduce((sum, c) => sum + c.count, 0);
  const socialClicks = counters
    .filter((c) => c.buttonKey.startsWith('social_'))
    .reduce((sum, c) => sum + c.count, 0);
  const allResettableIds = counters.filter((c) => c.count > 0).map((c) => c.counterId);

  const handleConfirmSingleReset = async (counterId: string) => {
    setConfirmKey(null);
    await onResetSingle(counterId);
  };

  const handleConfirmGroupReset = async (ids: string[], label: string) => {
    setConfirmKey(null);
    await onResetMultiple(ids, label);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
            <BarChart3 className="w-4 h-4" />
            <span>Métricas Privadas de Administrador</span>
          </div>
          <p className="text-xs text-neutral-400">
            Contadores en tiempo real de clics en WhatsApp, llamadas telefónicas, Instagram,
            Telegram y enlaces configurables. Solo visibles y reiniciables por el administrador.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-800 bg-neutral-900 text-xs font-medium text-neutral-200 hover:border-neutral-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>

          {allResettableIds.length > 0 ? (
            confirmKey === 'RESET_ALL' ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-800/80 bg-red-950/60 text-xs">
                <span className="text-red-200 font-medium">¿Reiniciar todos a 0?</span>
                <button
                  type="button"
                  onClick={() =>
                    void handleConfirmGroupReset(allResettableIds, 'todos los contadores')
                  }
                  disabled={resettingId !== null}
                  className="px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
                >
                  Sí
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmKey(null)}
                  className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmKey('RESET_ALL')}
                disabled={resettingId !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-900/70 bg-red-950/30 text-xs font-semibold text-red-300 hover:bg-red-950/60 hover:border-red-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar todos</span>
              </button>
            )
          ) : null}
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/50 space-y-1">
          <div className="text-xs text-neutral-400">Total de clics</div>
          <div className="font-display-editorial text-3xl font-bold text-white tabular-nums">
            {totalClicks.toLocaleString('es-MX')}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/50 space-y-1">
          <div className="text-xs text-neutral-400">Botón principal (CTA)</div>
          <div className="font-display-editorial text-3xl font-bold text-emerald-400 tabular-nums">
            {primaryClicks.toLocaleString('es-MX')}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/50 space-y-1">
          <div className="text-xs text-neutral-400">Llamadas telefónicas</div>
          <div className="font-display-editorial text-3xl font-bold text-sky-300 tabular-nums">
            {phoneClicks.toLocaleString('es-MX')}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-800 bg-neutral-900/50 space-y-1">
          <div className="text-xs text-neutral-400">Redes y enlaces</div>
          <div className="font-display-editorial text-3xl font-bold text-amber-300 tabular-nums">
            {socialClicks.toLocaleString('es-MX')}
          </div>
        </div>
      </div>

      {/* Page Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterPageId('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            filterPageId === 'all'
              ? 'bg-amber-500 text-neutral-950'
              : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
          }`}
        >
          Todas las páginas ({groupedByPage.length})
        </button>
        {groupedByPage.map((group) => (
          <button
            key={group.pageId}
            type="button"
            onClick={() => setFilterPageId(group.pageId)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              filterPageId === group.pageId
                ? 'bg-amber-500 text-neutral-950 font-semibold'
                : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
            }`}
          >
            <span>{group.pageTitle}</span>
            <span
              className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                filterPageId === group.pageId
                  ? 'bg-neutral-950/20 text-neutral-950'
                  : 'bg-neutral-950 text-amber-300'
              }`}
            >
              {group.pageTotal}
            </span>
          </button>
        ))}
      </div>

      {/* Per-Page Counter Cards */}
      {loading && counters.length === 0 ? (
        <div className="p-10 text-center text-sm text-neutral-400">
          Cargando contadores de clics...
        </div>
      ) : (
        <div className="space-y-5">
          {visibleGroups.map((group) => {
            const pageConfirmId = `PAGE_${group.pageId}`;
            return (
              <div
                key={group.pageId}
                className="rounded-xl border border-neutral-800 bg-neutral-900/40 overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-800 bg-neutral-900/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectPageToEdit(group.pageId)}
                      className="text-sm font-semibold text-white hover:text-amber-300 transition-colors truncate cursor-pointer text-left"
                    >
                      {group.pageTitle}
                    </button>
                    <span className="text-[11px] font-mono text-neutral-400 bg-neutral-950 border border-neutral-800 px-2 py-0.5 rounded truncate">
                      {group.slug}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-neutral-300 tabular-nums">
                      Total:{' '}
                      <strong className="text-white font-semibold">
                        {group.pageTotal.toLocaleString('es-MX')}
                      </strong>
                    </span>

                    {group.resettableIds.length > 0 ? (
                      confirmKey === pageConfirmId ? (
                        <div className="inline-flex items-center gap-1.5 text-xs">
                          <span className="text-red-300">¿Poner en 0?</span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleConfirmGroupReset(
                                group.resettableIds,
                                `la página ${group.pageTitle}`,
                              )
                            }
                            disabled={resettingId !== null}
                            className="px-2 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmKey(null)}
                            className="px-2 py-1 rounded bg-neutral-800 text-neutral-200 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmKey(pageConfirmId)}
                          disabled={resettingId !== null}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-700 text-[11px] text-neutral-300 hover:text-red-300 hover:border-red-800 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reiniciar página</span>
                        </button>
                      )
                    ) : null}
                  </div>
                </div>

                {group.rows.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-neutral-500">
                    Esta página aún no tiene botones de contacto o teléfono habilitados.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-800/70">
                    {group.rows.map((row) => {
                      const isConfirming = confirmKey === row.counterId;
                      const isResetting = resettingId === row.counterId;
                      return (
                        <div
                          key={row.counterId}
                          className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-neutral-900/50 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-neutral-950 border border-neutral-800 flex items-center justify-center shrink-0 mt-0.5">
                              {getPlatformIcon(row.platform, row.buttonKey)}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-white truncate">
                                  {row.label}
                                </span>
                                <span className="text-[11px] text-neutral-400">
                                  · {row.slotLabel}
                                </span>
                              </div>
                              {row.url ? (
                                <div className="text-[11px] font-mono text-neutral-500 truncate max-w-md">
                                  {row.url}
                                </div>
                              ) : null}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] text-neutral-500">
                                <span>Último clic: {formatDateTime(row.updatedAtMs)}</span>
                                {row.lastResetAtMs ? (
                                  <span>Último reinicio: {formatDateTime(row.lastResetAtMs)}</span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-12 sm:pl-0">
                            <div className="text-right">
                              <div className="font-display-editorial text-2xl font-bold text-white tabular-nums leading-none">
                                {row.count.toLocaleString('es-MX')}
                              </div>
                              <div className="text-[10px] text-neutral-500 mt-0.5">
                                {row.count === 1 ? 'clic' : 'clics'}
                              </div>
                            </div>

                            {row.existsInDb && row.count > 0 ? (
                              isConfirming ? (
                                <div className="inline-flex items-center gap-1.5 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => void handleConfirmSingleReset(row.counterId)}
                                    disabled={isResetting}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
                                  >
                                    {isResetting ? '...' : 'Confirmar'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmKey(null)}
                                    className="px-2.5 py-1.5 rounded-lg bg-neutral-800 text-neutral-200 cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmKey(row.counterId)}
                                  disabled={resettingId !== null}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-800 bg-neutral-950 text-xs text-neutral-300 hover:text-red-300 hover:border-red-800/80 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Reiniciar</span>
                                </button>
                              )
                            ) : (
                              <span className="text-[11px] text-neutral-600 px-3 py-1.5">
                                En cero
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
