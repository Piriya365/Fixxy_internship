"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
import { isValidPhone } from "@/lib/validation";

export function ProfileForm() {
  const t = useTranslations("account.profile");
  const errorText = useErrorMessage();
  const { profile, user, profileError, setProfile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName ?? "");
      setPhone(profile.phone ?? "");
    }
  }, [profile]);

  if (!profile) {
    return profileError ? (
      <Notice tone="error" title={t("loadError")}>
        <p>{profileError}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void refreshProfile()}>
          {t("retry")}
        </Button>
      </Notice>
    ) : (
      <div className="h-48 animate-pulse bg-ink-800" aria-hidden />
    );
  }

  const dirty = fullName.trim() !== (profile.fullName ?? "") || phone.trim() !== (profile.phone ?? "");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (phone.trim() && !isValidPhone(phone)) {
      setPhoneError(t("phoneError"));
      return;
    }
    setPhoneError(null);
    setBusy(true);
    try {
      // null clears a field on the server.
      setProfile(await api.me.update({ fullName: fullName.trim() || null, phone: phone.trim() || null }));
      toast(t("saved"), "success");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="grid max-w-xl gap-4 sm:grid-cols-2">
      <TextField label={t("email")} value={user?.email ?? profile.email} readOnly hint={t("emailHint")} className="sm:col-span-2" />
      <TextField label={t("fullName")} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      <TextField label={t("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="0812345678" maxLength={20} error={phoneError} value={phone} onChange={(e) => (setPhone(e.target.value), setPhoneError(null))} />
      {error && (
        <Notice tone="error" className="sm:col-span-2">
          {error}
        </Notice>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" loading={busy} disabled={!dirty}>
          {busy ? t("saving") : t("save")}
        </Button>
      </div>
    </form>
  );
}
