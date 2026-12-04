"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { inlineControlClasses } from "@/components/ui/Field";
import { useErrorMessage } from "@/lib/error-message";
import { useToast } from "@/lib/toast-context";

/**
 * Change a record's status, with an optional note that lands in its timeline. `allowed` is the list of
 * statuses the API accepts from the current one (ORDER_TRANSITIONS / APPOINTMENT_TRANSITIONS); a final
 * record has none and shows "No further changes". `label` names a status in the current language.
 */
export function StatusUpdateForm<S extends string>({
  allowed,
  label,
  onSubmit,
  idPrefix,
}: {
  allowed: readonly S[];
  label: (status: S) => string;
  onSubmit: (status: S, note: string) => Promise<void>;
  idPrefix: string;
}) {
  const t = useTranslations("admin.statusForm");
  const errorText = useErrorMessage();
  const { toast } = useToast();
  const [status, setStatus] = useState<S | undefined>(allowed[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (allowed.length === 0 || !status) {
    return <p className="border-t border-ink-700 pt-4 text-sm text-steel-400">{t("final")}</p>;
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!status) return;
    setBusy(true);
    try {
      await onSubmit(status, note.trim());
      setNote("");
    } catch (error) {
      toast(errorText(error), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-end">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-status`} className="text-sm text-steel-400">
          {t("newStatus")}
        </label>
        <select id={`${idPrefix}-status`} value={status} onChange={(e) => setStatus(e.target.value as S)} className={inlineControlClasses()}>
          {allowed.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-note`} className="text-sm text-steel-400">
          {t("note")}
        </label>
        <input
          id={`${idPrefix}-note`}
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("notePlaceholder")}
          className={inlineControlClasses()}
        />
      </div>
      <Button type="submit" size="sm" loading={busy} className="h-9">
        {t("submit")}
      </Button>
    </form>
  );
}
