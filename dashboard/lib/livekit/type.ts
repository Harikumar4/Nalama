import type { LiveKitConstant } from "@/lib/livekit/constant";

/**
 * Description:
 *   What the page needs to join a web call: where to connect, the token and the room name.
 */
export type TokenGrant = { url: string; token: string; room: string };

/**
 * Description:
 *   A language code the token route accepts.
 */
export type TokenLanguage = (typeof LiveKitConstant.LANGUAGES)[number];

/**
 * Description:
 *   The three LiveKit values read from the server's environment.
 */
export type LiveKitEnv = { url: string; key: string; secret: string };
