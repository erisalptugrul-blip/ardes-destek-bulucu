"use client";

import { useSyncExternalStore } from "react";

// Kaydedilen destekler yalnızca bu tarayıcıda durur, sunucuya gönderilmez.
const KEY = "ardes:kayitli";
const EVENT = "ardes:kayitli";
let memory = ""; // tarayıcı deposu kapalıysa sekme boyunca bellekte kalır

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return memory;
  }
};
const listen = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

export function useSaved() {
  const raw = useSyncExternalStore(listen, read, () => "");
  const codes = raw ? raw.split(",") : [];
  const toggle = (code: string) => {
    memory = (codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code]).join(",");
    try {
      localStorage.setItem(KEY, memory);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return { codes, toggle };
}
