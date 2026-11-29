# VISION TV — Privacy Edition

Applicazione web/PWA mobile-first per riprodurre playlist IPTV che l'utente è autorizzato a utilizzare.

## Funzioni presenti nel prototipo
- Importazione M3U/M3U Plus da file o URL HTTPS.
- Accesso API Xtream Codes con server HTTPS, username e password.
- Importazione Xtream di canali TV live e film VOD; l'importazione delle serie e la selezione degli episodi sono ancora da completare.
- Filtro prudente dei contenuti con marcatori italiani espliciti (ITA, Italiano, Italian, Italia, Italy, Audio ITA).
- Ricerca, categorie, preferiti e cronologia.
- Player HLS tramite hls.js quando browser, codec, CORS e provider lo consentono.
- Guida XMLTV facoltativa via URL HTTPS e associazione tramite tvg-id.
- Catalogo locale in IndexedDB; preferiti e cronologia in localStorage.
- PWA con service worker limitato all'app shell.

## Limiti tecnici da conoscere
- Xtream viene interrogato direttamente dal browser: il server deve consentire CORS. Nessun proxy o backend VISION TV.
- Il filtro italiano dipende dai metadati del provider: non certifica la lingua audio e può escludere contenuti italiani senza marcatori.
- Le credenziali Xtream non sono salvate come campi di configurazione, ma gli URL di riproduzione generati includono username/password e vengono salvati insieme al catalogo in IndexedDB. IndexedDB non è cifrato: usare solo su dispositivo protetto e cancellare i dati locali quando necessario.
- Il supporto di stream, codec, HLS, MPEG-TS e HTTPS dipende dal provider e dal browser/WebView.
- Gli URL HTTP possono essere bloccati come mixed content su pagine HTTPS.
- L'EPG dipende dalla disponibilità di XMLTV, dai CORS e dalla corrispondenza dei tvg-id.
- La lista mostra progressivamente 100 elementi ma non usa ancora virtualizzazione reale; playlist enormi richiedono ulteriore ottimizzazione.
- Interfaccia telecomando/D-pad e test su Fire TV non ancora completati.
- NordVPN resta separata e gestita dal sistema operativo.

## Sviluppo
```bash
npm install
npm run dev
npm run build
```

GitHub Actions prepara build web e APK Android di debug. Il progetto non è pronto per uso generale finché la CI e i test su dispositivi e stream reali non sono stati verificati.

## Installazione Android senza Android Studio
1. Apri https://github.com/Sonostevecazzo/VISION-TV/actions
2. Attendi il completamento con successo del workflow **Build VISION TV**.
3. Scarica l'artifact `vision-tv-android-debug` e decomprimi lo ZIP.
4. Trasferisci `app-debug.apk` sul telefono Android e installalo autorizzando temporaneamente la sorgente richiesta da Android.

L'APK è di debug, non una release firmata per Play Store. Non installarlo se il job Android non è terminato con successo.
