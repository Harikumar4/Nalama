import { describe, expect, it } from "vitest";
import { CallService } from "@/lib/schedule/call";
import { ScheduleConstant } from "@/lib/schedule/constant";
import type { Db } from "@/lib/supabase/type";

type Row = Record<string, string | number | null>;

class FakeQuery {
  from = 0;
  to = 0;
  constructor(readonly rows: Row[]) {}
  select() {
    return this;
  }
  in() {
    return this;
  }
  order() {
    return this;
  }
  range(from: number, to: number) {
    this.from = from;
    this.to = to;
    return this;
  }
  then(resolve: (value: { data: Row[]; error: null }) => void) {
    resolve({ data: this.rows.slice(this.from, this.to + 1), error: null });
  }
}

describe("a long history", () => {
  it("keeps every line past the database's 1,000-row limit, in order", async () => {
    const total = ScheduleConstant.PAGE_ROWS * 2 + 5;
    const turns: Row[] = Array.from({ length: total }, (_, i) => ({ id: `t${i}`, call_id: "c1", position: i + 1, speaker: "asha", text: `line ${i + 1}`, said_at: "2026-12-19T10:00:00Z" }));
    const db = { from: (table: string) => new FakeQuery(table === "transcript_turns" ? turns : []) } as unknown as Db;
    const result = await CallService.transcript(db, ["c1"]);
    const lines = result.lines.get("c1") ?? [];
    expect(lines).toHaveLength(total);
    expect(lines[0].position).toBe(1);
    expect(lines[total - 1].position).toBe(total);
  });

  it("keeps every timing, matched to its line", async () => {
    const total = ScheduleConstant.PAGE_ROWS + 3;
    const turns: Row[] = Array.from({ length: total }, (_, i) => ({ id: `t${i}`, call_id: "c1", position: i + 1, speaker: "asha", text: "x", said_at: "2026-12-19T10:00:00Z" }));
    const timings: Row[] = turns.map((turn) => ({ call_id: "c1", turn_id: turn.id, end_of_speech_ms: 1, stt_ms: 2, llm_first_word_ms: 3, tts_first_sound_ms: 4, total_ms: 8 }));
    const db = { from: (table: string) => new FakeQuery(table === "transcript_turns" ? turns : timings) } as unknown as Db;
    const result = await CallService.transcript(db, ["c1"]);
    expect(result.timings.get("c1")).toHaveLength(total);
  });
});
