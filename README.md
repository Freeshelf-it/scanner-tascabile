# Scanner Tascabile

**Dalla foto storta al PDF pulito.** Fotografa documenti, ricevute e appunti: Scanner Tascabile trova il foglio, lo raddrizza, toglie le ombre e crea un PDF con il testo ricercabile (OCR in italiano). Tutto nel browser. Gratis, senza filigrane e senza account.

👉 **Usalo subito:** https://freeshelf-it.github.io/scanner-tascabile/

Fa parte di [FreeShelf](https://freeshelf-it.github.io/), la raccolta di programmi gratuiti per tutti.

## Cosa fa

- **Scatta o scegli** una o più foto (JPG, PNG, HEIC dell'iPhone): una foto per pagina.
- **Trova i bordi del foglio** da solo, anche su un tavolo chiaro; se sbaglia, sposti i quattro angoli con il dito, con una lente d'ingrandimento.
- **Raddrizza la prospettiva** e ricava le **proporzioni vere** del foglio (un A4 fotografato in obliquo torna A4).
- **Pulisce la pagina:** "Documento" toglie ombre e luce storta, poi grigi, bianco e nero o colori originali.
- **Riordina, ruota e togli** le pagine (anche trascinandole).
- **PDF** in A4, Lettera o nelle proporzioni della foto, in tre pesi (alta qualità, normale, leggero per l'email), con **testo invisibile ricercabile** sopra l'immagine: si può cercare, selezionare e copiare.
- Copia il testo riconosciuto o scarica le pagine come JPG.

## Privacy

Nessun server, nessun account, nessun cookie. Contiamo solo visite e utilizzi in forma anonima (senza dati personali) per sapere quante persone aiutiamo. Anche i file del riconoscimento del testo sono serviti da questo stesso sito.

## Come funziona dentro

- `scansione.js` (scritto da zero): rilevamento del foglio con due metodi (zona chiara più grande con soglia di Otsu, e zona chiusa dai contorni di Sobel) scegliendo il risultato più rettangolare; omografia e interpolazione bilineare per raddrizzare; stima delle proporzioni reali con il metodo di Zhang e He ("Whiteboard scanning and image enhancement", 2007); filtro "Documento" che divide l'immagine per una stima del colore della carta.
- Riconoscimento del testo: [Tesseract.js](https://github.com/naptha/tesseract.js) 7 con il modello italiano `tessdata_best` (solo LSTM).
- PDF: [pdf-lib](https://github.com/Hopding/pdf-lib), con un testo invisibile per riga, stirato alla larghezza della riga.
- HEIC con libheif ([heic-to](https://github.com/hoppergee/heic-to)), ZIP con [fflate](https://github.com/101arrowz/fflate).

Licenze in `vendor/LICENZE.txt`.

## Licenza

MIT per il codice di Scanner Tascabile. Le librerie mantengono le loro licenze.
