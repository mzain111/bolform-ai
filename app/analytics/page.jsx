import ProtectedView from "@/components/ProtectedView";
import AnalyticsWorkspace from "@/components/AnalyticsWorkspace";

export const metadata = {
  title: "Analytics & Privacy — BolForm AI",
};

export default function AnalyticsPage() {
  return (
    <ProtectedView
      title="Analytics & Privacy Governance"
      subtitle="Monitor completed forms, AI extraction confidence, language usage, and manage your saved data."
      loginRedirect="/login?next=/analytics"
    >
      <AnalyticsWorkspace />
    </ProtectedView>
  );
}
