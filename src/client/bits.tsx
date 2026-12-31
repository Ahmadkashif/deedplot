"use client";
export const newId = () => crypto.randomUUID().slice(0, 8);
/** The day where the person is, as 2026-12-31. */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
