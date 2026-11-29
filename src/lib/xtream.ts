import type { Channel, MediaType } from "./m3u";

type XtreamItem = {
  name?: string; stream_id?: number; series_id?: number; vod_id?: number;
  stream_type?: string; container_extension?: string; category_name?: string;
  category_id?: string | number; cover?: string; stream_icon?: string;
  plot?: string; rating?: string; tmdb?: string; [key: string]: unknown;
};
type XtreamAuth = { user_info?: { auth?: number; status?: string } };

function italian(item: XtreamItem): boolean {
  const text = [item.name, item.category_name, item.plot, item.stream_type,
    item.audio, item.language, item.country].filter(Boolean).join(" ").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(ita|italia|italiano|italian|italy|it-it|audio ita|ita audio)\b/.test(text);
}
function safeBase(value: string): string {
  const u = new URL(value.trim());
  if (u.protocol !== "https:") throw new Error("Il server Xtream deve usare HTTPS.");
  return u.toString().replace(/\/$/, "");
}
async function request<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error("Risposta server " + response.status);
  return response.json() as Promise<T>;
}
export async function loadXtream(baseInput: string, username: string, password: string): Promise<{
  channels: Channel[]; counts: { tv: number; film: number; serie: number };
}> {
  if (!username.trim() || !password) throw new Error("Inserisci username e password.");
  const base = safeBase(baseInput);
  const authUrl = base + "/player_api.php?" + new URLSearchParams({ username, password });
  const auth = await request<XtreamAuth>(authUrl);
  if (auth.user_info?.auth !== 1) throw new Error("Credenziali rifiutate dal server Xtream.");
  const actions = ["get_live_streams", "get_vod_streams", "get_series"];
  const results = await Promise.all(actions.map(action =>
    request<XtreamItem[]>(authUrl + "&action=" + action)
  ));
  const channels: Channel[] = [];
  const counts = { tv: 0, film: 0, serie: 0 };
  const groups: MediaType[] = ["tv", "film", "serie"];
  results.forEach((items, index) => {
    const type = groups[index];
    for (const item of Array.isArray(items) ? items : []) {
      if (!italian(item)) continue;
      const id = item.stream_id ?? item.series_id ?? item.vod_id;
      if (id == null || !item.name) continue;
      const ext = (item.container_extension || (type === "tv" ? "ts" : "mp4")).replace(/[^a-z0-9]/gi, "") || "ts";
      const path = type === "tv" ? "live" : type === "film" ? "movie" : "series";
      const stream = base + "/" + path + "/" + encodeURIComponent(username) + "/" +
        encodeURIComponent(password) + "/" + id + "." + ext;
      channels.push({
        id: "xtream-" + type + "-" + id,
        name: item.name,
        group: String(item.category_name || (type === "tv" ? "TV" : type === "film" ? "Film" : "Serie")),
        logo: String(item.stream_icon || item.cover || ""),
        url: stream, tvgId: "", mediaType: type, language: "Italiano"
      });
      counts[type]++;
    }
  });
  return { channels, counts };
}
