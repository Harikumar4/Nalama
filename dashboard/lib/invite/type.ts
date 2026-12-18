import type { InviteRole } from "@/lib/auth/type";

export type ConsumedInvite = {
  id: string;
  hospitalId: string;
  purpose: "join" | "reset";
  role: InviteRole;
  fullName: string;
  staffId: string | null;
};

export type OpenInvite = {
  id: string;
  purpose: "join" | "reset";
  role: string;
  fullName: string;
  expiresAt: string;
};

export type StaffMember = {
  id: string;
  role: string;
  fullName: string;
  username: string;
  isActive: boolean;
};
