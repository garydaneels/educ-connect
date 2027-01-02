import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mes candidatures",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
