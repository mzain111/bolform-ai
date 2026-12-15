import ProtectedView from "@/components/ProtectedView";
import HistoryWorkspace from "@/components/HistoryWorkspace";

export const metadata = {
  title: "Saved Forms History — BolForm AI",
};

export default function HistoryPage() {
  return (
    <ProtectedView
      title="Saved Forms History"
      subtitle="View, edit, export as JSON, or print any of your saved form submissions."
      loginRedirect="/login?next=/history"
    >
      <HistoryWorkspace />
    </ProtectedView>
  );
}
