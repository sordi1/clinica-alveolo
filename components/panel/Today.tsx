"use client";

import { useMemo } from "react";
import { SOURCE_LABEL, STATUS_LABEL, dentistById, serviceById } from "@/lib/clinic";
import { addDays, cap, fmtDateLong, fmtMoney, fmtTime, sameDay, startOfDay } from "@/lib/dates";
import type { Appointment, DbState } from "@/lib/types";
import { Empty } from "./ui";

export function Today({ db, onOpenAppointment, onNew }: { db: DbState; onOpenAppointment: (a: Appointment) => void; onNew: () => void }) {
  const now = new Date();
  const patients = useMemo(() => new Map(db.patients.map((p) => [p.id, p])), [db.patients]);
  const today = db.appointments
    .filter((a) => sameDay(new Date(a.start), now) && a.status !== "cancelada")
    .sort((a, b) => a.start.localeCompare(b.start));

  const weekStart = startOfDay(now);
  const nextWeek = db.appointments.filter((a) => {
    const d = new Date(a.start);
    return d >= weekStart && d < addDays(weekStart, 7) && a.status !== "cancelada";
  });
  const fromChat = nextWeek.filter((a) => a.source === "whatsapp").length;
  const openQuotes = db.deals.filter((d) => d.stage === "orcamento");
  const openValue = openQuotes.reduce((s, d) => s + (d.value ?? 0), 0);
  const recent = [...db.deals].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);

  return (
    <div className="today">
      <section className="today__day" aria-labelledby="hoje-title">
        <div className="panel-head">
          <div>
            <h1 id="hoje-title">{cap(fmtDateLong.format(now))}</h1>
            <p className="panel-sub">{today.length} {today.length === 1 ? "consulta" : "consultas"} na agenda de hoje</p>
          </div>
          <button type="button" className="btn btn--primary btn--sm" onClick={onNew}>Nova consulta</button>
        </div>

        {today.length === 0 ? (
          <Empty title="Agenda livre hoje" body="Nenhuma consulta marcada para hoje. Marque uma ou mande os horários livres pelo WhatsApp." action={<button className="btn btn--sm" type="button" onClick={onNew}>Marcar consulta</button>} />
        ) : (
          <ol className="timeline">
            {today.map((a) => {
              const d = new Date(a.start);
              const past = d.getTime() + a.durationMin * 60000 < now.getTime();
              return (
                <li key={a.id}>
                  <button type="button" className={`timeline__item label${past ? " is-past" : ""}`} onClick={() => onOpenAppointment(a)}>
                    <span className="timeline__time time">{fmtTime.format(d)}</span>
                    <span className="timeline__who">
                      <strong>{patients.get(a.patientId)?.name ?? "Paciente"}</strong>
                      <span>{serviceById(a.serviceId)?.name} com {dentistById(a.dentistId)?.short}</span>
                    </span>
                    <span className={`stamp${a.status === "faltou" || a.status === "agendada" ? " stamp--grey" : ""}`}>{STATUS_LABEL[a.status]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <aside className="today__side">
        <dl className="figures">
          <div>
            <dt>Consultas nos próximos 7 dias</dt>
            <dd className="num">{nextWeek.length}</dd>
          </div>
          <div>
            <dt>Marcadas pelo WhatsApp</dt>
            <dd className="num">{fromChat}</dd>
          </div>
          <div>
            <dt>Orçamentos aguardando resposta</dt>
            <dd className="num">{fmtMoney.format(openValue)}</dd>
            <dd className="figures__note">{openQuotes.length} {openQuotes.length === 1 ? "paciente" : "pacientes"}</dd>
          </div>
        </dl>

        <section aria-labelledby="mov-title" className="recent">
          <h2 id="mov-title">Movimento no funil</h2>
          <ul>
            {recent.map((d) => (
              <li key={d.id}>
                <span className="recent__who">{patients.get(d.patientId)?.name}</span>
                <span className="recent__what">{d.title}</span>
                <span className="tag">{SOURCE_LABEL[d.source]}</span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
