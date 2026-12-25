// Вычисляет расстояние редактирования (Левенштейна) между двумя строками
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
}

// Находит наиболее похожее название товара при опечатке
export function findClosestProductName(
  query: string,
  productNames: string[]
): string | null {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length < 2 || productNames.length === 0) {
    return null;
  }

  let bestMatch: string | null = null;
  let bestScore = Infinity;

  for (const name of productNames) {
    const normalizedName = name.toLowerCase();
    const candidates = [normalizedName, ...normalizedName.split(/\s+/)];

    for (const candidate of candidates) {
      const distance = levenshteinDistance(normalizedQuery, candidate);
      const maxAllowedErrors = Math.max(1, Math.floor(candidate.length * 0.4));

      if (distance <= maxAllowedErrors && distance < bestScore) {
        bestScore = distance;
        bestMatch = name;
      }
    }
  }

  return bestMatch;
}
