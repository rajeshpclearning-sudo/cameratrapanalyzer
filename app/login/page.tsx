"use client";

import { FormEvent, PointerEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function revealPassword(e: PointerEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setShowPassword(true);
  }

  function hidePassword(e: PointerEvent<HTMLButtonElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setShowPassword(false);
  }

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
    <div className="flex min-h-screen w-full items-center bg-[#0f0f0f] px-6 py-12 md:px-10 lg:px-16">
      <div className="flex w-full flex-col items-center gap-14 md:flex-row md:items-center md:justify-evenly">
        <div className="flex shrink-0 flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/ffs-logo.png"
            alt="Forest First — Conserving Canopies"
            width={220}
            height={220}
            className="h-[180px] w-[180px] rounded-full object-cover shadow-lg sm:h-[220px] sm:w-[220px]"
          />
          <h1 className="mt-8 text-[1.75rem] font-semibold tracking-tight text-white sm:text-[2rem]">
            WildEye Analyzer
          </h1>
        </div>

        <div className="w-full max-w-sm shrink-0">
          <h2 className="text-[1.75rem] font-semibold tracking-tight text-white sm:text-[2rem]">
            Team sign-in
          </h2>
          <p className="mt-3 text-[0.95rem] leading-relaxed text-white/55">
            Enter the Forest First team login and password to analyze
            camera-trap photos.
          </p>

          {configError && (
            <p className="mt-6 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              This site is locked but login is not set on the server. Ask an
              admin to add{" "}
              <span className="font-mono">WILDEYE_ACCESS_USERNAME</span> and{" "}
              <span className="font-mono">WILDEYE_ACCESS_PASSWORD</span> in
              Vercel and redeploy.
            </p>
          )}

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <label className="block space-y-2">
              <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                Login
              </span>
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="min-h-12 w-full rounded-lg border border-white/15 bg-[#1a1a1a] px-4 text-white outline-none transition focus:border-[#8fad8a]"
                required
              />
            </label>

            <label className="block space-y-2">
              <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                Password
              </span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-12 w-full rounded-lg border border-white/15 bg-[#1a1a1a] py-2 pl-4 pr-12 text-white outline-none transition focus:border-[#8fad8a]"
                  required
                />
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Hold to show password"
                  title="Hold to show password"
                  onPointerDown={revealPassword}
                  onPointerUp={hidePassword}
                  onPointerCancel={hidePassword}
                  onContextMenu={(e) => e.preventDefault()}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-white/45 transition hover:text-white/80 active:text-[#8fad8a] select-none touch-none"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                    aria-hidden
                  >
                    {showPassword ? (
                      <>
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    ) : (
                      <>
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                        <path d="M4 4l16 16" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
            </label>

            {error && (
              <p className="text-sm text-red-400" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !username || !password}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#8fad8a] text-[0.95rem] font-semibold text-[#1a1a1a] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0f0f0f] text-white/50">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
