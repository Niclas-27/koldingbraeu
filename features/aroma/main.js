/* Koldingbräu – Nasenspiel: Start – wählt die Ansicht anhand der Adresse */
"use strict";
KB.seite = {
  chrome(){},
  start(){
    if(ansicht === "spiel") spielStart();
    // Handy entsperrt: sofort nachfragen statt auf den nächsten Takt zu warten
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && timer) KB.seite.laden(); });
  },
  laden: () => ansicht === "spiel" ? spielLaden() : ansicht === "leitung" ? leitungLaden() : listeLaden(),
};
