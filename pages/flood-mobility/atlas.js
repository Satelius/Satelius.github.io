'use strict';
window.routeData=Object.create(null);
(() => {
  const $=id=>document.getElementById(id);
  const {median,ordered,quantile,esc,letter}=Figures;
  const {events,cells,bands}=study;
  cells.forEach((cell,i)=>cell.index=i);
  const requests=new Map();
  let en=false,state,ctx,cell,records=[],visible=[],chosen,frames=[],version=0,activePanel=0;
  let show=[true,true,true],names=true,small=false,sign='',search='',zoom;
  const t=(cn,english)=>en?english:cn;
  const count=n=>n.toLocaleString('en-US');
  const date=s=>s.slice(0,10)+' '+s.slice(11,16);
  const distance=i=>i?bands[i]:'≤5';
  const engineName=e=>e==='ors'?t('自建 ORS','Self-hosted ORS'):t('本地 OSM','Local OSM');
  const modeName=m=>[t('Ⅰ 自然命中','I  Natural crossing'),t('Ⅱ 指定原计划','II  Required crossing'),t('Ⅲ 入口后剩余段','III  Remaining trip')][m];
  const metrics=()=>[t('提前避让 − 基准','Early avoidance − baseline'),t('途中重规划 − 基准','Late rerouting − baseline'),t('途中重规划 − 提前避让','Late rerouting − early avoidance'),t('入口后绕行 − 原计划剩余段','Rerouted − planned remainder')];
  const sourceText=(source,c)=>source==='original'?t('原序列','Original sequence'):source==='near'?t('首轮近路段补抽','Initial near-road sample'):c.cohort==='natural'?t('本轮近路段补抽','Near-road top-up'):t('本轮指定路线续抽','Required-route top-up');
  const methods=['Turn at the original entry','Verified approach turn','Upstream diversion','Diversion at the origin','Emergency U-turn and retreat','Emergency U-turn on the same road','Emergency retreat on the approach','Retreat to the same junction on a one-way road','Upstream decision and retreat'];
  const modeNote=m=>[
    t('常规路线自由选路，沿受阻方向实际经过目标路段才入组。','Only unconstrained baseline routes crossing the affected segment in the relevant direction qualify.'),
    t('原计划必须按指定方向经过目标路段。避让解除这一约束，负差可能来自原计划本身的绕远。','The baseline must cross a specific directed segment. Avoidance removes this constraint, so a negative difference can reflect a circuitous original plan.'),
    t('与情况二使用同一批行程。两条路线扣除共同来路后比较，绝对差值与情况二的途中重规划减基准相同。','The trips are shared with II. Removing the common approach leaves the same absolute difference as late rerouting minus baseline in II.')
  ][m];
  const units=()=>state.metric?'km':'min';
  const denom=i=>i?1000:60;
  const clean=v=>Math.abs(v)<=1e-5?0:v;
  const format=(v,signed=true)=>{
    if(!v)return '0.00';
    const x=Math.abs(v);
    const s=signed?(v<0?'−':'+'):'';
    return s+(x<.005?x.toPrecision(2):x.toFixed(2));
  };
  const unitCost=(v,i)=>(v/denom(i)).toFixed(2);
  const diff=(trip,i)=>{
    const [a,b]=[[2,0],[4,0],[4,2],[8,6]][state.comparison];
    return clean(trip.cost[a+i]-trip.cost[b+i])/denom(i);
  };
  function readHash(){
    const q=new URLSearchParams(location.hash.slice(1));
    let preferred;
    try{preferred=localStorage.getItem('bingsheng-home-language');}catch{}
    en=(q.get('lang')||preferred||(location.protocol==='file:'?'zh':'en'))==='en';
    const engine=q.get('engine')==='ors'?'ors':'local';
    const mode=({'2':1,'3':2})[q.get('case')]||0;
    const measure=q.get('measure'),index=['early','late','timing'].indexOf(measure);
    const comparison=mode===2?3:index>=0?index:mode===0?2:1;
    const event=events.findIndex(e=>e.id===q.get('event'));
    const band=Number(q.get('band'))-5;
    return {engine,mode,metric:q.get('unit')==='km'?1:0,comparison,event,band,id:q.get('trip')||'',
      detail:event>=0&&Number.isInteger(band)&&band>=0&&band<5};
  }
  function link(change={}){
    const s={...state,...change};
    const q=new URLSearchParams({lang:en?'en':'zh',engine:s.engine,case:s.mode+1,
      measure:['early','late','timing','remaining'][s.comparison],unit:s.metric?'km':'min'});
    if(s.detail){
      q.set('event',events[s.event].id);q.set('band',s.band+5);
      if(s.id)q.set('trip',s.id);
    }
    return '#'+q;
  }
  function setHash(){
    try{history.replaceState(null,'',link());}catch{location.hash=link();}
  }
  const option=(v,l,current)=>`<option value="${v}"${v===current?' selected':''}>${esc(l)}</option>`;
  const button=(id,txt,cls='',title='')=>`<button type="button" id="${id}" class="${cls}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${txt}</button>`;
  const choices=(name,values,current,aria)=>`<div class="segments" role="group" aria-label="${aria}">${values.map(([k,l])=>`<button type="button" data-setting="${name}" data-value="${k}" aria-pressed="${k===current}">${l}</button>`).join('')}</div>`;
  const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>i?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function context(){
    const {engine,mode,metric,comparison}=state;
    const group=cells.filter(c=>c.engine===engine&&c.cohort===(mode?'forced':'natural'));
    const delta=v=>clean(v[2*(comparison===3?1:comparison)+metric])/denom(metric);
    return {engine:engineName(engine),mode:modeName(mode),label:metrics()[comparison],group,delta,metric,
      units:units(),format,unitCost,t,remaining:mode===2,
      href:c=>link({detail:true,event:c.event,band:c.band,id:''})};
  }
  function heading(){
    const s=state;
    $('brand').textContent=t('新加坡出行图集','Singapore mobility atlas');
    $('back').textContent=s.detail?t('← 统计总览','← Overview'):'← '+t('网页档案','Archive');
    $('back').href=s.detail?link({detail:false}):(location.protocol==='file:'?'../index.html':'../../#archive');
    if(!s.detail&&location.protocol==='file:')$('back').textContent='← '+t('配对账本','Pair audit');
    $('lang').textContent=t('English','中文');
    document.documentElement.lang=en?'en':'zh-CN';
    document.title=(s.detail?events[s.event].road+' · ':'')+t('新加坡洪水绕行图集','Flood detours in Singapore');
    if(!s.detail){
      const pooled=ctx.group.flatMap(c=>c.values.map(ctx.delta));
      $('intro').innerHTML=`<div class="hero"><div><h1>${t('新加坡洪水绕行图集','Flood detours in Singapore')}</h1><p>${t('以七次 PUB 积水通报为依据，模拟车辆在出发前获知封路和驶近入口才重规划的用时与里程。','How does a detour change when a driver learns of a closure near the flooded road instead of before departure? Seven PUB flood alerts define the study sites.')}</p><p class="stat">${t('<b>14,000</b> 条模拟行程，140 格各 100 条。当前 3,500 条的差值中位数为','<b>14,000</b> simulated trips in 140 groups of 100. Median for this selection (n = 3,500)')} <b>${format(median(pooled))} ${units()}</b></p></div>${Figures.locator(t)}</div>`;
      return;
    }
    const e=events[s.event];
    $('intro').innerHTML=`<div class="data-nav"><div><h1>${e.road}</h1><p>${spanOf(e)} · ${date(e.start)}–${e.end.slice(11,16)} SGT</p></div>
      <div class="formline"><select id="road" aria-label="${t('积水路段','Affected road')}">${events.map((r,i)=>option(i,letter(i)+'  '+r.road,s.event)).join('')}</select>
      <select id="band" aria-label="${t('距离档','Distance band')}">${bands.map((b,i)=>option(i,distance(i)+' km',s.band)).join('')}</select></div></div>`;
    $('road').onchange=()=>change({event:+$('road').value,id:''});
    $('band').onchange=()=>change({band:+$('band').value,id:''});
  }
  function spanOf(e){return e.span[1]?e.span.join(' – '):t('Parbury Avenue 路口两侧各约 50 m','Approx. 50 m either side of Parbury Avenue');}
  function settings(){
    const s=state;
    $('settings').innerHTML=`<div class="strip">${choices('engine',['local','ors'].map(e=>[e,engineName(e)]),s.engine,t('引擎','Routing engine'))}
     ${choices('mode',[0,1,2].map(m=>[m,modeName(m)]),s.mode,t('情况','Design'))}</div>
     <div class="measure"><select id="measure" aria-label="${t('相减口径','Comparison')}" ${s.mode===2?'disabled':''}>${metrics().map((label,i)=>s.mode===2?i===3?option(i,label,3):'':i<3?option(i,label,s.comparison):'').join('')}</select>
     ${choices('metric',[[0,t('用时','Time')],[1,t('里程','Distance')]],s.metric,t('指标','Metric'))}</div>`;
    $('measure').onchange=()=>change({comparison:+$('measure').value});
    $('settings').onclick=e=>{
      const b=e.target.closest('[data-setting]');if(!b||b.getAttribute('aria-pressed')==='true')return;
      const k=b.dataset.setting,v=b.dataset.value;
      if(k==='engine')change({engine:v,id:''});
      else if(k==='mode')change({mode:+v,comparison:v==='2'?3:v==='1'?1:2,id:state.mode&&+v?state.id:''});
      else change({metric:+v});
    };
  }
  function actions(){
    const figure=state.detail;
    const tools=button('focus',document.body.classList.contains('focus')?t('退出','Exit'):t('只看图','Figure only'))+button('svg','SVG','save',t('下载矢量图','Download vector figure'))+button('png','PNG','save',t('下载 3480 像素宽图片','Download at 3,480 px wide'))+button('share',t('复制链接','Copy link'));
    const zoomTools=button('minus','−','zoom',t('缩小地图','Zoom out'))+button('plus','+','zoom',t('放大地图','Zoom in'))+button('fit',t('复位','Reset'));
    const controls=figure?`<div class="chips">${ctx.namesRoute.map((name,i)=>ctx.remaining&&i===1?'':`<label style="--tone:${Figures.colors[i]}"><input type="checkbox" data-layer="${i}" ${show[i]?'checked':''} ${small?'disabled':''}>${name}</label>`).join('')}
    <label style="--tone:#486e75"><input type="checkbox" id="labels" ${names?'checked':''}>${t('路名','Street names')}</label>${button('layout',small?t('叠加与局部','Overlay & inset'):t('分面比较','Side by side'))}</div>`:
      `<b>${t('点选一个统计格，查看该组的 100 条路线','Select a cell to explore its 100 trips')}</b>`;
    $('actions').innerHTML=`<div class="actions">${controls}<div class="tools">${figure?zoomTools:''}${tools}</div></div>`;
    $('focus').onclick=toggleFocus;
    $('svg').onclick=()=>saveFigure('svg');
    $('png').onclick=()=>saveFigure('png');
    $('share').onclick=share;
    if(!figure)return;
    $('fit').onclick=()=>{resetZoom();drawMap();};
    $('plus').onclick=()=>magnify(1.4);
    $('minus').onclick=()=>magnify(1/1.4);
    $('labels').onchange=()=>{names=$('labels').checked;drawMap();};
    $('layout').onclick=()=>{small=!small;show=[true,true,true];resetZoom();paintCase();};
    for(const box of document.querySelectorAll('[data-layer]'))box.onchange=()=>{
      const k=+box.dataset.layer;
      show[k]=box.checked;
      if(!show.some((v,i)=>v&&(!ctx.remaining||i!==1))){show[k]=box.checked=true;return;}
      drawMap();
    };
  }
  function signText(){
    return state.metric?t('正值表示更远，负值表示更短，零表示相等。','Positive means longer, negative shorter, and zero equal distance.'):t('正值表示更慢，负值表示更快，零表示相等。','Positive means slower, negative faster, and zero equal time.');
  }

  function compactMatrix(){
    const rows=events.map((e,i)=>ctx.group.filter(c=>c.event===i).sort((a,b)=>a.band-b.band).map(c=>[c,median(c.values.map(ctx.delta))]));
    const scale=Math.max(.01,...rows.flat().map(([,v])=>Math.abs(v)));
    $('compact').innerHTML=`<p><b>${ctx.label} (${units()})</b><br>${t('每格为 100 条配对的中位数','Median of 100 pairs per cell')}</p>
      <table class="phone"><thead><tr><th>${t('路段','Road')}</th>${bands.map((_,i)=>`<th>${distance(i)}</th>`).join('')}</tr></thead><tbody>
      ${rows.map((row,i)=>`<tr><th>${letter(i)} · ${events[i].road.replace(/ (Road|Avenue)$/,'')}</th>${row.map(([c,v])=>{
        const [bg,fg]=Figures.color(v,scale);
        return `<td><a href="${esc(ctx.href(c))}" aria-label="${esc(events[i].road+' '+distance(c.band)+' km')}" style="background:${bg};color:${fg}">${esc(format(v))}</a></td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function compactMap(){
    const plate=view.querySelector('svg');
    if(!plate)return;
    const panel=(x,y,w,h,i)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" aria-label="${t('地图','Map')} ${i+1}"><use href="#paperBody"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" data-panel="${i}"/></svg>`;
    const order=ctx.remaining?[0,2]:[0,1,2];
    let html=`<div class="phonekey">${order.map(i=>`<span style="--c:${Figures.colors[i]};--dash:${small?'solid':['dotted','solid','dashed'][i]}">${ctx.namesRoute[i]}</span>`).join('')}<span style="--c:#b72751;--dash:solid">${t('封闭路段','Closure')}</span></div>`;
    if(small){
      const w=(1128-(order.length-1)*14)/order.length;
      order.forEach((i,j)=>{html+=panel(16+j*(w+14),119,w,441,j);});
    }else{
      html+=panel(16,119,705,455,0)+panel(741,119,403,256,1);
    }
    html+=`<p>${ctx.remaining?'':t('● 起点　','● Origin　')}${t('■ 终点　◆ 重规划点','■ Destination　◆ Decision point')}</p>`;
    html+=table([t('路线','Route'),'min','km'],order.map(i=>{
      const offset=ctx.remaining?(i?8:6):i*2;
      return [ctx.namesRoute[i],unitCost(chosen.cost[offset],0),unitCost(chosen.cost[offset+1],1)];
    }).concat([[ctx.label,...ctx.diffs.map(v=>esc(format(v)))]]));
    html+=`<p class="mini">© OpenStreetMap contributors · URA MP2025 · PUB</p>`;
    $('compact').innerHTML=html;
  }
  function findings(){
    $('summary').hidden=state.detail;
    if(state.detail)return;
    const m=state.metric;
    const rows=[];
    for(const engine of ['local','ors']){
      for(const cohort of ['natural','forced']){
        const data=cells.filter(c=>c.engine===engine&&c.cohort===cohort).flatMap(c=>c.values);
        const values=[0,1,2].map(i=>esc(format(median(data.map(r=>clean(r[2*i+m])/denom(m))))));
        rows.push([engineName(engine)+' · '+(cohort==='natural'?'Ⅰ':'Ⅱ'),...values]);
      }
    }
    const examples=[
      [0,'jurong-town-hall-x-natural-5-000658',t('两种获知时机相差 9.79 分钟','A 9.79 min difference between warning times')],
      [0,'jurong-town-hall-x-natural-8-004103',t('起点接近入口，两条绕行几乎重合','Two detours nearly coincide near the origin')],
      [2,'jurong-town-hall-x-forced-5-000411',t('绕行比指定计划少走 1.98 km','Rerouting saves 1.98 km against a required crossing')]
    ];
    $('summary').innerHTML=`<div class="columns"><div><h2>${t('两引擎的差值中位数','Medians by engine')} (${units()})</h2>
      ${table([t('引擎与情况','Engine & design'),t('提前 − 基准','Early − base'),t('途中 − 基准','Late − base'),t('途中 − 提前','Late − early')],rows)}
      <p class="sub">${t('每行 3,500 条。情况三与情况二的「途中 − 基准」绝对增量相同。两个引擎的样本分别筛选。','Each row has 3,500 trips. III has the same signed differences as late minus baseline in II. Each engine selects its own sample.')}</p></div>
      <div><h2>${t('三个案例','Three cases')}</h2><p>${t('Jurong Town Hall Road，自建 ORS。下列案例用于说明不同现象。','Illustrative routes on Jurong Town Hall Road using self-hosted ORS.')}</p>
      <ul>${examples.map(([mode,id,name])=>`<li><a href="${esc(link({engine:'ors',mode,comparison:mode?3:2,metric:0,detail:true,event:0,band:Number(id.split('-').at(-2))-5,id}))}">${name}</a></li>`).join('')}</ul></div></div>`;
  }

  function overview(){
    $('picker').hidden=true;
    actions();
    $('view').innerHTML=Figures.matrix(ctx);
    compactMatrix();matchLayout();
    $('note').innerHTML=`<span>${t('距离档按起讫点中离受阻线较远的一端划分，首档含 5 km，之后左开右闭。','Bands use the farther endpoint’s distance to the affected line, with upper limits included.')}</span><span>${t('右侧线段为第 25 至 75 百分位，圆点为中位数。','Right-hand bars span the 25th–75th percentiles. Dots mark medians.')}</span>`;
    const values=ctx.group.flatMap(c=>c.values.map(ctx.delta));
    $('details').innerHTML=`<div class="columns"><div><h2>${t('这组差值如何解释','Reading the differences')}</h2><p><b>${ctx.label}</b> · ${signText()}</p><p>${modeNote(state.mode)}</p>${distribution(values)}</div>
      <div><h2>${t('样本从哪里来','Sample composition')}</h2>${strata(ctx.group)}<p class="sub">${t('仅保留基准、提前和途中三条路线都通过核验的行程。','Only trips with verified baseline, early and late routes enter the analysis.')}</p></div></div>`;
  }
  function strata(group){
    const rows=[0,1,2].map(i=>[sourceText(['original','near','extra'][i],group[0]),...[0,1,2].map(j=>group.reduce((n,c)=>n+c.strata[i][j],0))]).filter(r=>r[1]);
    return table([t('来源','Sequence'),t('筛选','Screened'),t('命中','Crossed'),t('配对','Paired')],rows.map(([n,a,b,c])=>[n,count(a),count(b),'<strong>'+count(c)+'</strong>']));
  }
  function distribution(values){
    const list=ordered(values),n=list.length,low=list.filter(v=>v<0).length,high=list.filter(v=>v>0).length;
    const items=[[low,Figures.plum,t('负差','Negative')],[n-low-high,'#93a4a9',t('零差','Zero')],[high,Figures.teal,t('正差','Positive')]];
    return `<div class="signstrip">${items.map(([v,c])=>`<i style="width:${100*v/n}%;background:${c}"></i>`).join('')}</div><div class="legend">${items.map(([v,c,l])=>`<span style="--tone:${c}">${l} <b>${count(v)}</b></span>`).join('')}<span style="--tone:transparent">IQR [${format(quantile(list,.25))}, ${format(quantile(list,.75))}] ${units()}</span></div>`;
  }
  function describeStudy(){
    const intro=t('配额与筛选方法','Sampling and interpretation');
    const note=t('每个引擎分别按 7 个事件、5 个距离档和 2 种基准抽样。140 格各有 100 条行程。情况三复用情况二，绝对增量相同。两个引擎入组的起讫点不同，不能逐行对比或用中位数差评价引擎优劣。','Each engine samples seven events, five bands and two baseline designs. All 140 cells contain 100 trips. III reuses II and has the same absolute late-minus-baseline differences. Engines select different trips, so their medians do not measure engine performance.');
    const method=t('情况一的补抽将一个端点放在距受阻线超过 3 m 且不超过 200 m 的路网节点，另一端超过 200 m，行驶方向随机。原抽样与近端层分列。情况二、三按指定方向强制原计划穿过目标路段。只按核验结果和候选顺序入组，未筛除负差。','Natural top-ups randomly assign one endpoint to a road node more than 3 m and at most 200 m from the segment and the other beyond 200 m. Required crossings constrain the baseline to a directed road segment. Admission follows sequence and verification, regardless of the sign of the result.');
    const closure=t('PUB 通报确认积水。双向封闭为模拟假设，Upper East Coast Road 取 Parbury Avenue 路口沿主路两侧各约 50 m。入口决策点可提前最多 50 m，允许来路在入口处局部进入避让面至多 3 m。必要时模拟应急掉头，每次计 10 秒，沿原路低速撤回最多 150 m，按 10 km/h 计。','PUB alerts document flooding. Two-way closures are model assumptions. Upper East Coast Road uses approximately 50 m on either side of Parbury Avenue. Decisions can occur up to 50 m upstream, with up to 3 m of local overlap at the entry. Emergency turns cost 10 s per turn and retreat is limited to 150 m at 10 km/h.');
    const bias=t('原有 12,023 条双情景有效配对，在 89 个缺额格中另筛选 20,541 个候选，补入 1,977 条。每格的 100 条不能用来估计全区出行命中率。差值是模拟结果，未计排队、拥堵、等待退水等现场影响。','Of the final pairs, 12,023 were retained. Screening 20,541 more candidates filled 1,977 vacancies in 89 cells. The selected sample cannot estimate population exposure. Differences are modelled and exclude queueing, congestion and waiting for water to recede.');
    const engines=t('本地 OSM 按有向边封闭，自建 ORS 10.2.0 使用避让多边形。两者均核对受阻方向，途中情景保留已行驶成本。未计入 OneMap 预检。','Local OSM removes directed edges. Self-hosted ORS 10.2.0 uses avoidance polygons. Both verify crossing direction and retain the cost already incurred. The OneMap pilot is excluded.');
    $('methods').innerHTML=`<details><summary>${intro}</summary><div class="columns"><div><p>${note}</p><p>${method}</p><p>${bias}</p></div><div><p>${closure}</p><p>${engines}</p><p>${t('绝对差不超过 0.00001 米或秒时计为零。差值通常保留两位小数，较小的非零值增加有效位。','Absolute differences up to 0.00001 m or s count as zero. Small nonzero differences retain extra digits.')}</p></div></div></details>`;
    $('credit').innerHTML=`${t('数据与地图','Data and cartography')}　<a href="${events[0].url}">PUB / data.gov.sg</a> · <a href="${events[1].url}">PUB Flood Alerts</a> · <a href="https://data.gov.sg/datasets/d_2cc750190544007400b2cfd5d7f53209/view">URA MP2025</a> · <a href="https://data.gov.sg/open-data-licence">Singapore Open Data Licence</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors (ODbL)</a> · <a href="https://download.geofabrik.de/asia/malaysia-singapore-brunei.html">Geofabrik</a><br>${t('模拟行程 · 数据快照','Simulated trips · Snapshot')} ${study.time} · ${t('新加坡时间','Singapore time')} (UTC+8) · SVY21 / EPSG:3414`;
  }

  function script(url){
    if(!requests.has(url))requests.set(url,new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.src=url;
      tag.onload=resolve;
      tag.onerror=()=>{requests.delete(url);reject(new Error(url));};
      document.head.append(tag);
    }));
    return requests.get(url);
  }
  function resetZoom(){
    zoom=[{k:1,x:0,y:0},{k:1,x:0,y:0}];
    activePanel=0;
  }
  function picker(){
    $('picker').hidden=false;
    $('picker').innerHTML=`<div class="readout"><div class="stepper">
      ${button('prev','‹','',t('上一条','Previous trip'))}
      <select id="trip" aria-label="${t('选择案例','Select trip')}"></select>
      ${button('next','›','',t('下一条','Next trip'))}
      <select id="sign" aria-label="${t('按差值筛选','Filter differences')}">${[t('全部差值','All signs'),t('正差','Positive'),t('零差','Zero'),t('负差','Negative')].map((v,i)=>option(['','pos','zero','neg'][i],v,sign)).join('')}</select>
      <input type="search" id="find" autocomplete="off" aria-label="${t('在本组搜索编号','Find ID in cell')}" placeholder="${t('本组案例编号','Find ID in cell')}" value="${esc(search)}">
      ${button('middle',t('中位附近','Near median'))}</div><div id="ranks" role="group" aria-label="${t('按差值排序的行程','Trips ranked by difference')}"></div></div><div id="caseinfo"></div>`;
    $('sign').onchange=()=>{sign=$('sign').value;filterCases();};
    $('find').oninput=()=>{search=$('find').value;filterCases();};
    $('trip').onchange=()=>choose(visible[$('trip').selectedIndex]);
    $('prev').onclick=()=>choose(visible[visible.indexOf(chosen)-1]);
    $('next').onclick=()=>choose(visible[visible.indexOf(chosen)+1]);
    $('middle').onclick=()=>{search=sign='';$('find').value=$('sign').value='';filterCases(true);};
    $('ranks').onclick=e=>{if(e.target.dataset.rank)choose(records[+e.target.dataset.rank]);};
    filterCases(false,true);
  }
  const value=r=>diff(r,state.metric);
  function filterCases(reset=false,initial=false){
    const term=search.trim().toLowerCase();
    visible=records.filter(r=>r.id.toLowerCase().includes(term)&&(!sign||
      (sign==='pos'?value(r)>0:sign==='neg'?value(r)<0:value(r)===0)));
    const positive=Math.max(...records.map(value),0),negative=Math.min(...records.map(value),0);
    const span=positive-negative||1;
    const base=-negative/span*96;
    $('ranks').innerHTML=records.map((r,i)=>{
      const v=value(r),h=96*Math.abs(v)/span;
      return `<button type="button" tabindex="-1" data-rank="${i}" title="${r.id} · ${esc(format(v))} ${units()}" style="--tone:${v===0?'#94a4ac':v<0?Figures.plum:Figures.teal};--h:${Math.max(3,h)}%;--y:${base-(v<0?h:0)}%" ${visible.includes(r)?'':'disabled'}></button>`;
    }).join('');
    $('trip').innerHTML=visible.map(r=>option(r.id,`${String(records.indexOf(r)+1).padStart(3,'0')}  ·  ${r.id}  ·  ${format(value(r))} ${units()}`,state.id)).join('');
    if(!visible.length){
      $('trip').disabled=$('prev').disabled=$('next').disabled=true;
      $('caseinfo').textContent=t('本组无匹配案例。清空搜索或选择中位附近。','No match in this cell. Clear the search or choose Near median.');
      $('actions').innerHTML=$('note').innerHTML=$('details').innerHTML=$('compact').innerHTML='';
      $('view').innerHTML=`<div class="msg">${t('没有匹配的行程','No matching trips')}</div>`;
      return;
    }
    $('trip').disabled=false;
    const match=!reset&&visible.find(r=>r.id===state.id);
    const mid=median(visible.map(value));
    const pick=match||visible.reduce((a,b)=>Math.abs(value(b)-mid)<Math.abs(value(a)-mid)?b:a);
    const badLink=initial&&state.id&&!match;
    choose(pick);
    if(badLink)$('feedback').textContent=t('本组找不到链接中的编号，已显示靠近中位数的案例。','Trip ID not found in this cell. Showing a trip near the median.');
  }
  function choose(r){
    if(!r)return;
    chosen=r;state.id=r.id;setHash();resetZoom();
    $('trip').value=r.id;
    $('prev').disabled=visible.indexOf(r)===0;
    $('next').disabled=visible.indexOf(r)===visible.length-1;
    for(const b of $('ranks').children){
      if(records[+b.dataset.rank]===r)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
    $('feedback').textContent='';
    const event=events[state.event],rank=records.indexOf(r)+1;
    $('caseinfo').innerHTML=`<b>${t('差值升序','Ascending rank')} ${rank} / 100</b>　${t('匹配','Matched')} ${visible.length}　·　${ctx.label}　·　${t('本格中位数','Cell median')} ${esc(format(median(records.map(value))))} ${units()}　·　${sourceText(r.source,cell)}　·　${en?methods[r.method]:study.methods[r.method]}`;
    ctx={...ctx,trip:r,event,date:date(event.start)+'–'+event.end.slice(11,16)+' SGT',
      band:distance(state.band),diffs:[diff(r,0),diff(r,1)],
      namesRoute:ctx.remaining?[t('原计划剩余段','Planned remainder'),'',t('重规划剩余段','Rerouted remainder')]:
      [t('基准路线','Baseline'),t('提前避让','Early avoidance'),t('途中重规划','Late rerouting')]};
    paintCase();
    caseDetail();
  }
  function caseDetail(){
    const r=chosen;
    const compare=ctx.remaining?[3]:[0,1,2];
    const costRows=compare.map(i=>{
      const [a,b]=[[2,0],[4,0],[4,2],[8,6]][i];
      return [metrics()[i],...[0,1].map(k=>esc(format(clean(r.cost[a+k]-r.cost[b+k])/denom(k))))];
    });
    const src=cell.strata[2];
    const losses=cell.screening;
    const free={hit:t('自由选路也经过受阻方向。','The unconstrained route also crosses the affected segment.'),miss:t('自由选路不经过受阻方向。','The unconstrained route avoids the affected direction.'),uncertain:t('自由选路是否命中尚不确定。','The unconstrained crossing is uncertain.')};
    const earlier=ctx.remaining?'':t('起终点标在基准路线实际端点。菱形内的圆点或方块表示起点或终点与重规划点重合或邻近。','Markers show routed baseline endpoints. A dot or square inside the diamond marks an origin or destination at or near the decision point.');
    const more=[];
    if(r.upstream_m)more.push(t('入口上游','Upstream')+' '+r.upstream_m+' m');
    if(r.reverse_m)more.push(t('折返','Retreat')+' '+r.reverse_m+' m');
    if(r.turn_s)more.push(t('转向附加','Turn cost')+' '+r.turn_s+' s');
    if(r.incursion_m)more.push(t('来路与避让面重叠','Approach overlap')+' '+r.incursion_m+' m');
    const notes=state.mode?(free[r.free]||t('自由基准未核实。','Unverified unconstrained baseline.')):'';
    const reasons={miss:t('未命中','No crossing'),no_route:t('无路线','No route'),no_verified_route:t('基准未核实','Unverified baseline'),uncertain:t('命中待核','Ambiguous crossing'),origin_inside:t('起点在禁行区','Origin inside closure'),routing_uncertain:t('转向待核','Uncertain routing'),known_failed:t('提前避让核验失败','Early verification failed'),late_failed:t('途中或剩余段核验失败','Late or remainder failed')};
    const breakdown=Object.entries(losses).filter(([key,n])=>key!=='paired'&&n).map(([key,n])=>(reasons[key]||key)+' '+count(n)).join(' · ');
    $('details').innerHTML=`<div class="columns"><div><h2>${t('本例的配对差值','Paired differences')}</h2>${table([t('实际相减的路线','Comparison'),'min','km'],costRows)}
     <p class="sub">${t('正值表示更慢或更远，负值表示更快或更短，零表示相等。差值在舍入前计算。','Positive values mean slower or longer, negative faster or shorter, and zero equal. Differences precede rounding.')}</p>
     <p>${notes} ${modeNote(state.mode)}</p><p>${earlier} ${t('抽样起终点距受阻线','Sampled endpoint distances')} ${r.distances.join(' / ')} m. ${more.join(' · ')}</p>
     <p><a href="${ctx.event.url}">${t('事件来源','Event source')} · PUB</a>　${ctx.event.id==='upper-east-coast'?t('双向封闭范围为路口两侧各约 50 m 的实验假设。','The assumed closure extends about 50 m each way from the junction.'):t('模拟双向封闭。','Two-way closure assumed.')}</p></div>
     <div><h2>${t('同一格的 100 条行程','All 100 trips in this cell')}</h2><p>${ctx.label} (${units()})</p>${distribution(records.map(value))}${strata([cell])}
     <p class="sub">${src[0]?t('本轮补筛 '+count(src[0])+' 条，入组 '+src[2]+' 条。','Top-up screened '+count(src[0])+' candidates and retained '+src[2]+'.'):t('原批次已满额，无需补抽。','No top-up was needed.')} ${breakdown}</p></div></div>`;
  }
  function paintCase(){
    actions();
    drawMap();
    $('note').innerHTML=`<span>${small?t('各图比例相同。拖动或缩放任一地图，其他地图同步。','Maps share a scale. Panning or zooming one updates all panels.'):t('拖动地图平移，点选地图后用 − / + 缩放。虚框为局部图范围。','Drag to pan. Select a map and use − / + to zoom. The dashed box locates the inset.')}</span><span>${t('按 Esc 退出只看图。','Esc exits figure mode.')}</span>`;
  }
  function drawMap(){
    const result=Figures.route({...ctx,zoom,names,small,show});
    frames=result.frames;
    $('view').innerHTML=result.svg;compactMap();matchLayout();
  }
  function magnify(mult,relative=[0,0]){
    const i=small?0:activePanel,v=frames[i],z=zoom[i];
    const next=Math.max(.4,Math.min(24,z.k*mult));
    const f=1-z.k/next;
    z.x+=relative[0]*f/v.scale;z.y-=relative[1]*f/v.scale;
    z.k=next;
    drawMap();
  }
  const view=$('view');
  function matchLayout(){
    view.inert=!document.body.classList.contains('focus')&&window.matchMedia('(max-width:865px)').matches&&!!view.querySelector('svg');
  }
  window.addEventListener('resize',matchLayout);
  let drag;
  for(const surface of [view,$('compact')]){
  surface.addEventListener('pointerdown',e=>{
    if(!e.target.hasAttribute('data-panel')||e.button!==0)return;
    const index=+e.target.dataset.panel;
    activePanel=small?0:index;
    const scale=frames[index].scale*e.target.getBoundingClientRect().width/frames[index].w;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,scale};
    surface.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  surface.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const z=zoom[activePanel];
    z.x-=(e.clientX-drag.x)/drag.scale;
    z.y+=(e.clientY-drag.y)/drag.scale;
    drag=null;drawMap();
  });
  surface.addEventListener('pointercancel',()=>{drag=null;});
  surface.addEventListener('wheel',e=>{
    if(!e.target.hasAttribute('data-panel')||(!e.ctrlKey&&!e.shiftKey))return;
    e.preventDefault();
    activePanel=small?0:+e.target.dataset.panel;
    const box=e.target.getBoundingClientRect(),ratio=frames[activePanel].w/box.width;
    magnify(e.deltaY<0?1.25:.8,[(e.clientX-box.left-box.width/2)*ratio,(e.clientY-box.top-box.height/2)*ratio]);
  },{passive:false});
  }
  async function loadCase(ticket){
    cell=ctx.group.find(c=>c.event===state.event&&c.band===state.band);
    $('picker').hidden=true;
    for(const el of ['actions','note','details'])$(el).innerHTML='';
    view.innerHTML=`<div role="status" class="msg">${t('正在载入本组 100 条路线…','Loading 100 trips and street geometry…')}</div>`;
    try{
      await Promise.all([script(cell.file),script('streets.js')]);
      if(ticket!==version)return;
      records=window.routeData[cell.index].slice().sort((a,b)=>value(a)-value(b)||a.id.localeCompare(b.id));
      picker();
    }catch(err){
      if(ticket!==version)return;
      console.error(err);
      view.innerHTML=`<div class="msg">${t('这组路线未能加载。请确认文件完整后重试。','Could not load this cell. Check the data files and retry.')}${button('retry',t('重试','Retry'))}</div>`;
      $('retry').onclick=()=>loadCase(++version);
    }
  }

  function toggleFocus(){
    const focus=document.body.classList.toggle('focus');
    $('focus').textContent=focus?t('退出','Exit'):t('只看图','Figure only');
    document.documentElement.style.setProperty('--aspect',state.detail?1160/648:1160/526);
    matchLayout();if(focus)window.scrollTo(0,0);
  }
  async function share(){
    setHash();
    try{
      await navigator.clipboard.writeText(location.href);
      $('feedback').textContent=t('已复制当前选择的链接。','Selection link copied.');
    }catch{
      $('feedback').innerHTML=`<label>${t('复制此链接','Copy this link')}<input readonly value="${esc(location.href)}"></label>`;
      $('feedback').querySelector('input').select();
    }
  }
  function exportSvg(){
    const svg=view.querySelector('svg').cloneNode(true);
    svg.querySelectorAll('a').forEach(a=>a.replaceWith(...a.childNodes));
    svg.querySelectorAll('[data-panel],a title').forEach(n=>n.remove());
    const metadata=document.createElementNS(svg.namespaceURI,'desc');
    metadata.textContent=[ctx.engine,ctx.mode,ctx.label,state.detail?state.id:'100 matched trips per cell',
      'Singapore · simulated trips · © OpenStreetMap contributors, ODbL (https://openstreetmap.org/copyright) · URA MP2025 · PUB',study.time].join(' / ');
    svg.prepend(metadata);
    return new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
  }
  function download(blob,file){
    const href=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=href;anchor.download=file;
    document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  async function saveFigure(ext){
    const base=['SG',state.engine,'case'+(state.mode+1),['early','late','timing','remainder'][state.comparison],units(),state.detail?state.id:'matrix',en?'en':'zh'].join('-');
    const svg=exportSvg();
    if(ext==='svg'){download(svg,base+'.svg');return;}
    const url=URL.createObjectURL(svg);
    $('png').disabled=true;
    try{
      const img=new Image();
      img.src=url;await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=3*img.naturalWidth;canvas.height=3*img.naturalHeight;
      const context=canvas.getContext('2d');
      context.fillStyle='white';context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw new Error('PNG');
      download(blob,base+'.png');
    }catch{
      $('feedback').textContent=t('PNG 生成失败，请使用 SVG。','PNG rendering failed. Try the SVG file.');
    }finally{
      URL.revokeObjectURL(url);if($('png'))$('png').disabled=false;
    }
  }
  function render(){
    const ticket=++version;
    view.inert=false;
    $('feedback').textContent='';
    ctx=context();
    $('compact').innerHTML='';heading();settings();describeStudy();findings();
    if(state.detail)loadCase(ticket);else overview();
  }
  function change(options){
    const reset=Object.hasOwn(options,'mode')||Object.hasOwn(options,'event')||Object.hasOwn(options,'engine')||Object.hasOwn(options,'band');
    state={...state,...options};
    if(reset)show=[true,true,true];
    sign=search='';
    setHash();render();
  }
  $('lang').onclick=()=>{en=!en;setHash();render();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.classList.contains('focus'))toggleFocus();
    if(e.target.matches('input,select,button')||!state.detail||$('picker').hidden||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowLeft')$('prev').click();
    if(e.key==='ArrowRight')$('next').click();
  });
  function navigate(){
    document.body.classList.remove('focus');
    state=readHash();sign=search='';small=false;show=[true,true,true];
    render();
    window.scrollTo(0,0);
    view.scrollLeft=0;
  }
  window.addEventListener('hashchange',navigate);
  navigate();
})();
