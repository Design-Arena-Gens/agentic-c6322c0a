import * as cheerio from "cheerio";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const BASE = "https://www.taan.org.np";

function absolute(url: string) {
  if (url.startsWith("http")) return url;
  return `${BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119 Safari/537.36",
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return await res.text();
}

function parseListPage(html: string): string[] {
  const $ = cheerio.load(html);
  const links = new Set<string>();
  $(".news-list a").each((_, el) => {
    const href = $(el).attr("href");
    if (href && /\/members\//.test(href)) links.add(absolute(href));
  });
  return [...links];
}

function textOf($el: cheerio.Cheerio<any>) {
  return $el.text().replace(/\s+/g, " ").trim();
}

function parseDetailPage(html: string, url: string) {
  const $ = cheerio.load(html);
  const result: any = { url };
  const idMatch = url.match(/\/(\d+)(?:$|\?)/);
  if (idMatch) result.id = idMatch[1];
  const name = $(".page-title h1").first().text().trim();
  if (name) result.name = name;

  $("ul.list-group li.list-group-item").each((_, li) => {
    const label = textOf($(li).find("strong")).toLowerCase();
    // Value may be plain text or link
    const valueLink = $(li).find("a").first();
    const value = valueLink.length ? textOf(valueLink) : textOf($(li).clone().children().remove().end());

    if (label.includes("reg. no")) result.regNo = value;
    else if (label === "vat no") result.vatNo = value;
    else if (label === "address") result.address = value;
    else if (label === "country") result.country = value;
    else if (label.includes("website")) result.website = value;
    else if (label === "email") result.email = value;
    else if (label.includes("telephone")) result.telephone = value;
    else if (label.includes("mobile")) result.mobile = value;
    else if (label === "fax") result.fax = value;
    else if (label === "po box") result.poBox = value;
    else if (label.includes("key person")) result.keyPerson = value;
    else if (label.includes("establishment")) result.establishmentDate = value;
  });

  return result;
}

async function scrapeLetter(letter: string) {
  const listUrl = `${BASE}/members?l=${encodeURIComponent(letter)}`;
  const listHtml = await fetchHtml(listUrl);
  const links = parseListPage(listHtml);

  // Concurrency-limited fetch of details
  const concurrency = 6;
  const results: any[] = [];
  let i = 0;
  async function worker() {
    while (i < links.length) {
      const idx = i++;
      const url = links[idx];
      try {
        const html = await fetchHtml(url);
        const parsed = parseDetailPage(html, url);
        results.push(parsed);
      } catch (e) {
        // Skip failures but include minimal info
        results.push({ id: url.split("/").pop(), url, error: (e as Error).message });
      }
      // small delay to be polite
      await new Promise((r) => setTimeout(r, 60));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, links.length) }, worker));
  return results;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const letter = (searchParams.get("letter") || "a").toLowerCase();
  if (!/^[a-z]$/.test(letter)) {
    return new Response(JSON.stringify({ error: "letter must be a-z" }), { status: 400 });
  }

  try {
    const members = await scrapeLetter(letter);
    return new Response(JSON.stringify({ members }), {
      headers: { "content-type": "application/json" },
    });
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}
