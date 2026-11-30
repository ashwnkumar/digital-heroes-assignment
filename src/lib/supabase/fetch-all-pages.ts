type PageResult<Row> = {
  data: Row[] | null;
  error: { message: string } | null;
};

/** Read every result from an ordered Supabase query without imposing a silent row cap. */
export async function fetchAllPages<Row>(
  queryPage: (from: number, to: number) => PromiseLike<PageResult<Row>>,
  pageSize = 500
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) throw new Error(`Unable to load records: ${error.message}`);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/** Split large ID filters so Supabase URLs stay within practical request limits. */
export async function fetchRowsByIdBatches<Row>(
  ids: readonly string[],
  queryPage: (batch: string[], from: number, to: number) => PromiseLike<PageResult<Row>>,
  batchSize = 100,
  pageSize = 500
): Promise<Row[]> {
  const batches: string[][] = [];
  for (let index = 0; index < ids.length; index += batchSize) {
    batches.push(ids.slice(index, index + batchSize));
  }
  const rows: Row[] = [];
  for (const batch of batches) {
    rows.push(...await fetchAllPages((from, to) => queryPage(batch, from, to), pageSize));
  }
  return rows;
}
