import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Users } from 'lucide-react';
import { normalizeRoomCode } from '../../shared/bottleMath';
import type { AvatarId, LanguageCode } from '../../shared/types';
import { getTranslations } from '../i18n/translations';
import { AVATAR_IDS, PlayerAvatar } from './PlayerAvatar';

interface JoinRoomViewProps {
  lang: LanguageCode;
  initialCode: string;
  initialName: string;
  initialAvatar: AvatarId;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onSubmit: (payload: { code: string; name: string; avatar: AvatarId }) => void;
}

export function JoinRoomView({
  lang,
  initialCode,
  initialName,
  initialAvatar,
  loading,
  error,
  onBack,
  onSubmit,
}: JoinRoomViewProps) {
  const t = getTranslations(lang);
  const [code, setCode] = useState(normalizeRoomCode(initialCode));
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarId>(initialAvatar);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeRoomCode(code);
    const cleanName = name.replace(/\s+/g, ' ').trim();
    if (cleanCode.length < 4) {
      setLocalError(
        lang === 'ar' ? 'اكتب كود الغرفة الصحيح (٤ إلى ٨ حروف)' : 'Enter a valid room code',
      );
      return;
    }
    if (cleanName.length < 2) {
      setLocalError(
        lang === 'ar'
          ? 'اكتب اسمك (حرفين على الأقل) قبل الدخول'
          : 'Enter your display name (at least 2 characters)',
      );
      return;
    }
    setLocalError(null);
    onSubmit({ code: cleanCode, name: cleanName, avatar });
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

        <h1 className="mb-6 text-2xl font-extrabold text-white">{t.joinRoom}</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="join-room-code" className="mb-2 block text-sm font-bold text-slate-200">
              {t.roomCodeLabel}
            </label>
            <input
              id="join-room-code"
              type="text"
              maxLength={8}
              dir="ltr"
              value={code}
              onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
              placeholder={t.roomCodePlaceholder}
              className="font-code min-h-[50px] w-full rounded-2xl border border-white/15 bg-[#090a12] px-4 py-3 text-center text-xl font-bold tracking-[0.25em] text-blue-300 uppercase placeholder:tracking-normal placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="join-player-name" className="mb-2 block text-sm font-bold text-slate-200">
              {t.playerNameLabel}
            </label>
            <input
              id="join-player-name"
              type="text"
              maxLength={22}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.playerNamePlaceholder}
              className="min-h-[48px] w-full rounded-2xl border border-white/15 bg-[#090a12] px-4 py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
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
                        ? 'border-violet-400 bg-violet-500/15'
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
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-violet-600/25 transition-colors hover:bg-violet-500 disabled:opacity-60"
          >
            <Users className="h-5 w-5" />
            <span>{loading ? '...' : t.joinRoomSubmit}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
