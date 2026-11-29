# VISION TV — Privacy Edition

App web/PWA mobile-first per riprodurre playlist IPTV che l'utente è autorizzato a utilizzare.

## Funzioni implementate nel prototipo
- Parser M3U/M3U Plus: EXTINF, attributi quoted, group-title, tvg-logo, tvg-id.
- Filtro conservativo: include contenuti con indicazioni italiane esplicite (ITA, IT, Italiano, Italian, Italia, Italy, Audio ITA, ITA audio).
- Classificazione in TV, film e serie TV basata sui nomi di gruppo/canale e pattern episodio.
- Ricerca, categorie, preferiti e ultimi riprodotti.
- Importazione da file M3U o URL HTTPS diretto.
- Catalogo canali salvato in IndexedDB; preferiti e cronologia in localStorage.
- L'URL della playlist non viene conservato nelle preferenze. Gli URL dei singoli stream sono necessari e restano nel database locale del browser.
- HLS via hls.js quando browser, codec, CORS e provider lo consentono.
- PWA manifest e service worker che memorizza solo l'app shell, non playlist e flussi.

## Limitazioni dichiarate
- Il filtro lingua dipende dai metadati della playlist. Canali o VOD italiani senza marcatori linguistici possono essere esclusi; i contenuti marcati male possono essere classificati in modo errato.
- La classificazione TV/film/serie si basa su etichette M3U e nomi, non su un catalogo editoriale verificato.
- Un URL HTTP non è riproducibile come mixed content da una pagina HTTPS. Serve un endpoint HTTPS del provider.
- Importazione URL può essere bloccata da CORS; in tal caso usare il file M3U scaricato dal provider.
- HLS, MPEG-TS, codec, autenticazione provider e CORS possono impedire la riproduzione web.
- Nessun proxy: URL e credenziali non vengono inoltrati a un server dell'app.
- IndexedDB/localStorage non equivalgono a cifratura Android Keystore. Proteggere il dispositivo e cancellare i dati locali se necessario.
- NordVPN è separata e gestita dal sistema operativo.
- Nessun bypass di DRM, restrizioni geografiche, paywall o controlli di accesso del provider.

## Sviluppo e build
```bash
npm install
npm run dev
npm run build
```

GitHub Actions esegue il build su push e pull request. Il progetto deve superare il build CI e test su dispositivi reali prima di essere considerato pronto.

## Non ancora implementato
- Login API Xtream Codes (M3U Plus da file/URL è supportato, ma non l'intero flusso API Xtream).
- EPG/XMLTV facoltativa via URL HTTPS e associazione `tvg-id` (richiede CORS del provider).
- Importazione/aggiornamento incrementale della playlist.
- Virtualizzazione reale della lista (la UI limita a 100 elementi per volta, ma il parser mantiene il catalogo in memoria).
- Ricerca indicizzata per cataloghi estremamente grandi.
- Supporto completo MPEG-TS nei browser.
- Interfaccia telecomando/D-pad dedicata a Fire TV.
- Test di riproduzione con playlist e dispositivi reali.


## Stato delle funzionalità

- Importazione M3U/M3U Plus da file o URL HTTPS (dipende da CORS del provider).
- Filtro italiano basato sui metadati espliciti: non certifica la lingua audio effettiva e può escludere voci prive di marcatori.
- Catalogo salvato in IndexedDB; preferiti e cronologia in localStorage.
- Parsing playlist in Web Worker; la lista visualizza progressivamente 100 elementi per volta, ma non è ancora una virtualizzazione completa per cataloghi estremi.
- Player HLS tramite hls.js, soggetto a codec, CORS e restrizioni mixed-content del browser.
- Guida XMLTV facoltativa: inserimento manuale dell'URL HTTPS nelle impostazioni; associazione tramite `tvg-id`. Il provider deve consentire richieste cross-origin.
- Login API Xtream Codes non ancora implementato; una playlist M3U Plus non equivale all'integrazione completa dell'API Xtream.
- Interfaccia Fire TV/D-pad e test su dispositivi fisici ancora da completare.

## Privacy e sicurezza

L'app non invia playlist a un backend proprio, non usa proxy e non integra analytics. Gli URL degli stream sono memorizzati localmente in IndexedDB e possono contenere token o credenziali incorporati dal provider: IndexedDB non è cifrato. Usa il dispositivo personale, proteggi il blocco schermo e non condividere il profilo browser. Gli URL EPG e playlist vengono richiesti direttamente dal browser e non sono memorizzati dall'app come impostazioni.


## Installazione senza Android Studio

Il repository include Capacitor e GitHub Actions prepara automaticamente un APK Android di debug, usando i runner cloud di GitHub (non il computer dell'utente).

1. Apri la scheda **Actions** del repository: https://github.com/Sonostevecazzo/VISION-TV/actions
2. Seleziona l'esecuzione più recente di **Build VISION TV** e attendi che il job Android termini con la spunta verde.
3. Nella sezione **Artifacts** scarica `vision-tv-android-debug` e decomprimi lo ZIP se il browser lo scarica come archivio.
4. Trasferisci `app-debug.apk` sul telefono Android, aprilo e autorizza temporaneamente l'installazione da quella sorgente quando Android lo richiede.

È un APK di debug per prove personali, non una release firmata per Play Store. Non installare APK se il job non è terminato con successo. Per Fire TV si può provare lo stesso APK solo dopo aver verificato la compatibilità del dispositivo; l'interfaccia dedicata al telecomando non è ancora completata.

In alternativa, la versione web può essere ospitata su un servizio statico HTTPS e installata come PWA dal browser. L'APK evita invece di dover usare Android Studio sul dispositivo di sviluppo.
