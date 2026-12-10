export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function matchesAthleteQuery(
  query: string,
  ...names: Array<string | null | undefined>
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  return names.some((name) => {
    if (!name) return false;
    return normalizeSearchText(name).includes(normalizedQuery);
  });
}
