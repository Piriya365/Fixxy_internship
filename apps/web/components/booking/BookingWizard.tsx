"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SERVICES, isServiceSlug, type Appointment, type ServiceSlug } from "@fixxy/shared";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Layout";
import { Link } from "@/i18n/navigation";
import { CalendarIcon, CarIcon, CheckIcon, ClockIcon, ServiceIcon, WrenchIcon } from "@/components/ui/icons";
import { api, isApiError } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { useAuth } from "@/lib/auth-context";
import { buildDateStrip, todayInShop } from "@/lib/booking";
import { cn } from "@/lib/cn";
import { useServiceCopy } from "@/lib/service-copy";
import { SERVICE_UI } from "@/lib/services-ui";
import { useToast } from "@/lib/toast-context";
import { isValidPhone } from "@/lib/validation";
import { useUI } from "@/lib/ui-context";
import { DateStrip } from "./DateStrip";
import { JobTicket, ticketFromAppointment } from "./JobTicket";
import { SlotGrid } from "./SlotGrid";
import { useAvailability } from "./useAvailability";

type Step = "service" | "time" | "vehicle" | "ticket";

const STEPS: Step[] = ["service", "time", "vehicle", "ticket"];

/** Each step gets its own glyph; the step order is still shown by the row itself. */
function StepIcon({ step }: { step: Step }) {
  const props = { size: 14 };
  if (step === "service") return <WrenchIcon {...props} />;
  if (step === "time") return <ClockIcon {...props} />;
  if (step === "vehicle") return <CarIcon {...props} />;
  return <CalendarIcon {...props} />;
}

const DRAFT_KEY = "fixxy_booking_draft";

interface Form {
  vehicle: string;
  name: string;
  phone: string;
  message: string;
}

interface Draft {
  slug: ServiceSlug | null;
  date: string | null;
  time: string | null;
  form: Form;
}

function readDraft(today: string): Draft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Draft>;
    const slug = isServiceSlug(d.slug) ? d.slug : null;
    const stillBookable = typeof d.date === "string" && d.date >= today;
    return {
      slug,
      date: stillBookable ? (d.date as string) : null,
      time: stillBookable && typeof d.time === "string" ? d.time : null,
      form: {
        vehicle: typeof d.form?.vehicle === "string" ? d.form.vehicle : "",
        name: typeof d.form?.name === "string" ? d.form.name : "",
        phone: typeof d.form?.phone === "string" ? d.form.phone : "",
        message: typeof d.form?.message === "string" ? d.form.message : "",
      },
    };
  } catch {
    return null;
  }
}

/**
 * Booking wizard: service, then a date and a live time slot, then vehicle and contact details, then the
 * job ticket with the booking code. A slot that fills while you are typing comes back as a 409; the
 * wizard returns to the time step with fresh availability instead of failing.
 */
export function BookingWizard({ today: todayProp }: { today?: string }) {
  const t = useTranslations("booking");
  const errorText = useErrorMessage();
  const locale = useLocale();
  const copy = useServiceCopy();
  const auth = useAuth();
  const { toast } = useToast();
  const { bookingRequest } = useUI();

  // The date strip is computed on the client: the page itself is prerendered, so "today" can't be baked in.
  const [today, setToday] = useState<string | null>(todayProp ?? null);
  const [step, setStep] = useState<Step>("service");
  const [slug, setSlug] = useState<ServiceSlug | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [form, setForm] = useState<Form>({ vehicle: "", name: "", phone: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Appointment | null>(null);
  const [restored, setRestored] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const prevStep = useRef<Step>("service");

  const cells = useMemo(() => (today ? buildDateStrip(today, undefined, locale) : []), [today, locale]);
  const service = useMemo(() => SERVICES.find((s) => s.slug === slug) ?? null, [slug]);
  const { state: availability, refresh } = useAvailability(step === "time" ? date : null);

  // First mount: today's date, a ?service= link from elsewhere, or a draft saved before sign-in.
  useEffect(() => {
    const t = todayProp ?? todayInShop();
    setToday(t);
    const fromLink = new URLSearchParams(window.location.search).get("service");
    if (isServiceSlug(fromLink)) {
      setSlug(fromLink);
      setStep("time");
    } else {
      const draft = readDraft(t);
      if (draft?.slug) {
        setSlug(draft.slug);
        setDate(draft.date);
        setTime(draft.time);
        setForm(draft.form);
        setStep(draft.date && draft.time ? "vehicle" : "time");
      }
    }
    setRestored(true);
  }, [todayProp]);

  useEffect(() => {
    if (!restored || step === "ticket") return;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ slug, date, time, form } satisfies Draft));
    } catch {
      // Private mode: the draft just isn't kept.
    }
  }, [restored, step, slug, date, time, form]);

  // Someone pressed "Book this service" somewhere else on the page.
  useEffect(() => {
    if (!bookingRequest?.slug) return;
    setSlug(bookingRequest.slug);
    setTicket(null);
    setNotice(null);
    setStep("time");
  }, [bookingRequest]);

  // Preselect the first open day when the time step opens.
  useEffect(() => {
    if (step === "time" && !date && cells.length) {
      const first = cells.find((c) => !c.closed);
      if (first) setDate(first.date);
    }
  }, [step, date, cells]);

  // Prefill contact details from the signed-in profile without overwriting what was typed.
  const profileName = auth.profile?.fullName ?? "";
  const profilePhone = auth.profile?.phone ?? "";
  useEffect(() => {
    setForm((f) => ({ ...f, name: f.name || profileName, phone: f.phone || profilePhone }));
  }, [profileName, profilePhone]);

  // A slot that filled up (or passed) since it was picked is dropped.
  useEffect(() => {
    if (!time || availability.status !== "ready") return;
    const slot = availability.data.slots.find((s) => s.time === time);
    if (!slot || !slot.available) {
      setTime(null);
      setNotice(t("time.slotFilled"));
    }
  }, [availability, time, t]);

  // Move focus to the new step's heading, but only when the step really changed (not on mount).
  useEffect(() => {
    if (prevStep.current !== step) headingRef.current?.focus();
    prevStep.current = step;
  }, [step]);

  const stepIndex = STEPS.indexOf(step);
  const goTo = useCallback((next: Step) => {
    setNotice(null);
    setFormError(null);
    setStep(next);
  }, []);

  const pickDate = (d: string) => {
    setDate(d);
    setTime(null);
    setNotice(null);
  };

  const reset = () => {
    setTicket(null);
    setSlug(null);
    setDate(null);
    setTime(null);
    setForm((f) => ({ ...f, vehicle: "", message: "" }));
    setNotice(null);
    setFormError(null);
    setStep("service");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!slug || !date || !time) return;
    setFormError(null);
    if (!isValidPhone(form.phone)) {
      setPhoneError(t("vehicle.phoneError"));
      return;
    }
    setPhoneError(null);
    if (auth.status !== "signed-in") {
      setFormError(t("vehicle.signInRequired"));
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.appointments.create({
        customerName: form.name.trim(),
        customerPhone: form.phone.trim(),
        serviceSlug: slug,
        vehicle: form.vehicle.trim(),
        date,
        timeSlot: time,
        ...(form.message.trim() ? { message: form.message.trim() } : {}),
      });
      setTicket(created);
      setStep("ticket");
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      toast(t("toast.requested", { code: created.code }), "success");
    } catch (error) {
      if (isApiError(error) && error.status === 409) {
        // 409 is either "that slot just filled" or a per-customer limit. Look at the slot again to tell which.
        const stillOpen = await slotStillOpen(date, time);
        if (stillOpen) {
          setFormError(error.message);
        } else {
          setTime(null);
          setNotice(t("time.slotTaken"));
          setStep("time");
        }
      } else {
        setFormError(errorText(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const slotStillOpen = async (day: string, slotTime: string): Promise<boolean> => {
    try {
      const fresh = await api.appointments.availability(day);
      return fresh.slots.some((x) => x.time === slotTime && x.available);
    } catch {
      return false; // can't tell: go back to the time step, which reloads availability
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast(t("toast.copied"), "info");
    } catch {
      toast(t("toast.copyFailed"), "error");
    }
  };

  const draftTicket = {
    service,
    date,
    time,
    vehicle: form.vehicle.trim(),
    customerName: form.name.trim(),
    customerPhone: form.phone.trim(),
  };

  return (
    <div className="border border-ink-600 bg-ink-800">
      <ol aria-label={t("steps.label")} className="grid grid-cols-4 border-b border-ink-600">
        {STEPS.map((id, i) => {
          const label = t(`steps.${id}`);
          const done = i < stepIndex;
          const current = i === stepIndex;
          const reachable = done && step !== "ticket";
          const inner = (
            <>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center border font-mono text-xs font-medium",
                  current && "border-orange-500 bg-orange-500 text-on-accent",
                  done && "border-stamp-green text-stamp-green",
                  !current && !done && "border-ink-600 text-steel-500",
                )}
              >
                {done ? <CheckIcon size={14} weight="bold" /> : <StepIcon step={id} />}
              </span>
              <span className={cn("hidden text-sm sm:inline", current ? "font-semibold text-steel-100" : "text-steel-400")}>{label}</span>
            </>
          );
          return (
            <li
              key={id}
              aria-current={current ? "step" : undefined}
              className={cn("border-ink-600 [&:not(:last-child)]:border-r", current && "bg-ink-900")}
            >
              {reachable ? (
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  aria-label={t("steps.backTo", { step: label })}
                  className="flex h-12 w-full items-center justify-center gap-2.5 transition-colors hover:bg-ink-900"
                >
                  {inner}
                </button>
              ) : (
                <div className="flex h-12 items-center justify-center gap-2.5">
                  {inner}
                  <span className="sr-only">{label}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="grid gap-8 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          {step === "service" && (
            <section aria-labelledby="wiz-service">
              <h3 id="wiz-service" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold outline-none">
                {t("service.heading")}
              </h3>
              <fieldset className="mt-4">
                <legend className="sr-only">{t("service.legend")}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SERVICES.map((s) => {
                    const selected = slug === s.slug;
                    const c = copy(s.slug);
                    return (
                      <label key={s.slug} className="block cursor-pointer">
                        <input
                          type="radio"
                          name="booking-service"
                          value={s.slug}
                          checked={selected}
                          onChange={() => setSlug(s.slug)}
                          className="peer sr-only"
                        />
                        <span
                          className={cn(
                            "flex h-full items-start gap-3 border p-3 transition-colors",
                            "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-orange-400",
                            selected ? "border-orange-500 bg-ink-900" : "border-ink-600 hover:border-steel-400",
                          )}
                        >
                          <span className="grid size-11 shrink-0 place-items-center border border-ink-600 bg-ink-950">
                            <ServiceIcon slug={s.slug} size={24} className="text-orange-300" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-display text-base font-semibold leading-snug">{c.title}</span>
                            <span className="mt-0.5 block font-mono text-xs text-steel-400">
                              {c.duration}, {c.priceRange}
                            </span>
                          </span>
                          {selected && <CheckIcon width={18} height={18} className="ml-auto shrink-0 text-orange-400" />}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="mt-6 flex justify-end">
                <Button disabled={!slug} onClick={() => goTo("time")}>
                  {t("service.continue")}
                </Button>
              </div>
            </section>
          )}

          {step === "time" && (
            <section aria-labelledby="wiz-time">
              <h3 id="wiz-time" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold outline-none">
                {t("time.heading")}
              </h3>
              <p className="mt-1 text-sm text-steel-400">{t("time.intro")}</p>

              {notice && (
                <Notice tone="warn" role="alert" className="mt-4">
                  {notice}
                </Notice>
              )}

              <div className="mt-5">
                {cells.length > 0 ? (
                  <DateStrip cells={cells} value={date} onChange={pickDate} />
                ) : (
                  <div className="h-[6.5rem] animate-pulse bg-ink-700/60" />
                )}
              </div>

              <div className="mt-2">
                <SlotGrid state={availability} value={time} onChange={(slot) => (setTime(slot), setNotice(null))} onRetry={refresh} />
              </div>

              <div className="mt-6 flex items-center justify-between gap-3">
                <Button variant="ghost" onClick={() => goTo("service")}>
                  {t("time.back")}
                </Button>
                <Button disabled={!date || !time} onClick={() => goTo("vehicle")}>
                  {t("time.continue")}
                </Button>
              </div>
            </section>
          )}

          {step === "vehicle" && (
            <section aria-labelledby="wiz-vehicle">
              <h3 id="wiz-vehicle" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold outline-none">
                {t("vehicle.heading")}
              </h3>
              <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate={false}>
                <TextField
                  label={t("vehicle.vehicleLabel")}
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder={t("vehicle.vehiclePlaceholder")}
                  value={form.vehicle}
                  onChange={(e) => setForm({ ...form, vehicle: e.target.value })}
                  className="sm:col-span-2"
                  autoComplete="off"
                />
                <TextField
                  label={t("vehicle.nameLabel")}
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  autoComplete="name"
                />
                <TextField
                  label={t("vehicle.phoneLabel")}
                  required
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  placeholder="0812345678"
                  error={phoneError}
                  value={form.phone}
                  onChange={(e) => (setForm({ ...form, phone: e.target.value }), setPhoneError(null))}
                  autoComplete="tel"
                />
                <TextAreaField
                  label={t("vehicle.messageLabel")}
                  hint={t("vehicle.messageHint")}
                  maxLength={500}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="sm:col-span-2"
                />

                {auth.status !== "signed-in" && (
                  <Notice tone="info" title={t("vehicle.signInTitle")} className="sm:col-span-2">
                    {auth.configured ? (
                      <p>
                        {t.rich("vehicle.signInBody", {
                          login: (chunks) => (
                            <Link href="/login?next=/%23book" className="font-medium text-orange-300 underline underline-offset-2">
                              {chunks}
                            </Link>
                          ),
                          register: (chunks) => (
                            <Link href="/register?next=/%23book" className="font-medium text-orange-300 underline underline-offset-2">
                              {chunks}
                            </Link>
                          ),
                        })}
                      </p>
                    ) : (
                      <p>{t("vehicle.notConfigured")}</p>
                    )}
                  </Notice>
                )}
                {formError && (
                  <Notice tone="error" title={t("vehicle.errorTitle")} className="sm:col-span-2">
                    <p>{formError}</p>
                    <p className="mt-1">
                      {t.rich("vehicle.existing", {
                        link: (chunks) => (
                          <Link href="/account?tab=appointments" className="text-orange-300 underline underline-offset-2">
                            {chunks}
                          </Link>
                        ),
                      })}
                    </p>
                  </Notice>
                )}

                <div className="flex items-center justify-between gap-3 sm:col-span-2">
                  <Button variant="ghost" onClick={() => goTo("time")}>
                    {t("vehicle.back")}
                  </Button>
                  <Button type="submit" loading={submitting} disabled={auth.status !== "signed-in"}>
                    {submitting ? t("vehicle.sending") : t("vehicle.submit")}
                  </Button>
                </div>
              </form>
            </section>
          )}

          {step === "ticket" && ticket && (
            <section aria-labelledby="wiz-ticket">
              <h3 id="wiz-ticket" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold outline-none">
                {t("done.heading")}
              </h3>
              <p className="mt-2 max-w-lg text-steel-300">
                {t("done.body")}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href="/account?tab=appointments">{t("done.viewAccount")}</ButtonLink>
                <Button variant="secondary" onClick={() => copyCode(ticket.code)}>
                  {t("done.copyCode")}
                </Button>
                <Button variant="ghost" onClick={reset}>
                  {t("done.bookAnother")}
                </Button>
              </div>
            </section>
          )}
        </div>

        <aside aria-label={t("aside.label")} className="lg:pt-1">
          <JobTicket
            data={
              ticket
                ? ticketFromAppointment(ticket, SERVICES.find((s) => s.slug === ticket.serviceSlug))
                : draftTicket
            }
          />
          {!ticket && service && (
            <p className="mt-2 text-xs text-steel-400">
              {t("aside.estimateNote", { code: SERVICE_UI[service.slug].code })}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
