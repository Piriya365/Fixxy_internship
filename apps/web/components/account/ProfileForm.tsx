"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/lib/toast-context";
import { PHONE_ERROR, isValidPhone } from "@/lib/validation";

export function ProfileForm() {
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
      <Notice tone="error" title="Couldn't load your profile">
        <p>{profileError}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void refreshProfile()}>
          Try again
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
      setPhoneError(PHONE_ERROR);
      return;
    }
    setPhoneError(null);
    setBusy(true);
    try {
      // null clears a field on the server.
      setProfile(await api.me.update({ fullName: fullName.trim() || null, phone: phone.trim() || null }));
      toast("Profile saved.", "success");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="grid max-w-xl gap-4 sm:grid-cols-2">
      <TextField label="Email" value={user?.email ?? profile.email} readOnly hint="Your email is your sign-in and can't be changed here." className="sm:col-span-2" />
      <TextField label="Full name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      <TextField label="Phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812345678" maxLength={20} error={phoneError} value={phone} onChange={(e) => (setPhone(e.target.value), setPhoneError(null))} />
      {error && (
        <Notice tone="error" className="sm:col-span-2">
          {error}
        </Notice>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" loading={busy} disabled={!dirty}>
          {busy ? "Saving" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
