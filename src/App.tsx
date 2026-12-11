import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { canPlayerSpeak, normalizeRoomCode } from '../shared/bottleMath';
import type {
  AvatarId,
  GameMode,
  LanguageCode,
  QuestionCategory,
  RoomJoinedAck,
  RoomSettings,
  RoomState,
  VoiceMode,
} from '../shared/types';
import { CreateRoomView } from './components/CreateRoomView';
import { GameTableView } from './components/GameTableView';
import { Homepage } from './components/Homepage';
import { JoinRoomView } from './components/JoinRoomView';
import { SettingsModal } from './components/SettingsModal';
import { WaitingLobby } from './components/WaitingLobby';
import { getTranslations } from './i18n/translations';
import { soundFx } from './utils/soundFx';
import { voiceClient, type VoiceStatus } from './utils/voiceClient';

type ScreenView = 'home' | 'create' | 'join' | 'lobby' | 'game';

const BottleStage3D = lazy(() =>
  import('./components/BottleStage3D').then(({ BottleStage3D: Stage }) => ({ default: Stage })),
);

const EMPTY_SPIN = {
  spinId: '',
  initiatedBy: '',
  startAngle: Math.PI / 2,
  targetAngle: Math.PI / 2,
  startedAt: 0,
  durationMs: 0,
  isSpinning: false,
  questionerId: null,
  answererId: null,
};

export default function App() {
  const [lang, setLang] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('h0m_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  const [view, setView] = useState<ScreenView>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) return 'join';
    if (params.get('autostart') === '1') return 'create';
    return 'home';
  });

  const [inviteCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') || '');
  });

  const [savedName, setSavedName] = useState<string>(
    () => localStorage.getItem('h0m_player_name') || '',
  );
  const [savedAvatar, setSavedAvatar] = useState<AvatarId>(
    () => (localStorage.getItem('h0m_player_avatar') as AvatarId) || 'crown',
  );

  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [is3DReady, setIs3DReady] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.65);

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>({
    mode: 'idle',
    micEnabled: false,
    incomingMuted: false,
    isSpeaking: false,
    localLevel: 0,
    errorMessage: null,
    devices: [],
    selectedDeviceId: '',
    isTestingMic: false,
    testLevel: 0,
  });

  const socketRef = useRef<Socket | null>(null);

  // Keep the initial UI responsive: ThreeJS and the 3D scene are fetched after
  // the first paint, while the game remains fully usable during the handoff.
  useEffect(() => {
    const start3D = () => setIs3DReady(true);
    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(start3D, { timeout: 1200 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timeoutId = setTimeout(start3D, 0);
    return () => clearTimeout(timeoutId);
  }, []);

  // Keep HTML dir & lang synced with user language selection
  useEffect(() => {
    document.documentElement.lang = lang === 'ar' ? 'ar' : 'en';
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('h0m_lang', lang);
  }, [lang]);

  // Expose high-level app state for automated accessibility & verification
  useEffect(() => {
    document.body.dataset.state =
      view === 'game' ? 'playing' : view === 'lobby' ? 'lobby' : 'title';
  }, [view]);

  useEffect(() => {
    soundFx.enabled = soundEnabled;
    soundFx.volume = soundVolume;
  }, [soundEnabled, soundVolume]);

  useEffect(() => {
    return voiceClient.subscribe(setVoiceStatus);
  }, []);

  // Enforce speaking turns on local microphone whenever room state or voice mode updates
  useEffect(() => {
    if (!room || !playerId) {
      voiceClient.setSpeakingAllowed(true);
      return;
    }
    voiceClient.setSpeakingAllowed(canPlayerSpeak(playerId, room));
  }, [room, playerId]);

  // Persistent Socket.IO connection with automatic room reconnection
  useEffect(() => {
    const socket = io(import.meta.env.VITE_BACKEND_URL || 'https://h0m-spin-truth-server.noconfig.online', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      const storedRoom = sessionStorage.getItem('h0m_room_code');
      const storedToken = sessionStorage.getItem('h0m_reconnect_token');
      const storedName = localStorage.getItem('h0m_player_name') || '';
      const storedAvatar = (localStorage.getItem('h0m_player_avatar') as AvatarId) || 'crown';

      // Socket.IO reconnects with a new socket ID: it must rejoin the room on
      // the server even when the previous room is still visible in React.
      if (storedRoom && storedToken) {
        socket.emit(
          'room:join',
          {
            code: storedRoom,
            name: storedName || 'لاعب',
            avatar: storedAvatar,
            reconnectToken: storedToken,
          },
          (ack: RoomJoinedAck) => {
            if (ack?.ok && ack.room && ack.playerId) {
              setRoom(ack.room);
              setPlayerId(ack.playerId);
              setView(ack.room.phase === 'playing' ? 'game' : 'lobby');
              void voiceClient.connect({
                socket,
                roomCode: ack.room.code,
                playerId: ack.playerId,
                reconnectToken: storedToken,
              });
            } else {
              sessionStorage.removeItem('h0m_room_code');
              sessionStorage.removeItem('h0m_reconnect_token');
              voiceClient.disconnect();
              setRoom(null);
              setPlayerId(null);
              setView('home');
            }
          },
        );
      }
    });

    socket.on('room:state', (nextRoom: RoomState) => {
      setRoom((prev) => {
        if (!prev?.spin.isSpinning && nextRoom.spin.isSpinning) {
          soundFx.playSpinStart();
        }
        return nextRoom;
      });
      setView(nextRoom.phase === 'playing' ? 'game' : 'lobby');
    });

    socket.on('room:kicked', () => {
      const t = getTranslations(
        (localStorage.getItem('h0m_lang') as LanguageCode) || 'ar',
      );
      voiceClient.disconnect();
      sessionStorage.removeItem('h0m_room_code');
      sessionStorage.removeItem('h0m_reconnect_token');
      setRoom(null);
      setPlayerId(null);
      setView('home');
      setError(t.kickedNotice);
    });

    return () => {
      voiceClient.disconnect();
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const handleCreateRoom = useCallback(
    (payload: { name: string; avatar: AvatarId; gameMode: GameMode }) => {
      const socket = socketRef.current;
      if (!socket) return;
      setLoading(true);
      setError(null);
      localStorage.setItem('h0m_player_name', payload.name);
      localStorage.setItem('h0m_player_avatar', payload.avatar);
      setSavedName(payload.name);
      setSavedAvatar(payload.avatar);

      socket.emit('room:create', payload, (ack: RoomJoinedAck) => {
        setLoading(false);
        if (!ack?.ok || !ack.room || !ack.playerId || !ack.reconnectToken) {
          setError(ack?.error || 'تعذر إنشاء الغرفة');
          return;
        }
        sessionStorage.setItem('h0m_room_code', ack.room.code);
        sessionStorage.setItem('h0m_reconnect_token', ack.reconnectToken);
        setRoom(ack.room);
        setPlayerId(ack.playerId);
        setView('lobby');
        void voiceClient.connect({
          socket,
          roomCode: ack.room.code,
          playerId: ack.playerId,
          reconnectToken: ack.reconnectToken,
        });
      });
    },
    [],
  );

  const handleJoinRoom = useCallback(
    (payload: { code: string; name: string; avatar: AvatarId }) => {
      const socket = socketRef.current;
      if (!socket) return;
      setLoading(true);
      setError(null);
      localStorage.setItem('h0m_player_name', payload.name);
      localStorage.setItem('h0m_player_avatar', payload.avatar);
      setSavedName(payload.name);
      setSavedAvatar(payload.avatar);

      socket.emit('room:join', payload, (ack: RoomJoinedAck) => {
        setLoading(false);
        if (!ack?.ok || !ack.room || !ack.playerId || !ack.reconnectToken) {
          setError(ack?.error || 'تعذر دخول الغرفة');
          return;
        }
        sessionStorage.setItem('h0m_room_code', ack.room.code);
        sessionStorage.setItem('h0m_reconnect_token', ack.reconnectToken);
        setRoom(ack.room);
        setPlayerId(ack.playerId);
        setView(ack.room.phase === 'playing' ? 'game' : 'lobby');
        void voiceClient.connect({
          socket,
          roomCode: ack.room.code,
          playerId: ack.playerId,
          reconnectToken: ack.reconnectToken,
        });
      });
    },
    [],
  );

  const handleLeaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    voiceClient.disconnect();
    sessionStorage.removeItem('h0m_room_code');
    sessionStorage.removeItem('h0m_reconnect_token');
    setRoom(null);
    setPlayerId(null);
    setError(null);
    setView('home');
  }, []);

  const handleStartGame = useCallback(() => {
    setError(null);
    socketRef.current?.emit('game:start', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleSpin = useCallback(() => {
    setError(null);
    socketRef.current?.emit('game:spin', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleChangeQuestion = useCallback(() => {
    socketRef.current?.emit('game:change-question', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleNextRound = useCallback(() => {
    socketRef.current?.emit('game:next-round', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleSetVoiceMode = useCallback((mode: VoiceMode) => {
    socketRef.current?.emit('room:voice-mode', mode, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<RoomSettings>) => {
    socketRef.current?.emit('room:settings', patch, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  }, []);

  const handleAddCustomQuestion = useCallback(
    (input: { textAr: string; category: QuestionCategory; type: 'truth' | 'dare' }) => {
      socketRef.current?.emit('question:add', input, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) setError(res.error);
      });
    },
    [],
  );

  const handleRemoveCustomQuestion = useCallback((questionId: string) => {
    socketRef.current?.emit('question:remove', questionId);
  }, []);

  const handleKickPlayer = useCallback((targetId: string) => {
    socketRef.current?.emit('room:kick', targetId);
  }, []);

  const handleEndGameToLobby = useCallback(() => {
    socketRef.current?.emit('game:end');
  }, []);

  const handleToggleMic = useCallback(() => {
    void voiceClient.setMicEnabled(!voiceStatus.micEnabled);
  }, [voiceStatus.micEnabled]);

  const handleToggleIncomingMute = useCallback(() => {
    voiceClient.setIncomingMuted(!voiceStatus.incomingMuted);
  }, [voiceStatus.incomingMuted]);

  const handleSpinTick = useCallback((speedRatio: number) => {
    soundFx.playSpinTick(speedRatio);
  }, []);

  const handleSpinVisualComplete = useCallback(() => {
    soundFx.playSpinSettle();
  }, []);

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#07070b]">
      {/* Persistent 3D Glass Bottle & Table Stage */}
      {is3DReady && (
        <Suspense fallback={null}>
          <BottleStage3D
            mode={view === 'game' ? 'game' : 'title'}
            spin={room?.spin ?? EMPTY_SPIN}
            players={room?.players ?? []}
            onTickSound={handleSpinTick}
            onSpinVisualComplete={handleSpinVisualComplete}
          />
        </Suspense>
      )}

      {view === 'home' && (
        <Homepage
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          onStartPlaying={() => {
            setError(null);
            setView('create');
          }}
          onCreateRoom={() => {
            setError(null);
            setView('create');
          }}
          onJoinRoom={() => {
            setError(null);
            setView('join');
          }}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'create' && (
        <CreateRoomView
          lang={lang}
          initialName={savedName}
          initialAvatar={savedAvatar}
          loading={loading}
          error={error}
          onBack={() => {
            setError(null);
            setView('home');
          }}
          onSubmit={handleCreateRoom}
        />
      )}

      {view === 'join' && (
        <JoinRoomView
          lang={lang}
          initialCode={inviteCode}
          initialName={savedName}
          initialAvatar={savedAvatar}
          loading={loading}
          error={error}
          onBack={() => {
            setError(null);
            setView('home');
          }}
          onSubmit={handleJoinRoom}
        />
      )}

      {view === 'lobby' && room && playerId && (
        <WaitingLobby
          lang={lang}
          room={room}
          currentPlayerId={playerId}
          voiceStatus={voiceStatus}
          error={error}
          onStartGame={handleStartGame}
          onLeaveRoom={handleLeaveRoom}
          onKickPlayer={handleKickPlayer}
          onToggleMic={handleToggleMic}
          onToggleIncomingMute={handleToggleIncomingMute}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'game' && room && playerId && (
        <GameTableView
          lang={lang}
          room={room}
          currentPlayerId={playerId}
          voiceStatus={voiceStatus}
          error={error}
          onSpin={handleSpin}
          onChangeQuestion={handleChangeQuestion}
          onNextRound={handleNextRound}
          onSetVoiceMode={handleSetVoiceMode}
          onToggleMic={handleToggleMic}
          onToggleIncomingMute={handleToggleIncomingMute}
          onSetPlayerVolume={(id, v) => voiceClient.setPlayerVolume(id, v)}
          getPlayerVolume={(id) => voiceClient.getPlayerVolume(id)}
          onOpenSettings={() => setShowSettings(true)}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {showSettings && (
        <SettingsModal
          lang={lang}
          onChangeLang={setLang}
          soundEnabled={soundEnabled}
          soundVolume={soundVolume}
          onChangeSoundEnabled={setSoundEnabled}
          onChangeSoundVolume={setSoundVolume}
          voiceStatus={voiceStatus}
          onSelectMicDevice={(id) => voiceClient.setSelectedDevice(id)}
          onToggleMicTest={() => void voiceClient.toggleMicTest(!voiceStatus.isTestingMic)}
          room={room}
          currentPlayerId={playerId}
          onUpdateRoomSettings={handleUpdateSettings}
          onAddCustomQuestion={handleAddCustomQuestion}
          onRemoveCustomQuestion={handleRemoveCustomQuestion}
          onKickPlayer={handleKickPlayer}
          onEndGameToLobby={handleEndGameToLobby}
          onClose={() => {
            if (voiceStatus.isTestingMic) void voiceClient.toggleMicTest(false);
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
}
