/* График функции и точек -> линии. Формулы разбираются здесь, без eval. */
const GRAPH=(()=>{
  const FN={sin:Math.sin,cos:Math.cos,tg:Math.tan,tan:Math.tan,ctg:x=>1/Math.tan(x),cot:x=>1/Math.tan(x),arcsin:Math.asin,asin:Math.asin,arccos:Math.acos,acos:Math.acos,arctg:Math.atan,atan:Math.atan,
    sh:Math.sinh,ch:Math.cosh,th:Math.tanh,ln:Math.log,lg:Math.log10,log:Math.log10,exp:Math.exp,sqrt:Math.sqrt,'√':Math.sqrt,abs:Math.abs,sign:Math.sign};
  function parse(src){
    let s=src.toLowerCase().replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=/,'').replace(/х/g,'x').replace(/−|–/g,'-').replace(/[·×]/g,'*').replace(/[÷:]/g,'/').replace(/(\d),(\d)/g,'$1.$2').replace(/²/g,'^2').replace(/³/g,'^3').replace(/π/g,' pi ');
    const T=[];const re=/\s*(\d+\.?\d*|\.\d+|[a-zа-я]+|√|[-+*\/^()|])/gy;let m;re.lastIndex=0;let pos=0;
    while(pos<s.length&&(re.lastIndex=pos,m=re.exec(s))){pos=re.lastIndex;let t=m[1];
      if(/^[a-z]/.test(t)&&!FN[t]&&t!='x'&&t!='pi'&&t!='e'){ // xsin, xe...
        while(t){const k=['pi',...Object.keys(FN),'x','e'].sort((a,b)=>b.length-a.length).find(k=>t.startsWith(k));if(!k)throw Error('Не понимаю «'+t+'»');T.push(k);t=t.slice(k.length)}}
      else T.push(t)}
    if(s.slice(pos).trim())throw Error('Не понимаю «'+s.slice(pos).trim()+'»');if(!T.length)throw Error('Пустая формула');
    let i=0,bar=0;const sum=()=>{let a=mul();while(T[i]=='+'||T[i]=='-'){const o=T[i++],l=a,r=mul();a=o=='+'?x=>l(x)+r(x):x=>l(x)-r(x)}return a};
    const start=t=>t!==undefined&&(/^[\d.a-z√(]/.test(t)||(t=='|'&&!bar));
    const mul=()=>{let a=un();for(;;){const l=a;if(T[i]=='*'){i++;const r=un();a=x=>l(x)*r(x)}else if(T[i]=='/'){i++;const r=un();a=x=>l(x)/r(x)}else if(start(T[i])){const r=pow();a=x=>l(x)*r(x)}else return a}};
    const un=()=>{if(T[i]=='-'){i++;const a=un();return x=>-a(x)}if(T[i]=='+'){i++;return un()}return pow()};
    const pow=()=>{const a=atom();if(T[i]=='^'){i++;const b=un();return x=>{const v=a(x),p=b(x);if(v<0){const q=Math.round(1/p);if(Math.abs(1/p-q)<1e-9&&q%2)return-Math.pow(-v,p)}return Math.pow(v,p)}}return a};
    const atom=()=>{const t=T[i++];if(t===undefined)throw Error('Формула не закончена');if(/^[\d.]/.test(t)){const v=+t;return()=>v}
      if(t=='x')return x=>x;if(t=='pi')return()=>Math.PI;if(t=='e')return()=>Math.E;
      if(FN[t]){let p=null;if(T[i]=='^'){i++;p=atom()}const a=T[i]=='('?atom():argm(),f=FN[t];return p?x=>Math.pow(f(a(x)),p(x)):x=>f(a(x))}
      if(t=='('){const b=bar;bar=0;const a=sum();bar=b;if(T[i++]!=')')throw Error('Не закрыта скобка');return a}
      if(t=='|'){bar++;const a=sum();if(T[i++]!='|')throw Error('Не закрыт модуль');bar--;return x=>Math.abs(a(x))}
      throw Error('Не понимаю «'+t+'»')};
    const argm=()=>{let a=pow();while(start(T[i])&&!FN[T[i]]){const l=a,r=pow();a=x=>l(x)*r(x)}return a}; // sin 2x
    const f=sum();if(i<T.length)throw Error('Лишнее в формуле: «'+T.slice(i).join('')+'»');return f}
  function nice(r,n){const s=r/n,p=Math.pow(10,Math.floor(Math.log10(s))),q=s/p;return p*(q<1.5?1:q<3.5?2:q<7.5?5:10)}
  const num=v=>{const s=String(+v.toPrecision(6));return s.replace('.',',')};
  function points(t){return t.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const a=l.replace(/(\d),(\d)/g,'$1.$2').split(/[\s;,|]+/).map(Number);if(a.length<2||a.some(isNaN))throw Error('Не понимаю точку «'+l+'». Пиши так: 1 2,5');return[a[0],a[1]]})}
  function build(o,text){ // text(str,x,y,size,align)->штрихи; размеры в мм при ширине 100
    const fs=o.f.split('\n').map(s=>s.trim()).filter(Boolean).map(parse),pt=points(o.pts||'');if(!fs.length&&!pt.length)throw Error('Впиши формулу или точки');
    const n=v=>v===''||v==null?null:+String(v).replace(',','.');let x0=n(o.x0),x1=n(o.x1),y0=n(o.y0),y1=n(o.y1);
    if([x0,x1,y0,y1].some(v=>v!=null&&isNaN(v)))throw Error('Границы должны быть числами');
    if(!fs.length){const X=pt.map(p=>p[0]);if(x0==null)x0=Math.min(0,...X);if(x1==null)x1=Math.max(0,...X)}
    if(x0==null)x0=-5;if(x1==null)x1=5;if(!(x1>x0))throw Error('Правая граница X должна быть больше левой');
    const N=600,S=fs.map(f=>Array.from({length:N+1},(_,i)=>{const x=x0+(x1-x0)*i/N;return[x,f(x)]}));
    if(y0==null||y1==null){let v=[...S.flat().map(p=>p[1]).filter(Number.isFinite),...pt.map(p=>p[1])].sort((a,b)=>a-b);if(!v.length)throw Error('На этом отрезке функция не определена');
      let a=v[0],b=v[v.length-1],q1=v[Math.floor(v.length*.06)],q2=v[Math.floor(v.length*.94)];if(b-a>5*(q2-q1)&&q2>q1){a=q1;b=q2}
      if(a>0&&a<b*.6)a=0;if(b<0&&b>a*.6)b=0;if(b-a<1e-9){a-=1;b+=1}const m=(b-a)*.06;if(y0==null)y0=a==0?0:a-m;if(y1==null)y1=b==0?0:b+m}
    if(!(y1>y0))throw Error('Верхняя граница Y должна быть больше нижней');
    const W=100,H=+o.h||65,X=v=>(v-x0)/(x1-x0)*W,Y=v=>H-(v-y0)/(y1-y0)*H,out=[],line=(...p)=>out.push(p);
    const ax=x0<=0&&x1>=0?X(0):(x0>0?0:W),ay=y0<=0&&y1>=0?Y(0):(y0>0?H:0),sx=nice(x1-x0,8),sy=nice(y1-y0,6),z=2.6;
    const ticks=(a,b,s)=>{const r=[];for(let k=Math.ceil(a/s-1e-9);k*s<=b+1e-9*s;k++)r.push(k*s);return r};
    if(o.grid){for(const v of ticks(x0,x1,sx))line(X(v),0,X(v),H);for(const v of ticks(y0,y1,sy))line(0,Y(v),W,Y(v))}
    line(-2,ay,W+5,ay);line(W+3,ay-1.1,W+5,ay,W+3,ay+1.1);line(ax,H+2,ax,-5);line(ax-1.1,-3,ax,-5,ax+1.1,-3);
    const z0=x0<=0&&x1>=0&&y0<=0&&y1>=0;
    for(const v of ticks(x0,x1,sx)){if(Math.abs(v)<sx*1e-6&&z0)continue;if(!o.grid)line(X(v),ay-.9,X(v),ay+.9);if(X(v)<W-(o.nx||'x').length*2.2-1)out.push(...(o.grid?text(num(v),X(v)-.9,ay+1.4+z,z,'r'):text(num(v),X(v),ay+1.6+z,z,'c')))}
    for(const v of ticks(y0,y1,sy)){if(Math.abs(v)<sy*1e-6&&z0)continue;if(!o.grid)line(ax-.9,Y(v),ax+.9,Y(v));out.push(...(o.grid?text(num(v),ax-1,Y(v)-.9,z,'r'):text(num(v),ax-1.8,Y(v)+z/2,z,'r')))}
    if(z0)out.push(...text('0',ax-1.4,ay+1.6+z,z,'r'));
    out.push(...text(o.nx||'x',W+5,ay+1.8+z*1.2,z*1.2,'r'),...text(o.ny||'y',ax+2.2,-2.2,z*1.2,'l'));
    for(const s of S){let cur=[];const end=()=>{if(cur.length>2)out.push(IMG.rdp(cur,.06).flat());cur=[]};
      for(let i=0;i<s.length;i++){const[x,y]=s[i];if(!Number.isFinite(y)){end();continue}
        const p=i?s[i-1]:null,inn=y>=y0&&y<=y1;
        if(p&&Number.isFinite(p[1])){const pi=p[1]>=y0&&p[1]<=y1;
          if(!pi&&!inn&&(p[1]<y0)!=(y<y0)){end();continue}
          if(pi!=inn){const L=(pi?y:p[1])>y1?y1:y0,t=(L-p[1])/(y-p[1]),q=[X(p[0]+(x-p[0])*t),Y(L)];if(pi){cur.push(q);end();continue}cur.push(q)}}
        if(inn)cur.push([X(x),Y(y)])}end()}
    if(pt.length){const q=pt.filter(p=>p[0]>=x0&&p[0]<=x1&&p[1]>=y0&&p[1]<=y1).map(p=>[X(p[0]),Y(p[1])]);if(o.joinp&&q.length>1)out.push(q.flat());
      for(const[x,y]of q){line(x-1,y-1,x+1,y+1);line(x-1,y+1,x+1,y-1)}}
    return IMG.pack(out.map(p=>{const r=[];for(let i=0;i<p.length;i+=2)r.push([p[i],p[i+1]]);return r}),1,1)}
  return{build,parse}})();
