import { redirect } from "next/navigation";
import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import { getServerSession } from "@/lib/auth";

async function ProtectedContent({ title, subtitle, loginRedirect, children }) {
  const session = await getServerSession();
  if (!session) {
    redirect(loginRedirect || "/login");
  }

  return (
    <AppShell user={session} title={title} subtitle={subtitle}>
      {typeof children === "function" ? children(session) : children}
    </AppShell>
  );
}

export default function ProtectedView({
  title,
  subtitle,
  loginRedirect,
  children,
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
          Loading BolForm AI workspace...
        </div>
      }
    >
      <ProtectedContent
        title={title}
        subtitle={subtitle}
        loginRedirect={loginRedirect}
      >
        {children}
      </ProtectedContent>
    </Suspense>
  );
}
