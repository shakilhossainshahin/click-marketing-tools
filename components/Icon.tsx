import {
  BarChart3, Bot, Briefcase, Building2, Calculator, FileText, Globe, GraduationCap, Handshake,
  Network, PhoneCall, Plane, Sparkles, Stamp, Users, Workflow, type LucideIcon,
} from "lucide-react";

// Services store an icon name in the database; this maps it to a component (unknown names get a fallback).
const ICONS: Record<string, LucideIcon> = {
  users: Users, globe: Globe, "file-text": FileText, "bar-chart-3": BarChart3, calculator: Calculator,
  briefcase: Briefcase, network: Network, workflow: Workflow, "phone-call": PhoneCall, bot: Bot,
  "building-2": Building2, plane: Plane, stamp: Stamp, handshake: Handshake, "graduation-cap": GraduationCap,
};

export function Icon({ name, className }: { name: string | null | undefined; className?: string }) {
  const C = (name && ICONS[name]) || Sparkles;
  return <C className={className} aria-hidden />;
}
