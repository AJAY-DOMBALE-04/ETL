export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);

    try {
      if (request.method === 'GET' && url.pathname === '/health') {
        return json({ ok: true, service: 'etl-cleaner-worker' }, 200);
      }

      if (request.method === 'POST' && url.pathname === '/api/clean-upload') {
        return await handleCleanUpload(request);
      }

      if (request.method === 'POST' && url.pathname === '/api/clean-from-source') {
        return await handleCleanFromSource(request);
      }

      return json({ error: 'Not found' }, 404);
    } catch (error) {
      return json({ error: error.message || 'Internal error' }, 500);
    }
  }
};

async function handleCleanUpload(request) {
  const form = await request.formData();
  const file = form.get('file');

  if (!(file instanceof File)) {
    return json({ error: 'file is required' }, 400);
  }

  const rawCsv = await file.text();
  const cleaned = cleanCsv(rawCsv);
  const safeName = sanitizeName(file.name || 'upload.csv');

  return json({
    cleanedFilename: `cleaned-${safeName}`,
    cleanedCsv: cleaned.csv,
    summary: cleaned.summary
  });
}

async function handleCleanFromSource(request) {
  const payload = await request.json();
  const input = (payload?.input || '').trim();

  if (!input) {
    return json({ error: 'input URL is required' }, 400);
  }

  const upstream = await fetch(input);
  if (!upstream.ok) {
    return json({ error: `source fetch failed: HTTP ${upstream.status}` }, 400);
  }

  const sourceText = await upstream.text();
  let rawCsv = sourceText;

  // If source is JSON array, convert to CSV first.
  const contentType = upstream.headers.get('content-type') || '';
  if (contentType.includes('application/json') || sourceText.trim().startsWith('[')) {
    let parsed;
    try {
      parsed = JSON.parse(sourceText);
    } catch {
      return json({ error: 'Invalid JSON from source URL' }, 400);
    }

    if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== 'object') {
      return json({ error: 'JSON source must be a non-empty array of objects' }, 400);
    }

    rawCsv = objectsToCsv(parsed);
  }

  const cleaned = cleanCsv(rawCsv);

  return json({
    cleanedFilename: 'cleaned_from_api.csv',
    cleanedCsv: cleaned.csv,
    summary: cleaned.summary
  });
}

function cleanCsv(csvText) {
  const parsed = parseCsv(csvText);
  if (!parsed.length) {
    return { csv: '', summary: { rowsKept: 0, duplicatesRemoved: 0 } };
  }

  const headers = parsed[0].map((h) => h.trim());
  const idIndex = headers.findIndex((h) => h.toLowerCase() === 'id');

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

    const signature = row.map((v) => v.toLowerCase()).join('||');
    if (seen.has(signature)) {
      duplicatesRemoved++;
      continue;
    }

    seen.add(signature);
    body.push(row);
  }

  // Fill missing IDs with incremental values.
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
      duplicatesRemoved
    }
  };
}

function normalizeRow(row, width) {
  const out = Array.from({ length: width }, (_, i) => (row[i] || ''));
  return out;
}

function parseCsv(input) {
  const rows = [];
  let row = [];
  let cell = '';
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

    if (char === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        i++;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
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
          const value = String(cell ?? '');
          if (/[",\n\r]/.test(value)) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value;
        })
        .join(',')
    )
    .join('\n');
}

function objectsToCsv(items) {
  const keys = [...new Set(items.flatMap((obj) => Object.keys(obj || {})))];
  const rows = [keys];

  for (const item of items) {
    rows.push(keys.map((key) => String(item?.[key] ?? '')));
  }

  return stringifyCsv(rows);
}

function sanitizeName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeaders()
    }
  });
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type'
  };
}
