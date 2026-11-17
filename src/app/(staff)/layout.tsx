import { requireStaff } from "@/lib/auth";
import { StaffShell } from "@/components/StaffShell";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <StaffShell user={{ name: user.name, email: user.email, role: user.role }}>
      {children}
    </StaffShell>
  );
}
