import { useState } from 'react';
import { FileText, MapPin, Plane, Play, StickyNote } from 'lucide-react';
import type { CustomVisualKind, MediaItem } from '../types/gallery';
import { formatDuration } from '../utils/galleryLogic';

interface MediaVisualProps {
  item: MediaItem;
  className?: string;
  compact?: boolean;
}

function CustomVisualArtwork({
  kind,
  title,
  durationSec,
  compact,
}: {
  kind: CustomVisualKind;
  title: string;
  durationSec?: number;
  compact?: boolean;
}) {
  if (kind === 'video_coastal') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A5F] to-[#0C4A6E] p-3.5 text-white">
        <svg
          viewBox="0 0 400 220"
          className="absolute inset-0 h-full w-full opacity-55"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="coastGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <circle cx="200" cy="88" r="56" fill="url(#coastGlow)" />
          <path d="M0,126 Q65,112 130,128 T260,124 T400,130 L400,220 L0,220 Z" fill="#0B2545" opacity="0.7" />
          <path d="M0,152 Q80,140 160,156 T320,148 T400,158 L400,220 L0,220 Z" fill="#081C33" opacity="0.85" />
          <path d="M180,128 L220,128 L272,220 L128,220 Z" fill="#1E293B" opacity="0.6" />
          <line x1="150" y1="220" x2="188" y2="128" stroke="#94A3B8" strokeWidth="1.5" opacity="0.5" />
          <line x1="250" y1="220" x2="212" y2="128" stroke="#94A3B8" strokeWidth="1.5" opacity="0.5" />
        </svg>
        {/* Keep top-left clear for the card favorite button */}
        <div className="relative z-10 flex items-center justify-start text-[11px] font-mono tabular-nums text-white/85" dir="ltr">
          <span className="ml-auto">4K · 30fps</span>
        </div>
        <div className="relative z-10 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 backdrop-blur-sm">
            <Play className="h-4 w-4 fill-white text-white" />
          </span>
        </div>
        {!compact && (
          <div className="relative z-10 flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] font-medium text-white/90 tabular-nums" dir="ltr">
              {formatDuration(durationSec)}
            </span>
            <div className="flex h-4 flex-1 items-end gap-0.5 opacity-80" aria-hidden="true">
              {[25, 45, 70, 55, 90, 60, 40, 80, 95, 50, 35, 65, 85, 45, 60, 75, 40, 55].map((h, i) => (
                <span key={i} className="flex-1 rounded-sm bg-amber-300/75" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (kind === 'video_cafe') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#2C1A12] via-[#4A2B1D] to-[#1F1410] p-3.5 text-white">
        <svg
          viewBox="0 0 400 220"
          className="absolute inset-0 h-full w-full opacity-50"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="95" cy="75" r="70" fill="#F59E0B" opacity="0.22" />
          <circle cx="310" cy="145" r="90" fill="#D97706" opacity="0.18" />
          <rect x="44" y="135" width="312" height="5" rx="2" fill="#FDE68A" opacity="0.3" />
          <path d="M168,135 L178,95 L222,95 L232,135 Z" fill="#B45309" opacity="0.45" />
          <path d="M188,88 Q184,65 196,55 M204,88 Q208,65 198,52" stroke="#FDE68A" strokeWidth="2" fill="none" opacity="0.55" />
        </svg>
        {/* Keep top-left clear for the card favorite button */}
        <div className="relative z-10 flex items-center justify-start text-[11px] font-mono tabular-nums text-amber-100/85" dir="ltr">
          <span className="ml-auto">1080p · 60fps</span>
        </div>
        <div className="relative z-10 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 backdrop-blur-sm">
            <Play className="h-4 w-4 fill-white text-white" />
          </span>
        </div>
        {!compact && (
          <div className="relative z-10 flex items-center gap-2 text-[11px] text-amber-100/90">
            <span className="font-mono tabular-nums" dir="ltr">۰۰:۱۵</span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full w-2/5 bg-amber-300" />
            </span>
            <span className="font-mono tabular-nums" dir="ltr">{formatDuration(durationSec)}</span>
          </div>
        )}
      </div>
    );
  }

  if (kind === 'doc_receipt') {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#ECEEF2] p-3 dark:bg-[#191D24]">
        <div className="w-full max-w-[200px] rounded-md border border-[#D1D5DB] bg-white px-3 py-2.5 shadow-sm text-[#1F2937] dark:border-[#2C3340] dark:bg-[#202630] dark:text-[#E5E7EB]">
          <div className="mb-1.5 flex items-center justify-between border-b border-dashed border-[#CBD5E1] pb-1.5 dark:border-[#374151]">
            <FileText className="h-3.5 w-3.5 text-[#64748B]" />
            <span className="font-mono text-[10px] text-[#64748B] tabular-nums" dir="ltr">INV-1405</span>
          </div>
          <p className="text-[11px] font-semibold leading-4">فاکتور پذیرایی جلسه</p>
          <div className="mt-1.5 space-y-1 text-[10px] leading-4 text-[#6B7280] dark:text-[#9CA3AF]">
            <div className="flex justify-between gap-2">
              <span className="truncate">چای زعفران</span>
              <span className="shrink-0 font-mono tabular-nums">۳۲۰,۰۰۰</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="truncate">شیرینی سنتی</span>
              <span className="shrink-0 font-mono tabular-nums">۴۸۰,۰۰۰</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="truncate">قهوه ترک</span>
              <span className="shrink-0 font-mono tabular-nums">۲۱۰,۰۰۰</span>
            </div>
          </div>
          <div className="mt-1.5 flex justify-between border-t border-[#E5E7EB] pt-1.5 text-[10px] font-bold dark:border-[#374151]">
            <span>جمع کل</span>
            <span className="font-mono tabular-nums">۱,۰۱۰,۰۰۰ ت</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'screenshot_ticket') {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#EFF6FF] to-[#E2E8F0] p-3 dark:from-[#121926] dark:to-[#171C24]">
        <div className="w-full max-w-[208px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 shadow-sm text-[#0F172A] dark:border-[#2C3546] dark:bg-[#1E2530] dark:text-[#F1F5F9]">
          <div className="flex items-center justify-between text-[10px] text-[#2563EB] dark:text-[#60A5FA]">
            <span className="font-semibold">کارت پرواز</span>
            <Plane className="h-3.5 w-3.5" />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <p className="font-mono text-sm font-bold leading-none" dir="ltr">THR</p>
              <p className="mt-1 text-[10px] text-[#64748B] dark:text-[#94A3B8]">تهران</p>
            </div>
            <div className="mx-2 flex-1 border-t border-dashed border-[#94A3B8]" />
            <div className="text-left">
              <p className="font-mono text-sm font-bold leading-none" dir="ltr">SYZ</p>
              <p className="mt-1 text-[10px] text-[#64748B] dark:text-[#94A3B8]">شیراز</p>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-2 text-[10px] dark:border-[#334155]">
            <div>
              <span className="block text-[#64748B]">گیت</span>
              <span className="font-mono font-semibold" dir="ltr">B14</span>
            </div>
            <div>
              <span className="block text-[#64748B]">صندلی</span>
              <span className="font-mono font-semibold" dir="ltr">12A</span>
            </div>
            <div className="text-left">
              <span className="block text-[#64748B]">ساعت</span>
              <span className="font-mono font-semibold tabular-nums">۰۸:۳۰</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'map_trail') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#EEF2E6] p-3.5 dark:bg-[#161D17]">
        <svg
          viewBox="0 0 320 220"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path d="M-10,180 Q70,130 150,150 T330,110" fill="none" stroke="#94A88B" strokeWidth="1" opacity="0.55" />
          <path d="M-10,145 Q90,95 160,115 T330,75" fill="none" stroke="#94A88B" strokeWidth="1" opacity="0.55" />
          <path d="M-10,110 Q100,60 175,85 T330,45" fill="none" stroke="#94A88B" strokeWidth="1" opacity="0.55" />
          <path d="M40,190 C85,155 120,145 148,118 C178,90 212,92 252,54" fill="none" stroke="#059669" strokeWidth="3" strokeDasharray="6 4" strokeLinecap="round" />
          <circle cx="40" cy="190" r="5" fill="#059669" />
          <circle cx="252" cy="54" r="6" fill="#059669" />
          <circle cx="252" cy="54" r="11" fill="#059669" opacity="0.2" />
        </svg>
        <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-[#065F46] dark:text-[#6EE7B7]">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            جبهه جنوبی دماوند
          </span>
        </div>
        {!compact && (
          <div className="relative z-10 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#334155] dark:text-[#CBD5E1]" dir="ltr">
            <span>4,200m</span>
            <span>6.4 km · +1,180m</span>
          </div>
        )}
      </div>
    );
  }

  if (kind === 'blueprint_courtyard') {
    return (
      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#172554] p-3.5 text-[#BFDBFE]">
        <svg
          viewBox="0 0 320 220"
          className="absolute inset-0 h-full w-full opacity-75"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <pattern id="bpGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#60A5FA" strokeWidth="0.4" opacity="0.25" />
            </pattern>
          </defs>
          <rect width="320" height="220" fill="url(#bpGrid)" />
          <rect x="44" y="34" width="232" height="152" fill="none" stroke="#93C5FD" strokeWidth="1.5" />
          <rect x="116" y="76" width="88" height="68" fill="#1D4ED8" fillOpacity="0.35" stroke="#BFDBFE" strokeWidth="1.2" />
          <path d="M132,34 L160,18 L188,34" fill="none" stroke="#93C5FD" strokeWidth="1.2" />
          <line x1="44" y1="110" x2="276" y2="110" stroke="#93C5FD" strokeWidth="0.7" strokeDasharray="4 4" />
          <line x1="160" y1="34" x2="160" y2="186" stroke="#93C5FD" strokeWidth="0.7" strokeDasharray="4 4" />
          <circle cx="80" cy="70" r="8" fill="none" stroke="#93C5FD" strokeWidth="1" />
          <circle cx="240" cy="70" r="8" fill="none" stroke="#93C5FD" strokeWidth="1" />
          <circle cx="80" cy="150" r="8" fill="none" stroke="#93C5FD" strokeWidth="1" />
          <circle cx="240" cy="150" r="8" fill="none" stroke="#93C5FD" strokeWidth="1" />
        </svg>
        <div className="relative z-10 flex items-center justify-between text-[10px] font-mono tabular-nums" dir="ltr">
          <span>SCALE 1:100</span>
          <span>NORTH</span>
        </div>
        {!compact && <div className="relative z-10 text-xs font-medium text-white/90 truncate">{title}</div>}
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#FEFCE8] p-3 dark:bg-[#232018]">
      <div className="w-full max-w-[200px] rounded-lg border border-[#FDE68A] bg-white/95 px-3 py-2.5 shadow-sm text-[#422006] dark:border-[#4D4226] dark:bg-[#2B261C] dark:text-[#FEF3C7]">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
          <StickyNote className="h-3.5 w-3.5" />
          <span>دستور خانوادگی</span>
        </div>
        <p className="text-[11px] font-bold">تهچین زعفرانی</p>
        <ul className="mt-1.5 space-y-0.5 text-[10px] leading-4 text-[#78350F] dark:text-[#FDE68A]/85">
          <li>برنج ایرانی · ۳ پیمانه</li>
          <li>ماست چکیده · ۱ لیوان</li>
          <li>زعفران دم‌کرده · ۴ قاشق</li>
          <li>زمان دم · ۶۰ دقیقه ملایم</li>
        </ul>
      </div>
    </div>
  );
}

export function MediaVisual({ item, className = '', compact = false }: MediaVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (item.imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#ECEEF2] dark:bg-[#161920] ${className}`}>
        <img
          src={item.imageUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {item.mediaType === 'video' && (
          <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/70 via-transparent to-transparent p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#111827]">
              <Play className="h-3.5 w-3.5 fill-current" />
            </span>
            {item.durationSec && (
              <span className="font-mono text-xs font-medium text-white tabular-nums" dir="ltr">
                {formatDuration(item.durationSec)}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  if (item.visualKind) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <CustomVisualArtwork
          kind={item.visualKind}
          title={item.title}
          durationSec={item.durationSec}
          compact={compact}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-[#E2E8F0] to-[#CBD5E1] p-4 text-center text-sm font-medium text-[#334155] dark:from-[#1E242E] dark:to-[#13171F] dark:text-[#94A3B8] ${className}`}
    >
      <span className="line-clamp-2">{item.title}</span>
    </div>
  );
}
