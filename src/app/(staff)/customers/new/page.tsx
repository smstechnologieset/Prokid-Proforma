import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { CustomerForm } from "@/components/customers/CustomerForms";

export default async function NewCustomerPage() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/customers"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All customers
      </Link>
      <PageHeader title="New customer" description="Customers hold the proformas issued to them." />
      <Card>
        <CardHeader title="Customer details" />
        <div className="p-4">
          <CustomerForm />
        </div>
      </Card>
    </div>
  );
}
