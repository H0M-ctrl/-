import { useEffect } from 'react';
import { ExternalLink, Globe, Play, PlusCircle, Settings, Users } from 'lucide-react';
import type { LanguageCode } from '../../shared/types';
import { getTranslations } from '../i18n/translations';

interface HomepageProps {
  lang: LanguageCode;
  onToggleLang: () => void;
  onStartPlaying: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenSettings: () => void;
}

export function Homepage({
  lang,
  onToggleLang,
  onStartPlaying,
  onCreateRoom,
  onJoinRoom,
  onOpenSettings,
}: HomepageProps) {
  const t = getTranslations(lang);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartPlaying();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartPlaying]);

  return (
    <div className="relative z-10 flex min-h-dvh flex-col justify-between px-4 py-4 sm:px-8 sm:py-6 pointer-events-none">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 40 40"
            className="h-10 w-10 shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="36" height="36" rx="10" fill="#111322" stroke="#6366f1" strokeWidth="1.5" />
            <path d="M12 28l16-16" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="28" cy="12" r="3" fill="#60a5fa" />
            <circle cx="12" cy="28" r="3" fill="#a855f7" />
          </svg>
          <div className="leading-tight">
            <span className="font-brand block text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              H0M SPIN &amp; TRUTH
            </span>
            <span className="text-xs text-slate-400">{t.brandBy}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={t.languageSettings}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/10 bg-[#10121e]/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-blue-400/50 hover:text-white whitespace-nowrap"
          >
            <Globe className="h-4 w-4 text-blue-400" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/10 bg-[#10121e]/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white whitespace-nowrap"
          >
            <Settings className="h-4 w-4 text-violet-400" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>
        </div>
      </header>

      {/* Hero Center Content positioned cleanly with clear view of the 3D bottle */}
      <main className="mx-auto my-auto flex w-full max-w-6xl flex-col items-start justify-center py-4 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8">
        <div className="w-full rounded-3xl border border-white/10 bg-[#0b0c15]/92 p-6 shadow-2xl sm:p-8 lg:col-span-5 pointer-events-auto">
          {/* Custom inline SVG lockup with explicit LTR for Latin brand text */}
          <div className="mb-4" dir="ltr">
            <svg viewBox="0 0 360 64" className="h-14 w-auto max-w-full" role="img" aria-label="H0M SPIN & TRUTH">
              <defs>
                <linearGradient id="h0mLogoGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="55%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#f8fafc" />
                </linearGradient>
              </defs>
              <text
                x={lang === 'ar' ? 356 : 0}
                y="34"
                textAnchor={lang === 'ar' ? 'end' : 'start'}
                fill="url(#h0mLogoGrad)"
                fontFamily="Outfit, sans-serif"
                fontWeight="800"
                fontSize="33"
                letterSpacing="-0.4"
              >
                H0M SPIN &amp; TRUTH
              </text>
              <text
                x={lang === 'ar' ? 356 : 2}
                y="56"
                textAnchor={lang === 'ar' ? 'end' : 'start'}
                fill="#94a3b8"
                fontFamily="Cairo, sans-serif"
                fontWeight="600"
                fontSize="14"
              >
                {lang === 'ar' ? 'أونلاين · صوت مباشر · زجاجة ثلاثية الأبعاد' : 'ONLINE MULTIPLAYER · LIVE VOICE · 3D BOTTLE'}
              </text>
            </svg>
          </div>

          <h1 className="text-2xl font-extrabold leading-snug text-white sm:text-3xl [text-wrap:balance]">
            {t.tagline}
          </h1>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              data-start="true"
              onClick={onStartPlaying}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-blue-600/25 transition-transform duration-150 hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>{t.startPlaying}</span>
            </button>

            <button
              type="button"
              onClick={onCreateRoom}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-violet-400/35 bg-violet-600/20 px-5 py-3 text-sm font-bold text-violet-100 transition-colors hover:bg-violet-600/30 whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 text-violet-300" />
              <span>{t.createRoom}</span>
            </button>

            <button
              type="button"
              onClick={onJoinRoom}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-[#151726] px-5 py-3 text-sm font-bold text-slate-100 transition-colors hover:border-blue-400/50 hover:bg-[#1c1f33] whitespace-nowrap"
            >
              <Users className="h-4 w-4 text-blue-300" />
              <span>{t.joinRoom}</span>
            </button>
          </div>

          <a
            href="https://h0m12.github.io/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-5 py-3 text-sm font-bold text-cyan-100 transition-colors hover:border-cyan-300/60 hover:bg-cyan-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
          >
            <ExternalLink className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>{lang === 'ar' ? 'التواصل مع المطور' : 'Contact the developer'}</span>
          </a>

          {/* Concise 3-step instructions */}
          <div className="mt-6 border-t border-white/10 pt-5">
            <h2 className="mb-3 text-sm font-bold text-slate-200">{t.howToPlayTitle}</h2>
            <ol className="space-y-2 text-sm leading-relaxed text-slate-300">
              {t.howToPlaySteps.map((step, index) => (
                <li key={index} className="flex items-start gap-2.5">
                  <span className="font-code mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/10 text-xs font-bold text-blue-300">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right/Left 3D breathing space so the live rotating glass bottle shines */}
        <div className="hidden lg:block lg:col-span-7" aria-hidden="true" />
      </main>

      {/* Bottom clean directional hint line */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-slate-400 pointer-events-auto">
        <div className="flex items-center gap-3">
          <span>{t.bottomPointerHint}</span>
          <span aria-hidden="true">·</span>
          <span>{t.mouthPointerHint}</span>
        </div>
        <span className="font-brand text-slate-500">H0M</span>
      </footer>
    </div>
  );
}
