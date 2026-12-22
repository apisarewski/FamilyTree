import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh">
      <Navbar userEmail={session.user.email!} userRole={session.user.role} />
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
