export type Programme={channel:string;start:number;stop:number;title:string;description:string};
export function parseXMLTV(xml:string,now=Date.now()):Map<string,Programme[]>{
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 if(doc.querySelector("parsererror"))throw new Error("XMLTV non valido");
 const result=new Map<string,Programme[]>();
 const nodes=Array.from(doc.getElementsByTagName("programme"));
 for(const node of nodes){
  const channel=node.getAttribute("channel")||"",start=parseXmltvDate(node.getAttribute("start")||""),stop=parseXmltvDate(node.getAttribute("stop")||"");
  if(!channel||!start||!stop||stop<=now)continue;
  const title=node.getElementsByTagName("title")[0]?.textContent?.trim()||"Programma";
  const description=node.getElementsByTagName("desc")[0]?.textContent?.trim()||"";
  const list=result.get(channel)||[];
  if(list.length<8)list.push({channel,start,stop,title,description});
  result.set(channel,list);
 }
 for(const list of result.values())list.sort((a,b)=>a.start-b.start);
 return result;
}
function parseXmltvDate(value:string):number{
 const m=value.match(/^(\\d{4})(\\d{2})(\\d{2})(\\d{2})(\\d{2})(\\d{2})?\\s*([+-]\\d{4})?/);
 if(!m)return 0;
 const base=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));
 if(!m[7])return base;
 const sign=m[7][0]==="-"?-1:1,offset=(+m[7].slice(1,3)*60 + +m[7].slice(3,5))*60000;
 return base-sign*offset;
}