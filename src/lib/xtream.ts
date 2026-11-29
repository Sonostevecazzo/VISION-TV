import type { Channel, MediaType } from "./m3u";
import {inferGenres,normalizeCountry,normalizeGenres} from "./catalog-meta";

export type XtreamSession = { base: string; username: string; password: string };
type XtreamCategory = { category_id?: string | number; category_name?: string };
type XtreamItem = {
  name?: string; stream_id?: number | string; series_id?: number | string;
  vod_id?: number | string; container_extension?: string; category_name?: string;
  category_id?: string | number; cover?: string; stream_icon?: string;
  plot?: string; audio?: string; audio_language?: string; language?: string;
  country?: string; genre?: string; genres?: string | string[]; [key: string]: unknown;
};
type XtreamAuth = { user_info?: { auth?: number; status?: string } };
type XtreamSeriesInfo = {
  episodes?: Record<string, Array<{
    id?: number | string; title?: string; episode_num?: number | string;
    season?: number | string; container_extension?: string;
  }>>;
};

const value = (v: unknown) => typeof v === "string" || typeof v === "number" ? String(v) : "";
function italian(item: XtreamItem): boolean {
  const text = [item.name, item.category_name, item.plot, item.audio,
    item.audio_language, item.language, item.country].map(value).join(" ")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(ita|italia|italiano|italiana|italiani|italian|italy|it-it|audio ita|ita audio)\b/.test(text);
}
function safeBase(input: string): string {
  const u = new URL(input.trim());
  if (u.protocol !== "https:") throw new Error("Per sicurezza il server Xtream deve usare HTTPS.");
  if (u.username || u.password || u.search || u.hash) throw new Error("Inserisci solo l'indirizzo base del server, senza credenziali o parametri.");
  return u.toString().replace(/\/$/, "");
}
function apiUrl(session: XtreamSession, action?: string, extra: Record<string, string> = {}): string {
  const u = new URL(session.base + "/player_api.php");
  u.searchParams.set("username", session.username);
  u.searchParams.set("password", session.password);
  if (action) u.searchParams.set("action", action);
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.toString();
}
async function request<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error("Il server IPTV ha risposto con codice " + response.status + ".");
  return response.json() as Promise<T>;
}
function mapCategories(input: unknown): Map<string, string> {
  const result = new Map<string, string>();
  if (Array.isArray(input)) for (const c of input as XtreamCategory[]) {
    if (c.category_id != null && c.category_name) result.set(String(c.category_id), c.category_name);
  }
  return result;
}
function makeStream(session: XtreamSession, kind: "live" | "movie" | "series", id: string | number, ext: string): string {
  const cleanExt = ext.replace(/[^a-z0-9]/gi, "") || (kind === "live" ? "ts" : "mp4");
  return session.base + "/" + kind + "/" + encodeURIComponent(session.username) + "/" +
    encodeURIComponent(session.password) + "/" + encodeURIComponent(String(id)) + "." + cleanExt;
}
export async function loadXtream(baseInput: string, usernameInput: string, password: string): Promise<{
  channels: Channel[]; counts: { tv: number; film: number; serie: number }; session: XtreamSession;
}> {
  const username = usernameInput.trim();
  if (!username || !password) throw new Error("Inserisci username e password.");
  const session = { base: safeBase(baseInput), username, password };
  const auth = await request<XtreamAuth>(apiUrl(session));
  if (auth.user_info?.auth !== 1) throw new Error("Credenziali non accettate dal server Xtream.");

  const actions = ["get_live_categories", "get_vod_categories", "get_series_categories",
    "get_live_streams", "get_vod_streams", "get_series"];
  const data = await Promise.all(actions.map(action => request<unknown>(apiUrl(session, action))));
  const categories = [mapCategories(data[0]), mapCategories(data[1]), mapCategories(data[2])];
  const lists = data.slice(3) as XtreamItem[][];
  const types: MediaType[] = ["tv", "film", "serie"];
  const paths: Array<"live" | "movie" | "series"> = ["live", "movie", "series"];
  const channels: Channel[] = [];
  const counts = { tv: 0, film: 0, serie: 0 };

  lists.forEach((list, index) => {
    const type = types[index], path = paths[index], categoryMap = categories[index];
    if (!Array.isArray(list)) return;
    for (const item of list) {
      const cat = item.category_name || categoryMap.get(String(item.category_id ?? "")) || "";
      const enriched = { ...item, category_name: cat };
      if (!italian(enriched)) continue;
      const id = type === "tv" ? item.stream_id : type === "film" ? item.stream_id ?? item.vod_id : item.series_id;
      if (id == null || !item.name) continue;
      const ext = value(item.container_extension) || (type === "tv" ? "ts" : "mp4");
      channels.push({
        id: "xtream-" + type + "-" + id,
        name: item.name,
        group: cat || (type === "tv" ? "TV" : type === "film" ? "Film" : "Serie"),
        logo: value(item.stream_icon || item.cover),
        url: type === "serie" ? "" : makeStream(session, path, id, ext),
        tvgId: "", mediaType: type, language: "Italiano",
        genres: normalizeGenres(value(item.genre) || (Array.isArray(item.genres) ? item.genres.map(value).join(",") : value(item.genres))).length
          ? normalizeGenres(value(item.genre) || (Array.isArray(item.genres) ? item.genres.map(value).join(",") : value(item.genres)))
          : inferGenres(cat),
        country: normalizeCountry(value(item.country), cat),
        ...(type === "serie" ? { xtreamSeriesId: String(id) } : {})
      });
      counts[type]++;
    }
  });
  return { channels, counts, session };
}
export async function loadXtreamEpisodes(session: XtreamSession, seriesId: string): Promise<Channel[]> {
  const info = await request<XtreamSeriesInfo>(apiUrl(session, "get_series_info", { series_id: seriesId }));
  const episodes: Channel[] = [];
  for (const [seasonKey, items] of Object.entries(info.episodes || {})) {
    for (const ep of items || []) {
      if (ep.id == null) continue;
      const ext = value(ep.container_extension) || "mp4";
      const number = value(ep.episode_num);
      episodes.push({
        id: "xtream-episode-" + ep.id,
        name: ep.title || (number ? "Episodio " + number : "Episodio"),
        group: "Stagione " + (value(ep.season) || seasonKey),
        logo: "", url: makeStream(session, "series", ep.id, ext),
        tvgId: "", mediaType: "serie", language: "Italiano"
      });
    }
  }
  return episodes;
}
