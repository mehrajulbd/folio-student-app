export const PAGE_SIZE = 20;

export function pageNumbers(page, pages) {
  const range = (start, count) =>
    Array.from({ length: count }, (_, i) => start + i);
  if (pages <= 7) return range(1, pages);
  if (page <= 4) return [...range(1, 5), "after", pages];
  if (page >= pages - 3) return [1, "before", ...range(pages - 4, 5)];
  return [1, "before", page - 1, page, page + 1, "after", pages];
}

export function pageInfo(total, requested) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const value = Number(requested);
  const page = Number.isSafeInteger(value)
    ? Math.min(pages, Math.max(1, value))
    : 1;
  return { page, pages, total, offset: (page - 1) * PAGE_SIZE };
}

export function slicePage(rows, requested) {
  const info = pageInfo(rows.length, requested);
  return { info, rows: rows.slice(info.offset, info.offset + PAGE_SIZE) };
}

export async function queryPage(model, query, requested) {
  const info = pageInfo(await model.count({ where: query.where }), requested);
  const rows = await model.findMany({
    ...query,
    skip: info.offset,
    take: PAGE_SIZE,
  });
  return { rows, info };
}
