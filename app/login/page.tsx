import Link from "next/link";
import {
  Building2,
  ShieldCheck,
  Mail,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";

import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Secure Login | Carolina REO",
  description:
    "Sign in to your secure Carolina REO workspace.",
};

const errorMessages: Record<string, string> = {
  required:
    "Please enter a valid email address and password.",

  credentials:
    "Unable to sign in. Please check your credentials and try again.",

  access:
    "This account is not authorized to access the administrative workspace.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
  }>;
}) {
  const params = await searchParams;

  const errorMessage =
    typeof params.error === "string"
      ? errorMessages[params.error]
      : undefined;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060c19] px-6 py-12 text-white">

      {/* Background decoration */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-blue-900/20 blur-[120px]"
      />

      <div className="relative w-full max-w-md">

        {/* Branding */}

        <Link
          href="/"
          className="mb-8 flex items-center justify-center gap-3"
        >
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
            <Building2 className="h-7 w-7 text-emerald-400" />
          </div>

          <div>
            <div className="text-xl font-bold tracking-wide">
              CAROLINA REO
            </div>

            <div className="text-[10px] uppercase tracking-[0.3em] text-slate-400">
              Asset Management
            </div>
          </div>
        </Link>

        {/* Login card */}

        <div className="rounded-2xl border border-slate-800 bg-[#101a2a] p-8 shadow-2xl">

          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Secure Workspace
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back.
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Sign in to manage your Carolina REO operations.
          </p>

          {/* Error notification */}

          {errorMessage && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />

              <span>{errorMessage}</span>
            </div>
          )}

          {/* Login form */}

          <form
            action={signIn}
            className="mt-8 space-y-5"
          >
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Email address
              </label>

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email address"
                  maxLength={254}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-[#080f1d] py-3.5 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-300"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />

                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  maxLength={1024}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-[#080f1d] py-3.5 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-emerald-600 px-5 py-4 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              Sign In Securely

              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          {/* Security notice */}

          <div className="mt-8 border-t border-slate-800 pt-6">

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />

              Authorized access only
            </div>

            <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
              This workspace is restricted to authorized
              Carolina REO personnel and institutional
              partners.
            </p>
          </div>
        </div>

        {/* Return to website */}

        <div className="mt-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" />

            Return to website
          </Link>
        </div>

        <p className="mt-8 text-center text-xs tracking-wide text-slate-600">
          From assignment to disposition.
        </p>

      </div>
    </main>
  );
}
