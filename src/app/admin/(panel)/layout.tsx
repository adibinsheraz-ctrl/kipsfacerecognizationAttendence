import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/admin/AdminShell";
import FirebaseAnalyticsProvider from "@/components/FirebaseAnalyticsProvider";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  if (!session) redirect("/admin/login");

  const settings = await prisma.settings
    .findUnique({
      where: { id: "default" },
      select: { collegeName: true },
    })
    .catch(() => null);

  return (
    <FirebaseAnalyticsProvider
      admin={{
        id: session.id,
        email: session.email,
        name: session.name,
        role: session.role,
      }}
    >
      <AdminShell
        adminName={session.name}
        collegeName={settings?.collegeName || "Kips College G-9"}
      >
        {children}
      </AdminShell>
    </FirebaseAnalyticsProvider>
  );
}
