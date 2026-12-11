import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, PlusCircle } from 'lucide-react';
import type { AvatarId, GameMode, LanguageCode } from '../../shared/types';
import { getTranslations } from '../i18n/translations';
import { AVATAR_IDS, PlayerAvatar } from './PlayerAvatar';

interface CreateRoomViewProps {
  lang: LanguageCode;
  initialName: string;
  initialAvatar: AvatarId;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (payload: { name: string; avatar: AvatarId; gameMode: GameMode }) => void;
}

export function CreateRoomView({
  lang,
  initialName,
  initialAvatar,
  loading,
  error,
  onBack,
  onSubmit,
}: CreateRoomViewProps) {
  const t = getTranslations(lang);
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarId>(initialAvatar);
  const [gameMode, setGameMode] = useState<GameMode>('truth');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) {
      setLocalError(
        lang === 'ar'
          ? 'اكتب اسمك (حرفين على الأقل) عشان صحابك يعرفوك'
          : 'Please enter a display name (at least 2 characters)',
      );
      return;
    }
    setLocalError(null);
    onSubmit({ name: cleaned, avatar, gameMode });
  };

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const shownError = localError || error;

  return (
    <div className="relative z-20 flex min-h-dvh items-center justify-center bg-[#07070b]/92 px-4 py-8">
      <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-[#10121e] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"
          >
            <BackIcon className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
          <span className="font-brand text-sm font-bold text-slate-400">H0M SPIN &amp; TRUTH</span>
        </div>

        <h1 className="mb-6 text-2xl font-extrabold text-white">{t.createRoom}</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="create-player-name" className="mb-2 block text-sm font-bold text-slate-200">
              {t.playerNameLabel}
            </label>
            <input
              id="create-player-name"
              type="text"
              maxLength={22}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.playerNamePlaceholder}
              className="min-h-[48px] w-full rounded-2xl border border-white/15 bg-[#090a12] px-4 py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-2.5 block text-sm font-bold text-slate-200">{t.gameModeLabel}</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setGameMode('truth')}
                className={`min-h-[46px] rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors ${
                  gameMode === 'truth'
                    ? 'border-blue-500 bg-blue-600/20 text-white'
                    : 'border-white/10 bg-[#090a12] text-slate-300 hover:border-white/25'
                }`}
              >
                {t.modeTruthOnly}
              </button>
              <button
                type="button"
                onClick={() => setGameMode('truth_or_dare')}
                className={`min-h-[46px] rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors ${
                  gameMode === 'truth_or_dare'
                    ? 'border-violet-500 bg-violet-600/20 text-white'
                    : 'border-white/10 bg-[#090a12] text-slate-300 hover:border-white/25'
                }`}
              >
                {t.modeTruthOrDare}
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2.5 block text-sm font-bold text-slate-200">{t.chooseAvatar}</span>
            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
              {AVATAR_IDS.map((id) => {
                const selected = avatar === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={t.avatars[id]}
                    aria-pressed={selected}
                    onClick={() => setAvatar(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition-colors ${
                      selected
                        ? 'border-blue-400 bg-blue-500/15'
                        : 'border-white/10 bg-[#090a12] hover:border-white/25'
                    }`}
                  >
                    <PlayerAvatar avatar={id} size={40} />
                    <span className="w-full truncate text-center text-[11px] font-semibold text-slate-300">
                      {t.avatars[id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {shownError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-semibold text-rose-200"
            >
              {shownError}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-blue-600/25 transition-colors hover:bg-blue-500 disabled:opacity-60"
          >
            <PlusCircle className="h-5 w-5" />
            <span>{loading ? '...' : t.createRoomSubmit}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
