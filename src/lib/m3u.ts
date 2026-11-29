export type MediaType="tv"|"film"|"serie";
export type Channel={id:string;name:string;group:string;logo:string;url:string;tvgId:string;mediaType:MediaType;language:string;genres?:string[];country?:string;headers?:Record<string,string>;xtreamSeriesId?:string};
import {inferGenres,normalizeCountry,normalizeGenres} from "./catalog-meta";
function splitExtinf(s:string):[string,string]{let q="";for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c===q)q="";}else if(c==='\"'||c==="'")q=c;else if(c===",")return[s.slice(0,i),s.slice(i+1)];}return[s,""];}
function attrs(s:string):Record<string,string>{const out:Record<string,string>={};const re=/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/g;let m:RegExpExecArray|null;while((m=re.exec(s)))out[m[1].toLowerCase()]=(m[2]??m[3]??m[4]??"").trim();return out;}
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function classify(group:string,name:string,metaAttrs:Record<string,string>){
 const g=norm(group),n=norm(name);
 const language=norm([metaAttrs["tvg-language"],metaAttrs["language"],metaAttrs["audio-language"]].join(" "));
 const country=norm([metaAttrs["tvg-country"],metaAttrs["country"]].join(" "));
 const all=norm(group+" "+name+" "+language+" "+country);
 const isFilm=/\b(film|movies|movie|cinema|vod film)\b/.test(g)||/\b(film|movies|movie)\b/.test(n);
 const isSeries=/\b(serie|series|tv show|shows|stagioni)\b/.test(g)||/\b(stagione|season|episodio|episode|s\d{1,2}e\d{1,2})\b/.test(n);
 const mediaType:MediaType=isFilm?"film":isSeries?"serie":"tv";
 const italian=/\b(ita|italia|italiano|italian|italy|it-it|italian audio|audio ita|ita audio|lingua italiana)\b/.test(all)||/\bit\b/.test(language);
 const foreignLanguage=/\b(eng|english|inglese|en-us|en-gb|fra|fre|french|francese|deu|ger|german|tedesco|esp|spa|spanish|spagnolo|por|portuguese|portoghese|ara|arabic|arabo|rus|russian|russo|tur|turkish|turco|pol|polish|polacco|dut|dutch|olandese|jpn|japanese|giapponese|kor|korean|cinese|chi|chinese)\b/.test(language);
 const foreignCountry=/\b(usa|united states|stati uniti|uk|united kingdom|great britain|regno unito|france|francia|germany|germania|deutschland|spain|spagna|japan|giappone|china|cina|india|canada|australia|brazil|brasile|mexico|messico|turkey|turchia|russia|ireland|irlanda|sweden|svezia|norway|norvegia|denmark|danimarca|netherlands|olanda|paesi bassi)\b/.test(country+" "+g);
 const foreignCode=/\b(US|USA|UK|GB|FR|DE|ES|JP|CN|IN|CA|AU|BR|MX|TR|RU|IE|SE|NO|DK|NL)\b/.test([metaAttrs["tvg-country"],metaAttrs["country"]].join(" ").toUpperCase());
 const foreign=!italian&&(foreignLanguage||foreignCountry||foreignCode);
 return{mediaType,italian,foreign};
}
function canonicalHeaderName(name:string):string|null{
 const clean=name.trim();
 if(!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(clean))return null;
 const lower=clean.toLowerCase();
 if(["host","content-length","connection","transfer-encoding"].includes(lower))return null;
 if(lower==="user-agent"||lower==="http-user-agent")return "User-Agent";
 if(["referer","referrer","http-referrer","http-referer"].includes(lower))return "Referer";
 if(lower==="origin"||lower==="http-origin")return "Origin";
 if(lower==="cookie"||lower==="http-cookie")return "Cookie";
 return clean.split("-").map(part=>part?part[0].toUpperCase()+part.slice(1).toLowerCase():part).join("-");
}
function addHeader(target:Record<string,string>,name:string,value:unknown):boolean{
 if(typeof value!=="string")return false;
 const key=canonicalHeaderName(name),clean=value.trim();
 if(!key||!clean||clean.length>4096||/[\r\n]/.test(clean))return false;
 target[key]=clean;
 return true;
}
function addEncodedHeaders(target:Record<string,string>,encoded:string):boolean{
 const values=new URLSearchParams(encoded);let parsed=false;
 values.forEach((value,key)=>{if(addHeader(target,key,value))parsed=true;});
 return parsed;
}
function splitStreamLine(line:string,existing:Record<string,string>){
 const separator=line.indexOf("|");
 if(separator<=0||separator===line.length-1)return{url:line,headers:existing};
 const parsed={...existing};
 return addEncodedHeaders(parsed,line.slice(separator+1))
   ?{url:line.slice(0,separator).trim(),headers:parsed}
   :{url:line,headers:existing};
}
export function parseM3U(input:string){
 const lines=input.replace(/^\uFEFF/,"").split(/\r\n|\r|\n/),channels:Channel[]=[],seen=new Set<string>();
 let pending:{name:string;group:string;logo:string;tvgId:string;attrs:Record<string,string>;headers:Record<string,string>}|null=null,group="",duplicates=0,skipped=0,excludedLanguage=0;
 for(const raw of lines){const line=raw.trim();if(!line)continue;
  if(/^#EXTINF/i.test(line)){const[a,n]=splitExtinf(line.replace(/^#EXTINF\s*:?/i,"")),p=attrs(a),headers:Record<string,string>={};for(const key of ["user-agent","http-user-agent","referer","referrer","http-referrer","http-referer","origin","http-origin","cookie","http-cookie"])if(p[key])addHeader(headers,key,p[key]);pending={name:n.trim()||p["tvg-name"]||"",group:p["group-title"]||"",logo:p["tvg-logo"]||"",tvgId:p["tvg-id"]||"",attrs:p,headers};continue;}
  if(/^#EXTGRP:/i.test(line)){group=line.slice(8).trim();continue;}
  if(/^#EXTVLCOPT:/i.test(line)){if(pending){const option=line.slice(line.indexOf(":")+1),eq=option.indexOf("=");if(eq>0)addHeader(pending.headers,option.slice(0,eq),option.slice(eq+1));}continue;}
  if(/^#EXTHTTP:/i.test(line)){if(pending){try{const parsed=JSON.parse(line.slice(line.indexOf(":")+1));const source=parsed&&typeof parsed==="object"&&parsed.headers&&typeof parsed.headers==="object"?parsed.headers:parsed;if(source&&typeof source==="object")for(const [key,value] of Object.entries(source))addHeader(pending.headers,key,value);}catch{/* Ignore malformed optional header metadata. */}}continue;}
  if(/^#KODIPROP:/i.test(line)){if(pending){const option=line.slice(line.indexOf(":")+1),eq=option.indexOf("=");if(eq>0&&option.slice(0,eq).toLowerCase().endsWith("stream_headers"))addEncodedHeaders(pending.headers,option.slice(eq+1));}continue;}
  if(line.startsWith("#"))continue;
  const parsedLine=splitStreamLine(line,pending?.headers||{}),streamUrl=parsedLine.url;
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(streamUrl)){skipped++;pending=null;continue;}
  if(seen.has(streamUrl)){duplicates++;pending=null;group="";continue;}seen.add(streamUrl);
  const name=pending?.name||streamUrl.split("/").pop()||"Canale",g=pending?.group||group||"Senza categoria",c=classify(g,name,pending?.attrs||{});
  if(c.mediaType==="tv" && c.foreign){excludedLanguage++;pending=null;group="";continue;}
  const headers=parsedLine.headers;
  channels.push({id:String(channels.length)+"-"+streamUrl,name,group:g,logo:/^https?:\/\//i.test(pending?.logo||"")?pending!.logo:"",url:streamUrl,tvgId:pending?.tvgId||"",mediaType:c.mediaType,language:c.italian?"Italiano":c.foreign?"Straniero":"Non specificato",genres:normalizeGenres(pending?.attrs["tvg-genre"]||pending?.attrs["genre"]).length?normalizeGenres(pending?.attrs["tvg-genre"]||pending?.attrs["genre"]):inferGenres(g),country:normalizeCountry(pending?.attrs["tvg-country"]||pending?.attrs["country"],g),...(Object.keys(headers).length?{headers}:{})});pending=null;group="";
 }
 return{channels,duplicates,skipped,excludedLanguage};
}
