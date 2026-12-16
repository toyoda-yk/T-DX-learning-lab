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
const models={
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

export function experimentInputValid(model,values){
  return typeof model==='string'&&Object.hasOwn(models,model)&&Array.isArray(values)&&models[model].valid(values);
}

export function runExperiment(model,values){
  if(!experimentInputValid(model,values))throw Error('体験教材の条件が不正です。');
  return models[model].run(values);
}
