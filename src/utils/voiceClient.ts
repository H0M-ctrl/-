import { Room, RoomEvent, Track, RemoteParticipant } from 'livekit-client';
import type { Socket } from 'socket.io-client';

export interface VoiceStatus {
  mode: 'idle' | 'connecting' | 'livekit' | 'webrtc-mesh' | 'error';
  micEnabled: boolean;
  incomingMuted: boolean;
  isSpeaking: boolean;
  localLevel: number;
  errorMessage: string | null;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  isTestingMic: boolean;
  testLevel: number;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceClient {
  private socket: Socket | null = null;
  private roomCode = '';
  private playerId = '';
  private reconnectToken = '';
  private canSpeak = true;

  private livekitRoom: Room | null = null;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private remoteAudios = new Map<string, HTMLAudioElement>();
  private peerVolumes = new Map<string, number>();

  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private testGain: GainNode | null = null;
  private testStream: MediaStream | null = null;
  private vadTimer: number | null = null;
  private lastVadEmit = 0;

  private status: VoiceStatus = {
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
  };

  private listeners = new Set<(status: VoiceStatus) => void>();

  subscribe(fn: (status: VoiceStatus) => void): () => void {
    this.listeners.add(fn);
    fn({ ...this.status });
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emitStatus(): void {
    const snap = { ...this.status, devices: [...this.status.devices] };
    this.listeners.forEach((fn) => fn(snap));
  }

  async refreshDevices(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      this.status.devices = all.filter((d) => d.kind === 'audioinput');
      if (!this.status.selectedDeviceId && this.status.devices.length > 0) {
        this.status.selectedDeviceId = this.status.devices[0].deviceId;
      }
      this.emitStatus();
    } catch {
      // Ignore device enumeration errors prior to permission
    }
  }

  setSelectedDevice(deviceId: string): void {
    this.status.selectedDeviceId = deviceId;
    this.emitStatus();
    if (this.status.micEnabled) {
      void this.setMicEnabled(false).then(() => this.setMicEnabled(true));
    }
  }

  async connect(params: {
    socket: Socket;
    roomCode: string;
    playerId: string;
    reconnectToken: string;
  }): Promise<void> {
    this.disconnect();
    this.socket = params.socket;
    this.roomCode = params.roomCode;
    this.playerId = params.playerId;
    this.reconnectToken = params.reconnectToken;
    this.status.mode = 'connecting';
    this.status.errorMessage = null;
    this.emitStatus();

    await this.refreshDevices();

    try {
      const res = await fetch('https://h0m-spin-truth-server.noconfig.online/api/livekit/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: this.roomCode,
          playerId: this.playerId,
          reconnectToken: this.reconnectToken,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        url?: string;
        token?: string;
      };

      if (data?.configured && data.url && data.token) {
        await this.connectLiveKit(data.url, data.token);
        return;
      }
    } catch {
      // Fall back to real WebRTC mesh over Socket.IO
    }

    this.connectWebRTCMesh();
  }

  private async connectLiveKit(url: string, token: string): Promise<void> {
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });
    this.livekitRoom = room;

    room.on(RoomEvent.TrackSubscribed, (track, _pub, participant: RemoteParticipant) => {
      if (track.kind === Track.Kind.Audio) {
        const el = track.attach() as HTMLAudioElement;
        el.autoplay = true;
        el.muted = this.status.incomingMuted;
        el.volume = this.peerVolumes.get(participant.identity) ?? 1;
        this.remoteAudios.set(participant.identity, el);
        document.body.appendChild(el);
      }
    });

    room.on(RoomEvent.TrackUnsubscribed, (track, _pub, participant: RemoteParticipant) => {
      track.detach().forEach((el) => el.remove());
      this.remoteAudios.delete(participant.identity);
    });

    room.on(RoomEvent.Disconnected, () => {
      if (this.status.mode === 'livekit') {
        this.status.mode = 'webrtc-mesh';
        this.emitStatus();
      }
    });

    await room.connect(url, token);
    this.status.mode = 'livekit';
    this.emitStatus();
  }

  private connectWebRTCMesh(): void {
    if (!this.socket) return;
    this.status.mode = 'webrtc-mesh';
    this.emitStatus();

    this.socket.off('webrtc:peer-ready');
    this.socket.off('webrtc:signal');

    this.socket.on('webrtc:peer-ready', ({ fromPlayerId }: { fromPlayerId: string }) => {
      if (!fromPlayerId || fromPlayerId === this.playerId) return;
      if (this.playerId < fromPlayerId) {
        void this.createOfferForPeer(fromPlayerId);
      }
    });

    this.socket.on(
      'webrtc:signal',
      async (msg: {
        fromPlayerId: string;
        targetPlayerId: string;
        signalType: 'offer' | 'answer' | 'ice';
        data: unknown;
      }) => {
        if (msg.targetPlayerId !== this.playerId) return;
        await this.handleWebRTCSignal(msg.fromPlayerId, msg.signalType, msg.data);
      },
    );

    this.socket.emit('webrtc:ready');
  }

  private ensurePeerConnection(peerId: string): RTCPeerConnection {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.socket) {
        this.socket.emit('webrtc:signal', {
          targetPlayerId: peerId,
          signalType: 'ice',
          data: ev.candidate,
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0];
      if (!stream) return;
      let audio = this.remoteAudios.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        this.remoteAudios.set(peerId, audio);
        document.body.appendChild(audio);
      }
      audio.srcObject = stream;
      audio.muted = this.status.incomingMuted;
      audio.volume = this.peerVolumes.get(peerId) ?? 1;
      void audio.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.peers.delete(peerId);
      }
    };

    return pc;
  }

  private async createOfferForPeer(peerId: string): Promise<void> {
    try {
      const pc = this.ensurePeerConnection(peerId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.socket?.emit('webrtc:signal', {
        targetPlayerId: peerId,
        signalType: 'offer',
        data: offer,
      });
    } catch {
      // Ignore transient signaling error
    }
  }

  private async handleWebRTCSignal(
    fromPeerId: string,
    type: 'offer' | 'answer' | 'ice',
    data: unknown,
  ): Promise<void> {
    try {
      const pc = this.ensurePeerConnection(fromPeerId);
      if (type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.socket?.emit('webrtc:signal', {
          targetPlayerId: fromPeerId,
          signalType: 'answer',
          data: answer,
        });
      } else if (type === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
      } else if (type === 'ice' && data) {
        await pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit));
      }
    } catch {
      // Ignore out-of-order ICE candidates
    }
  }

  async setMicEnabled(enable: boolean): Promise<boolean> {
    if (!enable) {
      if (this.livekitRoom) {
        try {
          await this.livekitRoom.localParticipant.setMicrophoneEnabled(false);
        } catch {
          // ignore
        }
      }
      if (this.localStream) {
        this.localStream.getTracks().forEach((t) => t.stop());
        this.localStream = null;
      }
      this.stopVadMonitor();
      this.status.micEnabled = false;
      this.status.isSpeaking = false;
      this.status.localLevel = 0;
      this.emitStatus();
      this.socket?.emit('voice:mic-state', { micEnabled: false, isSpeaking: false, audioLevel: 0 });
      return true;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: this.status.selectedDeviceId
          ? {
              deviceId: { exact: this.status.selectedDeviceId },
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.localStream = stream;
      await this.refreshDevices();

      const track = stream.getAudioTracks()[0];
      if (track) {
        track.enabled = this.canSpeak;
      }

      if (this.livekitRoom && this.status.mode === 'livekit') {
        await this.livekitRoom.localParticipant.setMicrophoneEnabled(this.canSpeak);
      } else {
        for (const [peerId, pc] of this.peers.entries()) {
          const senders = pc.getSenders();
          const audioSender = senders.find((s) => s.track?.kind === 'audio');
          if (audioSender && track) {
            await audioSender.replaceTrack(track);
          } else if (track) {
            pc.addTrack(track, stream);
            void this.createOfferForPeer(peerId);
          }
        }
        this.socket?.emit('webrtc:ready');
      }

      this.startVadMonitor(stream, false);
      this.status.micEnabled = true;
      this.status.errorMessage = null;
      this.emitStatus();
      this.socket?.emit('voice:mic-state', { micEnabled: true, isSpeaking: false, audioLevel: 0 });
      return true;
    } catch {
      this.status.micEnabled = false;
      this.status.errorMessage = 'MIC_PERMISSION_DENIED';
      this.emitStatus();
      return false;
    }
  }

  setSpeakingAllowed(allowed: boolean): void {
    this.canSpeak = allowed;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = allowed;
      });
    }
    if (this.livekitRoom && this.status.mode === 'livekit' && this.status.micEnabled) {
      void this.livekitRoom.localParticipant.setMicrophoneEnabled(allowed).catch(() => {});
    }
  }

  setIncomingMuted(muted: boolean): void {
    this.status.incomingMuted = muted;
    this.remoteAudios.forEach((audio) => {
      audio.muted = muted;
    });
    this.emitStatus();
  }

  setPlayerVolume(playerId: string, volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.peerVolumes.set(playerId, clamped);
    const audio = this.remoteAudios.get(playerId);
    if (audio) {
      audio.volume = clamped;
    }
  }

  getPlayerVolume(playerId: string): number {
    return this.peerVolumes.get(playerId) ?? 1;
  }

  async toggleMicTest(enable: boolean): Promise<void> {
    if (!enable) {
      if (this.testStream) {
        this.testStream.getTracks().forEach((t) => t.stop());
        this.testStream = null;
      }
      if (this.testGain) {
        this.testGain.disconnect();
        this.testGain = null;
      }
      this.status.isTestingMic = false;
      this.status.testLevel = 0;
      if (!this.status.micEnabled) {
        this.stopVadMonitor();
      }
      this.emitStatus();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: this.status.selectedDeviceId
          ? { deviceId: { exact: this.status.selectedDeviceId }, echoCancellation: true }
          : { echoCancellation: true },
      });
      this.testStream = stream;
      await this.refreshDevices();
      this.status.isTestingMic = true;
      this.status.errorMessage = null;
      this.startVadMonitor(stream, true);
      this.emitStatus();
    } catch {
      this.status.isTestingMic = false;
      this.status.errorMessage = 'MIC_PERMISSION_DENIED';
      this.emitStatus();
    }
  }

  private startVadMonitor(stream: MediaStream, loopback: boolean): void {
    this.stopVadMonitor();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = this.audioCtx ?? new AudioCtx();
      this.audioCtx = ctx;
      if (ctx.state === 'suspended') void ctx.resume();

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      src.connect(analyser);
      this.analyser = analyser;

      if (loopback) {
        const gain = ctx.createGain();
        gain.gain.value = 0.65;
        src.connect(gain);
        gain.connect(ctx.destination);
        this.testGain = gain;
      }

      const data = new Uint8Array(analyser.frequencyBinCount);
      this.vadTimer = window.setInterval(() => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255;
        const level = Math.min(1, avg * 2.8);
        const speaking = level > 0.08 && this.canSpeak;

        if (loopback) {
          this.status.testLevel = level;
          this.emitStatus();
        } else {
          const changed =
            speaking !== this.status.isSpeaking ||
            Math.abs(level - this.status.localLevel) > 0.08;
          this.status.localLevel = level;
          this.status.isSpeaking = speaking;
          if (changed) {
            this.emitStatus();
          }
          const now = Date.now();
          if (now - this.lastVadEmit > 160 && (speaking || changed)) {
            this.lastVadEmit = now;
            this.socket?.emit('voice:mic-state', {
              micEnabled: this.status.micEnabled,
              isSpeaking: speaking,
              audioLevel: Number(level.toFixed(2)),
            });
          }
        }
      }, 90);
    } catch {
      // Ignore WebAudio analyser failures
    }
  }

  private stopVadMonitor(): void {
    if (this.vadTimer !== null) {
      clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    this.analyser = null;
  }

  disconnect(): void {
    void this.toggleMicTest(false);
    this.stopVadMonitor();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.livekitRoom) {
      void this.livekitRoom.disconnect();
      this.livekitRoom = null;
    }
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.remoteAudios.forEach((audio) => {
      audio.srcObject = null;
      audio.remove();
    });
    this.remoteAudios.clear();
    this.status.mode = 'idle';
    this.status.micEnabled = false;
    this.status.isSpeaking = false;
    this.status.localLevel = 0;
    this.emitStatus();
  }
}

export const voiceClient = new VoiceClient();
