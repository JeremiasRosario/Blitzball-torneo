"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/anotar/nuevo");
  }

  return (
    <main className="flex flex-1 flex-col justify-center gap-6 px-6 safe-top">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-neon-blue">
          Caribe Media Wiffle League
        </p>
        <h1 className="text-2xl font-bold text-white">Iniciar sesión</h1>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          type="email"
          required
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-liga-border bg-liga-surface px-4 py-3 text-white placeholder:text-liga-muted"
        />
        <input
          type="password"
          required
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-liga-border bg-liga-surface px-4 py-3 text-white placeholder:text-liga-muted"
        />
        {error && <p className="text-sm text-neon-red">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-neon-blue py-3 font-semibold text-liga-bg shadow-neon-blue disabled:opacity-50"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
