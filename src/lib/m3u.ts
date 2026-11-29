export type MediaType="tv"|"film"|"serie";
export type Channel={id:string;name:string;group:string;logo:string;url:string;tvgId:string;mediaType:MediaType;language:string;xtreamSeriesId?:string};
function splitExtinf(s:string):[string,string]{let q="";for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c===q)q="";}else if(c==='"'||c==="'")q=c;else if(c===",")return[s.slice(0,i),s.slice(i+1)];}return[s,""];}
function attrs(s:string):Record<string,string>{const out:Record<string,string>={};const re=/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]+))/g;let m:RegExpExecArray|null;while((m=re.exec(s)))out[m[1].toLowerCase()]=(m[2]??m[3]??m[4]??"").trim();return out;}
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function classify(group:string,name:string,metaAttrs:Record<string,string>){
 const g=norm(group),n=norm(name),meta=norm([metaAttrs["tvg-language"],metaAttrs["language"],metaAttrs["audio-language"],metaAttrs["tvg-country"],metaAttrs["country"]].join(" "));
 const isFilm=/\b(film|movies|movie|cinema|vod film)\b/.test(g)||/\b(film|movies|movie)\b/.test(n);
 const isSeries=/\b(serie|series|tv show|shows|stagioni)\b/.test(g)||/\b(stagione|season|episodio|episode|s\d{1,2}e\d{1,2})\b/.test(n);
 const mediaType:MediaType=isFilm?"film":isSeries?"serie":"tv";
 const italian=/\b(ita|italia|italiano|italian|italy|it-it|italian audio|audio ita|ita audio|lingua italiana)\b/.test(norm(group+" "+name+" "+meta))||/\bit\b/.test(meta);
 return{mediaType,italian};
}
export function parseM3U(input:string){
 const lines=input.replace(/^\uFEFF/,"").split(/\r\n|\r|\n/),channels:Channel[]=[],seen=new Set<string>();
 let pending:{name:string;group:string;logo:string;tvgId:string;attrs:Record<string,string>}|null=null,group="",duplicates=0,skipped=0,excludedLanguage=0;
 for(const raw of lines){const line=raw.trim();if(!line)continue;
  if(/^#EXTINF/i.test(line)){const[a,n]=splitExtinf(line.replace(/^#EXTINF\s*:?/i,"")),p=attrs(a);pending={name:n.trim()||p["tvg-name"]||"",group:p["group-title"]||"",logo:p["tvg-logo"]||"",tvgId:p["tvg-id"]||"",attrs:p};continue;}
  if(/^#EXTGRP:/i.test(line)){group=line.slice(8).trim();continue;}if(line.startsWith("#"))continue;
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(line)){skipped++;pending=null;continue;}
  if(seen.has(line)){duplicates++;pending=null;group="";continue;}seen.add(line);
  const name=pending?.name||line.split("/").pop()||"Canale",g=pending?.group||group||"Senza categoria",c=classify(g,name,pending?.attrs||{});
  if(!c.italian){excludedLanguage++;pending=null;group="";continue;}
  channels.push({id:String(channels.length)+"-"+line,name,group:g,logo:/^https?:\/\//i.test(pending?.logo||"")?pending!.logo:"",url:line,tvgId:pending?.tvgId||"",mediaType:c.mediaType,language:"Italiano"});pending=null;group="";
 }
 return{channels,duplicates,skipped,excludedLanguage};
}