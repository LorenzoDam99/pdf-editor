# Editor PDF

[English](README.md) · **Italiano**

Un editor di PDF che gira tutto nel browser. Apri un PDF, aggiungi testo, immagini e forme, ritaglia le pagine o unisci pagine da più file, poi scarica il risultato. I file non lasciano mai il tuo dispositivo.

**[Provalo online](https://lorenzodam99.github.io/pdf-editor/)**. Non hai un PDF a portata di mano? Clicca *Prova con un esempio*.

![Editor PDF](docs/screenshot.jpg)

## Funzioni

**Editor**

| Strumento | Tasto | Cosa fa |
|---|---|---|
| Seleziona | `V` | Sposta e ridimensiona gli elementi, con guide di allineamento |
| Testo | `T` | Carattere, corpo, colore, grassetto, corsivo, allineamento |
| Immagine | `I` | Inserisce PNG, JPEG e gli altri formati letti dal browser |
| Forma | `R` | Rettangoli pieni o con bordo |
| Copri | `E` | Copre il contenuto esistente con un colore pieno |
| Ritaglia | `C` | Imposta l'area visibile della pagina |

- Posizione, dimensione, rotazione e opacità si possono scrivere come numeri
- Annulla e ripristina, fino a 50 passi (`Ctrl+Z` / `Ctrl+Shift+Z`)
- Miniature delle pagine, zoom dal 20% al 300%, stampa
- Funziona anche su pagine ruotate o già ritagliate

**Collage**

- Carichi più PDF e scegli le pagine che ti servono
- Le riordini trascinandole e scarichi un unico documento

Funziona con mouse, tastiera e tocco, su computer, tablet e telefono. L'interfaccia è disponibile in italiano e in inglese.

## Uso in locale

Non c'è niente da installare o compilare. Clona il repository e apri `index.html` in un browser recente. Serve la connessione a internet, perché le librerie arrivano da un CDN.

```bash
git clone https://github.com/LorenzoDam99/pdf-editor.git
```

## Come funziona

1. PDF.js disegna ogni pagina su un canvas.
2. Gli elementi che aggiungi stanno su un livello sopra la pagina e sono salvati in punti pagina, quindi non dipendono dallo zoom.
3. Al download, pdf-lib li scrive in una copia del PDF originale. Il contenuto esistente non viene ridisegnato, quindi la qualità non cambia.

Realizzato con React 18, PDF.js e pdf-lib. Tutta l'app è in `index.html`.

## Limiti

- **Copri non cancella.** Il testo coperto resta nel file e si può ancora copiare. Non usarlo per nascondere dati riservati.
- Il testo usa le tre famiglie di font standard del PDF (Helvetica, Times, Courier). I caratteri che non includono, come frecce o emoji, vengono segnalati prima dell'esportazione.
- Sul telefono gli elementi hanno le maniglie solo agli angoli, non sui lati. Le misure esatte si possono scrivere come numeri.
