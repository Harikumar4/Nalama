import { describe, expect, it } from "vitest";
import { FormMany } from "@/lib/form/many";
import { FormUtil } from "@/lib/form/util";

describe("keeping what was typed after a refused save", () => {
  it("keeps every ticked box, not just the last, and never the password", () => {
    const form = new FormData();
    form.append("conditionIds", "a1");
    form.append("conditionIds", "b2");
    form.append("language", "");
    form.append("password", "secret");
    const values = FormUtil.values(form);
    expect(FormMany.split(values.conditionIds)).toEqual(["a1", "b2"]);
    expect(values.language).toBe("");
    expect(values.password).toBeUndefined();
    expect(FormMany.split(undefined)).toEqual([]);
  });
});
