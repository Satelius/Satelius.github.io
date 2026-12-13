'use strict';
const Figures = (() => {
  const ink='#172f42', gray='#526b75', teal='#086567', plum='#754371', rose='#b72751';
  const colors=['#404f60','#006fae','#cc5816'];
  const font="Arial, 'Microsoft YaHei', 'PingFang SC', sans-serif";
  const serif="Georgia, 'Times New Roman', 'Songti SC', SimSun, serif";
  const fix=v=>Number(v.toFixed(2));
  const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const text=(x,y,s,size=15,attrs='')=>`<text x="${fix(x)}" y="${fix(y)}" font-size="${size}" ${attrs}>${esc(s)}</text>`;
  const center='text-anchor="middle"', end='text-anchor="end"', bold='font-weight="600"';
  const fill=c=>`fill="${c}"`, line=(x,y,a,b,c='#cedcde',w=1,attrs='')=>`<path d="M${fix(x)} ${fix(y)}L${fix(a)} ${fix(b)}" fill="none" stroke="${c}" stroke-width="${w}" ${attrs}/>`;
  const rect=(x,y,w,h,c,attrs='')=>`<rect x="${fix(x)}" y="${fix(y)}" width="${fix(w)}" height="${fix(h)}" fill="${c}" ${attrs}/>`;
  const dot=(x,y,r,c,attrs='')=>`<circle cx="${fix(x)}" cy="${fix(y)}" r="${r}" fill="${c}" ${attrs}/>`;
  const quantile=(sorted,p)=>{const x=(sorted.length-1)*p, i=Math.floor(x);return sorted[i]+(x-i)*(sorted[Math.ceil(x)]-sorted[i]);};
  const ordered=values=>values.slice().sort((a,b)=>a-b);
  const median=values=>quantile(ordered(values),.5);
  const letter=i=>String.fromCharCode(65+i);
  const title=(s,attrs='')=>text(16,35,s,26,`font-family="${serif}" ${bold} ${attrs}`);
  const note=(x,y,s,align='')=>text(x,y,s,13.3,`${fill(gray)} ${align}`);
  function sheet(w,h,content,name,cl=''){
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${cl}" role="group" aria-label="${esc(name)}" font-family="${font}" font-variant-numeric="tabular-nums" fill="${ink}"><title>${esc(name)}</title><g id="${cl==='case'?'paperBody':cl+'Body'}">${rect(0,0,w,h,'white')}${content}</g></svg>`;
  }
  function unpack(s,precision=10){
    const raw=atob(s), out=[], pos=[0,0];
    let code=0,bits=0,axis=0;
    for(let i=0;i<raw.length;i++){
      const v=raw.charCodeAt(i);
      code|=(v&127)<<bits;
      if(v&128){bits+=7;continue;}
      pos[axis]+=((code>>>1)^-(code&1));code=bits=0;
      if(axis)out.push([pos[0]/precision,pos[1]/precision]);
      axis^=1;
    }
    return out;
  }
  const land=study.land.map(s=>unpack(s,1));
  const path=(points,xy)=>points.map((p,i)=>{const [x,y]=xy(p);return (i?'L':'M')+fix(x)+' '+fix(y);}).join('');
  function locator(t){
    const xy=([x,y])=>[19+(x-3000)*.0075,9+(49700-y)*.0075];
    let paper=`<path d="${land.map(r=>path(r,xy)+'Z').join('')}" fill="#e4eeec" stroke="#abc6c4" stroke-width=".85"/>`;
    const move=[[-14,33],[-23,-25],[28,-13],[1,-34],[-6,30],[-20,23],[13,-29]];
    study.events.forEach((event,i)=>{
      const [x,y]=xy(event.anchor),[a,b]=move[i];
      paper+=line(x,y,x+a,y+b,teal,1.25)+dot(x,y,2.5,rose)
         +dot(x+a,y+b,10.7,teal,'stroke="white" stroke-width="1.3"')+text(x+a,y+b+4.3,letter(i),12.5,center+' '+fill('white')+' '+bold);
    });
    paper+=rect(16,185,85,26,'#fff','opacity=".92"')+line(21,205,96,205,ink,1.5)+line(21,201,21,206,ink)+line(96,201,96,206,ink)+text(58,199,'10 km',12,center);
    paper+=text(399,200,t('新加坡','Singapore'),15,end+' '+fill(gray)+` font-family="${serif}" font-style="italic"`);
    return sheet(420,226,paper,t('七个积水路段的位置，字母对应下表','Event locations keyed to matrix rows'),'locator');
  }
  function color(v,limit){
    const strength=Math.min(1,Math.pow(Math.abs(v)/limit,.73));
    const dark=v<0?[113,59,112]:[3,94,98];
    const rgb=[244,248,247].map((n,i)=>Math.round(n+(dark[i]-n)*strength));
    const lum=rgb.reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*Math.pow((v/255+.055)/1.055,2.4),0);
    return ['rgb('+rgb.join(',')+')',lum<.18?'#fff':'#081c2c'];
  }
  function matrix(ctx){
    const {t,metric,units,label,engine,mode,group,delta,format,href}=ctx;
    const byEvent=study.events.map((e,i)=>group.filter(c=>c.event===i).sort((a,b)=>a.band-b.band));
    const rows=byEvent.map(cells=>cells.map(c=>c.values.map(delta)));
    const med=rows.map(row=>row.map(median));
    const limit=Math.max(.01,...med.flat().map(Math.abs));
    const bounds=rows.map(row=>{const values=ordered(row.flat());return [.25,.5,.75].map(p=>quantile(values,p));});
    const min=Math.min(0,...bounds.flat()),max=Math.max(.01,...bounds.flat(),0);
    const px=x=>868+(x-min)/(max-min)*163;
    const x0=251,y0=124,w=117,h=45;
    const name=t('新加坡模拟'+(metric?'里程差':'用时差')+'中位数','Median simulated '+(metric?'distance':'time')+' difference in Singapore')+' ('+units+')';
    let paper=title(name)+text(16,61,label+'   /   '+engine+'   /   '+mode,15,fill(gray));
    const mn=Math.min(0,...med.flat()),mx=Math.max(0,...med.flat());
    const start=894,range=246;
    const stops=Array.from({length:51},(_,i)=>`<stop offset="${2*i}%" stop-color="${color(mn+(mx-mn)*i/50,limit)[0]}"/>`);
    paper+=`<defs><linearGradient id="key">${stops.join('')}</linearGradient></defs>`+rect(start,24,range,10,'url(#key)');
    paper+=note(start,53,format(mn))+note(start+range,53,format(mx),end);
    if(mn<0&&mx>0){
      const zero=start-mn/(mx-mn)*range;
      paper+=line(zero,22,zero,37,ink,1.2);
      if(zero>start+44&&zero<start+range-44)paper+=note(zero,53,'0',center);
    }
    paper+=line(16,77,1144,77)+text(16,106,t('积水路段','Affected road'),15,bold);
    paper+=text(x0+2.5*w,96,t('较远端到受阻路段的距离（km）','Farther endpoint to affected segment (km)'),13,center+' '+fill(gray));
    study.bands.forEach((b,j)=>{paper+=text(x0+(j+.5)*w,116,j?b:'≤5',15,center+' '+bold);});
    paper+=text(1002,97,t('全部距离档 · 中位数与四分位距','All bands · median and IQR'),13,center+' '+fill(gray));
    paper+=line(px(0),y0,px(0),y0+7*h,'#9baeb5',1,'stroke-dasharray="3 3"');
    paper+=note(868,116,format(min))+note(1031,116,format(max),end)+note(1140,116,t('中位数','Median'),end);
    study.events.forEach((e,i)=>{
      const y=y0+i*h,cy=y+h/2;
      paper+=dot(28,cy,11,'#e3f0ef')+text(28,cy+4.6,letter(i),13,center+' '+fill(teal)+' '+bold)+text(50,cy+5.1,e.road,15.5);
      med[i].forEach((v,j)=>{
        const c=byEvent[i][j],x=x0+j*w,[bg,fg]=color(v,limit);
        const title=e.road+' · '+study.bands[j]+' km · '+format(v)+' '+units+' · '+t('选看 100 条路线','Explore 100 trips');
        paper+=`<a class="cell" data-cell="${c.index}" href="${esc(href(c))}" aria-label="${esc(title)}"><title>${esc(title)}</title>${rect(x+2,y+2,w-4,h-4,bg,'rx="2"')}${text(x+w/2,cy+5.7,format(v),17,center+' '+fill(fg)+' '+bold)}</a>`;
      });
      const [lo,v,hi]=bounds[i];
      paper+=line(px(lo),cy,px(hi),cy,'#74949b',3.25,'stroke-linecap="round"')+dot(px(v),cy,5,v<0?plum:teal,'stroke="white" stroke-width="1.2"')+text(1140,cy+5.1,format(v),15,end+' '+bold);
    });
    paper+=line(16,448,1144,448)+text(16,475,t('合并七个事件','All events'),15,bold);
    for(let j=0;j<5;j++)paper+=text(x0+(j+.5)*w,475,format(median(rows.flatMap(row=>row[j]))),16,center+' '+bold);
    paper+=note(868,475,'n = 3,500')+text(1140,475,format(median(rows.flat(2))),16,end+' '+bold);
    paper+=line(16,489,1144,489)+note(16,511,t('每格 100 条有效配对。合并值由逐趟差值计算。','100 pairs per cell. Pooled medians use individual trip differences.'))+
      note(1142,511,metric?t('正值较远，负值较短，零表示相等。','Positive = longer, negative = shorter, zero = equal.'):t('正值较慢，负值较快，零表示相等。','Positive = slower, negative = faster, zero = equal.'),end);
    return sheet(1160,526,paper,name,'matrix');
  }

  const roadsCache=new Map();
  function feature(i){
    if(!roadsCache.has(i))roadsCache.set(i,unpack(streets.shapes[i][1],2));
    return roadsCache.get(i);
  }
  function frame([x,y,w,h],points,minimum,zoom){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const scale=.79*Math.min(w/Math.max(x1-x0,minimum),h/Math.max(y1-y0,minimum*.6))*zoom.k;
    const cx=(x0+x1)/2+zoom.x,cy=(y0+y1)/2+zoom.y;
    return {x,y,w,h,scale,cx,cy,xy:([a,b])=>[x+w/2+scale*(a-cx),y+h/2-scale*(b-cy)],
      limits:[cx-w/2/scale,cy-h/2/scale,cx+w/2/scale,cy+h/2/scale]};
  }
  function baseLayer(view,paths,markers,subtle){
    const {x,y,w,h,scale,xy,limits:[left,bottom,right,top]}=view;
    const size=streets.size, selected=new Set(), layers=Array.from({length:7},()=>[]);
    for(let i=Math.floor(left/size);i<=Math.floor(right/size);i++)for(let j=Math.floor(bottom/size);j<=Math.floor(top/size);j++){
      for(const index of streets.blocks[i+','+j]||[])selected.add(index);
    }
    const hide=scale<.038?2:scale<.17?1:0;
    for(const index of selected){
      const cat=streets.shapes[index][0];
      if(cat<hide)continue;
      const points=feature(index);
      if(points.every(p=>p[0]<left)||points.every(p=>p[0]>right)||points.every(p=>p[1]<bottom)||points.every(p=>p[1]>top))continue;
      layers[cat].push(path(points,xy));
    }
    let base=rect(x,y,w,h,'#e0eef3');
    base+=`<path d="${land.map(r=>path(r,xy)+'Z').join('')}" fill="#fafbf9" stroke="#c2d5da" stroke-width=".75"/>`;
    for(const [cat,color] of [[6,'#e8f0e8'],[5,'#e0eef3']]){
      if(layers[cat].length)base+=`<path d="${layers[cat].join('')}" fill="${color}"/>`;
    }
    const widths=[.65,.86,1.35,1.8,2.3], tones=['#e5e8e6','#dbe1e0','#cad4d6','#bccacf','#c6dee7'];
    for(const cat of [4,0,1,2,3]){
      if(layers[cat].length)base+=`<path d="${layers[cat].join('')}" stroke="${tones[cat]}" stroke-width="${fix(widths[cat]*(scale>.25?1.36:1))}" stroke-linejoin="round" fill="none"/>`;
    }
    if(subtle)return base;
    const blocked=[[x,y,x+48,y+75],[x,y+h-45,x+170,y+h],...markers.map(p=>xy(p)).map(([a,b])=>[a-16,b-16,a+16,b+16])];
    const used=new Set();
    const routePoints=[];
    for(const pts of paths){
      for(let i=1;i<pts.length;i++){
        const [a,b]=xy(pts[i-1]),[c,d]=xy(pts[i]);
        if(Math.max(a,c)<x || Math.min(a,c)>x+w || Math.max(b,d)<y || Math.min(b,d)>y+h)continue;
        const n=Math.ceil(Math.hypot(c-a,d-b)/14);
        for(let j=0;j<n;j++)routePoints.push([a+j*(c-a)/n,b+j*(d-b)/n]);
      }
    }
    let labels='';
    for(const [name,lon,lat,rot,cat] of streets.labels){
      if(!/^[\x20-\x7e]+$/.test(name)||lon<left||lon>right||lat<bottom||lat>top||used.has(name)||Math.abs(rot)>68||cat<Math.min(2,hide+1))continue;
      const [a,b]=xy([lon,lat]),angle=rot*Math.PI/180;
      const length=3.25*name.length+6,dx=length*Math.abs(Math.cos(angle))+6,dy=length*Math.abs(Math.sin(angle))+9;
      if(a-dx<x+5||a+dx>x+w-5||b-dy<y+5||b+dy>y+h-5)continue;
      if(blocked.some(([l,t,r,u])=>a+dx>l&&a-dx<r&&b+dy>t&&b-dy<u))continue;
      if(routePoints.some(([cx,cy])=>Math.abs(cx-a)<dx+5&&Math.abs(cy-b)<dy+5))continue;
      labels+=text(a,b+4,name,12,`${center} fill="#62747e" stroke="#fbfcfa" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke" transform="rotate(${rot} ${fix(a)} ${fix(b)})"`);
      blocked.push([a-dx-23,b-dy-19,a+dx+23,b+dy+19]);used.add(name);
      if(used.size>=Math.max(2,w*h/42000))break;
    }
    return base+labels;
  }
  function ruler(v,marks){
    const {x,y,h,scale}=v;
    const max=112/scale,power=10**Math.floor(Math.log10(max));
    const metres=[5,2,1].find(n=>n*power<=max)*power,len=metres*scale;
    const over=(a,b,width,height)=>marks.some(([mx,my])=>Math.abs(a-mx)<width&&Math.abs(b-my)<height);
    const a=over(x+17+len/2,y+h-23,len/2+18,25)?x+v.w-len-17:x+17,b=y+h-16;
    const north=over(x+25,y+26,30,31)?x+v.w-25:x+25;
    return rect(a-8,b-26,len+16,35,'white','opacity=".9" rx="2"')+
      rect(a,b-4,len,4,'white',`stroke="${ink}" stroke-width="1"`)+rect(a,b-4,len/2,4,ink)+
      text(a+len/2,b-10,metres>=1000?metres/1000+' km':Math.round(metres)+' m',12.5,center+' '+bold)+
      `<g transform="translate(${north} ${y+26})">${dot(0,4,21,'white','opacity=".88"')}${text(0,-2,'N',12,center+' '+bold)}<path d="M0 1L-6 19L0 15L6 19Z" fill="${ink}"/><path d="M0 4L0 14L4.5 17Z" fill="white"/></g>`;
  }
  function symbol(i,x,y,size=6){
    const outline='stroke="#fff" stroke-width="1.9"';
    if(i===0)return dot(x,y,size+1,ink,outline)+dot(x,y,2.3,'white');
    if(i===1)return rect(x-size-1,y-size-1,size*2+2,size*2+2,ink,outline);
    return `<g transform="translate(${fix(x)} ${fix(y)}) rotate(45)">${rect(-size,-size,2*size,2*size,'#f9c440',`stroke="${ink}" stroke-width="1.6"`)}</g>`;
  }
  function markClosure(e,xy,zoomed){
    const d=e.closure.map(s=>path(unpack(s),xy)).join('');
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${rose}" stroke-width="${zoomed?19:14}" opacity=".23"/><path d="${d}" stroke="${rose}" stroke-width="${zoomed?8:6}"/></g>`;
  }
  function trace(d,i,separate=false){
    const dash=separate?'':['2 6','','10 6'][i];
    const width=separate?3.9:[3.5,4.4,3.6][i];
    return `<path d="${d}" stroke="${colors[i]}" stroke-width="${width}" fill="none" stroke-linecap="${i===0?'round':'butt'}" stroke-linejoin="round" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
  }
  function arrows(pts,xy,i,view,avoid){
    const [x,y,w,h]=[view.x,view.y,view.w,view.h];
    let s=0,next=78+i*65,out='';
    for(let k=1;k<pts.length;k++){
      const [a,b]=xy(pts[k-1]),[c,d]=xy(pts[k]),length=Math.hypot(c-a,d-b);
      while(next<s+length){
        const frac=(next-s)/length,u=a+frac*(c-a),v=b+frac*(d-b);
        next+=205;
        if(u<x+10||u>x+w-10||v<y+10||v>y+h-10||avoid.some(p=>Math.hypot(u-p[0],v-p[1])<21))continue;
        const angle=Math.atan2(d-b,c-a)*180/Math.PI;
        out+=`<path d="M-5 -4.6L5.5 0L-5 4.6L-3.3 0Z" fill="${colors[i]}" stroke="white" stroke-width="1.15" transform="translate(${fix(u)} ${fix(v)}) rotate(${fix(angle)})"/>`;
        avoid.push([u,v]);
      }
      s+=length;
    }
    return out;
  }
  function sliceFrom(arr,cut){
    const i=Math.floor(cut),f=cut-i,a=arr[i],b=arr[i+1]||a;
    return [[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],...arr.slice(i+1)];
  }
  function mapPanel(ctx,view,id,indices,focus,box){
    const {event,points,markers,show,small,remaining}=ctx;
    const {x,y,w,h,xy}=view;
    const lines=indices.filter(i=>show[i]).map(i=>[i,points[i]]);
    let svg=`<defs><clipPath id="clip-${id}">${rect(x,y,w,h,'white')}</clipPath></defs><g clip-path="url(#clip-${id})">`;
    svg+=baseLayer(view,[...points.filter((_,i)=>!remaining||i!==1),...event.closure.map(s=>unpack(s))],markers,!ctx.names);
    const outside=([a,b])=>a<x||a>x+w||b<y||b>y+h;
    const locs=markers.map(xy);
    if(box){
      const [l,b,r,t]=box.limits, [a1,b1]=xy([l,t]),[a2,b2]=xy([r,b]);
      svg+=rect(a1,b1,a2-a1,b2-b1,'none',`stroke="#647d85" stroke-width="1.3" stroke-dasharray="4 3"`);
    }
    const d=lines.map(([i,pts])=>[i,path(pts,xy)]);
    svg+=d.map(([,v])=>`<path d="${v}" fill="none" stroke="white" stroke-width="7.3" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    svg+=markClosure(event,xy,focus);
    const avoid=locs.slice();
    for(const i of [1,2,0]){
      const pair=d.find(row=>row[0]===i);
      if(pair)svg+=trace(pair[1],i,small);
    }
    for(const [i,pts] of lines)svg+=arrows(pts,xy,i,view,avoid);
    locs.forEach(([a,b],i)=>{
      if(!outside([a,b])&&!(i===0&&remaining)&&!(small&&indices[0]===1&&i===2)){
        const close=i===2?locs.findIndex(([mx,my],k)=>k<2&&!(k===0&&remaining)&&Math.hypot(a-mx,b-my)<12):-1;
        svg+=symbol(i,a,b,6.6);
        if(close>=0)svg+=close===0?dot(a,b,3.4,ink)+dot(a,b,1.3,'white'):rect(a-3,b-3,6,6,ink);
      }
    });
    svg+=ruler(view,locs)+'</g>'+rect(x,y,w,h,'none','stroke="#bbcdd1" stroke-width="1"');
    return svg+rect(x,y,w,h,'transparent',`data-panel="${id}" aria-label="${esc(ctx.t('拖动地图','Pan map'))}"`);
  }
  function legend(ctx,y){
    const {t,remaining,show}=ctx;
    let result='';
    const order=remaining?[0,2]:[0,1,2];
    const xs=remaining?[17,269]:[17,177,350];
    order.forEach((i,j)=>{
      const x=xs[j];
      result+=`<g opacity="${show[i]?1:.3}">${trace(`M${x} ${y}h35`,i,ctx.small)}${text(x+43,y+5,ctx.namesRoute[i],14.2)}</g>`;
    });
    result+=line(544,y,575,y,rose,12,'opacity=".2"')+line(544,y,575,y,rose,5)+text(585,y+5,t('模拟封闭路段','Assumed closure'),14);
    [t('起点','Origin'),t('终点','Destination'),t('重规划点','Decision point')].forEach((name,i)=>{
      if(remaining&&!i)return;
      const x=[761,857,992][i];
      result+=symbol(i,x,y,5.5)+text(x+14,y+5,name,14);
    });
    return result;
  }
  function table(ctx,x,y,w,order){
    const {t,trip,remaining,namesRoute,format,unitCost}=ctx;
    let result=note(x,y,t('路径','Route'))+note(x+w-112,y,t('用时 (min)','Time (min)'),end)+note(x+w,y,t('里程 (km)','Length (km)'),end)+line(x,y+10,x+w,y+10);
    order.forEach((i,k)=>{
      const top=y+33+k*28,offset=remaining?(i===0?6:8):i*2;
      result+=text(x,top,namesRoute[i],14.5,fill(colors[i])+' '+bold)+text(x+w-112,top,unitCost(trip.cost[offset],0),15,end)+text(x+w,top,unitCost(trip.cost[offset+1],1),15,end);
    });
    const at=y+order.length*28+16;
    result+=line(x,at,x+w,at)+text(x,at+23,t('差值','Difference'),15,bold);
    [0,1].forEach(i=>{
      const v=ctx.diffs[i];
      result+=text(x+w-(i?0:112),at+23,format(v),16,end+' '+bold+' '+fill(v<0?plum:teal));
    });
    return result;
  }
  function route(ctx){
    const {t,event,trip,remaining,small,zoom,engine,mode,label}=ctx;
    const order=remaining?[0,2]:[0,1,2];
    const all=trip.paths.map(s=>unpack(s)),points=all.slice();
    if(remaining){points[0]=sliceFrom(all[0],trip.cut[0]);points[2]=sliceFrom(all[2],trip.cut[1]);}
    const markers=[all[0][0],all[0].at(-1),trip.decision];
    const closure=event.closure.flatMap(s=>unpack(s));
    const area=order.flatMap(i=>points[i]).concat(closure,[trip.decision]);
    const ctxMap={...ctx,markers,points};
    const name=event.road;
    const id=trip.id;
    let paper=title(name)+text(1144,34,t('新加坡','Singapore')+'   /   '+ctx.date,15,end+' '+fill(gray));
    paper+=text(16,61,engine+'    /    '+mode+'    /    '+ctx.band+' km',15,fill(gray))+
      text(1144,61,id,14,end+' '+fill(gray))+line(16,76,1144,76)+legend(ctxMap,100);
    const frames=[];
    const sub=(x,y,s)=>text(x,y,s,15,bold);
    if(!small){
      const main=frame([16,151,705,422],area,230,zoom[0]);
      const inset=frame([741,151,403,223],closure.concat([trip.decision]),175,{...zoom[1],k:zoom[1].k*.82});
      frames.push(main,inset);
      paper+=sub(16,139,t('a   行程范围','a   Trip extent'))+sub(741,139,t('b   封闭入口附近','b   Closure approach'));
      paper+=mapPanel(ctxMap,main,0,order,false,inset)+mapPanel(ctxMap,inset,1,order,true);
      paper+=table(ctxMap,749,402,389,order);
    }else{
      const w=(1128-(order.length-1)*14)/order.length;
      order.forEach((i,j)=>{
        const x=16+j*(w+14),v=frame([x,151,w,369],area,230,zoom[0]);
        frames.push(v);
        const offset=remaining?(i?8:6):2*i;
        paper+=sub(x,139,'abc'[j]+'   '+ctx.namesRoute[i])+mapPanel(ctxMap,v,j,[i],false);
        paper+=text(x,548,ctx.unitCost(trip.cost[offset],0)+' min   /   '+ctx.unitCost(trip.cost[offset+1],1)+' km',17,bold+' '+fill(colors[i]));
      });
    }
    paper+=line(16,583,1144,583);
    const comparison=label+'     '+ctx.format(ctx.diffs[0])+' min   /   '+ctx.format(ctx.diffs[1])+' km';
    paper+=text(16,607,comparison,15.5,bold)+text(1144,607,t('模拟情景，非实测延误','Simulated routes, not measured delays'),13.5,end+' '+fill(gray));
    paper+=note(16,632,t('道路与路线 © OpenStreetMap 贡献者 · 陆地范围 URA MP2025 · 积水通报 PUB','Roads & routes © OpenStreetMap contributors · Land extent URA MP2025 · Flood alerts PUB'))+
      note(1144,632,'SVY21  /  EPSG:3414',end);
    return {svg:sheet(1160,648,paper,name+' · '+id,'case'),frames};
  }
  return {route,matrix,locator,median,quantile,ordered,esc,colors,color,teal,plum,letter};
})();
