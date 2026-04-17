import { cleanCsv, corsHeaders, json, sanitizeName } from "./_lib.js";

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return json({ error: "file is required" }, 400);
    }

    const rawCsv = await file.text();
    const cleaned = cleanCsv(rawCsv);

    return json({
      cleanedFilename: `cleaned-${sanitizeName(file.name || "upload.csv")}`,
      cleanedCsv: cleaned.csv,
      summary: cleaned.summary,
    });
  },
};
