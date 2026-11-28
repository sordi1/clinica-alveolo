"use client";

import { useMemo, useState } from "react";
import { DENTISTS, OPENING, SERVICES, STATUS_LABEL, dentistById, serviceById } from "@/lib/clinic";
import { addDays, cap, fmtDayMonth, fmtDayMonthShort, fmtTime, fmtWeekdayShort, isoDate, minutesOf, parseIsoDate, sameDay, startOfDay, defaultWeek } from "@/lib/dates";
import { freeSlotsForDay } from "@/lib/slots";
import { store } from "@/lib/store";
import type { Appointment, AppointmentStatus, DbState } from "@/lib/types";
import { Drawer, useToast, waLink } from "./ui";

const DAY_START = 8 * 60;
// em raias estreitas: "Rafaela O."
const shortName = (n: string, narrow: boolean) => {
  if (!narrow) return n;
  const parts = n.split(" ").filter(Boolean);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : n;
};
const DAY_END = 18 * 60;
const PX_PER_MIN = 1.5;

export function Agenda({ db, week, setWeek, dentist, setDentist, onOpen, onNew }: {
  db: DbState;
  week: Date;
  setWeek: (d: Date) => void;
  dentist: string;
  setDentist: (id: string) => void;
  onOpen: (a: Appointment) => void;
  onNew: (preset?: { start: Date }) => void;
}) {
  const now = new Date();
  const days = Array.from({ length: 6 }, (_, i) => addDays(week, i));
  const [mobileDay, setMobileDay] = useState(() => days.find((d) => sameDay(d, now)) ?? days[0]);
  const patients = useMemo(() => new Map(db.patients.map((p) => [p.id, p])), [db.patients]);
  const visible = db.appointments.filter((a) => a.status !== "cancelada" && (dentist === "todos" || a.dentistId === dentist));
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);
  const range = `${fmtDayMonth.format(days[0])} a ${fmtDayMonth.format(days[5])}`;

  const block = (a: Appointment) => {
    const d = new Date(a.start);
    const top = (minutesOf(d) - DAY_START) * PX_PER_MIN;
    const height = a.durationMin * PX_PER_MIN - 3;
    // com todos os profissionais, cada um ganha uma raia, para horários iguais não se sobreporem
    const lane = dentist === "todos" ? Math.max(0, DENTISTS.findIndex((x) => x.id === a.dentistId)) : 0;
    const lanes = dentist === "todos" ? DENTISTS.length : 1;
    return (
      <button
        key={a.id}
        type="button"
        className={`appt plastic appt--${a.status}${a.durationMin < 45 ? " appt--short" : ""}`}
        style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)`, "--t": dentistById(a.dentistId)?.tint } as React.CSSProperties}
        aria-label={`${fmtTime.format(d)}, ${patients.get(a.patientId)?.name ?? "Paciente"}, ${serviceById(a.serviceId)?.name}, ${dentistById(a.dentistId)?.short}, ${STATUS_LABEL[a.status]}`}
        onClick={() => onOpen(a)}
      >
        <span className="appt__time time">{fmtTime.format(d)}</span>
        <span className="appt__name">{shortName(patients.get(a.patientId)?.name ?? "Paciente", lanes > 1)}</span>
        {a.durationMin >= 45 && <span className="appt__svc">{serviceById(a.serviceId)?.name}</span>}
      </button>
    );
  };

  return (
    <section aria-labelledby="agenda-title" className="agenda">
      <div className="panel-head">
        <div>
          <h1 id="agenda-title">Agenda</h1>
          <p className="panel-sub">{cap(range)}</p>
        </div>
        <div className="agenda__tools">
          <div className="seg" role="group" aria-label="Semana">
            <button type="button" className="btn btn--sm" onClick={() => setWeek(addDays(week, -7))} aria-label="Semana anterior">←</button>
            <button type="button" className="btn btn--sm" onClick={() => setWeek(defaultWeek(now))}>Esta semana</button>
            <button type="button" className="btn btn--sm" onClick={() => setWeek(addDays(week, 7))} aria-label="Próxima semana">→</button>
          </div>
          <label className="visually-hidden" htmlFor="f-dentist">Profissional</label>
          <select id="f-dentist" className="select select--sm" value={dentist} onChange={(e) => setDentist(e.target.value)}>
            <option value="todos">Todos os profissionais</option>
            {DENTISTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => onNew()}>Nova consulta</button>
        </div>
      </div>

      <ul className="legend" aria-label="Legenda">
        {DENTISTS.map((d) => (
          <li key={d.id}><span className="legend__swatch" style={{ background: d.tint }} aria-hidden="true" />{d.short}</li>
        ))}
      </ul>

      {/* semana inteira (telas largas) */}
      <div className="week" role="region" aria-label={`Agenda de ${range}`}>
        <div className="week__hours" aria-hidden="true">
          {hours.map((h) => <span key={h} className="time" style={{ top: (h - DAY_START) * PX_PER_MIN }}>{String(h / 60).padStart(2, "0")}:00</span>)}
        </div>
        {days.map((d) => {
          const closed = (OPENING[d.getDay()] ?? []);
          const items = visible.filter((a) => sameDay(new Date(a.start), d));
          const isToday = sameDay(d, now);
          return (
            <div key={isoDate(d)} className={`week__col${isToday ? " is-today" : ""}`} role="group" aria-label={`${cap(fmtWeekdayShort.format(d).replace(".", ""))} ${fmtDayMonthShort.format(d)}`}>
              <p className="week__head">
                <span>{cap(fmtWeekdayShort.format(d).replace(".", ""))}</span>
                <span className="time">{fmtDayMonthShort.format(d)}</span>
              </p>
              <div className="week__body" style={{ height: (DAY_END - DAY_START) * PX_PER_MIN }}>
                {hours.slice(0, -1).map((h) => <span key={h} className="week__line" style={{ top: (h - DAY_START) * PX_PER_MIN }} aria-hidden="true" />)}
                {closed.length > 0 && <span className="week__lunch" style={{ top: (12 * 60 - DAY_START) * PX_PER_MIN, height: 60 * PX_PER_MIN }} aria-hidden="true">{d.getDay() === 6 ? "" : "Almoço"}</span>}
                {d.getDay() === 6 && <span className="week__closed" style={{ top: (12 * 60 - DAY_START) * PX_PER_MIN }} aria-hidden="true">Fechado</span>}
                {isToday && minutesOf(now) > DAY_START && minutesOf(now) < DAY_END && (
                  <span className="week__now" style={{ top: (minutesOf(now) - DAY_START) * PX_PER_MIN }} aria-hidden="true" />
                )}
                {items.map(block)}
              </div>
            </div>
          );
        })}
      </div>

      {/* um dia por vez (celular) */}
      <div className="dayview">
        <div className="dayview__days" role="radiogroup" aria-label="Dia">
          {days.map((d) => (
            <button key={isoDate(d)} type="button" role="radio" aria-checked={sameDay(d, mobileDay)} className="key" onClick={() => setMobileDay(d)}>
              <span>{cap(fmtWeekdayShort.format(d).replace(".", ""))}</span>&nbsp;<span className="time">{fmtDayMonthShort.format(d)}</span>
            </button>
          ))}
        </div>
        <ol className="dayview__list">
          {visible
            .filter((a) => sameDay(new Date(a.start), mobileDay))
            .sort((a, b) => a.start.localeCompare(b.start))
            .map((a) => (
              <li key={a.id}>
                <button type="button" className="dayview__item plastic" style={{ "--t": dentistById(a.dentistId)?.tint } as React.CSSProperties} onClick={() => onOpen(a)}>
                  <span className="time">{fmtTime.format(new Date(a.start))}</span>
                  <span><strong>{patients.get(a.patientId)?.name}</strong><br />{serviceById(a.serviceId)?.name} com {dentistById(a.dentistId)?.short}</span>
                  <span className="tag">{STATUS_LABEL[a.status]}</span>
                </button>
              </li>
            ))}
          {visible.filter((a) => sameDay(new Date(a.start), mobileDay)).length === 0 && <li className="dayview__empty">Nenhuma consulta neste dia.</li>}
        </ol>
      </div>
    </section>
  );
}

/* ---------- detalhes da consulta ---------- */
export function AppointmentDrawer({ db, appt, onClose, onOpenPatient }: { db: DbState; appt: Appointment | null; onClose: () => void; onOpenPatient: (id: string) => void }) {
  const toast = useToast();
  const a = appt ? db.appointments.find((x) => x.id === appt.id) ?? appt : null;
  const p = a ? db.patients.find((x) => x.id === a.patientId) : undefined;
  const set = (status: AppointmentStatus) => {
    if (!a) return;
    const prev = a.status;
    store.upsertAppointment({ ...a, status });
    if (status === "cancelada") {
      toast({ title: "Consulta cancelada", body: "O horário voltou a ficar livre.", action: { label: "Desfazer", run: () => store.upsertAppointment({ ...a, status: prev }) } });
      onClose();
    }
  };
  const d = a ? new Date(a.start) : null;
  return (
    <Drawer open={Boolean(a)} onClose={onClose} title="Consulta">
      {a && d && (
        <div className="detail">
          <div className="label detail__label">
            <p className="detail__when">{cap(fmtDayMonth.format(d))}, <span className="time">{fmtTime.format(d)}</span></p>
            <p className="detail__svc">{serviceById(a.serviceId)?.name} <span className="time">{a.durationMin} min</span></p>
            <p>{dentistById(a.dentistId)?.name}</p>
            <span className={`stamp${a.status === "confirmada" || a.status === "concluida" ? "" : " stamp--grey"}`}>{STATUS_LABEL[a.status]}</span>
          </div>
          {p && (
            <div className="detail__patient">
              <button type="button" className="linklike" onClick={() => onOpenPatient(p.id)}>{p.name}</button>
              <a href={waLink(p.phone)} target="_blank" rel="noreferrer" className="time">{p.phone}</a>
            </div>
          )}
          {a.notes && <p className="detail__notes">{a.notes}</p>}
          <div className="detail__actions" role="group" aria-label="Mudar situação">
            <button type="button" className="btn btn--sm btn--primary" onClick={() => set("confirmada")} disabled={a.status === "confirmada"}>Confirmar</button>
            <button type="button" className="btn btn--sm" onClick={() => set("concluida")} disabled={a.status === "concluida"}>Atendido</button>
            <button type="button" className="btn btn--sm" onClick={() => set("faltou")} disabled={a.status === "faltou"}>Faltou</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => set("cancelada")}>Cancelar consulta</button>
          </div>
        </div>
      )}
    </Drawer>
  );
}

/* ---------- nova consulta ---------- */
export function NewAppointmentDrawer({ db, open, preset, onClose }: { db: DbState; open: boolean; preset?: { patientId?: string; start?: Date }; onClose: () => void }) {
  const toast = useToast();
  const [patientId, setPatientId] = useState(preset?.patientId ?? "");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [serviceId, setServiceId] = useState("avaliacao");
  const [date, setDate] = useState(isoDate(preset?.start ?? new Date()));
  const [slotKey, setSlotKey] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const slots = freeSlotsForDay(parseIsoDate(date), serviceId, db.appointments);
  const sorted = useMemo(() => [...db.patients].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")), [db.patients]);

  const reset = () => { setPatientId(""); setNewName(""); setNewPhone(""); setSlotKey(""); setNotes(""); setError(""); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const slot = slots.find((s) => `${s.start.toISOString()}|${s.dentistId}` === slotKey);
    const existing = db.patients.find((p) => p.id === patientId);
    if (!existing && (newName.trim().length < 3 || newPhone.replace(/\D/g, "").length < 10)) return setError("Escolha um paciente ou preencha nome e telefone com DDD.");
    if (!slot) return setError("Escolha um horário livre.");
    setSaving(true);
    const res = await store.book({
      name: existing?.name ?? newName,
      phone: existing?.phone ?? newPhone,
      serviceId,
      dentistId: slot.dentistId,
      start: slot.start.toISOString(),
      source: "painel",
      notes: notes || undefined,
    });
    setSaving(false);
    if (!res.ok) return setError(res.reason);
    toast({ title: "Consulta marcada", body: `${res.patient.name}, ${fmtDayMonth.format(slot.start)} às ${fmtTime.format(slot.start)}` });
    reset();
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={() => { reset(); onClose(); }}
      title="Nova consulta"
      footer={<button className="btn btn--primary" type="submit" form="new-appt" disabled={saving}>{saving ? "Salvando…" : "Marcar consulta"}</button>}
    >
      <form id="new-appt" className="form-grid" onSubmit={submit} noValidate>
        <label className="field">
          <span>Paciente</span>
          <select className="select" value={patientId} onChange={(e) => setPatientId(e.target.value)} name="patient">
            <option value="">Paciente novo…</option>
            {sorted.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        {!patientId && (
          <div className="form-grid form-grid--2">
            <label className="field"><span>Nome</span><input className="input" name="name" autoComplete="off" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Ana Souza…" /></label>
            <label className="field"><span>Telefone</span><input className="input" name="tel" type="tel" inputMode="tel" autoComplete="off" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="(47) 99999-0000…" /></label>
          </div>
        )}
        <div className="form-grid form-grid--2">
          <label className="field">
            <span>Atendimento</span>
            <select className="select" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setSlotKey(""); }} name="service">
              {SERVICES.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMin} min)</option>)}
            </select>
          </label>
          <label className="field">
            <span>Dia</span>
            <input className="input" type="date" name="date" value={date} min={isoDate(startOfDay(new Date()))} onChange={(e) => { setDate(e.target.value); setSlotKey(""); }} />
          </label>
        </div>
        <fieldset className="field field--plain">
          <legend>Horário livre</legend>
          <div className="slot-keys" role="radiogroup" aria-label="Horário livre">
            {slots.length === 0 && <p className="panel-sub">Sem horários neste dia.</p>}
            {slots.map((s) => {
              const k = `${s.start.toISOString()}|${s.dentistId}`;
              return (
                <button key={k} type="button" role="radio" aria-checked={slotKey === k} className="key time" onClick={() => setSlotKey(k)} title={dentistById(s.dentistId)?.name}>
                  {fmtTime.format(s.start)}
                </button>
              );
            })}
          </div>
        </fieldset>
        <label className="field">
          <span>Observação</span>
          <textarea className="textarea" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: sensibilidade no dente 26…" />
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
      </form>
    </Drawer>
  );
}
