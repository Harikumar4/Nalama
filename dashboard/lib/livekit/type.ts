import type { LiveKitConstant } from "@/lib/livekit/constant";

export type TokenGrant = { url: string; token: string; room: string };

export type TokenLanguage = (typeof LiveKitConstant.LANGUAGES)[number];

export type LiveKitEnv = { url: string; key: string; secret: string };
