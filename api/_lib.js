export function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...corsHeaders(),
    },
  });
}

export function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}

export function sanitizeName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function cleanCsv(csvText) {
  const parsed = parseCsv(csvText);
  if (!parsed.length) {
    return { csv: "", summary: { rowsKept: 0, duplicatesRemoved: 0 } };
  }

  const headers = parsed[0].map((h) => h.trim());
  const idIndex = headers.findIndex((h) => h.toLowerCase() === "id");

  let maxId = 0;
  const body = [];
  const seen = new Set();
  let duplicatesRemoved = 0;

  for (let i = 1; i < parsed.length; i++) {
    const row = normalizeRow(parsed[i], headers.length);
    for (let j = 0; j < row.length; j++) {
      row[j] = row[j].trim();
    }

    if (idIndex >= 0 && row[idIndex]) {
      const n = Number(row[idIndex]);
      if (Number.isFinite(n) && n > maxId) {
        maxId = n;
      }
    }

    const emptyRow = row.every((cell) => !cell);
    if (emptyRow) {
      continue;
    }

    const signature = row.map((v) => v.toLowerCase()).join("||");
    if (seen.has(signature)) {
      duplicatesRemoved++;
      continue;
    }

    seen.add(signature);
    body.push(row);
  }

  if (idIndex >= 0) {
    for (const row of body) {
      if (!row[idIndex]) {
        maxId += 1;
        row[idIndex] = String(maxId);
      }
    }
  }

  const finalRows = [headers, ...body];
  return {
    csv: stringifyCsv(finalRows),
    summary: {
      rowsKept: body.length,
      duplicatesRemoved,
    },
  };
}

export function objectsToCsv(items) {
  const keys = [...new Set(items.flatMap((obj) => Object.keys(obj || {})))];
  const rows = [keys];
  for (const item of items) {
    rows.push(keys.map((key) => String(item?.[key] ?? "")));
  }
  return stringifyCsv(rows);
}

function normalizeRow(row, width) {
  return Array.from({ length: width }, (_, i) => row[i] || "");
}

function parseCsv(input) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const next = input[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i++;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += char;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function stringifyCsv(rows) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          if (/[",\n\r]/.test(value)) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value;
        })
        .join(",")
    )
    .join("\n");
}
