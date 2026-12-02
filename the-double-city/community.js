(() => {
 const local = !document.documentElement.hasAttribute("data-static-release") && !/(^|\.)github\.io$/i.test(location.hostname);
 const project="https://ssjfdovixobluypngvyc.supabase.co";
 const publicKey="sb_publishable_WVWpVPLakqyGt8Tj-jk1Dg_Tai7-k6f";
 async function rpc(name,body={}) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try {
   const response=await fetch(project+"/rest/v1/rpc/"+name,{method:"POST",headers:{"Content-Type":"application/json","apikey":publicKey},body:JSON.stringify(body),signal:controller.signal});
   if(!response.ok)throw Error("Data service unavailable");
   return await response.json();
  }finally{clearTimeout(timer);}
 }
 const q = selector => document.querySelector(selector);
 const labels={purpose:"走这段路的原因",cues:"辨向线索（最多选两项）",direction:"方向明确度",memory:"街景记忆清晰度",pace:"当时的走法"};
 let next=null,loadingNotes=false;
 async function request(route,body) {
  if(!local) {
   if(route==="stats")return rpc("dc_survey_stats");
   if(route.startsWith("notes")&&!body) {
    const before=new URLSearchParams(route.split("?")[1]||"").get("before");
    return rpc("dc_public_notes",before?{before_seq:before}:{});
   }
   if(route==="notes")return rpc("dc_publish_note",{id:body.id,secret:body.secret,title:body.title,body:body.body,consent:body.public});
   if(route==="withdraw")return rpc("dc_withdraw_note",body);
   throw Error("Unknown operation");
  }
  const controller=new AbortController();
  const stop=setTimeout(()=>controller.abort(),10000);
  try {
   const res=await fetch("api/community/"+route,{method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:"no-store"});
   if(!res.ok)throw Error("Collection unavailable");
   return await res.json();
  }finally{clearTimeout(stop);}
 }
 const elem=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!==undefined)el.textContent=text;
  if(cls)el.className=cls;
  return el;
 };
 async function refreshSurvey() {
  if(!q("#survey-charts"))return;
  const info=q("#survey-total");
  try {
   const data=await request("stats");
   info.textContent="已交回 "+data.total+" 份问卷。"+(data.total===0?"有人提交后，这里会出现实际比例。":"");
   const chart=q("#survey-charts");chart.replaceChildren();
   for(const question of data.questions){
    const box=elem("article",undefined,"result-question");
    box.append(elem("h3",labels[question.key]),elem("p",question.answered+" 人作答 · "+question.skipped+" 份跳答"));
    for(const option of question.options) {
     const rate=question.answered?100*option.count/question.answered:0;
     const row=elem("div",undefined,"result-row");
     const bar=elem("div",undefined,"result-bar");bar.setAttribute("aria-hidden","true");
     bar.style.setProperty("--rate",rate+"%");
     row.append(elem("span",option.label),elem("span",option.count+" 人 · "+(question.answered?rate.toFixed(1)+"%":"—")),bar);
     box.append(row);
    }
    chart.append(box);
   }
  }catch{info.textContent=local?"暂时无法读取选择比例，请稍后刷新。":"公开统计待接通在线回收服务。本页仍可暂存和下载自己的回答。";}
 }
 async function refreshNotes(more=false){
  if(!q("#public-notes")||loadingNotes)return;
  loadingNotes=true;const status=q("#public-status"),load=q("#more-public");
  try{
   const data=await request("notes"+(more&&next?"?before="+next:""));
   const board=q("#public-notes");if(!more)board.replaceChildren();
   for(const item of data.items){
    const record=elem("article",undefined,"public-record");
    record.append(elem("small","公开笔记"),elem("h3",item.title),elem("p",item.body));
    const time=elem("time",new Date(item.created_at).toLocaleDateString("zh-CN"));
    time.dateTime=item.created_at;record.append(time);board.append(record);
   }
   next=data.next;load.hidden=!next;
   status.textContent=board.children.length?"这些笔记由填写者自愿公开。":"还没有公开笔记。可以在上方勾选公开，留下第一则观察。";
  }catch{status.textContent=local?"暂时无法读取公开笔记，请稍后刷新。":"公开留言墙待接通在线服务。个人笔记仍可保存在当前浏览器。";}
  finally{loadingNotes=false;}
 }
 function ticket(){
  let value;
  try{value=JSON.parse(sessionStorage.getItem("doubleCityPublicTicket"));}catch{}
  if(!value) {
   value={id:crypto.randomUUID(),secret:[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,"0")).join("")};
   sessionStorage.setItem("doubleCityPublicTicket",JSON.stringify(value));
  }
  return value;
 }
 window.CityCommunity={
  refreshSurvey,refreshNotes,
  async surveyRequest(options){
   if(options.method==="GET") {await rpc("dc_survey_stats");return {response:{ok:true},data:{accepting:true}};}
   const input=JSON.parse(options.body);
   try {const data=await rpc("dc_submit_survey",input);return {response:{ok:true,status:200},data};}
   catch {throw Error("Submission not confirmed");}
  },
  async publishNote(title,body){
   const credentials=ticket();
   const data=await request("notes",{...credentials,title,body,public:true});
   if(!data.ok)throw Error("Unconfirmed");
   return {publicId:credentials.id,publicSecret:credentials.secret};
  },
  async withdrawNote(note){
   const data=await request("withdraw",{id:note.publicId,secret:note.publicSecret});
   if(!data.ok)throw Error("Unconfirmed");
  },
  clearTicket(){try{sessionStorage.removeItem("doubleCityPublicTicket");}catch{}}
 };
 q("#refresh-survey")?.addEventListener("click",refreshSurvey);
 q("#refresh-public")?.addEventListener("click",()=>refreshNotes());
 q("#more-public")?.addEventListener("click",()=>refreshNotes(true));
 refreshSurvey();refreshNotes();
})();

