import { Badge } from "@/components/ui";
import { statusMeta } from "@/lib/totals";

export function StatusBadge({ status }: { status: string }) {
  const meta = statusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
