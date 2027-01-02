import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Place de stage",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
