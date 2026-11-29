# VISION TV — Privacy Edition

Applicazione IPTV web/PWA mobile-first per riprodurre playlist che l'utente è autorizzato a utilizzare.

## Importazione: link M3U come modalità rapida
Il metodo principale è incollare il link M3U/M3U Plus nel campo **Indirizzo playlist HTTPS**. In alternativa si può selezionare un file M3U. Se il link contiene già username e password del provider, non è necessario inserirli separatamente.

## Xtream Codes (alternativa)
È disponibile anche il login con server HTTPS, username e password. L'app interroga direttamente l'API Xtream e carica categorie TV, film VOD e serie; per le serie recupera gli episodi quando si apre il titolo.

Le credenziali Xtream e gli URL di riproduzione generati restano nello stato in memoria della sessione e non vengono scritti in IndexedDB. Ricaricando o chiudendo la pagina si dovrà rifare l'accesso. Le richieste vengono inviate direttamente al server del provider: quest'ultimo deve consentire le richieste CORS dal browser.

## Funzioni
- M3U/M3U Plus: EXTINF, group-title, tvg-logo, tvg-id e attributi.
- Filtro conservativo per indicazioni esplicite di lingua italiana.
- Catalogo diviso in TV, film e serie; ricerca, categorie, preferiti e cronologia.
- Riproduzione HLS con hls.js, nei limiti di codec, CORS, HTTPS e browser.
- Guida XMLTV facoltativa, collegata tramite tvg-id.
- PWA con service worker limitato all'app shell.
- Nessun account VISION, analytics, pubblicità, backend o proxy.

## Limiti e privacy
- Il filtro italiano usa i metadati forniti dal provider: non verifica la traccia audio effettiva e può escludere contenuti italiani se mancano marcatori linguistici.
- Con importazione M3U gli URL degli stream sono memorizzati in IndexedDB per mantenere il catalogo dopo la chiusura. Alcuni URL possono contenere token o credenziali: IndexedDB non è cifrato. Non condividere il profilo browser e proteggere il dispositivo.
- Con Xtream le credenziali e gli URL dei flussi restano solo in memoria fino alla chiusura/ricarica della pagina.
- Nessun bypass DRM, paywall, restrizioni geografiche o controlli di accesso.
- NordVPN è gestita separatamente dal sistema operativo.
- La lista mostra i contenuti progressivamente, ma non usa ancora una virtualizzazione completa per playlist enormi.
- La compatibilità con ogni provider, stream e Fire TV non è garantita senza test reali.

## Sviluppo
```bash
npm install
npm run dev
npm run build
```

## Installazione Android senza Android Studio
GitHub Actions compila l'APK nel cloud:
1. Apri https://github.com/Sonostevecazzo/VISION-TV/actions
2. Attendi che il job **Android APK (no Android Studio required)** termini con successo.
3. Scarica l'artifact `vision-tv-android-debug`, estrai lo ZIP e trasferisci `app-debug.apk` sul telefono.
4. Apri il file e autorizza temporaneamente l'installazione da quella sorgente.

È un APK di debug per prove personali, non una release Play Store. Non installarlo se il job Android non termina correttamente. Il supporto Fire TV/telecomando richiede ancora test e rifiniture.
