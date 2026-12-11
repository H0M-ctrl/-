import { useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  Mic,
  MicOff,
  RefreshCw,
  RotateCw,
  Settings,
  SkipForward,
  Sliders,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { canPlayerSpeak, computeSeatAngle } from '../../shared/bottleMath';
import type { LanguageCode, RoomState, VoiceMode } from '../../shared/types';
import { getTranslations } from '../i18n/translations';
import type { VoiceStatus } from '../utils/voiceClient';
import { PlayerAvatar } from './PlayerAvatar';

interface GameTableViewProps {
  lang: LanguageCode;
  room: RoomState;
  currentPlayerId: string;
  voiceStatus: VoiceStatus;
  error: string | null;
  onSpin: () => void;
  onChangeQuestion: () => void;
  onNextRound: () => void;
  onSetVoiceMode: (mode: VoiceMode) => void;
  onToggleMic: () => void;
  onToggleIncomingMute: () => void;
  onSetPlayerVolume: (playerId: string, volume: number) => void;
  getPlayerVolume: (playerId: string) => number;
  onOpenSettings: () => void;
  onLeaveRoom: () => void;
}

export function GameTableView({
  lang,
  room,
  currentPlayerId,
  voiceStatus,
  error,
  onSpin,
  onChangeQuestion,
  onNextRound,
  onSetVoiceMode,
  onToggleMic,
  onToggleIncomingMute,
  onSetPlayerVolume,
  getPlayerVolume,
  onOpenSettings,
  onLeaveRoom,
}: GameTableViewProps) {
  const t = getTranslations(lang);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showMixer, setShowMixer] = useState(false);

  const isOwner = room.ownerId === currentPlayerId;
  const canSpin = !room.spin.isSpinning && (room.settings.allowAnyPlayerToSpin || isOwner);
  const canSpeakNow = canPlayerSpeak(currentPlayerId, room);

  const questioner = room.players.find((p) => p.id === room.spin.questionerId) ?? null;
  const answerer = room.players.find((p) => p.id === room.spin.answererId) ?? null;
  const showResult = !room.spin.isSpinning && Boolean(questioner && answerer);

  const canModifyQuestion =
    showResult &&
    (isOwner || currentPlayerId === questioner?.id || currentPlayerId === answerer?.id);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="pointer-events-none relative z-10 flex h-dvh w-full flex-col justify-between overflow-hidden">
      {/* Minimal Top HUD Strip */}
      <header className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0c0d16]/92 px-3 py-1.5">
          <span className="font-brand text-xs font-extrabold text-white sm:text-sm">H0M</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="tabular-nums text-xs font-bold text-slate-300">
            {t.roundLabel} {room.roundNumber}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={copyCode}
            className="font-code inline-flex items-center gap-1 text-xs font-bold text-blue-400 hover:text-blue-300"
            title={t.copyCode}
          >
            <span>{room.code}</span>
            {copiedCode ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMixer((s) => !s)}
            aria-label={t.playerVolumes}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#0c0d16]/92 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-blue-400/50"
          >
            <Sliders className="h-4 w-4 text-blue-400" />
            <span className="hidden sm:inline">{t.playerVolumes}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#0c0d16]/92 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-violet-400/50"
          >
            <Settings className="h-4 w-4 text-violet-400" />
            <span className="hidden sm:inline">{t.settings}</span>
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            aria-label={t.leaveRoom}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-[#1a0d16]/92 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-950"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Per-Player Volume Mixer Popover */}
      {showMixer && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="pointer-events-auto absolute top-16 end-4 z-30 w-72 rounded-2xl border border-white/15 bg-[#10121e] p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white">{t.playerVolumes}</h2>
            <button
              type="button"
              onClick={() => setShowMixer(false)}
              className="text-xs font-bold text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <div className="max-h-60 space-y-3 overflow-y-auto">
            {room.players
              .filter((p) => p.id !== currentPlayerId)
              .map((p) => (
                <div key={p.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">{p.name}</span>
                    <span className="font-code text-slate-400">
                      {Math.round(getPlayerVolume(p.id) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={getPlayerVolume(p.id)}
                    onChange={(e) => onSetPlayerVolume(p.id, Number(e.target.value))}
                    className="w-full accent-blue-500"
                  />
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Center Circular Table Arena with Polar Player Seats anchored to 3D table projection */}
      <div className="pointer-events-none absolute inset-0 mx-auto w-full max-w-5xl">
        {room.players.map((player, index) => {
          const theta = computeSeatAngle(index, room.players.length);
          const cos = Math.cos(theta);
          const sin = Math.sin(theta);

          const isAnswerer = showResult && player.id === answerer?.id;
          const isQuestioner = showResult && player.id === questioner?.id;
          const role = isAnswerer ? 'answerer' : isQuestioner ? 'questioner' : null;

          return (
            <div
              key={player.id}
              data-testid={`seat-${player.id}`}
              style={{
                left: `calc(50% + ${cos.toFixed(4)} * min(40vw, 29dvh))`,
                top: `calc(41% + ${sin.toFixed(4)} * min(38vw, 26dvh))`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-auto absolute flex flex-col items-center gap-1 text-center"
            >
              <PlayerAvatar
                avatar={player.avatar}
                size={44}
                isSpeaking={player.isSpeaking}
                roleHighlight={role}
              />

              <div
                className={`flex items-center gap-1 rounded-xl border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                  isAnswerer
                    ? 'border-blue-400 bg-blue-950/95 text-blue-100'
                    : isQuestioner
                      ? 'border-violet-400 bg-violet-950/95 text-violet-100'
                      : 'border-white/10 bg-[#0b0c16]/92 text-slate-200'
                }`}
              >
                <span className="max-w-[74px] truncate">{player.name}</span>
                {player.micEnabled ? (
                  <Mic className={`h-3 w-3 ${player.isSpeaking ? 'text-sky-400' : 'text-blue-400'}`} />
                ) : (
                  <MicOff className="h-3 w-3 text-slate-500" />
                )}
              </div>

              {(isAnswerer || isQuestioner) && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                    isAnswerer ? 'bg-blue-600 text-white' : 'bg-violet-600 text-white'
                  }`}
                >
                  {isAnswerer ? t.answererLabel : t.questionerLabel}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Unified Bottom Dock: Question Display, Spin & Game Controls, Live Voice Bar */}
      <footer
        data-testid="game-bottom-dock"
        className="game-bottom-dock relative z-20 pointer-events-auto mx-auto w-full max-w-4xl px-3 pb-3 sm:px-6 sm:pb-5"
      >
        <div className="rounded-3xl border border-white/12 bg-[#0b0c15]/95 p-3.5 shadow-2xl sm:p-4">
          {error && (
            <div
              role="alert"
              className="mb-2.5 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200"
            >
              {error}
            </div>
          )}

          {/* Question / Selection Panel */}
          {showResult && room.currentQuestion ? (
            <div
              data-testid="question-panel"
              className="question-panel mb-3 rounded-2xl border border-white/10 bg-[#121423] p-3.5"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold">
                  <span className="text-violet-300">{questioner?.name}</span>
                  <span className="text-slate-500">→</span>
                  <span className="text-blue-300">{answerer?.name}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <span>{t.categories[room.currentQuestion.category]}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      room.currentQuestion.type === 'dare' ? 'font-bold text-violet-300' : 'font-bold text-blue-300'
                    }
                  >
                    {room.currentQuestion.type === 'dare' ? t.dareTag : t.truthTag}
                  </span>
                </div>
              </div>

              <p
                data-testid="active-question-text"
                className="question-text break-words text-base font-extrabold leading-relaxed text-white sm:text-lg"
              >
                {lang === 'ar' ? room.currentQuestion.textAr : room.currentQuestion.textEn}
              </p>

              <div data-testid="question-actions" className="question-actions mt-3 flex flex-wrap items-center gap-2">
                {canModifyQuestion && (
                  <>
                    <button
                      type="button"
                      data-testid="change-question-btn"
                      onClick={onChangeQuestion}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-blue-400" />
                      <span>{t.changeQuestion}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="skip-question-btn"
                      onClick={onChangeQuestion}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                    >
                      <SkipForward className="h-3.5 w-3.5 text-violet-400" />
                      <span>{t.skipQuestion}</span>
                    </button>
                  </>
                )}

                {canSpin && (
                  <button
                    type="button"
                    data-testid="spin-again-btn"
                    onClick={onSpin}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{t.spinAgain}</span>
                  </button>
                )}

                {isOwner && (
                  <>
                    <button
                      type="button"
                      data-testid="next-round-btn"
                      onClick={onNextRound}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                    >
                      <span>{t.nextRound}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="return-to-chat-btn"
                      onClick={() => onSetVoiceMode('open')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
                    >
                      <Users className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{t.returnToFreeChat}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="mb-3 flex flex-col items-center justify-between gap-2.5 sm:flex-row">
              <p className="text-xs font-semibold text-slate-300 sm:text-sm">
                {room.spin.isSpinning ? t.spinningLabel : t.readyToSpinPrompt}
              </p>
              <button
                type="button"
                data-testid="spin-bottle-btn"
                disabled={!canSpin}
                onClick={onSpin}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-7 py-2.5 text-base font-extrabold text-white shadow-lg shadow-blue-600/25 transition-transform hover:bg-blue-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <RotateCw className={`h-5 w-5 ${room.spin.isSpinning ? 'animate-spin' : ''}`} />
                <span>{room.spin.isSpinning ? t.spinningLabel : t.spinButton}</span>
              </button>
            </div>
          )}

          {/* Voice Bar & Owner Voice Mode Controls */}
          <div data-testid="voice-controls" className="voice-controls flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-mic-btn"
                onClick={onToggleMic}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  voiceStatus.micEnabled
                    ? canSpeakNow
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'border border-amber-500/40 bg-amber-950/60 text-amber-200'
                    : 'border border-white/15 bg-[#161826] text-slate-200 hover:border-blue-400/40'
                }`}
              >
                {voiceStatus.micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                <span>
                  {voiceStatus.micEnabled
                    ? canSpeakNow
                      ? t.disableMic
                      : t.voiceModes[room.settings.voiceMode]
                    : t.enableMic}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleIncomingMute}
                aria-label={voiceStatus.incomingMuted ? t.unmuteIncoming : t.muteIncoming}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  voiceStatus.incomingMuted
                    ? 'border-amber-500/40 bg-amber-950/60 text-amber-200'
                    : 'border-white/15 bg-[#161826] text-slate-200'
                }`}
              >
                {voiceStatus.incomingMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              {voiceStatus.micEnabled && (
                <div className="flex items-center gap-1.5 px-1">
                  <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-sky-400 transition-transform duration-100 origin-left"
                      style={{ transform: `scaleX(${Math.max(0.08, voiceStatus.localLevel)})` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Voice Mode Switcher */}
            {isOwner ? (
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#161826] p-1">
                {(['open', 'question', 'answer', 'discussion'] as VoiceMode[]).map((vm) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => onSetVoiceMode(vm)}
                    className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      room.settings.voiceMode === vm
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.voiceModes[vm]}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-400">
                {t.voiceModeLabel}: <strong className="text-violet-300">{t.voiceModes[room.settings.voiceMode]}</strong>
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
