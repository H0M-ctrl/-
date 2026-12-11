import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Mic,
  MicOff,
  Play,
  Settings,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageCode, RoomState } from '../../shared/types';
import { getTranslations } from '../i18n/translations';
import type { VoiceStatus } from '../utils/voiceClient';
import { PlayerAvatar } from './PlayerAvatar';

interface WaitingLobbyProps {
  lang: LanguageCode;
  room: RoomState;
  currentPlayerId: string;
  voiceStatus: VoiceStatus;
  error: string | null;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onKickPlayer: (playerId: string) => void;
  onToggleMic: () => void;
  onToggleIncomingMute: () => void;
  onOpenSettings: () => void;
}

export function WaitingLobby({
  lang,
  room,
  currentPlayerId,
  voiceStatus,
  error,
  onStartGame,
  onLeaveRoom,
  onKickPlayer,
  onToggleMic,
  onToggleIncomingMute,
  onOpenSettings,
}: WaitingLobbyProps) {
  const t = getTranslations(lang);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isOwner = room.ownerId === currentPlayerId;
  const canStart = room.players.length >= 2;
  const inviteUrl = `${window.location.origin}${import.meta.env.BASE_URL}?room=${room.code}`;

  const copyText = async (value: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      if (type === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="relative z-20 min-h-dvh bg-[#07070b]/94 px-4 py-6 sm:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        {/* Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#10121e] px-5 py-4">
          <div>
            <h1 className="text-xl font-extrabold text-white sm:text-2xl">{t.waitingLobbyTitle}</h1>
            <p className="mt-0.5 text-xs text-slate-400">
              {room.settings.gameMode === 'truth_or_dare' ? t.modeTruthOrDare : t.modeTruthOnly}
              {' · '}
              <span className="tabular-nums">
                {room.players.length}/{room.settings.maxPlayers}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Settings className="h-4 w-4 text-violet-400" />
              <span>{t.settings}</span>
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.leaveRoom}</span>
            </button>
          </div>
        </header>

        {/* Room Code & Invite Card */}
        <section className="grid gap-4 rounded-3xl border border-white/10 bg-[#10121e] p-5 sm:p-6 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5">
            <span className="block text-xs font-semibold text-slate-400">{t.roomCodeTitle}</span>
            <div
              data-testid="lobby-room-code"
              dir="ltr"
              className="font-code mt-1 inline-block text-3xl font-extrabold tracking-[0.22em] text-blue-400 sm:text-4xl"
            >
              {room.code}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row md:col-span-7 md:justify-end">
            <button
              type="button"
              onClick={() => copyText(room.code, 'code')}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-white/15 bg-[#171a2b] px-4 py-2.5 text-sm font-bold text-slate-100 transition-colors hover:border-blue-400/50"
            >
              {copiedCode ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-blue-400" />}
              <span>{copiedCode ? t.copied : t.copyCode}</span>
            </button>

            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-violet-500"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              <span>{copiedLink ? t.inviteCopied : t.copyInviteLink}</span>
            </button>
          </div>
        </section>

        {/* Live Voice Control Strip */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#10121e] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white">{t.voiceChatTitle}</span>
            <span className="text-xs text-slate-400">
              {voiceStatus.mode === 'livekit'
                ? t.voiceConnectedLiveKit
                : voiceStatus.mode === 'webrtc-mesh'
                  ? t.voiceConnectedP2P
                  : t.voiceConnecting}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleMic}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                voiceStatus.micEnabled
                  ? 'bg-blue-600 text-white hover:bg-blue-500'
                  : 'border border-white/15 bg-[#171a2b] text-slate-200 hover:border-blue-400/40'
              }`}
            >
              {voiceStatus.micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span>{voiceStatus.micEnabled ? t.disableMic : t.enableMic}</span>
            </button>

            <button
              type="button"
              onClick={onToggleIncomingMute}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                voiceStatus.incomingMuted
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-white/15 bg-[#171a2b] text-slate-200 hover:border-white/30'
              }`}
            >
              {voiceStatus.incomingMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{voiceStatus.incomingMuted ? t.unmuteIncoming : t.muteIncoming}</span>
            </button>
          </div>
        </section>

        {voiceStatus.errorMessage === 'MIC_PERMISSION_DENIED' && (
          <div
            role="alert"
            className="rounded-2xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm font-semibold text-amber-200"
          >
            {t.micPermissionDenied}
          </div>
        )}

        {/* Connected Players List */}
        <section className="rounded-3xl border border-white/10 bg-[#10121e] p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white">
              {t.playersConnected} ({room.players.length})
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {room.players.map((p) => {
              const isMe = p.id === currentPlayerId;
              return (
                <div
                  key={p.id}
                  data-testid="lobby-player-card"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0a0b14] p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar
                      avatar={p.avatar}
                      size={46}
                      isSpeaking={p.isSpeaking}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">{p.name}</span>
                        {isMe && (
                          <span className="text-[11px] font-semibold text-blue-400">
                            ({lang === 'ar' ? 'أنت' : 'You'})
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                        {p.isOwner && (
                          <span className="inline-flex items-center gap-1 font-semibold text-violet-300">
                            <Crown className="h-3.5 w-3.5" />
                            {t.ownerBadge}
                          </span>
                        )}
                        {p.isOwner && <span aria-hidden="true">·</span>}
                        <span className={p.isConnected ? 'text-emerald-400' : 'text-slate-500'}>
                          {p.isConnected ? t.online : t.offline}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="flex flex-col items-end gap-1">
                      {p.micEnabled ? (
                        <Mic className={`h-4 w-4 ${p.isSpeaking ? 'text-sky-400' : 'text-blue-400'}`} />
                      ) : (
                        <MicOff className="h-4 w-4 text-slate-500" />
                      )}
                      {p.micEnabled && (
                        <div className="h-1 w-8 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-sky-400 transition-transform duration-100 origin-left"
                            style={{ transform: `scaleX(${Math.max(0.1, p.audioLevel)})` }}
                          />
                        </div>
                      )}
                    </div>

                    {isOwner && !p.isOwner && (
                      <button
                        type="button"
                        aria-label={`${t.kickPlayer} ${p.name}`}
                        onClick={() => onKickPlayer(p.id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 transition-colors hover:bg-rose-500/25"
                      >
                        <UserX className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-semibold text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Start Game / Waiting Footer */}
        <div className="flex flex-col items-center justify-between gap-3 rounded-3xl border border-white/10 bg-[#10121e] p-5 sm:flex-row">
          {isOwner ? (
            <>
              <p className="text-sm text-slate-300">
                {canStart
                  ? lang === 'ar'
                    ? 'الكل جاهز! اضغط ابدأ اللعبة للجلوس حوالين الترابيزة.'
                    : 'Everyone is ready! Start the match to gather around the table.'
                  : t.minPlayersNotice}
              </p>
              <button
                type="button"
                data-testid="start-game-btn"
                disabled={!canStart}
                onClick={onStartGame}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-8 py-3 text-base font-bold text-white shadow-lg shadow-blue-600/25 transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>{t.startGame}</span>
              </button>
            </>
          ) : (
            <p className="w-full text-center text-sm font-semibold text-slate-300">{t.waitingForOwner}</p>
          )}
        </div>
      </div>
    </div>
  );
}
