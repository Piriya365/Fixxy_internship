"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { inlineControlClasses } from "@/components/ui/Field";
import { errorMessage } from "@/lib/api";
import { useToast } from "@/lib/toast-context";

/**
 * Change a record's status, with an optional note that lands in its timeline. `allowed` is the list of
 * statuses the API accepts from the current one (ORDER_TRANSITIONS / APPOINTMENT_TRANSITIONS); a final
 * record has none and shows "No further changes".
 */
export function StatusUpdateForm<S extends string>({
  allowed,
  labels,
  onSubmit,
  idPrefix,
}: {
  allowed: readonly S[];
  labels: Record<S, string>;
  onSubmit: (status: S, note: string) => Promise<void>;
  idPrefix: string;
}) {
  const { toast } = useToast();
  const [status, setStatus] = useState<S | undefined>(allowed[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (allowed.length === 0 || !status) {
    return <p className="border-t border-ink-700 pt-4 text-sm text-steel-400">No further changes. This status is final.</p>;
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!status) return;
    setBusy(true);
    try {
      await onSubmit(status, note.trim());
      setNote("");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-status`} className="text-sm text-steel-400">
          New status
        </label>
        <select id={`${idPrefix}-status`} value={status} onChange={(e) => setStatus(e.target.value as S)} className={inlineControlClasses()}>
          {allowed.map((s) => (
            <option key={s} value={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-note`} className="text-sm text-steel-400">
          Note (optional, shown to the customer)
        </label>
        <input
          id={`${idPrefix}-note`}
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Waiting on parts, ready for pickup..."
          className={inlineControlClasses()}
        />
      </div>
      <Button type="submit" size="sm" loading={busy} className="h-9">
        Update status
      </Button>
    </form>
  );
}
