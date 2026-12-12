import {
  ChevronDown,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import { signOut } from "../../auth/actions";

export default function AccountMenu() {
  return (
    <details className="group rounded-2xl border border-white/10 bg-white/[0.03]">

      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition hover:bg-white/[0.04] [&::-webkit-details-marker]:hidden">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
          PH
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">
            Administrator
          </div>

          <div className="text-xs text-slate-500">
            Carolina REO
          </div>
        </div>

        <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" />

      </summary>

      <div className="space-y-3 border-t border-white/10 p-3">

        <div className="flex items-center gap-2 rounded-lg bg-emerald-500/5 px-3 py-3 text-xs text-emerald-400">

          <ShieldCheck className="h-4 w-4 shrink-0" />

          Authenticated session

        </div>

        <form action={signOut}>

          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl border border-red-500/10 bg-red-500/5 px-3 py-3 text-left text-sm font-medium text-red-400 transition hover:border-red-500/20 hover:bg-red-500/10"
          >

            <LogOut className="h-4 w-4" />

            Sign Out

          </button>

        </form>

      </div>

    </details>
  );
}
