import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mon abonnement",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
