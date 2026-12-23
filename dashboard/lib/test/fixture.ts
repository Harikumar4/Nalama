import { createClient } from "@supabase/supabase-js";
import { SignupService } from "@/lib/auth/signup";
import type { InviteRole } from "@/lib/auth/type";
import { AuthUtil } from "@/lib/auth/util";
import { InviteService } from "@/lib/invite/invite";
import { SupabaseAdmin } from "@/lib/supabase/admin";
import { SupabaseConstant } from "@/lib/supabase/constant";
import type { Database } from "@/lib/supabase/database";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export type TestPerson = { id: string; username: string; password: string; db: Db };

export class TestHospital {
  readonly tag: string;
  hospitalId = "";
  admin!: TestPerson;
  readonly people: TestPerson[] = [];
  readonly files: string[] = [];

  constructor(tag: string) {
    this.tag = tag;
  }

  static anonClient(): Db {
    return createClient<Database>(
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_URL),
      SupabaseUtil.requireEnv(SupabaseConstant.ENV_PUBLISHABLE_KEY),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }

  static async signIn(username: string, password: string): Promise<Db> {
    const db = TestHospital.anonClient();
    const { error } = await db.auth.signInWithPassword({ email: AuthUtil.emailFor(username), password });
    SupabaseUtil.checkAuth(error);
    return db;
  }

  async create(): Promise<this> {
    const username = `t_${this.tag}_admin`;
    const password = `pw-${this.tag}-admin`;
    const made = await SignupService.create({
      adminName: `Admin ${this.tag}`,
      username,
      password,
      recoveryEmail: `admin-${this.tag}@example.com`,
      hospitalName: `Test Hospital ${this.tag}`,
      city: "Chennai",
      phone: "0441234567",
      emergencyPhone: "",
      defaultLanguage: "ta",
      callingStart: "09:00",
      callingEnd: "19:00",
    });
    this.hospitalId = made.hospitalId;
    this.admin = { id: made.adminId, username, password, db: await TestHospital.signIn(username, password) };
    return this;
  }

  async join(role: InviteRole, name: string): Promise<TestPerson> {
    const link = await InviteService.createJoin(
      { id: this.admin.id, hospitalId: this.hospitalId, role: "admin", fullName: "Admin", username: this.admin.username },
      this.admin.db,
      role,
      `${role} ${name} ${this.tag}`,
    );
    const token = link.split("/").pop() ?? "";
    const username = `t_${this.tag}_${name}`;
    const password = `pw-${this.tag}-${name}`;
    const id = await InviteService.acceptJoin(token, username, password);
    const person = { id, username, password, db: await TestHospital.signIn(username, password) };
    this.people.push(person);
    return person;
  }

  async destroy(): Promise<void> {
    if (!this.hospitalId) return;
    const admin = SupabaseAdmin.client();
    if (this.files.length) await admin.storage.from(SupabaseConstant.BUCKET).remove(this.files);
    const byHospital = [
      "reply_timings",
      "call_symptoms",
      "alerts",
      "blocked_numbers",
      "transcript_turns",
      "plan_questions",
      "instructions",
      "calls",
      "document_chunks",
      "documents",
      "patient_conditions",
      "patient_pages",
      "patients",
      "topic_aliases",
      "care_topics",
      "invites",
    ] as const;
    for (const table of byHospital) {
      const { error } = await admin.from(table).delete().eq("hospital_id", this.hospitalId);
      SupabaseUtil.check(error);
    }
    for (const person of [...this.people, this.admin]) {
      await admin.auth.admin.deleteUser(person.id);
    }
    const { error } = await admin.from("hospitals").delete().eq("id", this.hospitalId);
    SupabaseUtil.check(error);
  }
}
