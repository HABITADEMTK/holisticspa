import React from 'react';
import {
  ArrowUpRight,
  Globe,
  Instagram,
  MessageCircle,
  Send,
  Share2,
  Video,
} from 'lucide-react';
import { ClickTrackEvent, PageId, SocialLinkItem, TrackedButtonKey } from '../types/pages';

interface SocialStripProps {
  pageId: PageId;
  links: SocialLinkItem[];
  onTrackClick?: (event: ClickTrackEvent) => void;
}

function getPlatformIcon(platform: string) {
  const key = platform.toLowerCase();
  if (key.includes('insta')) return <Instagram className="w-4 h-4 text-amber-400" aria-hidden="true" />;
  if (key.includes('whats')) return <MessageCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />;
  if (key.includes('tele')) return <Send className="w-4 h-4 text-sky-400" aria-hidden="true" />;
  if (key.includes('tik') || key.includes('you')) return <Video className="w-4 h-4 text-neutral-300" aria-hidden="true" />;
  if (key.includes('web') || key.includes('site')) return <Globe className="w-4 h-4 text-neutral-300" aria-hidden="true" />;
  return <Share2 className="w-4 h-4 text-neutral-300" aria-hidden="true" />;
}

export const SocialStrip: React.FC<SocialStripProps> = ({
  pageId,
  links,
  onTrackClick,
}) => {
  const validIndexedLinks = links
    .map((item, originalIndex) => ({ item, originalIndex }))
    .filter(({ item }) => item.name.trim() && item.url.trim());

  if (validIndexedLinks.length === 0) return null;

  return (
    <section
      aria-label="Canales oficiales"
      className="w-full border-t border-neutral-800/80 bg-neutral-950"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {validIndexedLinks.map(({ item, originalIndex }) => {
            const buttonKey = `social_${originalIndex}` as TrackedButtonKey;
            return (
              <a
                key={`${item.name}-${originalIndex}`}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onTrackClick?.({
                    pageId,
                    buttonKey,
                    label: item.name || 'Enlace',
                    platform: item.platform || item.name.toLowerCase() || 'web',
                    url: item.url,
                  });
                }}
                className="group flex items-center justify-between gap-4 px-5 py-4 rounded-xl border border-neutral-800/90 bg-neutral-900/50 hover:bg-neutral-900 hover:border-neutral-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-neutral-950 border border-neutral-800 flex items-center justify-center shrink-0">
                    {getPlatformIcon(item.platform || item.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {item.name}
                    </div>
                    {item.label ? (
                      <div className="text-xs text-neutral-400 truncate mt-0.5">
                        {item.label}
                      </div>
                    ) : null}
                  </div>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-neutral-500 group-hover:text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
