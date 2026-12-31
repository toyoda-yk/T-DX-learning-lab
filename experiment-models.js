const table=(columns,rows)=>({columns,rows});
const pair=(...rows)=>table(['条件','値'],rows);
const integers=(a,min,max)=>Array.isArray(a)&&a.every(v=>Number.isInteger(v)&&v>=min&&v<=max);
const length=(a,n,min=0,max=100000)=>integers(a,min,max)&&a.length===n;
const boardTable=(mask,x,y)=>{
  const rows=Array.from({length:3},(_,r)=>[r+1,...Array.from({length:3},(_,c)=>{
    const mark=mask&(1<<(r*3+c))?'穴':'・';
    return x===c&&y===r?'基準 '+mark:mark;
  })]);
  return table(['行＼列',1,2,3],rows);
};
const neighborList=(mask,x,y)=>Array.from({length:9},(_,i)=>[i%3-1,Math.floor(i/3)-1]).filter(([dx,dy])=>dx||dy)
  .map(([dx,dy])=>{
    const nx=x+dx, ny=y+dy;
    const inside=nx>=0&&nx<3&&ny>=0&&ny<3;
    return {dx,dy,nx,ny,inside,hole:inside&&Boolean(mask&(1<<(ny*3+nx)))};
  });
// 添字は0始まり、返す位置は1始まり。比較の記録と位置の確定を分ける。
export function scanFrames(text,key,limit='safe',all=false){
  const a=Array.from(text),b=Array.from(key),frames=[],positions=[];
  const last=a.length-b.length,end=limit==='wide'?a.length-1:last-(limit==='short'?1:0);
  let comparisons=0;
  function finish(result){return {frames,result,comparisons,last,end,positions};}
  if(!b.length)return finish('語を入力');
  for(let i=0;i<=end;i++){
    for(let j=0;j<b.length;j++){
      if(i+j>=a.length){
        frames.push({i,j,line:3,note:'範囲外で停止'});
        return finish('範囲外');
      }
      comparisons++;
      const same=a[i+j]===b[j];
      frames.push({i,j,line:3,note:same?'一致':'不一致'});
      if(!same){
        frames.push({i,j,line:4,note:'内側を抜ける'});
        break;
      }
      if(j===b.length-1){
        positions.push(i+1);
        frames.push({i,j,line:5,position:i+1,note:all?'位置を記録':'全一致で終了'});
        if(!all)return finish(i+1);
        frames.push({i,j,line:6,note:i<end?'開始添字を1増やして続ける':'最後の候補まで確認'});
      }
    }
  }
  frames.push({line:7,note:'全候補が終了'});
  return finish(positions.length?positions.join('・'):'一致なし');
}
export const scanSamples=[['ABACABA','CAB'],['KLMK','KN'],['RIVER','ER']];

// 4月から9月まで。1日1ファイル。月ごと・保存の種類ごとに別の媒体へ追記。
const archiveMonths=[30,31,30,31,31,30];
export const archiveSpan=archiveMonths.reduce((n,d)=>n+d,0);
export function archiveDays(initial,delta,mode,count){
  const days=[];
  for(const [m,length] of archiveMonths.entries()){
    const start=days.length;
    for(let d=1;d<=length&&days.length<count;d++){
      const i=days.length,month=m+4,base=mode===0?i:start;
      const kind=i===base?'全体':mode===1?'差分':'増分';
      days.push({month,day:d,date:month+'/'+d,base,kind,medium:month+'月・'+kind,
        size:i===base?initial+i*delta:mode===1?(i-base)*delta:delta});
    }
  }
  return days;
}
export function archiveNeed(days,i,mode){
  const base=days[i].base;
  return base===i?[i]:mode===1?[base,i]:Array.from({length:i-base+1},(_,k)=>base+k);
}
export function archiveQuarter(days,end){
  const {month,day}=days[end];
  if(month<7)return -1;
  const d=Math.min(day,archiveMonths[month-7]);
  return days.findIndex(item=>item.month===month-3&&item.day===d);
}
export function archivePlan(days,from,to,mode,removed=new Set()){
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<from||to>=days.length)throw Error('復元期間を確認してください。');
  const media=new Map(),files=new Set(),blocked=[],required=new Set();
  for(let i=0;i<=to;i++){
    const d=days[i];
    if(!media.has(d.medium))media.set(d.medium,{id:d.medium,month:d.month,kind:d.kind,files:[],needed:[]});
    media.get(d.medium).files.push(i);
    if(i<from)continue;
    const need=archiveNeed(days,i,mode);
    if(need.some(k=>removed.has(days[k].medium)))blocked.push(i);
    for(const k of need)files.add(k);
  }
  for(const k of files){
    const id=days[k].medium;
    required.add(id);
    media.get(id).needed.push(k);
  }
  return {media:[...media.values()],files,required,blocked};
}
export function deviceCounts(n,r){
  // 端末ID・端末名・室ID・室名・内線。R1から順番に割り当てる。
  return [5*n,3*n+3*r,Math.ceil(n/r)];
}
export function byteSteps(start,size,count,loss,delay,timeout){
  const rows=[['A → B','SYN','接続要求'],['B → A','SYN + ACK','要求と確認'],['A → B','ACK','確認']];
  for(let i=0;i<count;i++){
    const first=start+i*size,next=first+size,range=first+'〜'+(next-1);
    const lost=i===0?loss:'none';
    rows.push(['A → B',range,size+' B 送信']);
    if(lost!=='data')rows.push(['B 受信',range,'次は '+next],['B → A','ACK '+next,lost==='ack'?'途中で消失':'応答を送信']);
    else rows.push(['途中で消失',range,'B に未着']);
    if(lost!=='none'||delay>timeout){
      rows.push(['A 待機',timeout+' 秒','期限到達'],['A → B',range,'同じ範囲を再送']);
      if(lost!=='none')rows.push(['B 受信',range,lost==='data'?'初回受信':'重複を除外'],['B → A','ACK '+next,'再応答']);
      else rows.push(['A 受信','ACK '+next,delay+' 秒で元の応答が到着']);
    }
    if(lost!=='none'||delay<=timeout)rows.push(['A 受信','ACK '+next,'確認済み']);
  }
  return rows;
}
const models={
  wordScan:{
    valid:a=>length(a,2,0,3)&&a[0]>0&&a[1]<3,
    run([,k]){
      const [text,word]=scanSamples[k],s=scanFrames(text,word);
      return {value:s.comparisons,before:pair(['本文',text],['語',word]),after:pair(['結果',s.result]),detail:'比較した文字の組数を数えます。'};
    }
  },
  devices:{
    valid:a=>length(a,3,1,12)&&a[0]<=4&&a[2]<=a[1]&&a[2]<=4,
    run([,n,r]){
      const [one,two]=deviceCounts(n,r);
      return {value:two,before:pair(['端末',n],['室',r]),after:pair(['一表',one],['分離後',two]),detail:'端末と室にそれぞれ3列を使います。'};
    }
  },
  byteFlow:{
    valid:a=>length(a,3,1,999)&&a[0]<=4,
    run([,start,n]){
      return {value:start+n,before:pair(['開始',start],['長さ',n]),after:pair(['末尾',start+n-1],['次',start+n]),detail:'次に欲しい番号を知らせます。'};
    }
  },
  segments:{
    valid:a=>length(a,1,0,65535),
    run([n]){
      return {value:n,before:pair(['2進',n.toString(2).padStart(16,'0')]),after:pair(['16進',n.toString(16).padStart(4,'0').toUpperCase()]),detail:'4ビットずつ区切ります。'};
    }
  },
  snapshots:{
    valid:a=>length(a,3,0,50)&&a[0]>0&&a[1]<=9&&a[2]<=2,
    run([initial,delta,mode]){
      const days=archiveDays(initial,delta,mode,4);
      return {value:days.reduce((s,d)=>s+d.size,0),before:pair(['初日',initial],['日々の追加',delta]),after:table(['日付','GB'],days.map(d=>[d.date,d.size])),detail:'最初の4日間の保存量を合計します。'};
    }
  },
  flags:{
    valid:a=>length(a,1,0,255),
    run([n]){
      const bits=n.toString(2).padStart(8,'0');
      return {value:n,before:pair(['点灯状態',bits]),after:table(['上位4灯','下位4灯','16進'],[[bits.slice(0,4),bits.slice(4),n.toString(16).padStart(2,'0').toUpperCase()]]),detail:'左の4灯と右の4灯が、それぞれ16進の1桁に対応します。'};
    }
  },
  drawdown:{
    valid:a=>[5,6].includes(a.length)&&integers(a,0,100),
    run(a){
      let peak=a[0],value=0;
      const rows=a.map((n,i)=>{
        peak=Math.max(peak,n);
        value=Math.max(value,peak-n);
        return [i+1,n,peak,peak-n,value];
      });
      return {value,before:pair(['水量（L）',a.join(' → ')]),after:table(['日','量','最高','下落','最大幅'],rows),detail:'各日までの最高水量と当日の差を求め、最も大きい差を残します。'};
    }
  },
  chance:{
    valid:a=>length(a,2,0,100)&&a[0]>=1&&a[0]<=6,
    run([n,percent]){
      // 整数の重みを使う。全経路の重みは最大でも 100^6 なので正確に保持できる。
      const mass=Array(n+1).fill(0);
      mass[0]=1;
      for(let t=1;t<=n;t++)for(let k=t;k>=0;k--)
        mass[k]=mass[k]*(100-percent)+(mass[k-1]||0)*percent;
      const pct=x=>x/100**(n-1);
      const rows=mass.map((x,k)=>[k,n-k,4*k-n,pct(x)]);
      return {value:pct(mass.reduce((s,x,k)=>s+(4*k>n?x:0),0)),before:pair(['回数',n],['当たり（%）',percent]),after:table(['当','外','点','確率（%）'],rows),detail:'当たりが1回増えると外れが1回減り、合計は4点上がります。正の点数になる行の確率を合計します。0%は起こらない場合です。どんなに小さくても、0%より大きければ起こる可能性があります。'};
    }
  },
  arrayWalk:{
    valid:a=>integers(a,0,9)&&a.length>=2&&a.length<=6,
    run(a){
      const out=[],rows=[];
      a.forEach((x,i)=>{
        rows.push(['読む',i+1,x,'—',out.join(',')||'空']);
        out.push(2*x);
        rows.push(['追加',i+1,x,2*x,out.join(',')]);
      });
      return {value:out.at(-1),before:pair(['入力',a.join(',')]),after:table(['処理','位置','値','倍','保存列'],rows),detail:'添字は1から。元の値が同じでも位置ごとに1回追加します。',program:'各 i を 1 から 要素数 まで：\n  x ← 入力[i]\n  末尾に追加(出力, 2 × x)'};
    }
  },
  loopWalk:{
    valid:a=>length(a,2,0,4)&&a[0]>0&&a[1]<=2,
    run([step,pos]){
      let n=1,v='—',value;
      const rows=[],record=(line,out='—')=>rows.push([line,n,v,out]);
      const show=()=>{value=n;record('表示',n+' と '+v);};
      while(n<=7){
        record('判定 ○');
        v=5*n+2;record('計算');
        if(pos===0)show();
        n+=step;record('更新');
        if(pos===1)show();
      }
      record('判定 ×');
      if(pos===2)show();
      const program=['n ← 1','n ≤ 7 の間：','  料金 ← 5 × n + 2','  n ← n + '+step];
      program.splice(pos?4:3,0,(pos===2?'':'  ')+'表示(n,料金)');
      return {value,program:program.join('\n'),before:pair(['刻み',step]),after:table(['行','n','料金','表示'],rows),detail:'料金が変わるのは計算行だけです。更新後に表示すると、次の番号と前の料金が並びます。計算回数は '+rows.filter(r=>r[0]==='計算').length+' 回です。'};
    }
  },
  filterWalk:{
    valid:a=>length(a,2,0,5)&&a[1]<=1,
    run([d,inclusive]){
      const a=[2,4,5,6,8,9],out=[];
      const rows=a.map(x=>{
        const gap=Math.abs(x-6),ok=inclusive?gap<=d:gap<d;
        if(ok)out.push(x);
        return [x,gap,ok?'追加':'通過',out.join(',')||'空'];
      });
      return {value:out.length,before:pair(['明るさ',a.join(',')]),program:'各 x について：\n  もし |x − 6| '+(inclusive?'≤':'<')+' '+d+' なら\n    末尾に追加(列, x)',after:table(['値','差の絶対値','判定','保存列'],rows),detail:out.length?'添字1の値は '+out[0]+'、添字'+out.length+'の値は '+out.at(-1)+'。保存した順に位置が決まります。':'空の列には先頭も末尾もありません。'};
    }
  },
  gridWalk:{
    valid:a=>length(a,1,1,8),
    run([step]){
      let value=0;
      const rows=[];
      for(let x=1;x<=19;x+=step){
        const hit=x===7||x===16;
        if(hit)value++;
        rows.push([x,hit?'発見':'なし',value]);
      }
      return {value,before:pair(['目印','7, 16']),after:table(['調べた位置','目印','累計'],rows),program:'位置 ← 1\n位置 ≤ 19 の間：\n  目印を確認(位置)\n  位置 ← 位置 + '+step,detail:'出発点から目印までの距離が刻み幅の整数倍のときだけ、その位置を調べます。'};
    }
  },
  linearChange:{
    // 4項目は [傾きの10倍, 切片, 横の移動量, 開始位置]。従来の3項目は整数の傾きで開始位置2。
    valid:a=>a.length===3?length(a,3,-3,20)&&a[0]<=3&&a[1]>=0&&a[2]>=1&&a[2]<=8:
      length(a,4,-30,100)&&a[0]<=30&&a[1]>=0&&a[2]>=1&&a[2]<=20&&a[3]>=0&&a[3]<=20,
    run(a){
      const [slope10,b,d,start]=linearControls(a);
      const pts=[start,start+d].map(x=>[x,(slope10*x+10*b)/10]);
      return {value:slope10*d/10,pts,before:pair(['予測式','y = '+slope10/10+' × x + '+b]),after:table(['x','予測値'],pts),detail:'予測値の差は傾き × 横の移動量です。切片を動かすと両方の高さが同じだけ変わります。'};
    }
  },
  sharePlot:{
    valid:a=>length(a,2,0,1),
    run([ratio,vary]){
      const rows=[1,2,3,4].map(k=>{
        const total=vary?20*k:80,a=k*(k+1)*2,b=k*(11-k);
        return [k,total,a,b,100*a/total,100*b/total];
      });
      const pts=rows.map(r=>r.slice(ratio?4:2,ratio?6:4));
      return {value:pts.at(-1)[1],pts,before:pair(['単位',ratio?'%':'人']),after:table(['期','全体','A人','B人','A%','B%'],rows),detail:'分母が一定なら両軸を同じ倍率で変換します。全体が変わると、人数が増えても占める割合が下がる場合があります。'};
    }
  },

  transaction:{
    valid:a=>length(a,1,0,2),
    run([stop]){
      const stages=[['開始','下書き','旧版'],['処理1完了','控え','旧版'],['処理2完了','控え','新版']];
      return {value:stages[stop][2],before:table(['処理','指示'],[['処理1','下書きを控えに移す'],['処理2','台帳を更新する'],['中断','完了した処理は '+stop+' 件']]),after:table(['時点','残るファイル','台帳'],stages.slice(0,stop+1)),detail:'処理が一つ終わるたびに、ファイルの状態と台帳の版を別々に記録しました。'};
    }
  },
  parity:{
    valid:a=>length(a,2,0,5),
    run([bits,flip]){
      const clean=Array.from({length:2},(_,y)=>Array.from({length:3},(_,x)=>(bits+2*y+3*x)%5>1?1:0));
      const p=values=>values.reduce((s,n)=>s+n,0)%2;
      const received=clean.map((row,y)=>[...row.map((v,x)=>3*y+x===flip?1-v:v),p(row)]);
      const checks=[0,1,2].map(x=>p(clean.map(row=>row[x])));
      const row=received.findIndex(p), col=checks.findIndex((v,x)=>p([...received.map(r=>r[x]),v]));
      const repaired=[...received[row].slice(0,3)];repaired[col]=1-repaired[col];
      const value=parseInt(repaired.join(''),2);
      return {value,before:table(['行＼列',1,2,3,'行検査'],[...received.map((r,i)=>[i+1,...r]),['列検査',...checks,'—']]),after:pair(['異常行',row+1],['異常列',col+1],['訂正後のデータ',repaired.join('')],['十進数',value]),detail:'検査欄を含めて偶奇を調べ、交点を反転。十進数への変換では検査欄を外します。'};
    }
  },
  pc:{
    valid:a=>length(a,6,1,64),
    run([a,b,c,d,e,f]){
      const scores=(cpu,ram,price)=>[cpu>=30?5:2,ram>=16?4:1,price<=10?3:-2];
      const one=scores(a,b,e),two=scores(c,d,f);
      const x=one.reduce((s,n)=>s+n,0),y=two.reduce((s,n)=>s+n,0);
      const value=x===y?'同点':x>y?'PC A':'PC B';
      return {value,before:table(['候補','CPU（GHz）','主記憶（GB）','価格（万円）'],[['PC A',a/10,b,e],['PC B',c/10,d,f]]),after:table(['候補','CPU点','主記憶点','価格点','合計'],[['PC A',...one,x],['PC B',...two,y]]),detail:'項目ごとの評価は同じ基準で行い、価格点は符号付きで集計しました。'};
    }
  },
  signature:{
    valid:a=>length(a,3,0,1),
    run([changed,correctKey,trusted]){
      const match=!changed&&Boolean(correctKey);
      const value=match&&trusted?'確認できる':'確認できない';
      return {value,before:pair(['受信文書',changed?'変更あり':'送信時と同じ'],['検証に使う公開鍵',correctKey?'署名用の秘密鍵と対になる':'別の鍵'],['公開鍵と差出人の関係',trusted?'信頼できる情報で確認済み':'未確認']),after:table(['段階','役割','観察'],[['送信','秘密鍵で署名','署名を作成'],['受信','選んだ公開鍵で検証',match?'検証成功':'検証失敗'],['判定','署名と差出人を照合',value]]),detail:'概念モデルです。秘密鍵で署名し、公開鍵で文書と署名を検証します。文書が変わると要約値も変わるものとして扱います。検証できても、鍵の持ち主が確認できなければ差出人まで確認したことにはなりません。'};
    }
  },
  pixels:{
    valid:a=>length(a,3,1,4096)&&a[2]>=2,
    run([w,h,colors]){
      const count=w*h, bits=Math.ceil(Math.log2(colors)), value=count*bits;
      return {value,before:pair(['幅',w],['高さ',h],['色数',colors]),after:pair(['画素数',count],['1画素に必要なビット',bits],['画像のデータ量（付加情報なし）',value+' bit']),detail:'色数を表すのに足りる最小のビット数を探し、画素数に掛けます。圧縮やヘッダーの量は含めません。'};
    }
  },
  subnet:{
    valid:a=>length(a,2,0,255)&&a[0]>=24&&a[0]<=30,
    run([prefix,last]){
      const h=32-prefix, size=2**h, low=Math.floor(last/size)*size, high=low+size-1, value=size-2;
      const mask=(256-size).toString(2).padStart(8,'0');
      const bits=last.toString(2).padStart(8,'0');
      const networkBits=8-h;
      return {value,before:pair(['参照アドレス','192.0.2.'+last],['プレフィックス長','/'+prefix]),after:pair(['末尾8ビット（アドレス）',bits.slice(0,networkBits)+'｜'+bits.slice(networkBits)],['末尾8ビット（マスク）',mask.slice(0,networkBits)+'｜'+mask.slice(networkBits)],['ネットワーク／ブロードキャスト',low+' ／ '+high],['端末に割り当てられる数',value]),detail:'1に対応する部分をネットワーク側として、ホストの組合せから両端の予約アドレスを引きます。通常のIPv4サブネットを扱います。'};
    }
  },
  hub:{
    valid:a=>length(a,4,0,30)&&a[3]>=1&&a[0]>=a[1]+a[3]&&a[2]>=a[3],
    run([a,used,b,links]){
      const x=a-used-links,y=b-links,value=x+y;
      return {value,before:table(['ハブ','総ポート','端末が使用'],[['A',a,used],['B',b,0],['A–B','接続 '+links+' 本','各接続で両端1口']]),after:table(['ハブ','端末使用','接続で使用','残り'],[['A',used,links,x],['B',0,links,y],['合計','—','—',value]]),detail:'線の両端がそれぞれ別の口を使います。途中の計算は機器ごとに行います。'};
    }
  },
  packet:{
    valid:a=>length(a,4,0,100000)&&a[0]>0&&a[1]>0,
    run([total,capacity,head,tail]){
      const count=Math.ceil(total/capacity), last=total-(count-1)*capacity, value=count*(head+tail);
      return {value,before:pair(['本体（B）',total],['1包の本体上限（B）',capacity],['1包のヘッダー（B）',head],['1包の末尾（B）',tail]),after:pair(['包の数',count],['最後の包の本体（B）',last],['1包の付加量（B）',head+tail],['総付加量（B）',value]),detail:'割り切れなければ残りを運ぶために1包追加します。本体の大小にかかわらず、各包に付加部分が付きます。'};
    }
  },
  placement:{
    valid:a=>integers(a,0,8)&&a.length>=2&&a.length<=12,
    run(a){
      const occupied=new Set();
      const rows=a.map((i,j)=>{const before=occupied.size;occupied.add(i);return [j+1,Math.floor(i/3)+1,i%3+1,occupied.size>before?'追加':'重複',occupied.size];});
      const mask=[...occupied].reduce((m,i)=>m|(1<<i),0);
      return {value:occupied.size,before:table(['試行','行','列'],rows.map(r=>r.slice(0,3))),after:table(['試行','行','列','処理','成功数'],rows),visual:boardTable(mask),detail:'出目を一つずつ再生すると、試行は毎回進み、成功数は空きマスに穴を置けたときだけ増えます。'};
    }
  },
  coordinate:{
    valid:a=>a?.length===4&&integers(a.slice(0,2),1,3)&&integers(a.slice(2),-1,1),
    run([x,y,dx,dy]){
      const nx=x+dx,ny=y+dy,value=nx>=1&&nx<=3&&ny>=1&&ny<=3?'範囲内':'範囲外';
      return {value,before:pair(['盤面の横・縦','1〜3'],['基準（横, 縦）',x+', '+y],['移動量（横, 縦）',dx+', '+dy]),beforeVisual:boardTable(0,x-1,y-1),after:table(['軸','基準','移動','候補'],[['横',x,dx,nx],['縦',y,dy,ny]]),detail:'横と縦それぞれで基準に移動量を足し、両軸を確認します。'};
    }
  },
  neighbor:{
    valid:a=>length(a,3,0,511)&&a[1]<3&&a[2]<3&&!(a[0]&(1<<(a[1]+a[2]*3))),
    run([mask,x,y]){
      const candidates=neighborList(mask,x,y),value=candidates.filter(c=>c.hole).length;
      return {value,before:boardTable(mask,x,y),after:table(['横の移動量','縦の移動量','候補','結果'],candidates.map(c=>[c.dx,c.dy,c.inside?(c.nx+1)+', '+(c.ny+1):'範囲外',c.hole?'数える':c.inside?'空き':'参照しない'])),detail:'基準は候補に含めません。範囲内の候補だけ配列を読み、穴の場合だけカウントを増やします。'};
    }
  },
  visibility:{
    valid:a=>models.neighbor.valid(a),
    run([mask,x,y]){
      const candidates=neighborList(mask,x,y), count=candidates.filter(c=>c.hole).length;
      const open=new Set([x+y*3]);
      if(count===0)for(const c of candidates)if(c.inside)open.add(c.nx+c.ny*3);
      const rows=Array.from({length:3},(_,r)=>[r+1,...Array.from({length:3},(_,c)=>open.has(r*3+c)?'開':'閉')]);
      return {value:open.size,before:boardTable(mask,x,y),after:table(['開閉＼列',1,2,3],rows),detail:'穴の位置を示す内容は保ったまま、開閉の表を別に更新します。基準に隣接する穴が0個のときだけ、ここでは周囲も開きます。'};
    }
  },
  rate:{
    valid:a=>length(a,4,1,10000)&&a[1]<=a[0]&&a[3]<=a[2],
    run([a,x,b,y]){
      const r=x/a,s=y/b,value=x*b===y*a?'同じ':x*b>y*a?'地区A':'地区B';
      return {value,before:table(['地区','母数','該当人数'],[['地区A',a,x],['地区B',b,y]]),after:table(['地区','該当人数','割合'],[['地区A',x,(r*100).toFixed(1)+'%'],['地区B',y,(s*100).toFixed(1)+'%']]),detail:'実数は人数そのもの。割合は地区ごとに異なる母数で割って比べます。'};
    }
  },
  dataQuality:{
    valid:a=>integers(a,-1,500)&&a.length>=3&&a.length<=12,
    run(a){
      const category=n=>n===-1?'欠損':n>100?'範囲外':n>85?'要確認':'通常';
      const value=a.filter(n=>n>85&&n<=100).length;
      return {value,before:table(['観測','値（%）'],a.map((n,i)=>[i+1,n===-1?'空欄':n])),after:table(['観測','分類'],a.map((n,i)=>[i+1,category(n)])),detail:'空欄だけを欠損としました。100%を超える値は範囲外です。85%を超える有効値はこの例での確認対象で、即削除する外れ値ではありません。'};
    }
  },
  scatter:{
    valid:a=>integers(a,0,10)&&a.length>=8&&a.length<=24&&a.length%2===0,
    run(a){
      const pts=Array.from({length:a.length/2},(_,i)=>[a[i*2],a[i*2+1]]);
      const cov=pts.length*pts.reduce((s,[x,y])=>s+x*y,0)-pts.reduce((s,[x])=>s+x,0)*pts.reduce((s,[,y])=>s+y,0);
      const value=cov>0?'正の傾向':cov<0?'負の傾向':'向きなし';
      return {value,before:table(['地区','横軸','縦軸'],pts.map(([x,y],i)=>[i+1,x,y])),plot:pts,after:pair(['点の単位','1点＝1地区'],['共変動の向き',value]),detail:'点の分布全体を見ます。例外が含まれても全体の向きはあり得ます。個人の傾向や原因はこの図だけでは判断できません。'};
    }
  },
  change:{
    // [モード(1～2), 開店前の100円玉, 開店前の500円玉, 客の支払い(1～3)の並び]。1個200円の独自規則。
    valid:a=>integers(a,0,30)&&a.length>=7&&a.length<=33&&a[0]>=1&&a[0]<=2&&a[2]<=10&&a.slice(3).every(p=>p>=1&&p<=3),
    run([,h0,f0,...pays]){
      let h=h0,f=f0,short=0;const rows=[];
      for(const p of pays){
        let ok=true;
        if(p===2){if(h>=3){h-=3;f++;}else ok=false;}
        else if(p===3){if(f>=1&&h>=3){h-=3;f--;}else if(f===0&&h>=8)h-=8;else ok=false;}
        else h+=2;
        if(!ok)short++;rows.push([rows.length+1,'ABC'[p-1],ok?'販売':'不足',h,f]);
      }
      return {value:short,before:pair(['開店前の100円玉',h0],['開店前の500円玉',f0],['客の並び',pays.map(p=>'ABC'[p-1]).join('')]),after:table(['客','支払い','判定','100円玉','500円玉'],rows),detail:'返せるかを判定してから枚数を更新します。不足の客では枚数を変えません。'};
    }
  },
  evaluation:{
    // 3案の [試行回数N, 不足回数の合計A, 終了時の100円玉の合計B, 終了時の500円玉の合計C]。
    valid:a=>length(a,12,0,100000)&&[0,4,8].every(k=>a[k]>=1),
    run(a){
      const plans=[0,1,2].map(k=>a.slice(k*4,k*4+4));
      const scores=plans.map(([n,x,b,c])=>n/(x*50+b+c*5));
      const value='案'+'PQR'[scores.indexOf(Math.max(...scores))];
      return {value,before:table(['案','N','A','B','C'],plans.map((p,k)=>['案'+'PQR'[k],...p])),after:table(['案','E＝N÷(A×50＋B＋C×5)'],scores.map((s,k)=>['案'+'PQR'[k],s.toFixed(4)])),detail:'不足を重く見て、硬貨は金額の比で重み付けし、1回あたりにそろえてから逆数で大小の向きをそろえます。'};
    }
  },
  streaming:{
    // [再生時間(秒), 1秒あたりのデータ量(0.1MB単位), 通信速度(Mbps), 再生前に受信する時間(秒)]。
    valid:a=>length(a,4,0,1000)&&a[0]>=10&&a[0]<=600&&a[1]>=1&&a[2]>=1&&a[3]<=600,
    run([seconds,rate10,mbps,wait]){
      const speed=mbps/8,total=rate10/10*seconds,download=total/speed,value=Math.max(0,download-seconds);
      return {value,before:pair(['再生時間',seconds+' 秒'],['1秒あたりのデータ量',rate10/10+' MB'],['通信速度',mbps+' Mbps'],['再生前に受信する時間',wait+' 秒']),after:pair(['受信速度',speed+' MB/秒'],['動画全体',total+' MB'],['全体の受信時間',download+' 秒'],['再生前に必要な最小の時間',value+' 秒']),detail:'通信速度をMB/秒に直し、全体の受信時間から再生時間を引きます。再生中も受信は続きます。'};
    }
  },
  ranking:{
    // [モード(1～3), 5つの班の得点]。値の大きい順、最高1位、同じ値は同順位。
    valid:a=>length(a,6,0,100)&&a[0]>=1&&a[0]<=3,
    run([,...scores]){
      const above=scores.map(v=>scores.filter(u=>u>v).length);
      return {value:above[0]+1,before:table(['班','得点'],scores.map((v,i)=>['ABCDE'[i],v])),after:table(['班','自分より高い班の数','順位'],scores.map((v,i)=>['ABCDE'[i],above[i],above[i]+1])),detail:'順位は「自分より値が大きいものの個数＋1」です。同じ値どうしは互いに数えないので同順位になります。'};
    }
  },
  cause:{
    valid:a=>length(a,4,0,100),
    run([controlBefore,controlAfter,trialBefore,trialAfter]){
      const control=controlAfter-controlBefore, trial=trialAfter-trialBefore, value=trial-control;
      return {value,before:table(['条件','前','後'],[['比較グループ',controlBefore,controlAfter],['試したグループ',trialBefore,trialAfter]]),after:table(['条件','変化（後−前）'],[['比較グループ',control],['試したグループ',trial],['変化の差',value]]),detail:'時間とともに変わる要因を考えるため比較グループも示しました。観察だけでは因果を確定できません。割り付けや他の条件にも注意します。'};
    }
  }
};

export function linearControls(values){
  const [m,b,d]=values;
  return values.length===3?[10*m,b,d,2]:[...values];
}

export function experimentInputValid(model,values){
  return typeof model==='string'&&Object.hasOwn(models,model)&&Array.isArray(values)&&models[model].valid(values);
}

export function runExperiment(model,values){
  if(!experimentInputValid(model,values))throw Error('体験教材の条件が不正です。');
  return models[model].run(values);
}
