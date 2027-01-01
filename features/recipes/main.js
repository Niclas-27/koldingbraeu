/* Koldingbräu – Rezepte: Start – wählt die Ansicht anhand der Adresse */
"use strict";
KB.seite = {
  async laden(){
    await ladeAnlage();
    if(rezeptId) await detailLaden();
    else await listeZeigen();
    // Aus der Verwaltung (core/verwaltung.js) verlinkt: ?anlage=1 öffnet gleich das Anlagenprofil
    if(isBM() && new URLSearchParams(location.search).has("anlage")){ history.replaceState(null, "", location.pathname); anlageForm(); }
  },
};
