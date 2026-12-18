import type { TopicOption } from "@/lib/patient/type";
import { PatientUtil } from "@/lib/patient/util";
import type { Db } from "@/lib/supabase/type";
import { SupabaseUtil } from "@/lib/supabase/util";

export class TopicService {
  static async list(db: Db): Promise<TopicOption[]> {
    return SupabaseUtil.readAll((from, to) => db.from("care_topics").select("id, kind, name").order("kind").order("name").order("id").range(from, to));
  }

  static async aliases(db: Db): Promise<{ alias: string; topicId: string }[]> {
    const rows = await SupabaseUtil.readAll((from, to) => db.from("topic_aliases").select("alias, topic_id").order("id").range(from, to));
    return rows.map((row) => ({ alias: row.alias, topicId: row.topic_id }));
  }

  static resolver(topics: TopicOption[], aliases: { alias: string; topicId: string }[]) {
    const byId = new Map(topics.map((topic) => [topic.id, topic]));
    const byName = new Map(topics.map((topic) => [`${topic.kind}|${topic.name.toLowerCase()}`, topic]));
    const byAlias = new Map<string, TopicOption>();
    for (const alias of aliases) {
      const topic = byId.get(alias.topicId);
      if (topic) byAlias.set(`${topic.kind}|${alias.alias.toLowerCase()}`, topic);
    }
    return (name: string, kind: "surgery" | "condition"): TopicOption | null => {
      const key = `${kind}|${PatientUtil.normalizeName(name).toLowerCase()}`;
      return byName.get(key) ?? byAlias.get(key) ?? null;
    };
  }
}
