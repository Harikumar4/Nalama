"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { finishUpload, prepareUpload } from "@/lib/document/action";
import { DocumentConstant } from "@/lib/document/constant";
import type { TopicPick, UploadTarget } from "@/lib/document/type";
import { SupabaseBrowser } from "@/lib/supabase/browser";
import { SupabaseConstant } from "@/lib/supabase/constant";

export function useDocumentUpload(target: UploadTarget, choose: ((form: FormData) => TopicPick | null) | null, onAdded: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    setError("");
    setDone("");
    if (!(file instanceof File) || file.size === 0) return setError("Choose a file first.");
    if (file.size > DocumentConstant.MAX_BYTES) return setError("This file is bigger than 10 MB.");
    const pick = choose ? choose(data) : null;
    if (choose && !pick) return setError("Choose a surgery, a condition or General for this file.");
    setBusy(true);
    try {
      setStep("Getting ready…");
      const prepared = await prepareUpload(target, file.name);
      if (!prepared.path) return setError(prepared.error ?? "Something went wrong. Please try again.");
      setStep("Uploading…");
      const ext = prepared.path.split(".").pop() === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const sent = await SupabaseBrowser.client().storage.from(SupabaseConstant.BUCKET).upload(prepared.path, new Blob([file], { type: ext }), { contentType: ext, upsert: false });
      if (sent.error) return setError("The upload failed. Check your connection and try again.");
      setStep("Checking the file…");
      const result = await finishUpload(target, pick, prepared.path, file.name);
      if (!result.ok) return setError(result.error ?? "Something went wrong. Please try again.");
      form.reset();
      setDone(`${file.name} was added.`);
      onAdded();
      router.refresh();
    } catch {
      setError(DocumentConstant.DROPPED);
    } finally {
      setBusy(false);
      setStep("");
    }
  }

  return { busy, step, error, done, submit };
}
