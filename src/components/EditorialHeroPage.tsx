import React, { useEffect, useState } from 'react';
import { ArrowUpRight, MessageCircle, Phone, Send } from 'lucide-react';
import { motion } from 'motion/react';
import {
  ClickTrackEvent,
  CtaStyle,
  CustomPageSummary,
  FolderConfig,
  PageConfig,
  PageId,
  PageSlug,
} from '../types/pages';
import { formatPhoneHref } from '../data/defaultPages';
import { EditorialNavbar } from './EditorialNavbar';
import { EditorialGallery } from './EditorialGallery';
import { SocialStrip } from './SocialStrip';

interface EditorialHeroPageProps {
  config: PageConfig;
  pages: Record<PageId, PageConfig>;
  folders: FolderConfig[];
  customPages: CustomPageSummary[];
  currentSlug: PageSlug;
  loading?: boolean;
  onNavigate: (slug: PageSlug) => void;
  onOpenAdmin: () => void;
  onTrackClick?: (event: ClickTrackEvent) => void;
}

function getHeroCtaStyles(style: CtaStyle) {
  switch (style) {
    case 'whatsapp':
      return {
        button:
          'bg-gradient-to-r from-emerald-700 via-emerald-600 to-emerald-500 hover:from-emerald-600 hover:via-emerald-500 hover:to-emerald-400 text-white border border-emerald-400/40 shadow-[0_14px_40px_rgba(16,185,129,0.28)]',
        iconBox: 'bg-white/15 text-white',
        subtext: 'text-emerald-50/90',
      };
    case 'telegram':
      return {
        button:
          'bg-gradient-to-r from-sky-700 via-sky-600 to-sky-500 hover:from-sky-600 hover:via-sky-500 hover:to-sky-400 text-white border border-sky-400/40 shadow-[0_14px_40px_rgba(14,165,233,0.28)]',
        iconBox: 'bg-white/15 text-white',
        subtext: 'text-sky-50/90',
      };
    case 'obsidian':
      return {
        button:
          'bg-white hover:bg-neutral-100 text-neutral-950 border border-white/60 shadow-[0_14px_40px_rgba(255,255,255,0.14)]',
        iconBox: 'bg-neutral-950/10 text-neutral-950',
        subtext: 'text-neutral-700',
      };
    case 'amber':
    default:
      return {
        button:
          'bg-gradient-to-r from-amber-600 via-amber-500 to-amber-400 hover:from-amber-500 hover:via-amber-400 hover:to-amber-300 text-neutral-950 border border-amber-300/50 shadow-[0_14px_40px_rgba(245,158,11,0.28)]',
        iconBox: 'bg-neutral-950/12 text-neutral-950',
        subtext: 'text-neutral-900/85',
      };
  }
}

function renderHeroIcon(style: CtaStyle) {
  if (style === 'whatsapp') {
    return <MessageCircle className="w-5 h-5" aria-hidden="true" />;
  }
  if (style === 'telegram') {
    return <Send className="w-5 h-5" aria-hidden="true" />;
  }
  return <ArrowUpRight className="w-5 h-5" aria-hidden="true" />;
}

export const EditorialHeroPage: React.FC<EditorialHeroPageProps> = ({
  config,
  pages,
  folders,
  customPages,
  currentSlug,
  loading = false,
  onNavigate,
  onOpenAdmin,
  onTrackClick,
}) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [config.heroImage]);

  const ctaPalette = getHeroCtaStyles(config.ctaStyle);
  const showPrimaryCta =
    config.showPrimaryBtn && Boolean(config.primaryBtnText.trim() && config.primaryBtnUrl.trim());
  const phoneHref = formatPhoneHref(config.phoneNumber);
  const showPhoneCta = config.showPhoneBtn && Boolean(phoneHref);
  const secondaryIsInternal = config.secondaryLinkUrl.startsWith('/');

  const handleSecondaryClick = (e: React.MouseEvent) => {
    onTrackClick?.({
      pageId: config.pageId,
      buttonKey: 'secondary_link',
      label: config.secondaryLinkText || 'Enlace secundario',
      platform: 'secondary',
      url: config.secondaryLinkUrl,
    });
    if (!secondaryIsInternal) return;
    e.preventDefault();
    onNavigate(config.secondaryLinkUrl);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans-editorial">
      <EditorialNavbar
        config={config}
        pages={pages}
        folders={folders}
        customPages={customPages}
        currentSlug={currentSlug}
        onNavigate={onNavigate}
        onOpenAdmin={onOpenAdmin}
        onTrackClick={onTrackClick}
      />

      <main className="flex-1 flex flex-col">
        {/* Fullscreen Editorial Cover Hero */}
        <section className="relative w-full min-h-[86vh] sm:min-h-[90vh] flex items-center justify-start overflow-hidden bg-neutral-950">
          {/* Background Cover Photography with Resilient Fallback */}
          {!imageError && config.heroImage ? (
            <img
              src={config.heroImage}
              alt={config.title || 'Fotografía de portada editorial'}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImageError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center sm:object-top brightness-95 select-none pointer-events-none transition-opacity duration-500"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(217,119,6,0.22),_rgba(10,10,10,0.96)_60%)]"
            />
          )}

          {/* Measured Contrast Scrims for WCAG AA legibility over any cover photo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/45 to-neutral-950/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-neutral-950/95 via-neutral-950/60 to-transparent"
          />

          {/* Editorial Content Container */}
          <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24 w-full">
            <motion.div
              key={config.pageId}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl space-y-6"
            >
              {/* Clean unboxed editorial kicker (Zero-Pill Discipline) */}
              {config.issueTag ? (
                <div className="flex items-center gap-3 text-xs sm:text-sm font-medium tracking-wide text-amber-300">
                  <span className="w-8 h-px bg-amber-400/80 shrink-0" aria-hidden="true" />
                  <span>{config.issueTag}</span>
                </div>
              ) : null}

              {/* Display Title + Optional Script Accent & Descriptor */}
              <div className="space-y-2">
                <h1 className="font-display-editorial text-5xl sm:text-7xl lg:text-[5.25rem] font-bold tracking-tight text-white leading-[0.96]">
                  {config.title || 'Holistic Spa'}
                </h1>

                {(config.brandTag || config.loungeTag) ? (
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-1">
                    {config.brandTag ? (
                      <span className="font-script-editorial text-3xl sm:text-5xl text-amber-400 font-bold -rotate-2 inline-block tracking-wide">
                        {config.brandTag}
                      </span>
                    ) : null}
                    {config.loungeTag ? (
                      <span className="text-sm text-neutral-300 tracking-wide">
                        {config.loungeTag}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Editorial Subtitle */}
              {config.subtitle ? (
                <p className="text-neutral-200 text-base sm:text-lg font-normal max-w-xl leading-relaxed">
                  {config.subtitle}
                </p>
              ) : null}

              {/* Action Buttons (Primary Contact CTA + Optional Phone Call CTA) */}
              {(showPrimaryCta || showPhoneCta) ? (
                <div className="pt-4 flex flex-wrap items-center gap-4">
                  {showPrimaryCta ? (
                    <a
                      href={config.primaryBtnUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        onTrackClick?.({
                          pageId: config.pageId,
                          buttonKey: 'primary_cta',
                          label: config.primaryBtnText,
                          platform: config.ctaStyle,
                          url: config.primaryBtnUrl,
                        });
                      }}
                      className={`group w-full sm:w-auto px-7 py-4 rounded-xl transition-transform duration-200 hover:scale-[1.015] active:scale-[0.99] inline-flex items-center justify-center sm:justify-start gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${ctaPalette.button}`}
                    >
                      <span
                        className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${ctaPalette.iconBox}`}
                      >
                        {renderHeroIcon(config.ctaStyle)}
                      </span>
                      <span className="flex flex-col text-left">
                        <span className="flex items-center gap-2 text-base font-bold leading-tight whitespace-nowrap">
                          <span>{config.primaryBtnText}</span>
                          <ArrowUpRight
                            className="w-4 h-4 opacity-90 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                            aria-hidden="true"
                          />
                        </span>
                        {config.primaryBtnSub ? (
                          <span className={`text-xs font-medium mt-0.5 ${ctaPalette.subtext}`}>
                            {config.primaryBtnSub}
                          </span>
                        ) : null}
                      </span>
                    </a>
                  ) : null}

                  {showPhoneCta ? (
                    <a
                      href={phoneHref}
                      onClick={() => {
                        onTrackClick?.({
                          pageId: config.pageId,
                          buttonKey: 'phone_cta',
                          label: config.phoneBtnText || 'Llamar ahora',
                          platform: 'phone',
                          url: phoneHref,
                        });
                      }}
                      className={`group w-full sm:w-auto px-6 py-4 rounded-xl transition-transform duration-200 hover:scale-[1.015] active:scale-[0.99] inline-flex items-center justify-center sm:justify-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        showPrimaryCta
                          ? 'bg-neutral-900/90 hover:bg-neutral-900 text-white border border-neutral-700 hover:border-amber-400/70 shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
                          : 'bg-gradient-to-r from-amber-600 via-amber-500 to-amber-400 hover:from-amber-500 hover:via-amber-400 hover:to-amber-300 text-neutral-950 border border-amber-300/50 shadow-[0_14px_40px_rgba(245,158,11,0.28)]'
                      }`}
                    >
                      <span
                        className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                          showPrimaryCta
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-neutral-950/12 text-neutral-950'
                        }`}
                      >
                        <Phone className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="flex flex-col text-left">
                        <span className="text-base font-bold leading-tight whitespace-nowrap">
                          {config.phoneBtnText || 'Llamar ahora'}
                        </span>
                        <span
                          className={`text-xs font-medium mt-0.5 tabular-nums ${
                            showPrimaryCta ? 'text-neutral-300' : 'text-neutral-900/85'
                          }`}
                        >
                          {config.phoneNumber}
                        </span>
                      </span>
                    </a>
                  ) : null}
                </div>
              ) : null}

              {loading ? (
                <div className="text-xs text-neutral-400 pt-2">
                  Actualizando contenido guardado...
                </div>
              ) : null}
            </motion.div>
          </div>
        </section>

        {/* Optional Editable Photo Gallery (with clickable page links) */}
        {config.showGallery ? (
          <EditorialGallery
            title={config.galleryTitle}
            images={config.galleryImages}
            onNavigate={onNavigate}
          />
        ) : null}

        {/* Optional Editable Social Links Strip */}
        {config.showSocialBar ? (
          <SocialStrip
            pageId={config.pageId}
            links={config.socialLinks}
            onTrackClick={onTrackClick}
          />
        ) : null}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-neutral-800/80 bg-neutral-950">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <span>{config.footerNote || 'Holistic Spa'}</span>

          {config.secondaryLinkText && config.secondaryLinkUrl ? (
            <a
              href={config.secondaryLinkUrl}
              target={secondaryIsInternal ? undefined : '_blank'}
              rel={secondaryIsInternal ? undefined : 'noopener noreferrer'}
              onClick={handleSecondaryClick}
              className="text-neutral-300 hover:text-amber-300 underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              {config.secondaryLinkText}
            </a>
          ) : null}
        </div>
      </footer>
    </div>
  );
};
