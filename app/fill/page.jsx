import ProtectedView from "@/components/ProtectedView";
import FillWorkspace from "@/components/FillWorkspace";

export const metadata = {
  title: "Smart Voice Form Filler — BolForm AI",
};

export default function FillPage() {
  return (
    <ProtectedView
      title="Smart Voice Form Workspace"
      subtitle="Pick a template, scan a blank paper form, or build custom fields — then speak in English, Urdu, or Roman Urdu."
      loginRedirect="/login?next=/fill"
    >
      <FillWorkspace />
    </ProtectedView>
  );
}
