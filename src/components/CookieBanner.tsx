"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

import { COOKIE_CONSENT_KEY } from "@/lib/cookie-consent";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(COOKIE_CONSENT_KEY)) setVisible(true);
  }, []);

  function dismiss() {
    localStorage.setItem(COOKIE_CONSENT_KEY, "ok");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 p-4">
      <div className="max-w-3xl mx-auto bg-stone-900 text-white rounded-2xl shadow-2xl px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex-1 text-sm leading-relaxed">
          <p>
            Educ-Connect utilise des cookies essentiels au fonctionnement de la plateforme (session, préférences).{" "}
            <Link href="/politique-confidentialite" className="underline text-orange-300 hover:text-orange-200">
              En savoir plus
            </Link>
          </p>
        </div>
        <button
          onClick={dismiss}
          className="px-4 py-2 rounded-xl text-sm font-medium bg-orange-500 hover:bg-orange-600 transition-colors shrink-0"
        >
          J&apos;ai compris
        </button>
      </div>
    </div>
  );
}
