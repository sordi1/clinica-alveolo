"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

/** Só aparece no modo Supabase: login da equipe por link mágico no e-mail. */
export function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/painel/` },
    });
    if (error) {
      setState("error");
      setMsg("Não encontramos esse e-mail na equipe. Peça para o administrador cadastrar você.");
    } else setState("sent");
  };

  return (
    <main className="signin">
      <form className="signin__card label" onSubmit={submit}>
        <h1>Painel da clínica</h1>
        {state === "sent" ? (
          <p aria-live="polite">Enviamos um link de acesso para {email}. Abra o e-mail neste aparelho.</p>
        ) : (
          <>
            <label className="field">
              <span>E-mail da equipe</span>
              <input className="input" type="email" name="email" autoComplete="email" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@clinica.com.br…" />
            </label>
            {state === "error" && <p className="field-error" role="alert">{msg}</p>}
            <button className="btn btn--primary" type="submit" disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Receber link de acesso"}</button>
          </>
        )}
      </form>
    </main>
  );
}
