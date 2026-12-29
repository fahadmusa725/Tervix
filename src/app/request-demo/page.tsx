import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { DemoRequestForm } from "./demo-request-form";

export default function RequestDemoPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-600 text-white font-bold">
              T
            </div>
            <span className="text-xl font-bold">Tervix</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            Request a Demo
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Leave your details and we will show you how Tervix works for your agency.
          </p>
        </div>

        <DemoRequestForm />

        <p className="text-center text-sm text-slate-500 dark:text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-emerald-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
