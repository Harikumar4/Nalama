import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { LiveKitConstant } from "@/lib/livekit/constant";
import type { TokenGrant, TokenLanguage } from "@/lib/livekit/type";
import { TokenUtil } from "@/lib/livekit/util";

export class TokenService {
  static async issue(language: TokenLanguage): Promise<TokenGrant> {
    const env = TokenUtil.env();
    const room = TokenUtil.roomName();
    const token = new AccessToken(env.key, env.secret, {
      identity: TokenUtil.identity(),
      ttl: LiveKitConstant.TOKEN_TTL,
      attributes: { [LiveKitConstant.LANGUAGE_ATTRIBUTE]: language },
    });
    token.addGrant({
      room,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    token.roomConfig = new RoomConfiguration({
      maxParticipants: LiveKitConstant.MAX_PARTICIPANTS,
      emptyTimeout: LiveKitConstant.EMPTY_TIMEOUT_S,
      agents: [new RoomAgentDispatch({ agentName: LiveKitConstant.DISPATCH_NAME })],
    });
    return { url: env.url, token: await token.toJwt(), room };
  }
}
