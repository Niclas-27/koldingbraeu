// Liest ein Bier aus einem Link, einem Text, einem Flaschenfoto oder einer Aufnahme (Bier-Import, seit 01.01.2027).
// Gespeichert wird hier nichts: Die Antwort füllt nur das Formular vor (lib/bierform.js).
// Bereitgestellt mit verify_jwt = false; Anmeldung und Recht „verkostungen“ werden unten selbst geprüft.
// Erwartet JSON: { text } | { bild, text? } (JPEG als data:-URL) | { ton } (Base64, ohne data:-Vorspann).
// Antwort: { bier: {name, brauerei, stil, alkohol}, quelle } bzw. bei ton { text }.
// Die KI läuft bei Cloudflare (Workers AI, kostenloses Tageskontingent, geteilt mit Elia).
// Geheimnisse in Supabase: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { adresseOk, aufbereiten, auftrag, bildOk, gesperrt, kontingentLeer, linkAus, openFoodCode, textAusHtml, textAusOpenFood, tonOk } from "./lesen.mjs";

const MODELL = "@cf/mistralai/mistral-small-3.1-24b-instruct"; // liest auch Fotos
const ERSATZ_TEXT = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const ERSATZ_FOTO = "@cf/meta/llama-4-scout-17b-16e-instruct";
const HOERMODELL = "@cf/openai/whisper-large-v3-turbo";
const UA = "Mozilla/5.0 (compatible; Bierkeller/1.0)";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const antwort = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
/** Fehler, dessen Text so beim Braumeister ankommen darf */
class Hinweis extends Error { constructor(public status: number, text: string) { super(text); } }

function geheimerSchluessel(): string {
  const neu = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (neu) {
    try { const k = JSON.parse(neu)["default"]; if (k) return k; } catch (_) { /* weiter mit Legacy */ }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

async function ki(modell: string, eingabe: unknown, frist: number) {
  const konto = Deno.env.get("CLOUDFLARE_ACCOUNT_ID")?.trim(), token = Deno.env.get("CLOUDFLARE_AI_TOKEN")?.trim();
  if (!konto || !token) throw new Hinweis(503, "Der Import ist noch nicht eingerichtet (Cloudflare-Schlüssel fehlt).");
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(konto)}/ai/run/${modell}`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(eingabe), signal: AbortSignal.timeout(frist),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.success) {
    const fehler = JSON.stringify(d?.errors ?? r.status).slice(0, 300);
    if (kontingentLeer(fehler)) throw new Hinweis(429, "Das kostenlose Tageskontingent der KI ist für heute aufgebraucht. Morgen früh geht es wieder.");
    if (r.status === 401 || r.status === 403) { console.error("Cloudflare lehnt den Schlüssel ab", fehler); throw new Hinweis(503, "Cloudflare lehnt den Schlüssel ab. Der Admin muss ihn in Supabase prüfen."); }
    throw new Error(`KI ${r.status}: ${fehler}`);
  }
  return d.result;
}

async function bierLesen(stile: string[], text: string, bild?: string) {
  const frage = (bild ? "Das Foto zeigt eine Bierflasche, eine Dose oder einen Kronkorken. Lies das Etikett genau ab.\n" : "") + (text ? `TEXT:\n${text}` : "");
  const messages = [{ role: "system", content: auftrag(stile) },
    { role: "user", content: bild ? [{ type: "text", text: frage }, { type: "image_url", image_url: { url: bild } }] : frage }];
  const versuche: [string, number][] = bild ? [[MODELL, 30000], [MODELL, 30000], [ERSATZ_FOTO, 30000]] : [[MODELL, 20000], [ERSATZ_TEXT, 30000]];
  for (const [i, [modell, frist]] of versuche.entries()) {
    try {
      const r = await ki(modell, { messages, max_tokens: 300, temperature: i ? 0.3 : 0.1 }, frist);
      return aufbereiten(r?.response ?? r?.choices?.[0]?.message?.content ?? "", stile);
    } catch (e) {
      if (e instanceof Hinweis || i === versuche.length - 1) throw e;
      console.warn(`Versuch ${i + 1} gescheitert:`, String(e).slice(0, 200)); // nie den Inhalt
    }
  }
  throw new Error("nicht erreichbar");
}

/** Lädt eine Seite; folgt Weiterleitungen selbst, damit jede Adresse geprüft wird. */
async function holen(start: URL) {
  let u = start;
  for (let n = 0; n < 5; n++) {
    if (!adresseOk(u)) throw new Hinweis(400, "Dieser Link lässt sich nicht öffnen.");
    if (gesperrt(u)) throw new Hinweis(422, UNTAPPD);
    const r = await fetch(u, { redirect: "manual", headers: { "User-Agent": UA, "Accept-Language": "de,en;q=0.7" }, signal: AbortSignal.timeout(12000) });
    const ziel = r.headers.get("Location");
    if (r.status >= 300 && r.status < 400 && ziel) { await r.body?.cancel(); u = new URL(ziel, u); continue; }
    return r;
  }
  throw new Error("zu viele Weiterleitungen");
}
async function seite(u: URL) {
  const r = await holen(u);
  if (!r.ok || !/html/.test(r.headers.get("Content-Type") ?? "") || !r.body) { await r.body?.cancel(); throw new Error(`Seite antwortet mit ${r.status}`); }
  const leser = r.body.getReader(), dec = new TextDecoder();
  let html = "";
  while (html.length < 1_500_000) {
    const { done, value } = await leser.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
  }
  await leser.cancel().catch(() => {});
  return textAusHtml(html);
}
async function openFood(code: string) {
  const felder = "product_name,product_name_de,generic_name,generic_name_de,brands,categories_tags,nutriments";
  const r = await holen(new URL(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${felder}`));
  if (!r.ok) { await r.body?.cancel(); throw new Error(`Open Food Facts antwortet mit ${r.status}`); }
  return textAusOpenFood((await r.json())?.product);
}
const UNTAPPD = "Untappd erlaubt das automatische Auslesen nicht. Nimm ein Foto der Flasche oder tipp kurz ein, was du weißt.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return antwort(405, { fehler: "Nur POST erlaubt" });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return antwort(401, { fehler: "Nicht angemeldet" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, geheimerSchluessel(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: u, error: ue } = await db.auth.getUser(token);
  if (ue || !u?.user) return antwort(401, { fehler: "Anmeldung ungültig. Bitte neu anmelden." });
  // Gleiche Regel wie private.darf('verkostungen')
  const { data: p } = await db.from("profile").select("rolle,rechte_aus").eq("id", u.user.id).maybeSingle();
  if (p?.rolle !== "admin" && !(p?.rolle === "braumeister" && !(p.rechte_aus ?? []).includes("verkostungen")))
    return antwort(403, { fehler: "Biere anlegen ist für dich nicht freigeschaltet." });

  if (Number(req.headers.get("Content-Length") ?? 0) > 2_100_000) return antwort(413, { fehler: "Das ist zu groß." });
  let body: { text?: unknown; bild?: unknown; ton?: unknown };
  try { body = await req.json(); } catch (_) { return antwort(400, { fehler: "Ungültige Anfrage" }); }

  try {
    if (body.ton !== undefined) {
      if (!tonOk(body.ton)) return antwort(400, { fehler: "Die Aufnahme lässt sich so nicht verarbeiten. Bitte noch einmal, höchstens eine Minute." });
      const r = await ki(HOERMODELL, { audio: body.ton, language: "de", vad_filter: true, initial_prompt: "Ein Bier mit Name, Brauerei, Bierstil und Alkoholgehalt in Prozent." }, 45000);
      const text = String(r?.text ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);
      return text ? antwort(200, { text }) : antwort(422, { fehler: "Es war nichts zu verstehen. Sprich bitte etwas näher am Mikrofon." });
    }

    const eingabe = String(body.text ?? "").trim().slice(0, 5000);
    if (body.bild !== undefined && !bildOk(body.bild)) return antwort(400, { fehler: "Das Foto lässt sich so nicht verarbeiten." });
    if (!eingabe && !body.bild) return antwort(400, { fehler: "Bitte einen Link, einen Text oder ein Foto angeben." });
    const { data: s } = await db.from("bierstile").select("name").order("reihenfolge");
    const stile = (s ?? []).map((x: { name: string }) => x.name);

    const link = body.bild ? null : linkAus(eingabe);
    if (!body.bild && !link && /https?:\/\//i.test(eingabe)) return antwort(400, { fehler: "Dieser Link lässt sich nicht öffnen." });
    let text = eingabe, quelle = "";
    if (link) {
      quelle = link.href;
      const rest = eingabe.replace(/https?:\/\/\S+/gi, "").trim();
      let gelesen = "";
      try {
        const code = openFoodCode(link);
        gelesen = code ? await openFood(code) : await seite(link);
      } catch (e) {
        if (e instanceof Hinweis) throw e;
        console.warn("Link nicht lesbar:", link.hostname, String(e).slice(0, 200));
      }
      if (!gelesen) throw new Hinweis(422, "Die Seite lässt sich nicht lesen. Kopiere den Text von dort und füge ihn hier ein.");
      text = [gelesen, rest && `Dazu geschrieben: ${rest}`].filter(Boolean).join("\n");
    }
    const bier = await bierLesen(stile, text, body.bild as string | undefined);
    if (!bier.name) return antwort(422, { fehler: body.bild ? "Auf dem Foto war kein Bier zu erkennen. Versuch es mit mehr Licht und gerade von vorn." : "Darin war kein Bier zu erkennen. Schreib zum Beispiel: Jever Pilsener, 4,9 Prozent." });
    return antwort(200, { bier, quelle });
  } catch (e) {
    if (e instanceof Hinweis) return antwort(e.status, { fehler: e.message });
    console.error("bier-lesen fehlgeschlagen:", String(e).slice(0, 300));
    return antwort(502, { fehler: "Das hat gerade nicht geklappt. Versuch es gleich noch einmal." });
  }
});
