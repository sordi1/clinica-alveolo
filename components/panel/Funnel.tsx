"use client";

import { useEffect, useMemo, useState } from "react";
import { SOURCE_LABEL, STAGES } from "@/lib/clinic";
import { fmtMoney } from "@/lib/dates";
import { newId } from "@/lib/seed";
import { store } from "@/lib/store";
import type { DbState, Deal, Source, Stage } from "@/lib/types";
import { Drawer, initials, useToast } from "./ui";

function ago(iso: string) {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 3600000);
  if (h < 1) return "agora";
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

export function Funnel({ db, onOpenDeal, onNewDeal }: { db: DbState; onOpenDeal: (id: string) => void; onNewDeal: () => void }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const patients = useMemo(() => new Map(db.patients.map((p) => [p.id, p])), [db.patients]);

  const drop = (stage: Stage) => {
    if (dragging) store.moveDeal(dragging, stage);
    setDragging(null);
    setOver(null);
  };

  return (
    <section aria-labelledby="funil-title" className="funnel">
      <div className="panel-head">
        <div>
          <h1 id="funil-title">Funil de pacientes</h1>
          <p className="panel-sub">Arraste os cartões entre as etapas ou use o seletor de cada cartão.</p>
        </div>
        <button type="button" className="btn btn--primary btn--sm" onClick={onNewDeal}>Novo lead</button>
      </div>

      <div className="board">
        {STAGES.map((s) => {
          const cards = db.deals.filter((d) => d.stage === s.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          const total = cards.reduce((sum, d) => sum + (d.value ?? 0), 0);
          return (
            <div
              key={s.id}
              className={`board__col${over === s.id ? " is-over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setOver(s.id); }}
              onDragLeave={() => setOver((o) => (o === s.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); drop(s.id); }}
              aria-labelledby={`col-${s.id}`}
              role="region"
            >
              <header className="board__head">
                <h2 id={`col-${s.id}`}>{s.label} <span className="board__count num">{cards.length}</span></h2>
                <p className="board__hint">{s.hint}</p>
                {total > 0 && <p className="board__total num">{fmtMoney.format(total)}</p>}
              </header>
              <ul className="board__cards">
                {cards.map((d) => {
                  const p = patients.get(d.patientId);
                  return (
                    <li
                      key={d.id}
                      className={`card${dragging === d.id ? " is-dragging" : ""}`}
                      draggable
                      onDragStart={(e) => { setDragging(d.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", d.id); }}
                      onDragEnd={() => { setDragging(null); setOver(null); }}
                    >
                      <button type="button" className="card__open" onClick={() => onOpenDeal(d.id)}>
                        <span className="card__who">
                          <span className="avatar avatar--sm" aria-hidden="true">{p ? initials(p.name) : "?"}</span>
                          <strong>{p?.name ?? "Paciente"}</strong>
                        </span>
                        <span className="card__title">{d.title}</span>
                        {d.value != null && <span className="card__value num">{fmtMoney.format(d.value)}</span>}
                      </button>
                      <div className="card__meta">
                        <span className="tag">{SOURCE_LABEL[d.source]}</span>
                        <span className="muted">{ago(d.updatedAt)}</span>
                        <label className="visually-hidden" htmlFor={`mv-${d.id}`}>Mover {p?.name} para</label>
                        <select id={`mv-${d.id}`} className="card__move" value={d.stage} onChange={(e) => store.moveDeal(d.id, e.target.value as Stage)}>
                          {STAGES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                        </select>
                      </div>
                    </li>
                  );
                })}
                {cards.length === 0 && <li className="board__empty">Solte um cartão aqui.</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DealDrawer({ db, dealId, creating, onClose, onOpenPatient }: {
  db: DbState;
  dealId: string | null;
  creating: boolean;
  onClose: () => void;
  onOpenPatient: (id: string) => void;
}) {
  const toast = useToast();
  const existing = dealId ? db.deals.find((d) => d.id === dealId) : undefined;
  const [form, setForm] = useState<Deal | null>(null);
  const [value, setValue] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (existing) {
      setForm(existing);
      setValue(existing.value != null ? String(existing.value) : "");
    } else if (creating) {
      setForm({ id: newId("neg"), patientId: "", stage: "lead", title: "", source: "instagram", updatedAt: new Date().toISOString() });
      setValue("");
    } else setForm(null);
    setNewName(""); setNewPhone(""); setError("");
  }, [existing?.id, creating]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = Boolean(existing || creating);
  const patient = form?.patientId ? db.patients.find((p) => p.id === form.patientId) : undefined;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.title.trim().length < 3) return setError("Diga o que a pessoa procura, como “Clareamento”.");
    let patientId = form.patientId;
    if (!patientId) {
      if (newName.trim().length < 3 || newPhone.replace(/\D/g, "").length < 10) return setError("Escolha um paciente ou preencha nome e telefone com DDD.");
      const found = store.findPatientByPhone(newPhone);
      if (found) patientId = found.id;
      else {
        patientId = newId("pac");
        store.upsertPatient({ id: patientId, name: newName.trim(), phone: newPhone.trim(), createdAt: new Date().toISOString() });
      }
    }
    const num = value.trim() ? Number(value.replace(/\./g, "").replace(",", ".")) : undefined;
    if (num !== undefined && (Number.isNaN(num) || num < 0)) return setError("Valor inválido. Use só números, como 1500.");
    store.upsertDeal({ ...form, patientId, title: form.title.trim(), value: num, updatedAt: new Date().toISOString() });
    toast({ title: existing ? "Cartão atualizado" : "Lead criado" });
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    store.deleteDeal(existing.id);
    toast({ title: "Cartão removido do funil", action: { label: "Desfazer", run: () => store.upsertDeal(existing) } });
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={existing ? "Cartão do funil" : "Novo lead"}
      footer={
        <>
          {existing && <button type="button" className="btn btn--ghost" onClick={remove}>Remover do funil</button>}
          <button type="submit" form="deal-form" className="btn btn--primary">Salvar</button>
        </>
      }
    >
      {form && (
        <form id="deal-form" className="form-grid" onSubmit={save} noValidate>
          {patient ? (
            <p className="detail__patient">
              <button type="button" className="linklike" onClick={() => onOpenPatient(patient.id)}>{patient.name}</button>
              <span className="time">{patient.phone}</span>
            </p>
          ) : (
            <div className="form-grid form-grid--2">
              <label className="field"><span>Nome</span><input className="input" name="name" autoComplete="off" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Ana Souza…" /></label>
              <label className="field"><span>Telefone</span><input className="input" name="tel" type="tel" inputMode="tel" autoComplete="off" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="(47) 99999-0000…" /></label>
            </div>
          )}
          <label className="field"><span>Interesse</span><input className="input" name="title" autoComplete="off" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Implante unitário…" /></label>
          <div className="form-grid form-grid--2">
            <label className="field">
              <span>Etapa</span>
              <select className="select" name="stage" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as Stage })}>
                {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Origem</span>
              <select className="select" name="source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as Source })}>
                {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
          <label className="field"><span>Valor do orçamento (R$)</span><input className="input" name="value" inputMode="decimal" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ex.: 1500…" /></label>
          <label className="field"><span>Anotação</span><textarea className="textarea" name="note" value={form.note ?? ""} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Ex.: retornar depois das 17h…" /></label>
          {error && <p className="field-error" role="alert">{error}</p>}
        </form>
      )}
    </Drawer>
  );
}
