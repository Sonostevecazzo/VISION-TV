import type {Channel} from "./m3u";

export const UNKNOWN_META = "Non specificato";
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const genreAliases: Array<[RegExp,string]> = [
  [/\b(action|azione)\b/,"Azione"],[/\b(adventure|avventura)\b/,"Avventura"],
  [/\b(comedy|commedia)\b/,"Commedia"],[/\b(drama|drammatico)\b/,"Drammatico"],
  [/\b(crime|poliziesco|detective)\b/,"Crime"],[/\b(thriller|suspense)\b/,"Thriller"],
  [/\b(horror|orrore)\b/,"Horror"],[/\b(scifi|sci fi|science fiction|fantascienza)\b/,"Fantascienza"],
  [/\b(fantasy|fantastico)\b/,"Fantasy"],[/\b(romance|romantico)\b/,"Romantico"],
  [/\b(animation|animated|animazione|cartoon|anime)\b/,"Animazione"],
  [/\b(documentary|documentario)\b/,"Documentario"],[/\b(family|famiglia)\b/,"Famiglia"],
  [/\b(musical|musicale|musica)\b/,"Musicale"],[/\b(western)\b/,"Western"],
  [/\b(war|guerra)\b/,"Guerra"],[/\b(sport|sports)\b/,"Sport"],
  [/\b(biography|biographical|biografico)\b/,"Biografico"],[/\b(mystery|mistero)\b/,"Mistero"],
  [/\b(reality|reality show)\b/,"Reality"],[/\b(news|notizie|informazione)\b/,"News"],
  [/\b(kids|bambini|ragazzi)\b/,"Bambini"],[/\b(talk show|talk)\b/,"Talk show"]
];

const countryAliases: Array<[RegExp,string]> = [
  [/\b(italy|italia|italian|ita|it)\b/,"Italia"],
  [/\b(usa|us|united states|united states of america|stati uniti|america)\b/,"Stati Uniti"],
  [/\b(uk|gb|great britain|united kingdom|regno unito|inghilterra)\b/,"Regno Unito"],
  [/\b(france|francia|fra|fr)\b/,"Francia"],[/\b(spain|spagna|esp|es)\b/,"Spagna"],
  [/\b(germany|germania|deutschland|de)\b/,"Germania"],[/\b(japan|giappone|jp)\b/,"Giappone"],
  [/\b(south korea|korea|corea del sud|kr)\b/,"Corea del Sud"],[/\b(china|cina|cn)\b/,"Cina"],
  [/\b(india|in)\b/,"India"],[/\b(canada|ca)\b/,"Canada"],[/\b(australia|au)\b/,"Australia"],
  [/\b(brazil|brasile|br)\b/,"Brasile"],[/\b(mexico|messico|mx)\b/,"Messico"],
  [/\b(turkey|turchia|tr)\b/,"Turchia"],[/\b(russia|ru)\b/,"Russia"],
  [/\b(ireland|irlanda|ie)\b/,"Irlanda"],[/\b(sweden|svezia|se)\b/,"Svezia"],
  [/\b(norway|norvegia|no)\b/,"Norvegia"],[/\b(denmark|danimarca|dk)\b/,"Danimarca"],
  [/\b(netherlands|olanda|paesi bassi|nl)\b/,"Paesi Bassi"]
];

function pretty(value: string): string {
  return value.trim().replace(/[_-]+/g," ").replace(/\s+/g," ")
    .replace(/\b\w/g, ch => ch.toLocaleUpperCase("it"));
}

export function normalizeGenres(raw?: string): string[] {
  if (!raw?.trim()) return [];
  const parts = raw.split(/[,;|/]+/).map(part=>part.trim()).filter(Boolean);
  const result:string[]=[];
  for(const part of parts){
    const key=normalize(part);
    const alias=genreAliases.find(([pattern])=>pattern.test(key));
    const label=alias?.[1] || (part.length<=28 ? pretty(part) : "");
    if(label && !result.includes(label)) result.push(label);
  }
  return result.slice(0,4);
}

export function inferGenres(group?: string): string[] {
  const source=normalize(group||"");
  const result=genreAliases.filter(([pattern])=>pattern.test(source)).map(([,label])=>label);
  return [...new Set(result)].slice(0,4);
}

export function normalizeCountry(raw?: string, group?: string): string | undefined {
  for(const candidate of [raw||"",group||""]){
    const key=normalize(candidate);
    for(const [pattern,label] of countryAliases) if(pattern.test(key)) return label;
  }
  if(raw?.trim()) return pretty(raw.split(/[,;|]+/)[0]);
  return undefined;
}

export function channelGenres(channel: Pick<Channel,"genres"|"group">): string[] {
  const values=channel.genres?.length ? channel.genres : inferGenres(channel.group);
  return values.length ? values : [UNKNOWN_META];
}
export function channelCountry(channel: Pick<Channel,"country"|"group">): string {
  return channel.country || normalizeCountry(undefined,channel.group) || UNKNOWN_META;
}
