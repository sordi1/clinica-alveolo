"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import "@/styles/painel.css";
import { DemoBar } from "@/components/DemoBar";
import { Today } from "@/components/panel/Today";
import { Agenda, AppointmentDrawer, NewAppointmentDrawer } from "@/components/panel/Agenda";
import { Patients, PatientDrawer } from "@/components/panel/Patients";
import { Funnel, DealDrawer } from "@/components/panel/Funnel";
import { ToastProvider, useToast } from "@/components/panel/ui";
import { SignIn } from "@/components/panel/SignIn";
import { SOURCE_LABEL, serviceById } from "@/lib/clinic";
import { defaultWeek, fmtDayMonth, fmtTime, isoDate, parseIsoDate, startOfWeek } from "@/lib/dates";
import { store, useDb, useStoreError } from "@/lib/store";
import { supabaseConfigured } from "@/lib/supabase";
import type { Appointment, DbState } from "@/lib/types";

const TABS = [
  { id: "hoje", label: "Hoje" },
  { id: "agenda", label: "Agenda" },
  { id: "pacientes", label: "Pacientes" },
  { id: "funil", label: "Funil" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function Page() {
  return (
    <ToastProvider>
      <Suspense fallback={<PanelSkeleton />}>
        <Panel />
      </Suspense>
    </ToastProvider>
  );
}

function PanelSkeleton() {
  return (
    <div className="panel" aria-busy="true">
      <div className="container panel__main">
        <span className="skeleton" style={{ display: "block", height: 48, width: 280 }} />
        <span className="skeleton" style={{ display: "block", height: 360, marginTop: 24 }} />
      </div>
    </div>
  );
}

/** Avisa quando uma consulta nova chega por outro canal (o chat aberto em outra aba, por exemplo). */
function useIncomingBookings(db: DbState | null) {
  const toast = useToast();
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!db) return;
    if (!seen.current) {
      seen.current = new Set(db.appointments.map((a) => a.id));
      return;
    }
    for (const a of db.appointments) {
      if (seen.current.has(a.id)) continue;
      seen.current.add(a.id);
      if (a.source === "painel") continue;
      const p = db.patients.find((x) => x.id === a.patientId);
      const d = new Date(a.start);
      toast({ title: `Nova consulta pelo ${SOURCE_LABEL[a.source]}`, body: `${p?.name ?? "Paciente"}: ${serviceById(a.serviceId)?.name}, ${fmtDayMonth.format(d)} às ${fmtTime.format(d)}` });
    }
  }, [db, toast]);
}

function Panel() {
  const db = useDb();
  const error = useStoreError();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  useIncomingBookings(db);

  const tab = (TABS.find((t) => t.id === params.get("aba"))?.id ?? "hoje") as Tab;
  const weekParam = params.get("semana");
  const week = weekParam ? startOfWeek(parseIsoDate(weekParam)) : defaultWeek();
  const dentist = params.get("prof") ?? "todos";
  const query = params.get("q") ?? "";

  const setParams = useCallback(
    (next: Record<string, string | null>) => {
      const sp = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(next)) (v === null || v === "" ? sp.delete(k) : sp.set(k, v));
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [appt, setAppt] = useState<Appointment | null>(null);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [creatingPatient, setCreatingPatient] = useState(false);
  const [dealId, setDealId] = useState<string | null>(null);
  const [creatingDeal, setCreatingDeal] = useState(false);
  const [newAppt, setNewAppt] = useState<{ patientId?: string; start?: Date } | null>(null);

  const closeAll = () => { setAppt(null); setPatientId(null); setCreatingPatient(false); setDealId(null); setCreatingDeal(false); setNewAppt(null); };
  const openPatient = (id: string) => { closeAll(); setPatientId(id); };

  const [session, setSession] = useState<"unknown" | "in" | "out">(supabaseConfigured() ? "unknown" : "in");
  useEffect(() => {
    if (!supabaseConfigured()) return;
    import("@/lib/supabase").then(async ({ supabase }) => {
      const { data } = await supabase().auth.getSession();
      setSession(data.session ? "in" : "out");
    });
  }, []);

  if (session === "out") return <SignIn />;

  return (
    <div className="panel">
      <a className="skip" href="#painel">Pular para o conteúdo</a>
      {store.backend?.mode !== "supabase" && <DemoBar current="/painel/" />}
      <header className="topbar">
        <div className="container topbar__inner">
          <a className="wordmark" href="/" translate="no">Alvéolo <span>painel</span></a>
          <nav className="tabs" aria-label="Seções do painel">
            {TABS.map((t) => (
              <a
                key={t.id}
                href={`?aba=${t.id}`}
                className="tabs__tab"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={(e) => { e.preventDefault(); setParams({ aba: t.id === "hoje" ? null : t.id }); }}
              >
                {t.label}
              </a>
            ))}
          </nav>
          {store.backend?.mode === "demo" && (
            <button
              type="button"
              className="btn btn--ghost btn--sm topbar__reset"
              onClick={() => { store.reset(); toast({ title: "Dados de demonstração restaurados" }); }}
            >
              Restaurar dados
            </button>
          )}
        </div>
      </header>

      <main id="painel" className="container panel__main">
        {error && (
          <div className="alert" role="alert">
            <p>{error} Confira a conexão e tente de novo.</p>
            <button type="button" className="btn btn--sm" onClick={() => store.clearError()}>Fechar</button>
          </div>
        )}
        {!db ? (
          <div aria-busy="true">
            <span className="skeleton" style={{ display: "block", height: 48, width: 280 }} />
            <span className="skeleton" style={{ display: "block", height: 360, marginTop: 24 }} />
          </div>
        ) : (
          <>
            {tab === "hoje" && <Today db={db} onOpenAppointment={(a) => { closeAll(); setAppt(a); }} onNew={() => { closeAll(); setNewAppt({}); }} />}
            {tab === "agenda" && (
              <Agenda
                db={db}
                week={week}
                setWeek={(d) => setParams({ semana: isoDate(d) === isoDate(defaultWeek()) ? null : isoDate(d) })}
                dentist={dentist}
                setDentist={(id) => setParams({ prof: id === "todos" ? null : id })}
                onOpen={(a) => { closeAll(); setAppt(a); }}
                onNew={(preset) => { closeAll(); setNewAppt(preset ?? {}); }}
              />
            )}
            {tab === "pacientes" && (
              <Patients db={db} query={query} setQuery={(q) => setParams({ q })} onOpen={openPatient} onNew={() => { closeAll(); setCreatingPatient(true); }} />
            )}
            {tab === "funil" && <Funnel db={db} onOpenDeal={(id) => { closeAll(); setDealId(id); }} onNewDeal={() => { closeAll(); setCreatingDeal(true); }} />}

            <AppointmentDrawer db={db} appt={appt} onClose={() => setAppt(null)} onOpenPatient={openPatient} />
            <PatientDrawer db={db} patientId={patientId} creating={creatingPatient} onClose={() => { setPatientId(null); setCreatingPatient(false); }} onSchedule={(id) => { closeAll(); setNewAppt({ patientId: id }); }} />
            <DealDrawer db={db} dealId={dealId} creating={creatingDeal} onClose={() => { setDealId(null); setCreatingDeal(false); }} onOpenPatient={openPatient} />
            <NewAppointmentDrawer key={newAppt ? `${newAppt.patientId ?? ""}${newAppt.start?.toISOString() ?? ""}` : "closed"} db={db} open={Boolean(newAppt)} preset={newAppt ?? undefined} onClose={() => setNewAppt(null)} />
          </>
        )}
      </main>
    </div>
  );
}
