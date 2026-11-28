"use client";

import { useEffect, useMemo, useState } from "react";
import { SOURCE_LABEL, STAGES, STATUS_LABEL, serviceById } from "@/lib/clinic";
import { fmtDayMonthShort, fmtTime } from "@/lib/dates";
import { newId } from "@/lib/seed";
import { store } from "@/lib/store";
import type { DbState, Patient } from "@/lib/types";
import { Drawer, Empty, initials, useToast, waLink } from "./ui";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function Patients({ db, query, setQuery, onOpen, onNew }: {
  db: DbState;
  query: string;
  setQuery: (q: string) => void;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const now = new Date().toISOString();
  const rows = useMemo(() => {
    const q = norm(query.trim());
    const digits = query.replace(/\D/g, "");
    return db.patients
      .filter((p) => !q || norm(p.name).includes(q) || (digits.length > 2 && p.phone.replace(/\D/g, "").includes(digits)))
      .map((p) => {
        const appts = db.appointments.filter((a) => a.patientId === p.id && a.status !== "cancelada").sort((a, b) => a.start.localeCompare(b.start));
        const next = appts.find((a) => a.start >= now);
        const last = [...appts].reverse().find((a) => a.start < now && a.status === "concluida");
        const deal = db.deals.find((d) => d.patientId === p.id);
        return { p, next, last, deal };
      })
      .sort((a, b) => a.p.name.localeCompare(b.p.name, "pt-BR"));
  }, [db, query, now]);

  return (
    <section aria-labelledby="pac-title">
      <div className="panel-head">
        <div>
          <h1 id="pac-title">Pacientes</h1>
          <p className="panel-sub">{db.patients.length} cadastrados</p>
        </div>
        <div className="agenda__tools">
          <label className="visually-hidden" htmlFor="busca">Buscar paciente</label>
          <input id="busca" className="input input--sm" type="search" name="q" autoComplete="off" spellCheck={false} placeholder="Buscar por nome ou telefone…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button type="button" className="btn btn--primary btn--sm" onClick={onNew}>Novo paciente</button>
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty title="Ninguém encontrado" body={query ? `Nenhum paciente com “${query}”. Confira a grafia ou cadastre.` : "Cadastre o primeiro paciente."} action={<button type="button" className="btn btn--sm" onClick={onNew}>Cadastrar paciente</button>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Telefone</th>
                <th scope="col">Próxima consulta</th>
                <th scope="col">Última visita</th>
                <th scope="col">Funil</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, next, last, deal }) => (
                <tr key={p.id}>
                  <th scope="row">
                    <button type="button" className="person" onClick={() => onOpen(p.id)}>
                      <span className="avatar" aria-hidden="true">{initials(p.name)}</span>
                      <span className="person__name">{p.name}</span>
                    </button>
                  </th>
                  <td className="time">{p.phone}</td>
                  <td>{next ? <><span className="time">{fmtDayMonthShort.format(new Date(next.start))} {fmtTime.format(new Date(next.start))}</span> {serviceById(next.serviceId)?.name}</> : <span className="muted">Sem consulta</span>}</td>
                  <td className="time">{last ? fmtDayMonthShort.format(new Date(last.start)) : <span className="muted">Nunca</span>}</td>
                  <td>{deal ? <span className={`tag${deal.stage === "tratamento" ? " tag--accent" : ""}`}>{STAGES.find((s) => s.id === deal.stage)?.label}</span> : <span className="muted">Fora do funil</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function PatientDrawer({ db, patientId, creating, onClose, onSchedule }: {
  db: DbState;
  patientId: string | null;
  creating: boolean;
  onClose: () => void;
  onSchedule: (patientId: string) => void;
}) {
  const toast = useToast();
  const existing = patientId ? db.patients.find((p) => p.id === patientId) : undefined;
  const [form, setForm] = useState<Patient | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (existing) setForm(existing);
    else if (creating) setForm({ id: newId("pac"), name: "", phone: "", createdAt: new Date().toISOString() });
    else setForm(null);
    setError("");
  }, [existing?.id, creating]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = Boolean(existing || creating);
  const history = existing ? db.appointments.filter((a) => a.patientId === existing.id).sort((a, b) => b.start.localeCompare(a.start)) : [];
  const deals = existing ? db.deals.filter((d) => d.patientId === existing.id) : [];

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.name.trim().length < 3) return setError("Escreva o nome completo.");
    if (form.phone.replace(/\D/g, "").length < 10) return setError("Telefone precisa ter DDD, como (47) 99999-0000.");
    const dup = db.patients.find((p) => p.id !== form.id && p.phone.replace(/\D/g, "") === form.phone.replace(/\D/g, ""));
    if (dup) return setError(`Esse telefone já é de ${dup.name}.`);
    store.upsertPatient({ ...form, name: form.name.trim() });
    toast({ title: existing ? "Cadastro atualizado" : "Paciente cadastrado", body: form.name });
    onClose();
  };

  const set = (k: keyof Patient) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => form && setForm({ ...form, [k]: e.target.value });

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={existing ? existing.name : "Novo paciente"}
      footer={
        <>
          {existing && <button type="button" className="btn" onClick={() => onSchedule(existing.id)}>Marcar consulta</button>}
          <button type="submit" form="patient-form" className="btn btn--primary">Salvar</button>
        </>
      }
    >
      {form && (
        <form id="patient-form" className="form-grid" onSubmit={save} noValidate>
          <label className="field"><span>Nome completo</span><input className="input" name="name" autoComplete="off" value={form.name} onChange={set("name")} placeholder="Ex.: Ana Souza…" /></label>
          <div className="form-grid form-grid--2">
            <label className="field"><span>Telefone</span><input className="input" name="tel" type="tel" inputMode="tel" autoComplete="off" value={form.phone} onChange={set("phone")} placeholder="(47) 99999-0000…" /></label>
            <label className="field"><span>Nascimento</span><input className="input" name="birth" type="date" value={form.birthDate ?? ""} onChange={set("birthDate")} /></label>
          </div>
          <label className="field"><span>E-mail</span><input className="input" name="email" type="email" autoComplete="off" spellCheck={false} value={form.email ?? ""} onChange={set("email")} placeholder="nome@exemplo.com…" /></label>
          <label className="field"><span>Anotações</span><textarea className="textarea" name="notes" value={form.notes ?? ""} onChange={set("notes")} placeholder="Alergias, preferências de horário…" /></label>
          {error && <p className="field-error" role="alert">{error}</p>}
          {existing && <a className="linklike" href={waLink(existing.phone)} target="_blank" rel="noreferrer">Abrir conversa no WhatsApp</a>}
        </form>
      )}

      {existing && (
        <>
          {deals.length > 0 && (
            <section className="detail__section" aria-label="Funil">
              <h3>No funil</h3>
              <ul className="plain">
                {deals.map((d) => (
                  <li key={d.id}><span className="tag">{STAGES.find((s) => s.id === d.stage)?.label}</span> {d.title} <span className="muted">via {SOURCE_LABEL[d.source]}</span></li>
                ))}
              </ul>
            </section>
          )}
          <section className="detail__section" aria-label="Histórico de consultas">
            <h3>Consultas</h3>
            {history.length === 0 ? <p className="muted">Nenhuma consulta ainda.</p> : (
              <ul className="history">
                {history.map((a) => (
                  <li key={a.id}>
                    <span className="time">{fmtDayMonthShort.format(new Date(a.start))} {fmtTime.format(new Date(a.start))}</span>
                    <span>{serviceById(a.serviceId)?.name}</span>
                    <span className={`tag${a.status === "concluida" ? " tag--accent" : a.status === "faltou" || a.status === "cancelada" ? " tag--grey" : ""}`}>{STATUS_LABEL[a.status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Drawer>
  );
}
