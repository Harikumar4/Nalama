"use client";

import { useCallback, useRef, useState } from "react";
import { commitImport, previewImport } from "@/lib/patient/action";
import type { ImportPreview, ImportResult, Mapping, ParsedSheet, TopicChoice, FieldKey } from "@/lib/patient/type";

export type ImportStep = "upload" | "match" | "review" | "done";

export function choiceKey(kind: string, name: string): string {
  return `${kind}|${name.toLowerCase()}`;
}

export function useImportWizard() {
  const [step, setStep] = useState<ImportStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const read = useCallback(
    (chosen: File, sheetName = "") =>
      run(async () => {
        const body = new FormData();
        body.set("file", chosen);
        if (sheetName) body.set("sheet", sheetName);
        const response = await fetch("/api/import", { method: "POST", body });
        const data = (await response.json().catch(() => ({ error: "The server's answer couldn't be read." }))) as { sheet?: ParsedSheet; mapping?: Mapping; error?: string };
        if (!response.ok || !data.sheet || !data.mapping) {
          setError(data.error ?? "The file couldn't be read.");
          return;
        }
        setFile(chosen);
        setSheet(data.sheet);
        setMapping(data.mapping);
        setPreview(null);
        setStep("match");
      }),
    [run],
  );

  const switchTab = useCallback((name: string) => (file ? read(file, name) : Promise.resolve()), [file, read]);

  const match = useCallback((key: FieldKey, column: number | null) => {
    setMapping((current) => ({ ...current, [key]: column }));
  }, []);

  const choose = useCallback((kind: string, name: string, value: string) => {
    setChoices((current) => ({ ...current, [choiceKey(kind, name)]: value }));
  }, []);

  const review = useCallback(
    () =>
      run(async () => {
        if (!sheet) return;
        const answer = await previewImport(sheet.rows, mapping);
        if (answer.error || !answer.preview) {
          setError(answer.error ?? "The preview failed.");
          return;
        }
        setPreview(answer.preview);
        setStep("review");
      }),
    [run, sheet, mapping],
  );

  const save = useCallback(
    () =>
      run(async () => {
        if (!sheet || !preview) return;
        const picked: TopicChoice[] = preview.unknownTopics.map((topic) => ({
          kind: topic.kind,
          name: topic.name,
          topicId: choices[choiceKey(topic.kind, topic.name)] ?? "",
        }));
        const answer = await commitImport(sheet.rows, mapping, picked);
        if (answer.error || !answer.result) {
          setError(answer.error ?? "The import failed. Nothing was saved.");
          return;
        }
        setResult(answer.result);
        setStep("done");
      }),
    [run, sheet, preview, choices, mapping],
  );

  const restart = useCallback(() => {
    setStep("upload");
    setFile(null);
    setSheet(null);
    setMapping({});
    setPreview(null);
    setChoices({});
    setResult(null);
    setError("");
  }, []);

  return { step, setStep, sheet, mapping, preview, choices, result, error, busy, read, switchTab, match, choose, review, save, restart };
}
