/*
 * Diagnostic: shows which parts of the saved app state take the
 * most space. Run `momentuhmStateSize()` in the browser console.
 */

const encoder =
  typeof TextEncoder !== "undefined"
    ? new TextEncoder()
    : null;

const bytesOf = (value: unknown): number => {
  const json = JSON.stringify(value ?? null) ?? "null";

  return encoder
    ? encoder.encode(json).length
    : json.length;
};

const kb = (bytes: number) =>
  `${(bytes / 1024).toFixed(1)} KB`;

const gzipBytes = async (
  value: unknown
): Promise<number | null> => {
  if (typeof CompressionStream === "undefined") {
    return null;
  }

  try {
    const blob = await new Response(
      new Blob([JSON.stringify(value)])
        .stream()
        .pipeThrough(new CompressionStream("gzip"))
    ).blob();

    return blob.size;
  } catch {
    return null;
  }
};

/* Flatten tasks out of categories so they can be analysed like a list. */
const collectItems = (
  field: string,
  value: any
): any[] => {
  if (field === "categories" && Array.isArray(value)) {
    return value.flatMap((category: any) =>
      Array.isArray(category?.tasks) ? category.tasks : []
    );
  }

  return Array.isArray(value) ? value : [];
};

export const reportStateSize = async (state: any) => {
  if (!state || typeof state !== "object") {
    console.warn("Momentuhm state is not loaded yet.");
    return;
  }

  const total = bytesOf(state);
  const gz = await gzipBytes(state);

  const fieldRows = Object.keys(state)
    .map((field) => {
      const size = bytesOf(state[field]);
      const items = collectItems(field, state[field]);

      return {
        field,
        size,
        KB: kb(size),
        share: `${((size / total) * 100).toFixed(1)}%`,
        items: items.length || "",
      };
    })
    .sort((a, b) => b.size - a.size);

  console.log(
    `%cMomentuhm state: ${kb(total)} raw` +
      (gz ? `, ~${kb(gz)} gzipped (what is now uploaded)` : ""),
    "font-weight:bold"
  );

  console.table(
    fieldRows.map(({ size, ...row }) => row)
  );

  /* Drill into the biggest list fields: which keys are heavy? */
  fieldRows
    .filter((row) => row.items !== "" && row.size > 20 * 1024)
    .slice(0, 4)
    .forEach((row) => {
      const items = collectItems(row.field, state[row.field]);
      const perKey: Record<string, number> = {};

      items.forEach((item: any) => {
        if (!item || typeof item !== "object") return;

        Object.keys(item).forEach((key) => {
          perKey[key] =
            (perKey[key] || 0) + bytesOf(item[key]);
        });
      });

      const keyRows = Object.entries(perKey)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([key, size]) => ({
          key,
          KB: kb(size),
          share: `${((size / row.size) * 100).toFixed(1)}%`,
          avgPerItem: kb(size / Math.max(items.length, 1)),
        }));

      console.log(
        `%c${row.field}: heaviest keys across ${items.length} items`,
        "font-weight:bold"
      );
      console.table(keyRows);

      const biggest = items
        .map((item: any) => ({
          title: String(item?.title ?? item?.id ?? "").slice(0, 60),
          KB: kb(bytesOf(item)),
          size: bytesOf(item),
        }))
        .sort((a, b) => b.size - a.size)
        .slice(0, 5)
        .map(({ size, ...rest }) => rest);

      console.log(`${row.field}: 5 largest single items`);
      console.table(biggest);
    });
};
