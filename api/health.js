import { corsHeaders, json } from "./_lib.js";

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }

    return json({ ok: true, service: "vercel-etl-api" }, 200);
  },
};
