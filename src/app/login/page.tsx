import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "CLIENT" ? "/portal" : "/dashboard");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-12 lg:flex">
        <div className="absolute inset-0 opacity-90">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        </div>

        <div className="relative">
          <div className="inline-flex rounded-2xl bg-white p-4 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/prokidtek-logo.png" alt="ProKidTek" className="h-12 w-auto" />
          </div>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-bold leading-tight text-white">
            Proforma invoices,
            <br />
            under control.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-300">
            Create quotable proformas in minutes, send them from the company address, and track every
            purchase order — from first send to signed deal.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4 text-sm">
            {[
              ["Sequential references", "No more manual numbering"],
              ["Product catalog", "Add devices with prices instantly"],
              ["PO tracking", "Know what was won and why it was lost"],
              ["Client portal", "Customers see their own proformas"],
            ].map(([title, text]) => (
              <div key={title} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="font-semibold text-white">{title}</p>
                <p className="mt-1 text-xs text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-500">
          © {new Date().getFullYear()} ProKidTek Computer Technology · Bole, Addis Ababa
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/prokidtek-logo.png" alt="ProKidTek" className="h-10 w-auto" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in</h2>
          <p className="mt-1 mb-7 text-sm text-slate-500">
            Staff and client accounts use the same login.
          </p>
          <LoginForm />
          <p className="mt-8 text-xs text-slate-400">
            <Link href="https://prokidtek.com" className="hover:text-slate-600" target="_blank">
              prokidtek.com
            </Link>
            <span className="mx-2">·</span>
            Proforma System v1.0
          </p>
        </div>
      </section>
    </main>
  );
}
