import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Places de stage",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
