import { cleanCsv, corsHeaders, json, objectsToCsv } from "./_lib.js";

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const payload = await request.json();
    const input = (payload?.input || "").trim();

    if (!input) {
      return json({ error: "input URL is required" }, 400);
    }

    const upstream = await fetch(input);
    if (!upstream.ok) {
      return json({ error: `source fetch failed: HTTP ${upstream.status}` }, 400);
    }

    const sourceText = await upstream.text();
    let rawCsv = sourceText;

    const contentType = upstream.headers.get("content-type") || "";
    if (contentType.includes("application/json") || sourceText.trim().startsWith("[")) {
      let parsed;
      try {
        parsed = JSON.parse(sourceText);
      } catch {
        return json({ error: "Invalid JSON from source URL" }, 400);
      }

      if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== "object") {
        return json({ error: "JSON source must be a non-empty array of objects" }, 400);
      }

      rawCsv = objectsToCsv(parsed);
    }

    const cleaned = cleanCsv(rawCsv);
    return json({
      cleanedFilename: "cleaned_from_api.csv",
      cleanedCsv: cleaned.csv,
      summary: cleaned.summary,
    });
  },
};
