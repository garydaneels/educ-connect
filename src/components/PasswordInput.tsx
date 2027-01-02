"use client";
import { useState, type InputHTMLAttributes } from "react";

// Champ mot de passe avec un bouton « Afficher / Masquer ».
export function PasswordInput({ className = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${className} pr-20`} />
      <button
        type="button"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-stone-500 hover:text-stone-800 transition-colors"
      >
        {visible ? "Masquer" : "Afficher"}
      </button>
    </div>
  );
}
