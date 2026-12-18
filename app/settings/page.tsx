"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppBar, Eyebrow } from "@/components/paper/kit";
import "@/components/paper/paper.css";
import { AlertCircle } from "lucide-react";

interface Status {
  ai: { providers: string[]; geminiModel: string | null; openrouterModel: string | null };
  email: { configured: boolean; from: string };
  limits: Record<string, number>;
}

/**
 * Read-only admin status. Keys and SMTP credentials are configured as
 * environment variables (Vercel → Settings → Environment Variables) — the app
 * never stores secrets in its database or accepts them from a browser.
 */
export default function SettingsPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setStatus(data);
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[100svh] flex-col">
      <AppBar sticky={false}>
        <Button asChild variant="ghost" size="sm" className="h-10">
          <Link href="/">Home</Link>
        </Button>
      </AppBar>

      <main className="pp-band flex-1">
        <div className="mx-auto w-full max-w-[640px] px-5 py-14 sm:px-8 sm:py-20">
          <div className="pp-rise">
            <Eyebrow>Admin</Eyebrow>
            <h1 className="mt-4 text-[clamp(2.5rem,8vw,4rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
              Admin <span className="font-serif-i font-normal">status</span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Configuration lives in environment variables (<code className="font-mono text-foreground">GEMINI_API_KEY</code>, <code className="font-mono text-foreground">OPENROUTER_API_KEY</code>,{" "}
              <code className="font-mono text-foreground">EMAIL_SMTP_*</code>…). This page only shows what is active. Enter the <code className="font-mono text-foreground">ADMIN_TOKEN</code> to view it.
            </p>
          </div>

          <div className="pp-rise mt-10 rounded-2xl border pp-hair bg-background/60 p-5 backdrop-blur sm:p-7" style={{ ["--d" as string]: 120 }}>
            <Label htmlFor="token" className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Admin token
            </Label>
            <Input
              id="token"
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && token && load()}
              className="mt-2 h-12"
            />
            <Button onClick={load} disabled={!token || loading} className="mt-4 h-12 w-full">
              {loading ? "Checking…" : "Show status"}
            </Button>
            {error && (
              <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-[hsl(var(--pen)/0.5)] bg-[hsl(var(--pen)/0.07)] p-3 text-sm">
                <AlertCircle className="h-4 w-4 shrink-0 pen-ink" aria-hidden />
                {error}
              </p>
            )}
          </div>

          {status && (
            <dl className="pp-rise mt-8 divide-y divide-foreground/10 border-y pp-hair text-sm">
              <div className="grid gap-2 py-5 sm:grid-cols-[11rem_1fr]">
                <dt className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">AI providers (in fallback order)</dt>
                <dd>
                  {status.ai.providers.length ? (
                    <div className="flex flex-wrap gap-2">
                      {status.ai.providers.map((p) => (
                        <span key={p} className="rounded-full border pp-hair px-2.5 py-0.5 font-mono text-xs">
                          {p}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="pen-ink">None configured — set GEMINI_API_KEY (free in Google AI Studio).</p>
                  )}
                  <p className="mt-2 text-muted-foreground">
                    Gemini model: {status.ai.geminiModel ?? "—"} · OpenRouter model: {status.ai.openrouterModel ?? "—"}
                  </p>
                </dd>
              </div>
              <div className="grid gap-2 py-5 sm:grid-cols-[11rem_1fr]">
                <dt className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">E-mail reports</dt>
                <dd className="text-muted-foreground">{status.email.configured ? `Enabled — from ${status.email.from}` : "Disabled (SMTP not configured)"}</dd>
              </div>
              <div className="grid gap-2 py-5 sm:grid-cols-[11rem_1fr]">
                <dt className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Limits</dt>
                <dd>
                  <ul className="space-y-0.5 font-mono text-xs text-muted-foreground">
                    {Object.entries(status.limits).map(([k, v]) => (
                      <li key={k}>
                        {k}: {v}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          )}
        </div>
      </main>
    </div>
  );
}
