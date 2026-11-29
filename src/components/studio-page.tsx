import Link from "next/link";
import type { ReactNode } from "react";

export function StudioPage({ label, title, intro, children }: {
  label: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f5f5f3] text-zinc-900">
      <div className="mx-auto max-w-5xl px-5 pb-20 pt-28 sm:px-8 md:pt-36">
        <nav aria-label="Breadcrumb" className="mb-10 flex gap-3 text-sm text-zinc-600">
          <Link href="/" className="underline underline-offset-4">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{label}</span>
        </nav>
        <h1 className="max-w-3xl text-4xl font-medium tracking-tight sm:text-5xl">{title}</h1>
        <p className="mb-12 mt-5 max-w-2xl text-lg leading-relaxed text-zinc-700">{intro}</p>
        {children}
      </div>
    </main>
  );
}
