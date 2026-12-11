import { AccessToken } from 'livekit-server-sdk';

export interface LiveKitTokenResult {
  configured: boolean;
  mode: 'livekit' | 'webrtc-mesh';
  url?: string;
  token?: string;
}

export function isLiveKitConfigured(): boolean {
  return Boolean(
    process.env.LIVEKIT_URL?.trim() &&
      process.env.LIVEKIT_API_KEY?.trim() &&
      process.env.LIVEKIT_API_SECRET?.trim(),
  );
}

export async function createLiveKitParticipantToken(params: {
  roomCode: string;
  playerId: string;
  playerName: string;
  canPublish: boolean;
}): Promise<LiveKitTokenResult> {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();

  if (!url || !apiKey || !apiSecret) {
    return {
      configured: false,
      mode: 'webrtc-mesh',
    };
  }

  const at = new AccessToken(apiKey, apiSecret, {
    identity: params.playerId,
    name: params.playerName,
    ttl: '4h',
  });

  at.addGrant({
    roomJoin: true,
    room: `h0m-${params.roomCode}`,
    canPublish: params.canPublish,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await at.toJwt();

  return {
    configured: true,
    mode: 'livekit',
    url,
    token,
  };
}
