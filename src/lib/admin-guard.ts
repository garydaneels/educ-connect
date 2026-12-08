import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function isAdminSession(): Promise<boolean> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { role?: string } | undefined;
  return user?.role === "ADMIN";
}
