/* Картинка -> линии для пера. Результат: {w,h,s:[[x,y,x,y...]...]} в пикселях, ось Y вниз. */
const IMG=(()=>{
  function gray(d,w,h){const g=new Float32Array(w*h);for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=.299*d[j]+.587*d[j+1]+.114*d[j+2];return g}
  function blur(g,w,h,r){ // три прохода «коробкой» почти равны размытию по Гауссу
    let a=g,b=new Float32Array(w*h);
    const pass=(s,o,n,m,sn,sm)=>{for(let j=0;j<m;j++){let sum=0,c=0;for(let i=0;i<=r&&i<n;i++){sum+=s[j*sm+i*sn];c++}
      for(let i=0;i<n;i++){o[j*sm+i*sn]=sum/c;if(i+r+1<n){sum+=s[j*sm+(i+r+1)*sn];c++}if(i-r>=0){sum-=s[j*sm+(i-r)*sn];c--}}}};
    for(let k=0;k<2;k++){const t=new Float32Array(w*h);pass(a,t,w,h,1,w);pass(t,b,h,w,w,1);a=b;b=new Float32Array(w*h)}return a}
  function levels(g){const s=Float32Array.from(g).sort(),a=s[Math.floor(s.length*.005)],b=s[Math.floor(s.length*.95)],k=255/Math.max(20,b-a);
    return g.map(v=>Math.max(0,Math.min(255,(v-a)*k)))}
  function dark(g,w,h,sens){ // темнее окружения: устойчиво к теням на фото листа
    const m=blur(g,w,h,Math.max(6,Math.round(Math.max(w,h)/28))),c=(60-sens*.5)/255*1.15,o=new Uint8Array(w*h);
    for(let i=0;i<o.length;i++)o[i]=(g[i]<m[i]*(1-c)||g[i]<25+sens*.35)?1:0;return o}
  function edges(g0,w,h,sens){
    const g=blur(g0,w,h,1),mag=new Float32Array(w*h),dir=new Uint8Array(w*h),o=new Uint8Array(w*h);
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,
      gx=g[i-w+1]+2*g[i+1]+g[i+w+1]-g[i-w-1]-2*g[i-1]-g[i+w-1],gy=g[i+w-1]+2*g[i+w]+g[i+w+1]-g[i-w-1]-2*g[i-w]-g[i-w+1];
      mag[i]=Math.hypot(gx,gy);dir[i]=Math.round(((Math.atan2(gy,gx)+Math.PI)/Math.PI*4))%4}
    const off=[1,w+1,w,w-1],hi=210-sens*1.8,lo=hi*.4,st=[];
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,m=mag[i];if(m<lo)continue;const q=off[dir[i]];
      if(m>=mag[i-q]&&m>mag[i+q]){o[i]=1;if(m>=hi){o[i]=2;st.push(i)}}}
    while(st.length){const i=st.pop();for(const q of[-w-1,-w,-w+1,-1,1,w-1,w,w+1])if(o[i+q]==1){o[i+q]=2;st.push(i+q)}}
    for(let i=0;i<o.length;i++)o[i]=o[i]==2?1:0;return o}
  function clean(b,w,h,min){ // убрать соринки
    const seen=new Uint8Array(b.length);for(let i=0;i<b.length;i++)if(b[i]&&!seen[i]){const c=[i];seen[i]=1;
      for(let k=0;k<c.length;k++){const p=c[k],x=p%w;for(let dy=-w;dy<=w;dy+=w)for(let dx=-1;dx<=1;dx++){if(x+dx<0||x+dx>=w)continue;const q=p+dy+dx;if(q>=0&&q<b.length&&b[q]&&!seen[q]){seen[q]=1;c.push(q)}}}
      if(c.length<min)for(const p of c)b[p]=0}}
  function thin(b,w,h){ // Чжан — Суэнь
    for(let i=0;i<w;i++)b[i]=b[(h-1)*w+i]=0;for(let j=0;j<h;j++)b[j*w]=b[j*w+w-1]=0;
    let P=[];for(let i=0;i<b.length;i++)if(b[i])P.push(i);let ch=true;
    while(ch){ch=false;for(let s=0;s<2;s++){const del=[];for(const i of P){if(!b[i])continue;
      const p=[b[i-w],b[i-w+1],b[i+1],b[i+w+1],b[i+w],b[i+w-1],b[i-1],b[i-w-1]];let n=0,t=0;
      for(let k=0;k<8;k++){n+=p[k];if(!p[k]&&p[(k+1)%8])t++}
      if(n<2||n>6||t!=1)continue;
      if(s?(p[0]*p[2]*p[6]||p[0]*p[4]*p[6]):(p[0]*p[2]*p[4]||p[2]*p[4]*p[6]))continue;del.push(i)}
      if(del.length){ch=true;for(const i of del)b[i]=0}}
      P=P.filter(i=>b[i])}}
  function trace(b,w){
    const D=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
    const nb=i=>{const r=[];for(const[x,y]of D){const q=i+y*w+x;if(!b[q])continue;if(x&&y&&(b[i+x]||b[i+y*w]))continue;r.push(q)}return r};
    const used=new Set(),key=(a,c)=>a<c?a*1e7+c:c*1e7+a,out=[],N=[];
    for(let i=0;i<b.length;i++)if(b[i])N.push(i);
    const walk=(a,c)=>{const p=[a,c];used.add(key(a,c));let prev=a,cur=c;for(;;){const n=nb(cur);if(n.length!=2)break;const x=n[0]==prev?n[1]:n[0];if(used.has(key(cur,x)))break;used.add(key(cur,x));p.push(x);prev=cur;cur=x}return p};
    const deg=new Map();for(const i of N)deg.set(i,nb(i));
    for(const i of N){const n=deg.get(i);if(n.length!=2)for(const c of n)if(!used.has(key(i,c)))out.push({p:walk(i,c),a:n.length,b:0})}
    for(const i of N){const n=deg.get(i);if(n.length==2)for(const c of n)if(!used.has(key(i,c)))out.push({p:walk(i,c),a:2,b:2})}
    for(const o of out)if(!o.b)o.b=deg.get(o.p[o.p.length-1]).length;
    return out.map(o=>({a:o.a,b:o.b,p:o.p.map(i=>[i%w+.5,Math.floor(i/w)+.5])}))}
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function join(L,r){ // соединить концы, где линия идёт дальше прямо: меньше подъёмов ручки
    const A=L.map(p=>p),cell=p=>Math.floor(p[0]/r)+','+Math.floor(p[1]/r);let ends=new Map();
    const add=(i,e)=>{const p=e?A[i][A[i].length-1]:A[i][0],k=cell(p);(ends.get(k)||ends.set(k,[]).get(k)).push([i,e])};
    const rem=(i,e)=>{const p=e?A[i][A[i].length-1]:A[i][0],k=cell(p),a=ends.get(k);if(a){const j=a.findIndex(q=>q[0]==i&&q[1]==e);if(j>=0)a.splice(j,1)}};
    A.forEach((p,i)=>{add(i,0);add(i,1)});
    const out=(p,e)=>{const n=p.length,k=Math.min(6,n-1),a=e?p[n-1]:p[0],b=e?p[n-1-k]:p[k],d=dist(a,b)||1;return[(a[0]-b[0])/d,(a[1]-b[1])/d]};
    for(let i=0;i<A.length;i++){for(let e=1;e>=0;){if(!A[i])break;const p=A[i],q=e?p[p.length-1]:p[0],v=out(p,e);let best=null,bs=.2;
      const cx=Math.floor(q[0]/r),cy=Math.floor(q[1]/r);
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(const[j,f]of ends.get((cx+x)+','+(cy+y))||[]){if(j==i)continue;const o=A[j],t=f?o[o.length-1]:o[0];if(dist(t,q)>r)continue;const u=out(o,f),s=-(u[0]*v[0]+u[1]*v[1]);if(s>bs){bs=s;best=[j,f]}}
      if(!best){e--;continue}
      const[j,f]=best;for(const z of[0,1]){rem(i,z);rem(j,z)}
      const o=f?A[j].slice().reverse():A[j];A[i]=e?p.concat(o):o.slice().reverse().concat(p);A[j]=null;add(i,0);add(i,1)}}
    return A.filter(Boolean)}
  function smooth(p,n){const cl=p.length>8&&dist(p[0],p[p.length-1])<2;for(;n--;){const q=p.map(a=>a.slice()),L=p.length;
      for(let i=0;i<L;i++){if(!cl&&(i==0||i==L-1))continue;const a=p[(i-1+L)%L],b=p[i],c=p[(i+1)%L];q[i]=[(a[0]+2*b[0]+c[0])/4,(a[1]+2*b[1]+c[1])/4]}
      if(cl)q[L-1]=q[0].slice();p=q}return p}
  function rdp(p,e){if(p.length<3)return p;const keep=new Uint8Array(p.length),st=[[0,p.length-1]];keep[0]=keep[p.length-1]=1;
    while(st.length){const[a,b]=st.pop();let m=0,k=-1;const[x,y]=p[a],dx=p[b][0]-x,dy=p[b][1]-y,l=Math.hypot(dx,dy);
      for(let i=a+1;i<b;i++){const d=l<1e-6?dist(p[i],p[a]):Math.abs(dx*(p[i][1]-y)-dy*(p[i][0]-x))/l;if(d>m){m=d;k=i}}
      if(m>e){keep[k]=1;st.push([a,k],[k,b])}}return p.filter((_,i)=>keep[i])}
  const len=p=>{let s=0;for(let i=1;i<p.length;i++)s+=dist(p[i],p[i-1]);return s};
  function order(L){ // ближайший следующий штрих, чтобы меньше ездить вхолостую
    const left=L.slice(),out=[];let c=[0,0];while(left.length){let b=0,bd=1e9,rv=false;for(let i=0;i<left.length;i++){const p=left[i],d=dist(p[0],c),e=dist(p[p.length-1],c);if(d<bd){bd=d;b=i;rv=false}if(e<bd){bd=e;b=i;rv=true}}
      const p=left[b];left[b]=left[left.length-1];left.pop();if(rv)p.reverse();out.push(p);c=p[p.length-1]}return out}
  function hatch(g0,w,h,step,sens){const g=blur(g0,w,h,2),out=[],sh=(sens-50)/200,R2=Math.SQRT1_2;
    [[.28,R2,R2],[.5,R2,-R2],[.7,1,0],[.86,0,1]].forEach(([t,ux,uy],lv)=>{t=Math.max(.08,t-sh);const nx=-uy,ny=ux,D=Math.hypot(w,h),cx=w/2,cy=h/2;let odd=0;
      for(let o=-D/2+(lv%2)*step/2;o<D/2;o+=step){let cur=null,gap=0;const row=[];
        for(let s=-D/2;s<D/2;s+=1){const x=cx+ux*s+nx*o,y=cy+uy*s+ny*o,ix=Math.floor(x),iy=Math.floor(y),on=ix>=0&&iy>=0&&ix<w&&iy<h&&1-g[iy*w+ix]/255>t;
          if(on){if(!cur)cur=[[x,y],[x,y]];cur[1]=[x,y];gap=0}else if(cur&&++gap>2){row.push(cur);cur=null}}
        if(cur)row.push(cur);const good=row.filter(p=>dist(p[0],p[1])>step*.9);if(odd++%2){good.reverse();good.forEach(p=>p.reverse())}out.push(...good)}});return out}
  function run(data,w,h,o){ // o: mode lines|edges|hatch, sens 0..100, detail 0..100, invert
    let g=levels(gray(data,w,h));if(o.invert)g=g.map(v=>255-v);
    const scale=Math.max(w,h)/700,min=(o.mode=='lines'?1.5+(100-o.detail)*.1:3+(100-o.detail)*.35)*scale;let L=[];
    const vec=(b,m)=>{clean(b,w,h,Math.max(3,m));thin(b,w,h);let t=trace(b,w);
      t=t.filter(q=>!((q.a==1&&q.b>2||q.b==1&&q.a>2)&&len(q.p)<6*scale)).map(q=>q.p); // короткие усики у развилок
      return join(t,3).filter(p=>len(p)>=m).map(p=>rdp(smooth(p,2),.55*scale))};
    if(o.mode=='lines')L=vec(dark(g,w,h,o.sens),min);
    else if(o.mode=='edges')L=vec(edges(g,w,h,o.sens),min*1.3);
    else L=vec(edges(g,w,h,o.sens*.6),min*2.2).concat(hatch(g,w,h,(15-o.detail*.09)*scale,o.sens));
    if(o.mode=='hatch'){const n=L.length;return pack(L,w,h)}
    return pack(order(L),w,h)}
  function pack(L,w,h){ // обрезать по рисунку
    let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of L)for(const[x,y]of p){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
    if(!L.length)return{w:1,h:1,s:[],ox:0,oy:0};
    return{w:Math.max(1,c-a),h:Math.max(1,d-b),ox:a,oy:b,s:L.map(p=>p.flatMap(([x,y])=>[+(x-a).toFixed(2),+(y-b).toFixed(2)]))}}
  return{run,rdp,smooth,pack,order,len}})();
