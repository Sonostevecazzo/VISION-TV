import type {Channel} from "./m3u";
type ParseResult={channels:Channel[];duplicates:number;skipped:number;excludedLanguage:number};
export function parseM3UAsync(input:string):Promise<ParseResult>{
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL("./m3u.worker.ts",import.meta.url),{type:"module"});
  worker.onmessage=(event:MessageEvent<{ok:boolean;result?:ParseResult;error?:string}>)=>{worker.terminate();if(event.data.ok&&event.data.result)resolve(event.data.result);else reject(new Error(event.data.error||"Parser non disponibile"));};
  worker.onerror=()=>{worker.terminate();reject(new Error("Worker parser non disponibile"));};
  worker.postMessage(input);
 });
}