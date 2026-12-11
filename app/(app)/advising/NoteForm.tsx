"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { Notice } from "@/components/ui";
import { api } from "@/lib/client";

export function NoteForm({ classId }: { classId: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const text = String(new FormData(formElement).get("text") ?? "");
    setBusy(true); setError(null);
    try {
      await api(`/api/classes/${classId}/notes`, "POST", { text });
      formElement.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu ghi chú.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2">
      <label htmlFor={`note-${classId}`} className="sr-only">Ghi chú mới</label>
      <div className="flex gap-2">
        <input id={`note-${classId}`} name="text" required maxLength={2000} placeholder="Thêm ghi chú…" className="input" />
        <button type="submit" disabled={busy} className="btn-primary shrink-0" aria-label="Lưu ghi chú">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
        </button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
    </form>
  );
}
