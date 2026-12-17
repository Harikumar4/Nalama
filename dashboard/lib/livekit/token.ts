import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { LiveKitConstant } from "@/lib/livekit/constant";
import type { TokenGrant, TokenLanguage } from "@/lib/livekit/type";
import { TokenUtil } from "@/lib/livekit/util";

/**
 * Description:
 *   Issues the token for one web call. Each call gets a fresh room. The token carries a room
 *   configuration that asks LiveKit to dispatch Asha, by her fixed dispatch name, the moment
 *   the room is created, and a language attribute that tells her which language to speak.
 */
export class TokenService {
  /**
   * Description:
   *   Creates a join token for a new room with Asha dispatched into it.
   * Args:
   *   language: the language Asha should speak on this call.
   * Returns:
   *   The LiveKit url, the signed token and the room name.
   * Throws:
   *   TokenConfigError: a LiveKit variable is missing from the environment.
   */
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
