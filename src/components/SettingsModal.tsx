import { useState, type FormEvent } from 'react';
import { Mic, Plus, Trash2, UserX, Volume2, X } from 'lucide-react';
import { ALL_CATEGORIES } from '../../server/questions';
import type {
  GameMode,
  LanguageCode,
  QuestionCategory,
  RoomSettings,
  RoomState,
} from '../../shared/types';
import { getTranslations } from '../i18n/translations';
import type { VoiceStatus } from '../utils/voiceClient';

interface SettingsModalProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  soundEnabled: boolean;
  soundVolume: number;
  onChangeSoundEnabled: (enabled: boolean) => void;
  onChangeSoundVolume: (vol: number) => void;
  voiceStatus: VoiceStatus;
  onSelectMicDevice: (deviceId: string) => void;
  onToggleMicTest: () => void;
  room: RoomState | null;
  currentPlayerId: string | null;
  onUpdateRoomSettings: (patch: Partial<RoomSettings>) => void;
  onAddCustomQuestion: (input: {
    textAr: string;
    category: QuestionCategory;
    type: 'truth' | 'dare';
  }) => void;
  onRemoveCustomQuestion: (questionId: string) => void;
  onKickPlayer: (playerId: string) => void;
  onEndGameToLobby: () => void;
  onClose: () => void;
}

export function SettingsModal({
  lang,
  onChangeLang,
  soundEnabled,
  soundVolume,
  onChangeSoundEnabled,
  onChangeSoundVolume,
  voiceStatus,
  onSelectMicDevice,
  onToggleMicTest,
  room,
  currentPlayerId,
  onUpdateRoomSettings,
  onAddCustomQuestion,
  onRemoveCustomQuestion,
  onKickPlayer,
  onEndGameToLobby,
  onClose,
}: SettingsModalProps) {
  const t = getTranslations(lang);
  const [customText, setCustomText] = useState('');
  const [customCategory, setCustomCategory] = useState<QuestionCategory>('friends');
  const [customType, setCustomType] = useState<'truth' | 'dare'>('truth');

  const isOwner = Boolean(room && currentPlayerId && room.ownerId === currentPlayerId);

  const handleAddQuestion = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = customText.trim();
    if (cleaned.length < 5) return;
    onAddCustomQuestion({
      textAr: cleaned,
      category: customCategory,
      type: customType,
    });
    setCustomText('');
  };

  const toggleCategory = (cat: QuestionCategory) => {
    if (!room || !isOwner) return;
    const exists = room.settings.selectedCategories.includes(cat);
    const next = exists
      ? room.settings.selectedCategories.filter((c) => c !== cat)
      : [...room.settings.selectedCategories, cat];
    if (next.length > 0) {
      onUpdateRoomSettings({ selectedCategories: next });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#10121e] p-5 shadow-2xl sm:p-7">
        <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="text-xl font-extrabold text-white">{t.settings}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Language */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-200">{t.languageSettings}</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChangeLang('ar')}
                className={`min-h-[44px] rounded-2xl border px-4 py-2 text-sm font-bold ${
                  lang === 'ar'
                    ? 'border-blue-500 bg-blue-600/20 text-white'
                    : 'border-white/10 bg-[#090a12] text-slate-300'
                }`}
              >
                {t.arabicEgypt}
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`min-h-[44px] rounded-2xl border px-4 py-2 text-sm font-bold ${
                  lang === 'en'
                    ? 'border-blue-500 bg-blue-600/20 text-white'
                    : 'border-white/10 bg-[#090a12] text-slate-300'
                }`}
              >
                {t.englishOption}
              </button>
            </div>
          </section>

          {/* Sound Effects */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="text-sm font-extrabold text-slate-200">{t.soundSettings}</h3>
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#090a12] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Volume2 className="h-4 w-4 text-blue-400" />
                <span className="text-sm font-semibold text-slate-200">{t.soundEffects}</span>
              </div>
              <button
                type="button"
                onClick={() => onChangeSoundEnabled(!soundEnabled)}
                className={`min-w-[64px] rounded-xl px-3 py-1.5 text-xs font-bold ${
                  soundEnabled ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-400'
                }`}
              >
                {soundEnabled ? (lang === 'ar' ? 'شغال' : 'ON') : lang === 'ar' ? 'مقفول' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center gap-4 px-1">
              <span className="text-xs font-semibold text-slate-400">{t.soundVolume}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={soundVolume}
                onChange={(e) => onChangeSoundVolume(Number(e.target.value))}
                className="flex-1 accent-blue-500"
              />
            </div>
          </section>

          {/* Microphone & Test */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="text-sm font-extrabold text-slate-200">{t.micSettings}</h3>
            {voiceStatus.devices.length > 0 && (
              <div>
                <label htmlFor="mic-device-select" className="mb-1.5 block text-xs text-slate-400">
                  {t.micDevice}
                </label>
                <select
                  id="mic-device-select"
                  value={voiceStatus.selectedDeviceId}
                  onChange={(e) => onSelectMicDevice(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090a12] px-3 text-sm text-white"
                >
                  {voiceStatus.devices.map((dev, i) => (
                    <option key={dev.deviceId || i} value={dev.deviceId}>
                      {dev.label || `${t.micDevice} ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#090a12] p-3.5">
              <button
                type="button"
                onClick={onToggleMicTest}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold ${
                  voiceStatus.isTestingMic
                    ? 'bg-rose-600 text-white'
                    : 'bg-violet-600 text-white hover:bg-violet-500'
                }`}
              >
                <Mic className="h-4 w-4" />
                <span>{voiceStatus.isTestingMic ? t.stopMicTest : t.testMic}</span>
              </button>

              <div className="flex-1 min-w-[140px]">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-blue-500 transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.04, voiceStatus.testLevel)})` }}
                  />
                </div>
                {voiceStatus.isTestingMic && (
                  <p className="mt-1.5 text-[11px] text-slate-400">{t.micTestActiveHint}</p>
                )}
              </div>
            </div>
          </section>

          {/* Room-specific rules, categories & custom questions */}
          {room && (
            <>
              <section className="space-y-3 border-t border-white/10 pt-5">
                <h3 className="text-sm font-extrabold text-slate-200">{t.gameRulesLabel}</h3>
                {isOwner && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['truth', 'truth_or_dare'] as GameMode[]).map((gm) => (
                        <button
                          key={gm}
                          type="button"
                          onClick={() => onUpdateRoomSettings({ gameMode: gm })}
                          className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${
                            room.settings.gameMode === gm
                              ? 'border-blue-500 bg-blue-600/20 text-white'
                              : 'border-white/10 bg-[#090a12] text-slate-300'
                          }`}
                        >
                          {gm === 'truth' ? t.modeTruthOnly : t.modeTruthOrDare}
                        </button>
                      ))}
                    </div>

                    <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#090a12] px-4 py-3 text-xs font-semibold text-slate-200">
                      <span>{t.allowAnyPlayerToSpin}</span>
                      <input
                        type="checkbox"
                        checked={room.settings.allowAnyPlayerToSpin}
                        onChange={(e) =>
                          onUpdateRoomSettings({ allowAnyPlayerToSpin: e.target.checked })
                        }
                        className="h-4 w-4 accent-blue-500"
                      />
                    </label>

                    <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#090a12] px-4 py-3 text-xs font-semibold text-slate-200">
                      <span>{t.ownerControlsVoice}</span>
                      <input
                        type="checkbox"
                        checked={room.settings.ownerControlsVoice}
                        onChange={(e) =>
                          onUpdateRoomSettings({ ownerControlsVoice: e.target.checked })
                        }
                        className="h-4 w-4 accent-violet-500"
                      />
                    </label>

                    {room.phase === 'playing' && (
                      <button
                        type="button"
                        onClick={() => {
                          onEndGameToLobby();
                          onClose();
                        }}
                        className="min-h-[42px] w-full rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
                      >
                        {t.endGameToLobby}
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Categories */}
              <section className="space-y-3 border-t border-white/10 pt-5">
                <h3 className="text-sm font-extrabold text-slate-200">{t.categoriesLabel}</h3>
                <div className="flex flex-wrap gap-2">
                  {ALL_CATEGORIES.map((cat) => {
                    const active = room.settings.selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={!isOwner}
                        onClick={() => toggleCategory(cat)}
                        className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/20 text-blue-100'
                            : 'border-white/10 bg-[#090a12] text-slate-400'
                        } disabled:cursor-default`}
                      >
                        {t.categories[cat]}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Custom Questions */}
              <section className="space-y-3 border-t border-white/10 pt-5">
                <h3 className="text-sm font-extrabold text-slate-200">{t.customQuestionsLabel}</h3>
                <form onSubmit={handleAddQuestion} className="space-y-2.5">
                  <input
                    type="text"
                    maxLength={220}
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder={t.addCustomQuestionPlaceholder}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#090a12] px-3.5 text-sm text-white placeholder:text-slate-500"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value as QuestionCategory)}
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#090a12] px-3 text-xs font-bold text-slate-200"
                    >
                      {ALL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {t.categories[c]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={customType}
                      onChange={(e) => setCustomType(e.target.value as 'truth' | 'dare')}
                      className="min-h-[40px] rounded-xl border border-white/15 bg-[#090a12] px-3 text-xs font-bold text-slate-200"
                    >
                      <option value="truth">{t.truthTag}</option>
                      <option value="dare">{t.dareTag}</option>
                    </select>
                    <button
                      type="submit"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white hover:bg-violet-500"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t.addQuestionBtn}</span>
                    </button>
                  </div>
                </form>

                {room.customQuestions.length > 0 && (
                  <ul className="max-h-44 space-y-2 overflow-y-auto pt-1">
                    {room.customQuestions.map((q) => (
                      <li
                        key={q.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090a12] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-100">{q.textAr}</p>
                          <span className="text-[11px] text-slate-400">
                            {t.categories[q.category]} · {q.addedBy}
                          </span>
                        </div>
                        {isOwner && (
                          <button
                            type="button"
                            aria-label="Remove custom question"
                            onClick={() => onRemoveCustomQuestion(q.id)}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Owner Kick Players */}
              {isOwner && room.players.length > 1 && (
                <section className="space-y-2.5 border-t border-white/10 pt-5">
                  <h3 className="text-sm font-extrabold text-slate-200">{t.playersConnected}</h3>
                  <div className="flex flex-wrap gap-2">
                    {room.players
                      .filter((p) => p.id !== currentPlayerId)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onKickPlayer(p.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
                        >
                          <UserX className="h-3.5 w-3.5" />
                          <span>
                            {t.kickPlayer} {p.name}
                          </span>
                        </button>
                      ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
