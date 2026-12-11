// A list of rows lets the reader reject duplicate language/key pairs.
export type LanguagePack = [1, [string, string, string][]];

export function validateLanguagePack(
  value: unknown,
  catalogs: Record<string, Record<string, string>>,
): value is LanguagePack {
  if (!Array.isArray(value) || value.length !== 2 || value[0] !== 1 || !Array.isArray(value[1])) return false;
  const seen = new Set<string>();
  const tokens = (s: string) => (s.match(/\{\w+\}/g) || []).sort().join('|');
  for (const row of value[1]) {
    if (!Array.isArray(row) || row.length !== 3) return false;
    const [language, key, text] = row;
    if (typeof language !== 'string' || typeof key !== 'string' || typeof text !== 'string') return false;
    if (!Object.hasOwn(catalogs, language) || !Object.hasOwn(catalogs[language], key)) return false;
    const id = `${language}:${key}`;
    if (
      seen.has(id) ||
      !text.trim() ||
      text.length > 8192 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/.test(text)
    ) {
      return false;
    }
    if (tokens(text) !== tokens(catalogs[language][key])) return false;
    seen.add(id);
  }
  return true;
}
