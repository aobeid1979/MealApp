import Link from "next/link";
import { adminSections } from "@/features/admin/sections";

export default function AdminOverviewPage() {
  return (
    <section className="page-section">
      <div className="page-heading">
        <p className="eyebrow">Admin</p>
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="page-description">Choose what you want to manage.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {adminSections.map((section) => (
          <Link key={section.href} href={section.href} className="app-card block p-6 transition hover:border-emerald-300 hover:shadow-md">
            <h2 className="text-lg font-semibold text-slate-950">{section.label}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{section.description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
