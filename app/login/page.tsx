"use client";

import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const configError = search.get("error") === "not_configured";
  const nextPath = search.get("next") || "/";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not sign in");
        return;
      }
      router.replace(nextPath.startsWith("/") ? nextPath : "/");
      router.refresh();
    } catch {
      setError("Network error — try again");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-md">
      <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container p-lg shadow-xl">
        <p className="font-mono text-[10px] uppercase tracking-widest text-on-surface-variant">
          Forest First · WildEye
        </p>
        <h1 className="mt-sm text-headline-sm font-bold text-on-surface">
          Team sign-in
        </h1>
        <p className="mt-sm text-label-md text-on-surface-variant">
          Enter the Forest First team login and password to analyze camera-trap
          photos.
        </p>

        {configError && (
          <p className="mt-md rounded-xl border border-error/40 bg-error-container/20 px-md py-sm text-label-md text-error">
            This site is locked but login is not set on the server. Ask an admin
            to add{" "}
            <span className="font-mono">WILDEYE_ACCESS_USERNAME</span> and{" "}
            <span className="font-mono">WILDEYE_ACCESS_PASSWORD</span> in Vercel
            and redeploy.
          </p>
        )}

        <form onSubmit={onSubmit} className="mt-lg space-y-md">
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase text-on-surface-variant">
              Login
            </span>
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-dim px-md text-on-surface outline-none focus:border-primary"
              required
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase text-on-surface-variant">
              Password
            </span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-dim px-md text-on-surface outline-none focus:border-primary"
              required
            />
          </label>

          {error && (
            <p className="text-label-md text-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !username || !password}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-primary-container font-mono text-label-md font-bold text-on-primary-container hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-on-surface-variant">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
