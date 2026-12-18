import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { UiConstant } from "@/lib/ui/constant";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${UiConstant.CONTROL} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${UiConstant.CONTROL} ${props.className ?? ""}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${UiConstant.CONTROL} min-h-20 ${props.className ?? ""}`} />;
}
