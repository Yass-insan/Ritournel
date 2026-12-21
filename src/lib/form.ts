/** Valeurs saisies à renvoyer avec une erreur, pour ne pas vider le formulaire (jamais les mots de passe). */
export function keep(form: FormData, ...names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((n) => {
    const v = form.get(n);
    return [n, typeof v === "string" ? v.slice(0, 300) : ""];
  }));
}
