"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CLINIC, SERVICES, dentistById, serviceById } from "@/lib/clinic";
import { cap, fmtDayMonth, fmtTime, fmtWeekday, fmtWeekdayShort, isoDate, relativeDay, sameDay } from "@/lib/dates";
import { freeSlotsForDay, type Slot } from "@/lib/slots";
import { store, useDb } from "@/lib/store";
import { openDays } from "./Booking";
import { Icon, type ServiceIcon } from "./site/Icons";

type Step = 1 | 2 | 3;

const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};

export function BookingApp() {
  const db = useDb();
  const [step, setStep] = useState<Step>(1);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [day, setDay] = useState<Date | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ start: string; dentistId: string; serviceId: string; name: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // hoje sai da lista quando o expediente já acabou
  const days = useMemo(
    () => (db ? openDays(15).filter((d, i) => i > 0 || !sameDay(d, new Date()) || freeSlotsForDay(d, "avaliacao", db.appointments).length > 0).slice(0, 14) : []),
    [db],
  );
  const counts = useMemo(
    () => new Map(days.map((d) => [isoDate(d), db && serviceId ? freeSlotsForDay(d, serviceId, db.appointments).length : 0])),
    [days, db, serviceId],
  );
  const slots = db && serviceId && day ? freeSlotsForDay(day, serviceId, db.appointments) : [];
  const service = serviceId ? serviceById(serviceId) : undefined;

  // foco no título a cada passo (leitores de tela e teclado)
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [step, done]);

  const chooseService = (id: string) => {
    setServiceId(id);
    setSlot(null);
    const first = days.find((d) => db && freeSlotsForDay(d, id, db.appointments).length > 0) ?? null;
    setDay(first);
    setStep(2);
  };

  const chooseSlot = (s: Slot) => {
    setSlot(s);
    setStep(3);
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (name.trim().split(" ").filter(Boolean).length < 2) errs.name = "Escreva nome e sobrenome.";
    if (phone.replace(/\D/g, "").length < 10) errs.phone = "Informe o WhatsApp com DDD.";
    setErrors(errs);
    if (errs.name || errs.phone) return;
    setSending(true);
    const res = await store.book({ name, phone, serviceId: serviceId!, dentistId: slot!.dentistId, start: slot!.start.toISOString(), source: "site" });
    setSending(false);
    if (!res.ok) {
      setErrors({ form: res.reason });
      setSlot(null);
      setStep(2);
      return;
    }
    setDone({ start: res.appointment.start, dentistId: res.appointment.dentistId, serviceId: serviceId!, name: name.trim() });
  };

  const restart = () => {
    setDone(null); setStep(1); setServiceId(null); setDay(null); setSlot(null); setName(""); setPhone(""); setErrors({});
  };

  if (done) {
    const d = new Date(done.start);
    return (
      <div className="bk bk--done" aria-live="polite">
        <span className="bk__ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        <h1 ref={headingRef} tabIndex={-1}>Consulta marcada!</h1>
        <p className="bk__muted">Tudo certo, {done.name.split(" ")[0]}. A clínica confirma pelo seu WhatsApp.</p>
        <dl className="bk__summary">
          <div><dt>Atendimento</dt><dd>{serviceById(done.serviceId)?.name}</dd></div>
          <div><dt>Data</dt><dd>{cap(fmtWeekday.format(d))}, {fmtDayMonth.format(d)}</dd></div>
          <div><dt>Horário</dt><dd className="num">{fmtTime.format(d)}</dd></div>
          <div><dt>Profissional</dt><dd>{dentistById(done.dentistId)?.name}</dd></div>
          <div><dt>Endereço</dt><dd>{CLINIC.address}</dd></div>
        </dl>
        <div className="bk__actions">
          <button type="button" className="bk-btn" onClick={restart}>Marcar outra consulta</button>
          <Link className="bk-btn bk-btn--ghost" href="/painel/?aba=agenda">Ver na agenda da clínica</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bk">
      <ol className="bk__steps" aria-label="Etapas">
        {["Atendimento", "Data e horário", "Seus dados"].map((label, i) => {
          const n = (i + 1) as Step;
          const state = n < step ? "done" : n === step ? "current" : "todo";
          return (
            <li key={label} className={`bk__step is-${state}`} aria-current={state === "current" ? "step" : undefined}>
              <button type="button" disabled={n > step} onClick={() => setStep(n)}>
                <span className="bk__num">{state === "done" ? "✓" : n}</span>
                <span className="bk__label">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <section className="bk__panel">
          <h1 ref={headingRef} tabIndex={-1}>Qual atendimento você procura?</h1>
          <p className="bk__muted">Na dúvida, escolha Avaliação. A primeira consulta não tem custo.</p>
          <div className="bk__services" role="list">
            {SERVICES.map((s) => {
              const I = Icon[s.id as ServiceIcon];
              return (
                <button key={s.id} type="button" role="listitem" className={`bk-svc${serviceId === s.id ? " is-on" : ""}`} onClick={() => chooseService(s.id)} disabled={!db}>
                  <span className="bk-svc__icon">{I ? <I /> : null}</span>
                  <span className="bk-svc__text">
                    <strong>{s.name}</strong>
                    <span>{s.description}</span>
                  </span>
                  <span className="bk-svc__dur num">{s.durationMin} min</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && service && (
        <section className="bk__panel">
          <h1 ref={headingRef} tabIndex={-1}>Escolha o dia e o horário</h1>
          <p className="bk__muted">{service.name}, {service.durationMin} minutos.</p>
          {errors.form && <p className="bk__error" role="alert">{errors.form}</p>}
          <div className="bk__days" role="radiogroup" aria-label="Dia">
            {days.map((d) => {
              const n = counts.get(isoDate(d)) ?? 0;
              const on = day ? sameDay(d, day) : false;
              return (
                <button key={isoDate(d)} type="button" role="radio" aria-checked={on} disabled={n === 0} className={`bk-day${on ? " is-on" : ""}`} onClick={() => { setDay(d); setSlot(null); }}>
                  <span className="bk-day__wd">{cap(fmtWeekdayShort.format(d).replace(".", ""))}</span>
                  <span className="bk-day__n num">{d.getDate()}</span>
                  <span className="bk-day__free">{n === 0 ? "Lotado" : `${n} livres`}</span>
                </button>
              );
            })}
          </div>
          {day && (
            <>
              <p className="bk__daytitle">{cap(relativeDay(day))}</p>
              <div className="bk__times" role="radiogroup" aria-label="Horário">
                {slots.length === 0 && <p className="bk__muted">Sem horários neste dia.</p>}
                {slots.map((s) => (
                  <button key={s.start.toISOString()} type="button" role="radio" aria-checked={slot?.start.getTime() === s.start.getTime()} className="bk-time num" onClick={() => chooseSlot(s)}>
                    {fmtTime.format(s.start)}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {step === 3 && service && slot && (
        <section className="bk__panel">
          <h1 ref={headingRef} tabIndex={-1}>Seus dados</h1>
          <div className="bk__chosen">
            <span>
              <strong>{service.name}</strong>
              {cap(fmtWeekday.format(slot.start))}, {fmtDayMonth.format(slot.start)} às <span className="num">{fmtTime.format(slot.start)}</span> com {dentistById(slot.dentistId)?.short}
            </span>
            <button type="button" className="bk-link" onClick={() => setStep(2)}>Alterar</button>
          </div>
          <form className="bk__form" onSubmit={submit} noValidate>
            <label className="bk-field">
              <span>Nome completo</span>
              <input ref={nameRef} name="name" autoComplete="name" placeholder="Ex.: Ana Souza…" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
              {errors.name && <span className="bk__error">{errors.name}</span>}
            </label>
            <label className="bk-field">
              <span>WhatsApp</span>
              <input name="tel" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-0000…" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} aria-invalid={!!errors.phone} />
              {errors.phone && <span className="bk__error">{errors.phone}</span>}
            </label>
            <button className="bk-btn bk-btn--full" type="submit" disabled={sending}>{sending ? "Confirmando…" : "Confirmar agendamento"}</button>
            <p className="bk__fine">Você recebe a confirmação e um lembrete na véspera pelo WhatsApp.</p>
          </form>
        </section>
      )}
    </div>
  );
}
