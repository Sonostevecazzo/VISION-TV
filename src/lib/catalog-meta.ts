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
  [/\b(italy|italia)\b/,"Italia"],
  [/\b(usa|united states|united states of america|stati uniti)\b/,"Stati Uniti"],
  [/\b(uk|great britain|united kingdom|regno unito|inghilterra)\b/,"Regno Unito"],
  [/\b(france|francia)\b/,"Francia"],[/\b(spain|spagna)\b/,"Spagna"],
  [/\b(germany|germania|deutschland)\b/,"Germania"],[/\b(japan|giappone)\b/,"Giappone"],
  [/\b(south korea|korea|corea del sud)\b/,"Corea del Sud"],[/\b(china|cina)\b/,"Cina"],
  [/\bindia\b/,"India"],[/\bcanada\b/,"Canada"],[/\baustralia\b/,"Australia"],
  [/\b(brazil|brasile)\b/,"Brasile"],[/\b(mexico|messico)\b/,"Messico"],
  [/\b(turkey|turchia)\b/,"Turchia"],[/\brussia\b/,"Russia"],
  [/\b(ireland|irlanda)\b/,"Irlanda"],[/\b(sweden|svezia)\b/,"Svezia"],
  [/\b(norway|norvegia)\b/,"Norvegia"],[/\b(denmark|danimarca)\b/,"Danimarca"],
  [/\b(netherlands|olanda|paesi bassi)\b/,"Paesi Bassi"]
];
const countryCodes:Record<string,string>={IT:"Italia",US:"Stati Uniti",USA:"Stati Uniti",GB:"Regno Unito",UK:"Regno Unito",FR:"Francia",ES:"Spagna",DE:"Germania",JP:"Giappone",KR:"Corea del Sud",CN:"Cina",IN:"India",CA:"Canada",AU:"Australia",BR:"Brasile",MX:"Messico",TR:"Turchia",RU:"Russia",IE:"Irlanda",SE:"Svezia",NO:"Norvegia",DK:"Danimarca",NL:"Paesi Bassi"};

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
  if(raw?.trim()){
    const rawParts=raw.split(/[,;|/]+/).map(part=>part.trim());
    for(const part of rawParts){const code=part.replace(/[\\[\\](){}]/g,"").toUpperCase();if(countryCodes[code])return countryCodes[code];}
    const key=normalize(raw);
    for(const [pattern,label] of countryAliases) if(pattern.test(key)) return label;
    return pretty(rawParts[0]||raw);
  }
  const key=normalize(group||"");
  for(const [pattern,label] of countryAliases) if(pattern.test(key)) return label;
  const upper=(group||"").toUpperCase();
  for(const [code,label] of Object.entries(countryCodes)){
    if(new RegExp("(^|[\\s\\[({._-])"+code+"($|[\\s\\])}._-])").test(upper)) return label;
  }
  return undefined;
}

export function channelGenres(channel: Pick<Channel,"genres"|"group">): string[] {
  const values=channel.genres?.length ? channel.genres : inferGenres(channel.group);
  return values.length ? values : [UNKNOWN_META];
}
export function channelCountry(channel: Pick<Channel,"country"|"group">): string {
  return channel.country || normalizeCountry(undefined,channel.group) || UNKNOWN_META;
}
