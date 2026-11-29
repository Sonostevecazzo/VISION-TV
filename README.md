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
- Login Xtream Codes/API (M3U Plus parser è supportato, ma non l'intero flusso API Xtream).
- EPG/XMLTV.
- Importazione/aggiornamento incrementale della playlist.
- Virtualizzazione reale della lista (la UI limita a 100 elementi per volta, ma il parser mantiene il catalogo in memoria).
- Ricerca indicizzata per cataloghi estremamente grandi.
- Supporto completo MPEG-TS nei browser.
- Interfaccia telecomando/D-pad dedicata a Fire TV.
- Test di riproduzione con playlist e dispositivi reali.
