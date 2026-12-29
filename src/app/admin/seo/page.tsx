import type { Metadata } from "next";
import { SeoAutopilotDashboard } from "@/components/admin/SeoAutopilotDashboard";

export const metadata: Metadata = {
  title: "SEO Autopilot Admin | TNWebz",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminSeoPage() {
  return <SeoAutopilotDashboard />;
}
