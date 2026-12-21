/** Normalise un numéro de téléphone au format international E.164 (France par défaut). */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = input.replace(/[\s.\-()]/g, "");
  if (!s) return null;
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (/^0[1-9]\d{8}$/.test(s)) s = "+33" + s.slice(1);
  if (/^\+330\d{9}$/.test(s)) s = "+33" + s.slice(4);
  return /^\+[1-9]\d{6,14}$/.test(s) ? s : null;
}

/** Affichage français : +33612345678 → 06 12 34 56 78 */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  if (/^\+33\d{9}$/.test(e164)) return ("0" + e164.slice(3)).replace(/(\d{2})(?=\d)/g, "$1 ");
  return e164;
}
