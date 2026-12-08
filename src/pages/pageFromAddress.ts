// ?page=2 → 2; missing or not a whole number from 1 up → the first page
export function pageFromAddress(searchParams: URLSearchParams): number {
  const page = Number(searchParams.get('page'));
  if (Number.isInteger(page) && page >= 1) {
    return page;
  }
  return 1;
}
