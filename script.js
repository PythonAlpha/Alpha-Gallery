/* ALPHA GALLERY — unified local-first media gallery.
   Segmented playback supports compatible fragmented MP4 (fMP4) via MSE.
   Arbitrary standalone MP4 files cannot be concatenated in-browser as raw bytes. */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const state = {items:[],view:"photos",mode:"all",type:"all",query:"",viewer:[],viewerIndex:0};
  const toast = msg => {const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2800);};
  const escapeHTML = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const isYouTube = u => /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/i.test(u);
  const youtubeId = u => {try{const x=new URL(u);return x.hostname.includes("youtu.be")?x.pathname.slice(1):x.searchParams.get("v")||x.pathname.split("/").pop()}catch{return ""}};
  const thumbFor = item => item.thumbnail || (item.blob && item.type==="photo" ? URL.createObjectURL(item.blob) : "");
  const effective = item => item.manualDate || item.effectiveDate || new Date(item.createdAt||Date.now()).toISOString();
  const formatDuration = n => {if(!Number.isFinite(n)||n<=0)return "";return `${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,"0")}`;};

  async function refresh(){state.items=await AlphaData.all();render();}
  function filtered(){
    const q=state.query.toLowerCase(),from=$("dateFrom").value,to=$("dateTo").value;
    return state.items.filter(i=>{
      if(state.view==="favorites"&&!i.favorite)return false;
      if(state.view==="recent"&&Date.now()-(i.createdAt||0)>30*864e5)return false;
      if(state.view==="archive"&&!i.archived)return false;
      if(state.view==="trash"&&!i.trashed)return false;
      if(["photos","albums"].includes(state.view)&&i.trashed)return false;
      if(state.view!=="trash"&&i.trashed)return false;
      if(state.type!=="all"&&i.type!==state.type)return false;
      const d=effective(i).slice(0,10);
      if(from&&d<from)return false;if(to&&d>to)return false;
      if(q&&!`${i.title||""} ${i.filename||""} ${i.description||""} ${(i.tags||[]).join(" ")} ${i.type}`.toLowerCase().includes(q))return false;
      return true;
    }).sort((a,b)=>effective(b).localeCompare(effective(a)));
  }
  function render(){
    const items=filtered(),gallery=$("gallery");gallery.innerHTML="";
    $("pageTitle").textContent=({photos:"Photos",albums:"Albums",favorites:"Favorites",recent:"Recently added",archive:"Archive",trash:"Trash"})[state.view];
    $("itemCount").textContent=`${items.length.toLocaleString()} ${items.length===1?"memory":"memories"}`;
    $("emptyState").classList.toggle("hidden",items.length!==0);
    gallery.classList.toggle("hidden",items.length===0);
    if(state.view==="albums"){renderAlbums();return;}
    const groups=new Map();
    for(const item of items){const key=AlphaData.dateLabel(effective(item),state.mode);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    for(const [label,group] of groups){
      const section=document.createElement("section");section.className="date-group";
      const h=document.createElement("h2");h.className="date-heading";h.textContent=label;section.append(h);
      const grid=document.createElement("div");grid.className="media-grid";
      group.forEach(item=>grid.append(createTile(item)));
      section.append(grid);gallery.append(section);
    }
  }
  function createTile(item){
    const tile=document.createElement("button");tile.className="media-tile";tile.type="button";tile.setAttribute("aria-label",item.title||item.filename||item.type);
    let visual="";
    if(item.thumbnail||item.blob&&item.type==="photo"){
      const src=thumbFor(item);visual=`<img loading="lazy" decoding="async" src="${escapeHTML(src)}" alt="">`;
    } else if(item.type==="youtube"){
      const id=youtubeId(item.url);const src=item.thumbnail||`https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
      visual=`<img loading="lazy" decoding="async" src="${escapeHTML(src)}" alt="">`;
    } else {
      const icon={video:"▶",segmented:"▶",audio:"♫",document:"▤",file:"◇",youtube:"▶"}[item.type]||"✦";
      visual=`<div class="tile-placeholder">${icon}</div>`;
    }
    const badge=item.duration?`<span class="tile-duration">${formatDuration(item.duration)}</span>`:`<span class="tile-type">${({video:"▶",segmented:"▶",audio:"♫",document:"▤",youtube:"▶"}[item.type]||"")}</span>`;
    tile.innerHTML=`${visual}<span class="tile-check"></span>${badge}`;
    tile.addEventListener("click",()=>openViewer(item));return tile;
  }
  async function renderAlbums(){
    const albums=await AlphaData.albums();gallery.innerHTML="";
    const wrap=document.createElement("div");wrap.className="album-wrap";
    wrap.innerHTML=`<button class="primary-btn" id="newAlbumBtn">＋ Create album</button><div id="albumCards"></div>`;
    gallery.append(wrap);$("newAlbumBtn").onclick=()=>{$("albumsDialog").showModal();loadAlbums();};
    const cards=wrap.querySelector("#albumCards");
    albums.forEach(a=>{const row=document.createElement("div");row.className="album-row";row.textContent=`▤  ${a.name} · ${(a.itemIds||[]).length} items`;cards.append(row);});
    if(!albums.length)cards.innerHTML='<p class="muted">Create an album, then add items from a media viewer.</p>';
  }
  async function loadAlbums(){
    const albums=await AlphaData.albums();$("albumsList").innerHTML=albums.map(a=>`<div class="album-row">${escapeHTML(a.name)} <small>${(a.itemIds||[]).length} items</small></div>`).join("")||'<p class="muted">No albums yet.</p>';
  }
  function openViewer(item){
    state.viewer=filtered();state.viewerIndex=state.viewer.findIndex(x=>x.id===item.id);showViewer();
    $("viewerDialog").showModal();
  }
  function showViewer(){
    const item=state.viewer[state.viewerIndex];if(!item)return;
    const body=$("viewerBody");body.innerHTML="";
    const title=escapeHTML(item.title||item.filename||item.type);
    if(item.type==="photo"){
      const img=document.createElement("img");img.src=item.url||URL.createObjectURL(item.blob);img.alt=title;
      img.style.cursor="zoom-in";let zoom=false;img.onclick=()=>{zoom=!zoom;img.style.transform=zoom?"scale(1.8)":"scale(1)";img.style.cursor=zoom?"zoom-out":"zoom-in";};body.append(img);
    }else if(item.type==="video"||item.type==="segmented"){
      if(item.type==="segmented"){mountSegmentedPlayer(item,body);}
      else {const v=document.createElement("video");v.controls=true;v.playsInline=true;v.preload="metadata";v.src=item.url||URL.createObjectURL(item.blob);body.append(v);}
    }else if(item.type==="youtube"){
      const iframe=document.createElement("iframe");iframe.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";iframe.allowFullscreen=true;iframe.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId(item.url))}`;body.append(iframe);
    }else if(item.type==="audio"){
      const a=document.createElement("audio");a.controls=true;a.preload="metadata";a.src=item.url||URL.createObjectURL(item.blob);body.append(a);
    }else{
      const box=document.createElement("div");box.innerHTML=`<div style="text-align:center"><div style="font-size:55px">▤</div><p>${title}</p><a class="primary-btn" href="${escapeHTML(item.url||URL.createObjectURL(item.blob))}" download="${escapeHTML(item.filename||item.title||"download")}">Open / download file</a></div>`;body.append(box);
    }
    $("viewerMeta").innerHTML=`${title}　·　${new Date(effective(item)).toLocaleString()}　<button class="text-btn" id="favoriteToggle">${item.favorite?"♥ Remove favorite":"♡ Add favorite"}</button>　<button class="text-btn" id="editDate">Edit date</button>　<button class="text-btn" id="archiveToggle">${item.archived?"Unarchive":"Archive"}</button>　<button class="text-btn" id="deleteItem">${item.trashed?"Delete permanently":"Move to trash"}</button>　<button class="text-btn" id="addToAlbum">＋ Album</button>`;
    $("favoriteToggle").onclick=async()=>{item.favorite=!item.favorite;await AlphaData.save(item);await refresh();showViewer();};
    $("archiveToggle").onclick=async()=>{item.archived=!item.archived;await AlphaData.save(item);await refresh();showViewer();};
    $("deleteItem").onclick=async()=>{if(item.trashed){if(confirm("Delete this record permanently?")){await AlphaData.remove(item.id);$("viewerDialog").close();await refresh();}}else{item.trashed=true;await AlphaData.save(item);await refresh();$("viewerDialog").close();}};
    $("editDate").onclick=()=>openForm("date",item);
    $("addToAlbum").onclick=async()=>{const albums=await AlphaData.albums();if(!albums.length){toast("Create an album first.");return;}const choice=prompt("Enter album name:\n"+albums.map(a=>a.name).join("\n"));const a=albums.find(x=>x.name===choice);if(!a){toast("Album not found.");return;}a.itemIds=[...new Set([...(a.itemIds||[]),item.id])];await AlphaData.saveAlbum(a);toast("Added to album.");};
  }
  function mountSegmentedPlayer(item,host){
    const video=document.createElement("video");video.controls=true;video.playsInline=true;video.preload="auto";video.style.maxWidth="100%";video.style.maxHeight="100%";host.append(video);
    const segs=item.segments||[];
    if(!("MediaSource" in window)){host.insertAdjacentHTML("beforeend",'<p class="muted">This browser does not support Media Source Extensions.</p>');return;}
    const mime=item.mimeType||"video/mp4; codecs=\\"avc1.42E01E, mp4a.40.2\\"";
    if(!MediaSource.isTypeSupported(mime)){host.insertAdjacentHTML("beforeend",'<p class="muted">Unsupported MSE codec configuration. Check the video manifest.</p>');return;}
    const ms=new MediaSource();video.src=URL.createObjectURL(ms);
    ms.addEventListener("sourceopen",async()=>{
      let sb;try{sb=ms.addSourceBuffer(mime);}catch(e){toast("Could not initialize video buffer.");return;}
      let index=0,queue=Promise.resolve(),ended=false;
      const append=buf=>new Promise((resolve,reject)=>{
        const done=()=>{sb.removeEventListener("updateend",done);sb.removeEventListener("error",fail);resolve();};
        const fail=()=>{sb.removeEventListener("updateend",done);sb.removeEventListener("error",fail);reject(new Error("SourceBuffer append failed"));};
        sb.addEventListener("updateend",done,{once:true});sb.addEventListener("error",fail,{once:true});
        try{sb.appendBuffer(buf);}catch(e){fail();}
      });
      const fetchSegment=async(url)=>{const r=await fetch(url,{mode:"cors"});if(!r.ok)throw new Error(`Segment HTTP ${r.status}`);return r.arrayBuffer();};
      const pump=async()=>{
        while(index<segs.length){
          const current=index++;
          try{
            // Fetch one segment at a time to bound memory. Browsers can buffer ahead in SourceBuffer.
            const bytes=await fetchSegment(segs[current].url);
            await new Promise((resolve,reject)=>{
              const attempt=()=>{if(!sb.updating){append(bytes).then(resolve,reject);}else sb.addEventListener("updateend",attempt,{once:true});};
              attempt();
            });
          }catch(e){toast(`Segment ${current+1} failed: ${e.message}`);index=current;return;}
        }
        if(!ended&&ms.readyState==="open"&&!sb.updating){ended=true;try{ms.endOfStream();}catch{}}
      };
      pump();
      video.addEventListener("error",()=>toast("Video playback encountered an error."));
    },{once:true});
    if(!segs.length)toast("This segmented video has no segments yet.");
    if(!item.mimeType)toast("Using default AVC/AAC fMP4 profile; edit the manifest if your codec differs.");
  }
  function openForm(kind,item=null){
    const fields=$("formFields");fields.innerHTML="";
    $("formEyebrow").textContent=kind==="date"?"DATE CORRECTION":"NEW MEMORY";
    $("formTitle").textContent=kind==="date"?"Edit effective date":kind==="link"?"Add a media URL":kind==="segments"?"Add segmented video":"";
    if(kind==="date"){
      fields.innerHTML=`<div class="field"><label>Effective date and time</label><input name="date" type="datetime-local" required value="${new Date(effective(item)).toISOString().slice(0,16)}"></div><p class="muted">This manual date overrides detected metadata. Resetting is available by clearing it in a later edit.</p>`;
    }else if(kind==="link"){
      fields.innerHTML=`<div class="field"><label>Media URL</label><input name="url" type="url" placeholder="https://…" required></div><div class="field"><label>Title</label><input name="title" placeholder="Memory title"></div><div class="field"><label>Thumbnail URL (optional)</label><input name="thumbnail" type="url" placeholder="https://…"></div><div class="field"><label>Date (optional)</label><input name="date" type="datetime-local"></div>`;
    }else if(kind==="segments"){
      fields.innerHTML=`<div class="field"><label>Video title</label><input name="title" required placeholder="My long video"></div><div class="field"><label>Thumbnail URL</label><input name="thumbnail" type="url" placeholder="https://…"></div><div class="field"><label>Compatible MSE MIME type</label><input name="mimeType" value='video/mp4; codecs="avc1.42E01E, mp4a.40.2"'></div><div class="field"><label>Initialization segment URL (if separate)</label><input name="init" type="url" placeholder="Optional URL"></div><div class="field"><label>Ordered media segment URLs (one per line)</label><textarea name="segments" required placeholder="https://host/segment-001.m4s&#10;https://host/segment-002.m4s"></textarea></div><div class="field"><label>Date (optional)</label><input name="date" type="datetime-local"></div><p class="muted">Requires compatible fragmented MP4 media segments with matching codec/timestamps and CORS-enabled hosting. Separate ordinary MP4 files are not directly concatenable.</p>`;
    }
    $("itemForm").dataset.kind=kind;$("itemForm").dataset.itemId=item?.id||"";
    $("formDialog").showModal();
  }
  $("itemForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget,fd=new FormData(form),kind=form.dataset.kind,id=form.dataset.itemId;
    if(kind==="date"){const item=await AlphaData.get(id);item.manualDate=new Date(fd.get("date")).toISOString();item.dateSource="manual";await AlphaData.save(item);$("formDialog").close();await refresh();showViewer();return;}
    if(kind==="link"){
      const url=fd.get("url"),yt=isYouTube(url);let type=yt?"youtube":/\.(mp4|webm|mov)(?:$|\?)/i.test(url)?"video":/\.(mp3|wav|m4a|aac|ogg)(?:$|\?)/i.test(url)?"audio":/\.(jpe?g|png|webp|gif|avif)(?:$|\?)/i.test(url)?"photo":"document";
      const date=fd.get("date")?new Date(fd.get("date")).toISOString():new Date().toISOString();
      await AlphaData.save({id:AlphaData.uid(),type,title:fd.get("title")||url.split("/").pop(),filename:url.split("/").pop(),url,thumbnail:fd.get("thumbnail")||"",effectiveDate:date,dateSource:fd.get("date")?"manual":"import",createdAt:Date.now(),favorite:false,segments:[]});
    }else if(kind==="segments"){
      const segments=String(fd.get("segments")).split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(url=>({url}));
      if(!segments.length){toast("Add at least one segment URL.");return;}
      await AlphaData.save({id:AlphaData.uid(),type:"segmented",title:fd.get("title"),thumbnail:fd.get("thumbnail"),mimeType:fd.get("mimeType"),initUrl:fd.get("init"),segments,effectiveDate:fd.get("date")?new Date(fd.get("date")).toISOString():new Date().toISOString(),dateSource:fd.get("date")?"manual":"import",createdAt:Date.now(),favorite:false});
    }
    $("formDialog").close();$("addDialog").close();await refresh();toast("Added to your gallery.");
  });
  async function uploadFiles(files){
    for(const file of files){
      const type=AlphaData.typeFrom(file),date=AlphaData.dateFromName(file.name)||new Date(file.lastModified||Date.now()).toISOString();
      try{await AlphaData.save({id:AlphaData.uid(),type,title:file.name,filename:file.name,blob:file,size:file.size,mimeType:file.type,effectiveDate:date,dateSource:AlphaData.dateFromName(file.name)?"filename":"import",createdAt:Date.now(),favorite:false,archived:false,trashed:false,tags:[],description:""});}
      catch(e){toast(`Storage failed for ${file.name}. Check browser storage space.`);break;}
    }
    await refresh();toast("Import complete.");
  }
  function importDateText(text){
    // Syntax: $date ISO_DATE$ file1.jpg file2.mp4 $
    const blocks=[...text.matchAll(/\$date\s+([^$]+)\$([\s\S]*?)\$/gi)];let updated=0,errors=[];
    if(!blocks.length)errors.push("No valid $date blocks found.");
    for(const b of blocks){
      const dateText=b[1].trim(),names=b[2].trim().split(/\s+/).filter(Boolean),date=new Date(dateText);
      if(!names.length||Number.isNaN(+date)){errors.push(`Malformed block: ${b[0].slice(0,90)}`);continue;}
      for(const name of names){
        const match=state.items.filter(i=>i.filename===name||i.title===name);
        if(match.length!==1){errors.push(`${name}: ${match.length?"ambiguous":"not found"}`);continue;}
        match[0].manualDate=date.toISOString();match[0].dateSource="manual";AlphaData.save(match[0]);updated++;
      }
    }
    refresh();toast(`${updated} date(s) updated${errors.length?`; ${errors.length} issue(s) — see console`:""}`);if(errors.length)console.warn("Date import issues:",errors);
  }
  function bind(){
    $("addButton").onclick=()=>$("addDialog").showModal();$("emptyAdd").onclick=()=>$("addDialog").showModal();
    $("uploadFiles").onclick=()=>$("fileInput").click();
    $("fileInput").onchange=e=>uploadFiles([...e.target.files]);
    $("addLink").onclick=()=>{ $("addDialog").close();openForm("link"); };
    $("addSegments").onclick=()=>{$("addDialog").close();openForm("segments");};
    $("importDates").onclick=()=>{const input=document.createElement("input");input.type="file";input.accept=".txt,text/plain";input.onchange=async()=>{const f=input.files[0];if(f)importDateText(await f.text());};input.click();};
    $("filterToggle").onclick=()=>$("filterPanel").classList.toggle("hidden");
    $("searchInput").oninput=e=>{state.query=e.target.value;render();};
    $("timelineMode").onchange=e=>{state.mode=e.target.value;render();};
    $("typeFilter").onchange=e=>{state.type=e.target.value;render();};
    ["dateFrom","dateTo"].forEach(id=>$(id).onchange=render);
    $("clearFilters").onclick=()=>{$("dateFrom").value=$("dateTo").value="";$("typeFilter").value="all";state.type="all";render();};
    document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{state.view=b.dataset.view;document.querySelectorAll("[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view===state.view));render();});
    $("formClose").onclick=$("formCancel").onclick=()=>$("formDialog").close();
    $("viewerClose").onclick=()=>$("viewerDialog").close();
    $("viewerPrev").onclick=()=>{state.viewerIndex=(state.viewerIndex-1+state.viewer.length)%state.viewer.length;showViewer();};
    $("viewerNext").onclick=()=>{state.viewerIndex=(state.viewerIndex+1)%state.viewer.length;showViewer();};
    $("albumsClose").onclick=()=>$("albumsDialog").close();
    $("albumForm").onsubmit=async e=>{e.preventDefault();const name=$("albumName").value.trim();if(!name)return;await AlphaData.saveAlbum({id:AlphaData.uid(),name,itemIds:[],createdAt:Date.now()});$("albumName").value="";await loadAlbums();render();};
    $("viewerDialog").addEventListener("click",e=>{if(e.target===$("viewerDialog"))$("viewerDialog").close();});
    window.addEventListener("keydown",e=>{if(!$("viewerDialog").open)return;if(e.key==="ArrowLeft")$("viewerPrev").click();if(e.key==="ArrowRight")$("viewerNext").click();});
  }
  bind();refresh().catch(e=>{console.error(e);toast("Could not open local database. Use a modern browser with IndexedDB.");});
})();