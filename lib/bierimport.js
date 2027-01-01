/* Koldingbräu – Bier aus Link, Text, Sprache oder Foto erkennen (seit 01.01.2027)
   Kasten über dem Formular „Neues Bier“ (lib/bierform.js). Gelesen wird in der Edge Function „bier-lesen“
   (supabase/functions/bier-lesen/). Hier wird nichts gespeichert: Das Ergebnis füllt nur das Formular vor.

   BierImport.html()                          → HTML des Kastens
   BierImport.verdrahten(el, erkannt(bier, {quelle, bild})) → bild: geladenes Foto (Image) oder null.
                                                erkannt liefert den Hinweistext, der danach im Kasten steht */
(function (global) {
"use strict";
const AUFNAHME_MAX = 60000, FOTO_KANTE = 1540, FOTO_MAX = 1000000;
const kannHoeren = () => !!(navigator.mediaDevices?.getUserMedia && global.MediaRecorder);

const html = () => `<section class="bi-import" id="biImport" aria-label="Automatisch ausfüllen">
  <label class="f" for="bi_text">Automatisch ausfüllen<textarea id="bi_text" rows="2" maxlength="5000" placeholder="Link oder Text, zum Beispiel: Jever Pilsener, 4,9 Prozent"></textarea></label>
  <div class="bi-wege">
    <button type="button" class="btn" data-bi="lesen">Ausfüllen</button>
    <label class="btn" data-bi="foto">Foto<input type="file" accept="image/*" class="bi-datei" aria-label="Flasche fotografieren oder Foto wählen"></label>
    ${kannHoeren() ? `<button type="button" class="btn" data-bi="sprechen">Sprechen</button>` : ""}
  </div>
  <p class="hint" data-bi="info" role="status">Link zur Brauerei oder zu Open Food Facts, ein paar Worte oder ein Foto der Flasche. Du prüfst alles, bevor du speicherst.</p>
  <p class="err" data-bi="err" role="alert"></p>
</section>`;

async function rufen(body) {
  const { data, error } = await KB.sb.functions.invoke("bier-lesen", { body });
  if (!error) return data;
  let text = "";
  try { text = (await error.context.json()).fehler; } catch (_) { /* keine lesbare Antwort */ }
  throw new Error(text || "Das hat nicht geklappt. Bist du online?");
}
/* Kleiner rechnen: spart Datenvolumen, und die KI sieht ohnehin nicht feiner */
function alsDataUrl(img) {
  const f = Math.min(1, FOTO_KANTE / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas");
  cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
  const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
  for (const q of [0.8, 0.6, 0.4, 0.2]) { const u = cv.toDataURL("image/jpeg", q); if (u.length <= FOTO_MAX) return u; }
  throw new Error("Das Foto ist zu groß.");
}
const alsBase64 = blob => new Promise((ok, f) => { const l = new FileReader(); l.onload = () => ok(l.result.slice(l.result.indexOf(",") + 1)); l.onerror = f; l.readAsDataURL(blob); });

function verdrahten(el, erkannt) {
  const teil = n => el.querySelector(`[data-bi="${n}"]`), feld = el.querySelector("textarea"), datei = el.querySelector(".bi-datei"), sprechen = teil("sprechen");
  const melden = (info, fehler) => { teil("info").textContent = info || ""; teil("err").textContent = fehler || ""; };
  let aufnahme = null;
  // Solange gelesen wird, sind alle Wege gesperrt. Ist das Blatt inzwischen zu, verfällt das Ergebnis.
  const offen = () => el.isConnected && el.offsetParent !== null;
  async function arbeiten(text, f) {
    const alle = [teil("lesen"), datei, sprechen].filter(Boolean);
    alle.forEach(x => x.disabled = true); el.setAttribute("aria-busy", "true"); melden(text);
    try { const info = await f(); if (offen()) melden(info); }
    catch (e) { if (offen()) melden("", e?.message || "Das hat nicht geklappt."); }
    alle.forEach(x => x.disabled = false); el.removeAttribute("aria-busy");
  }
  async function lesen(body, bild) {
    const d = await rufen(body);
    return offen() ? erkannt(d.bier, { quelle: d.quelle || "", bild: bild || null }) : "";
  }

  teil("lesen").onclick = () => {
    const text = feld.value.trim();
    if (!text) { melden("", "Füge zuerst einen Link oder ein paar Worte ein."); feld.focus(); return; }
    arbeiten("Wird gelesen …", () => lesen({ text }));
  };
  datei.onchange = () => {
    const d = datei.files[0]; datei.value = "";
    if (d) arbeiten("Etikett wird gelesen …", async () => {
      const img = await Bilder.ladeBild(await Bilder.alsJpegDatei(d));
      return lesen({ bild: alsDataUrl(img), text: feld.value.trim() }, img);
    });
  };

  function stopp(verwerfen) {
    const a = aufnahme; if (!a) return;
    aufnahme = null; clearInterval(a.uhr); a.verworfen = !!verwerfen;
    if (a.rekorder.state !== "inactive") a.rekorder.stop();
    a.strom.getTracks().forEach(t => t.stop());
    sprechen.textContent = "Sprechen"; sprechen.classList.remove("laeuft"); teil("lesen").disabled = datei.disabled = false;
  }
  if (sprechen) sprechen.onclick = async () => {
    if (aufnahme) return stopp();
    melden(); sprechen.disabled = true;
    let strom;
    try { strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { melden("", e?.name === "NotAllowedError" ? "Das Mikrofon ist für kolding.de gesperrt. Die Mikrofontaste deiner Tastatur geht auch." : "Das Mikrofon ließ sich nicht starten. Die Mikrofontaste deiner Tastatur geht auch."); return; }
    finally { sprechen.disabled = false; }
    if (!offen()) { strom.getTracks().forEach(t => t.stop()); return; }
    try {
      const art = ["audio/mp4", "audio/webm;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t)), stuecke = [];
      const rekorder = new MediaRecorder(strom, { ...(art && { mimeType: art }), audioBitsPerSecond: 48000 });
      const a = aufnahme = { strom, rekorder, start: Date.now() };
      rekorder.ondataavailable = e => { if (e.data.size) stuecke.push(e.data); };
      rekorder.onstop = () => {
        if (aufnahme === a) stopp(); // der Browser hat von selbst aufgehört, z. B. bei einem Anruf
        if (a.verworfen) return;
        arbeiten("Wird verstanden …", async () => {
          const { text } = await rufen({ ton: await alsBase64(new Blob(stuecke, { type: rekorder.mimeType })) });
          if (!offen()) return "";
          feld.value = text; melden("Wird gelesen …");
          return lesen({ text });
        });
      };
      rekorder.start(1000);
      teil("lesen").disabled = datei.disabled = true; sprechen.classList.add("laeuft");
      const zeit = () => {
        const s = Date.now() - a.start;
        if (!offen()) return stopp(true); // Blatt geschlossen: Mikrofon aus
        if (s >= AUFNAHME_MAX) return stopp();
        sprechen.textContent = `Fertig (0:${String(Math.floor(s / 1000)).padStart(2, "0")})`;
      };
      melden("Sag Name, Brauerei, Stil und Alkohol, soweit du es weißt."); zeit(); a.uhr = setInterval(zeit, 250);
    } catch (_) {
      aufnahme = null; strom.getTracks().forEach(t => t.stop()); teil("lesen").disabled = datei.disabled = false;
      melden("", "Die Aufnahme ließ sich nicht starten. Die Mikrofontaste deiner Tastatur geht auch.");
    }
  };
}

global.BierImport = { html, verdrahten };
})(window);
