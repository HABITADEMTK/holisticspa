import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from 'lucide-react';
import { GalleryPhotoItem } from '../types/pages';

interface EditorialGalleryProps {
  title: string;
  images: GalleryPhotoItem[];
}

export const EditorialGallery: React.FC<EditorialGalleryProps> = ({ title, images }) => {
  const validImages = images.filter((img) => img.url.trim().length > 0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [brokenIndices, setBrokenIndices] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setBrokenIndices({});
    setActiveIndex(null);
  }, [images]);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveIndex(null);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % validImages.length,
        );
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + validImages.length) % validImages.length,
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, validImages.length]);

  if (validImages.length === 0) return null;

  const activePhoto = activeIndex !== null ? validImages[activeIndex] : null;

  return (
    <section
      aria-label={title || 'Galería de fotos'}
      className="w-full border-t border-neutral-800/80 bg-neutral-950"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16 space-y-8">
        {/* Clean Editorial Section Header (Zero-Pill Discipline) */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div className="space-y-2">
            <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-amber-300">
              <span className="w-6 h-px bg-amber-400/80" aria-hidden="true" />
              <span>Selección Fotográfica</span>
            </div>
            <h2 className="font-display-editorial text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {title || 'Galería de fotos'}
            </h2>
          </div>

          <div className="text-xs text-neutral-400 tabular-nums">
            {validImages.length} {validImages.length === 1 ? 'fotografía' : 'fotografías'}
          </div>
        </div>

        {/* Editorial Photo Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {validImages.map((photo, index) => {
            const isBroken = Boolean(brokenIndices[index]);
            return (
              <figure
                key={`${photo.url}-${index}`}
                className="group relative rounded-xl overflow-hidden border border-neutral-800/90 bg-neutral-900/50"
              >
                <button
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={
                    photo.caption
                      ? `Ampliar fotografía: ${photo.caption}`
                      : `Ampliar fotografía ${index + 1}`
                  }
                  className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-900">
                    {!isBroken ? (
                      <img
                        src={photo.url}
                        alt={photo.caption || `Fotografía ${index + 1}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setBrokenIndices((prev) => ({ ...prev, [index]: true }))
                        }
                        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-neutral-500 bg-neutral-900 px-4 text-center">
                        <ImageOff className="w-6 h-6" aria-hidden="true" />
                        <span className="text-xs">Imagen no disponible</span>
                      </div>
                    )}

                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity"
                    />

                    <span
                      aria-hidden="true"
                      className="absolute top-3.5 right-3.5 w-9 h-9 rounded-lg bg-neutral-950/75 border border-white/15 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Expand className="w-4 h-4" />
                    </span>

                    {photo.caption ? (
                      <figcaption className="absolute inset-x-0 bottom-0 p-4 text-sm text-neutral-100 leading-snug">
                        {photo.caption}
                      </figcaption>
                    ) : null}
                  </div>
                </button>
              </figure>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {activeIndex !== null && activePhoto ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visor de fotografía"
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl w-full flex flex-col items-center gap-4"
          >
            {/* Top controls */}
            <div className="w-full flex items-center justify-between text-xs text-neutral-300">
              <span className="tabular-nums">
                {activeIndex + 1} / {validImages.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Cerrar visor"
                className="w-10 h-10 rounded-lg border border-neutral-800 bg-neutral-900/90 text-white hover:border-neutral-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image stage */}
            <div className="relative w-full flex items-center justify-center">
              {validImages.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(
                      (activeIndex - 1 + validImages.length) % validImages.length,
                    )
                  }
                  aria-label="Fotografía anterior"
                  className="absolute left-0 sm:left-2 z-10 w-11 h-11 rounded-lg bg-neutral-950/85 border border-neutral-800 text-white hover:border-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              ) : null}

              <img
                src={activePhoto.url}
                alt={activePhoto.caption || `Fotografía ${activeIndex + 1}`}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] max-w-full rounded-xl object-contain border border-neutral-800 bg-neutral-950"
              />

              {validImages.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveIndex((activeIndex + 1) % validImages.length)}
                  aria-label="Fotografía siguiente"
                  className="absolute right-0 sm:right-2 z-10 w-11 h-11 rounded-lg bg-neutral-950/85 border border-neutral-800 text-white hover:border-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              ) : null}
            </div>

            {activePhoto.caption ? (
              <p className="text-sm text-neutral-200 text-center max-w-2xl">
                {activePhoto.caption}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
};
