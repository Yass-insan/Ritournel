"use client";
import { useFormStatus } from "react-dom";

export function Submit({ children, className = "btn primary block", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} type="submit">
      {pending ? pendingText ?? "Un instant…" : children}
    </button>
  );
}

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

export function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <p className="err" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="okmsg" role="status">{state.ok}</p>;
  return null;
}
