"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SERVICES, dentistById, serviceById, OPENING } from "@/lib/clinic";
import { addDays, cap, fmtDayMonth, fmtWeekday, fmtDayMonthShort, fmtTime, fmtWeekdayShort, isoDate, relativeDay, sameDay, startOfDay } from "@/lib/dates";
import { freeSlotsForDay, nextFreeSlots, type Slot } from "@/lib/slots";
import { store, useDb } from "@/lib/store";

export interface Pick {
  serviceId: string;
  start: string;
  dentistId: string;
}

/** Próximos dias com expediente (para o organizador do topo e a faixa de dias). */
export function openDays(count: number, from = new Date()) {
  const out: Date[] = [];
  for (let i = 0; out.length < count && i < 30; i++) {
    const d = addDays(startOfDay(from), i);
    if ((OPENING[d.getDay()] ?? []).length) out.push(d);
  }
  return out;
}

const TINTS = ["var(--p-mon)", "var(--p-tue)", "var(--p-wed)", "var(--p-thu)", "var(--p-fri)", "var(--p-sat)", "var(--p-sun)"];
const tintFor = (d: Date) => TINTS[(d.getDay() + 6) % 7];

/** O organizador da semana: cada compartimento é um dia, com os próximos horários livres. */
export function Organiser({ onPick }: { onPick: (p: Pick) => void }) {
  const db = useDb();
  // hoje sai da lista quando o expediente já acabou
  const days = useMemo(
    () => (db ? openDays(7).filter((d, i) => i > 0 || freeSlotsForDay(d, "avaliacao", db.appointments).length > 0).slice(0, 6) : []),
    [db],
  );
  if (!db) {
    return (
      <div className="organiser" aria-busy="true" aria-label="Carregando horários livres">
        {TINTS.slice(0, 6).map((t, i) => (
          <div key={i} className="organiser__cell plastic" style={{ "--t": t, "--i": i } as React.CSSProperties}>
            <span className="skeleton organiser__skeleton" />
            <span className="skeleton organiser__skeleton" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="organiser" aria-label="Próximos horários livres para avaliação">
      {days.map((d, i) => {
        const all = freeSlotsForDay(d, "avaliacao", db.appointments);
        const step = Math.max(1, Math.floor(all.length / 3));
        const offset = (d.getDate() * 3) % step;
        const slots = all.filter((_, k) => k % step === offset % Math.max(1, step)).slice(0, 3);
        return (
          <div key={isoDate(d)} className="organiser__cell plastic" style={{ "--t": tintFor(d), "--i": i } as React.CSSProperties}>
            <p className="organiser__day">
              <span>{cap(fmtWeekdayShort.format(d).replace(".", ""))}</span>
              <span className="time">{fmtDayMonthShort.format(d)}</span>
            </p>
            <div className="organiser__times">
              {slots.length === 0 && <span className="organiser__full">Lotado</span>}
              {slots.map((s) => (
                <button
                  key={s.start.toISOString()}
                  type="button"
                  className="organiser__time time"
                  onClick={() => onPick({ serviceId: "avaliacao", start: s.start.toISOString(), dentistId: s.dentistId })}
                  aria-label={`Avaliação ${relativeDay(s.start)} às ${fmtTime.format(s.start)}`}
                >
                  {fmtTime.format(s.start)}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type Done = { name: string; start: string; serviceId: string; dentistId: string };

export function BookingDesk({ pick, onPicked, preset }: { pick: Pick | null; onPicked?: () => void; preset?: { serviceId: string; n: number } | null }) {
  const db = useDb();
  const days = useMemo(() => openDays(12), []);
  const [serviceId, setServiceId] = useState("avaliacao");
  const [day, setDay] = useState<Date>(days[0]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string; slot?: string; form?: string }>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  // atendimento escolhido num card de tratamento
  useEffect(() => {
    if (!preset) return;
    setServiceId(preset.serviceId);
    setSlot(null);
    setDone(null);
  }, [preset]);

  // horário escolhido no organizador do topo
  useEffect(() => {
    if (!pick) return;
    const start = new Date(pick.start);
    setServiceId(pick.serviceId);
    setDay(startOfDay(start));
    setSlot({ start, dentistId: pick.dentistId });
    setDone(null);
    setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 350);
    onPicked?.();
  }, [pick, onPicked]);

  const slots = db ? freeSlotsForDay(day, serviceId, db.appointments) : [];

  // se o dia escolhido não tem horário (fim do expediente de hoje, por exemplo), pula para o próximo com vaga
  const hasDb = Boolean(db);
  useEffect(() => {
    if (!hasDb || slot || pick) return;
    if (store.state && freeSlotsForDay(day, serviceId, store.state.appointments).length) return;
    const next = days.find((d) => store.state && freeSlotsForDay(d, serviceId, store.state.appointments).length);
    if (next && !sameDay(next, day)) setDay(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasDb, serviceId]);
  const counts = useMemo(
    () => new Map(days.map((d) => [isoDate(d), db ? freeSlotsForDay(d, serviceId, db.appointments).length : 0])),
    [days, db, serviceId],
  );

  const maskPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : "";
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!slot) errs.slot = "Escolha um horário acima.";
    if (name.trim().split(" ").filter(Boolean).length < 2) errs.name = "Escreva nome e sobrenome.";
    if (phone.replace(/\D/g, "").length < 10) errs.phone = "Informe o telefone com DDD, como (47) 99999-0000.";
    setErrors(errs);
    if (errs.name) return nameRef.current?.focus();
    if (errs.phone) return phoneRef.current?.focus();
    if (errs.slot) return;
    setSending(true);
    const res = await store.book({ name, phone, serviceId, dentistId: slot!.dentistId, start: slot!.start.toISOString(), source: "site" });
    setSending(false);
    if (!res.ok) {
      setErrors({ form: res.reason });
      setSlot(null);
      return;
    }
    setDone({ name: name.trim(), start: res.appointment.start, serviceId, dentistId: res.appointment.dentistId });
    setSlot(null);
  };

  if (done) {
    const d = new Date(done.start);
    return (
      <div className="desk desk--done" aria-live="polite">
        <div className="label desk__ticket">
          <p className="desk__ticket-head"><span>{done.name}</span><span>{cap(relativeDay(d))}</span></p>
          <p className="desk__ticket-main">{serviceById(done.serviceId)?.name}</p>
          <p>Às {fmtTime.format(d)}, com {dentistById(done.dentistId)?.name}</p>
          <span className="stamp">Marcado às {fmtTime.format(new Date())} pelo site</span>
        </div>
        <div className="desk__done-copy">
          <h3>Consulta marcada.</h3>
          <p>Ela já aparece na agenda da recepção. Abra o painel para ver do lado da clínica.</p>
          <div className="desk__done-actions">
            <a className="btn btn--primary" href="/painel/?aba=agenda">Ver no painel</a>
            <button type="button" className="btn" onClick={() => setDone(null)}>Marcar outra</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="desk" onSubmit={submit} noValidate>
      <fieldset className="desk__group">
        <legend>Atendimento</legend>
        <div className="desk__keys" role="radiogroup" aria-label="Atendimento">
          {SERVICES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={serviceId === s.id}
              className="key"
              onClick={() => { setServiceId(s.id); setSlot(null); }}
            >
              {s.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="desk__group">
        <legend>Dia</legend>
        <div className="desk__days" role="radiogroup" aria-label="Dia">
          {!db && Array.from({ length: 7 }, (_, k) => <span key={k} className="skeleton desk__day-skeleton" />)}
          {db && days.map((d) => {
            const n = counts.get(isoDate(d)) ?? 0;
            return (
              <button
                key={isoDate(d)}
                type="button"
                role="radio"
                aria-checked={sameDay(d, day)}
                className="key desk__day"
                disabled={n === 0}
                onClick={() => { setDay(d); setSlot(null); }}
              >
                <span>{cap(fmtWeekdayShort.format(d).replace(".", ""))}</span>
                <span className="time">{fmtDayMonthShort.format(d)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="desk__group">
        <legend>Horário <span className="desk__legend-note">{serviceById(serviceId)?.durationMin} min</span></legend>
        <div className="desk__times" role="radiogroup" aria-label="Horário">
          {!db && Array.from({ length: 8 }, (_, k) => <span key={k} className="skeleton desk__time-skeleton" />)}
          {db && slots.length === 0 && <p className="desk__empty">Sem horários neste dia. Escolha outro dia acima.</p>}
          {slots.map((s) => (
            <button
              key={s.start.toISOString()}
              type="button"
              role="radio"
              aria-checked={slot?.start.getTime() === s.start.getTime()}
              className="key time"
              onClick={() => { setSlot(s); setErrors((x) => ({ ...x, slot: undefined, form: undefined })); }}
            >
              {fmtTime.format(s.start)}
            </button>
          ))}
        </div>
        {errors.slot && <p className="field-error" role="alert">{errors.slot}</p>}
      </fieldset>

      <div className="desk__form">
        <label className="field">
          <span>Nome completo</span>
          <input ref={nameRef} className="input" name="name" autoComplete="name" placeholder="Ex.: Ana Souza…" value={name}
            onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name ? "err-name" : undefined} />
          {errors.name && <span id="err-name" className="field-error">{errors.name}</span>}
        </label>
        <label className="field">
          <span>WhatsApp</span>
          <input ref={phoneRef} className="input" name="tel" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(47) 99999-0000…" value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "err-phone" : undefined} />
          {errors.phone && <span id="err-phone" className="field-error">{errors.phone}</span>}
        </label>
        <div className="desk__submit">
          <p className="desk__summary" aria-live="polite">
            {slot ? (
              <>
                {serviceById(serviceId)?.name}, {relativeDay(slot.start)} às <span className="time">{fmtTime.format(slot.start)}</span> com {dentistById(slot.dentistId)?.short}
              </>
            ) : (
              "Escolha um horário."
            )}
          </p>
          <button className="btn btn--primary" type="submit" disabled={sending || !db}>
            {sending ? "Marcando…" : "Confirmar consulta"}
          </button>
        </div>
        {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
      </div>
    </form>
  );
}

/** Topo do site: o próximo horário livre em destaque e mais três opções. */
export function NextSlotCard({ onPick, className = "" }: { onPick: (p: Pick) => void; className?: string }) {
  const db = useDb();
  const slots = useMemo(() => (db ? nextFreeSlots("avaliacao", db.appointments, 4, 2) : []), [db]);
  const [first, ...rest] = slots;
  const pick = (s: Slot) => onPick({ serviceId: "avaliacao", start: s.start.toISOString(), dentistId: s.dentistId });

  return (
    <div className={`nextcard label ${className}`} aria-busy={!db}>
      <p className="nextcard__kicker">Próximo horário livre</p>
      {!db ? (
        <>
          <span className="skeleton nextcard__sk nextcard__sk--big" />
          <span className="skeleton nextcard__sk" />
          <span className="skeleton nextcard__sk nextcard__sk--btn" />
        </>
      ) : !first ? (
        <p className="nextcard__empty">A agenda das próximas semanas está cheia. Fale com a gente pelo WhatsApp.</p>
      ) : (
        <>
          <p className="nextcard__when">
            <span className="nextcard__day">
              {cap(sameDay(first.start, new Date()) || sameDay(first.start, addDays(new Date(), 1)) ? relativeDay(first.start) : fmtWeekday.format(first.start).replace("-feira", ""))}
              <small>{fmtDayMonth.format(first.start)}</small>
            </span>
            <span className="nextcard__time time">{fmtTime.format(first.start)}</span>
          </p>
          <p className="nextcard__what">Avaliação com {dentistById(first.dentistId)?.name}</p>
          <button type="button" className="btn btn--primary nextcard__cta" onClick={() => pick(first)}>
            Marcar este horário
          </button>
          {rest.length > 0 && (
            <div className="nextcard__more">
              <p>Outras opções</p>
              <div className="nextcard__keys">
                {rest.map((s) => (
                  <button key={s.start.toISOString()} type="button" className="key nextcard__key" onClick={() => pick(s)} aria-label={`Avaliação ${relativeDay(s.start)} às ${fmtTime.format(s.start)}`}>
                    <span>{cap(fmtWeekdayShort.format(s.start).replace(".", ""))}</span>
                    <span className="time">{fmtTime.format(s.start)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
