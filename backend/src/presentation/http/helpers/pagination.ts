export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
}

export function resolvePaginationBounds(
  pageInput: number | undefined,
  limitInput: number | undefined,
  defaultLimit = 50,
  maxLimit = 200
): { page: number; limit: number; offset: number } {
  const safeMax = Math.max(1, maxLimit);
  const safeDefault = Math.min(Math.max(1, defaultLimit), safeMax);
  const page = Math.max(1, pageInput ?? 1);
  const limit = Math.min(Math.max(1, limitInput ?? safeDefault), safeMax);
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  totalItems: number
): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNext: page < totalPages,
  };
}
