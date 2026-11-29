import {esc} from './core.js?v=20261129102343887';

const placementCode=['各 出目 (x, y) を順に取り出す','  試行 ← 試行 + 1','  もし 盤面[x,y] が空なら','    盤面[x,y] ← 穴','    成功 ← 成功 + 1'];
const searchCode=['件数 ← 周囲を数える(x, y)','関数 周囲を数える(x, y)：個数 ← 0','  各 (dx, dy) を移動表から取り出す','    候補 ← (x + dx, y + dy)','    もし 候補 が盤内なら','      もし 盤面[候補] が穴なら','        個数 ← 個数 + 1','  個数を呼び出し元に返す','件数を受け取る'];
const openCode=['開閉[x,y] ← 開','もし 件数 が 0 なら','  盤内の隣接マスの開閉を開にする'];
const offsets=[[ -1,1],[0,1],[1,1],[-1,0],[1,0],[-1,-1],[0,-1],[1,-1]];
// 画面では x が右向き、y が上向き。添字は内部だけで 0 始まりに変換する。
const locationIndex=(x,y)=>(y-1)*3+x-1;
export function traceProgram(model,values){
  const placing=model==='placement',opening=model==='visibility';
  const code=placing?placementCode:opening?[...searchCode,...openCode]:searchCode;
  const grid=Array.from({length:9},(_,i)=>!placing && (values[0] & (1<<i))?'穴':'・');
  const opened=Array(9).fill(false), facts={},frames=[];
  let cursor=null;
  function record(line,message){
    frames.push({line,message,grid:[...grid],opened:[...opened],facts:{...facts},cursor:cursor&&[...cursor]});
  }
  if(placing){
    Object.assign(facts,{試行:0,成功:0});record(-1,'再現用の出目を同じ順番で実行します。');
    for(const n of values){
      const x=n%3+1,y=Math.floor(n/3)+1;cursor=[x,y];Object.assign(facts,{x,y});
      record(0,'次の出目を読みました。');facts.試行++;record(1,'試行を1回記録。');
      record(2,grid[n]==='穴'?'偽。配置と加算を飛ばします。':'真。次は配置です。');
      if(grid[n]==='穴')continue;
      grid[n]='穴';record(3,'盤面だけが変わりました。');facts.成功++;record(4,'成功数に反映しました。');
    }
  }else{
    const x=values[1]+1,y=values[2]+1;Object.assign(facts,{x,y});cursor=[x,y];record(-1,'基準マスから周囲8方向を調べます。');
    record(0,'引数を渡して関数に入ります。');facts.個数=0;record(1,'関数内のカウンタを初期化。');
    for(const [dx,dy] of offsets){
      Object.assign(facts,{dx,dy});record(2,'次の移動量を取り出しました。');
      const nx=x+dx,ny=y+dy;cursor=[nx,ny];facts.候補=nx+', '+ny;record(3,'基準座標に移動量を加算。');
      const inside=nx>=1&&nx<=3&&ny>=1&&ny<=3;record(4,inside?'真。配列を参照できます。':'偽。配列を読まずに次の方向へ。');
      if(!inside)continue;
      const hole=grid[locationIndex(nx,ny)]==='穴';record(5,hole?'真。穴があります。':'偽。個数は変わりません。');
      if(hole){facts.個数++;record(6,'この穴を数えました。');}
    }
    cursor=[x,y];record(7,'関数から個数を返します。');facts.件数=facts.個数;delete facts.個数;delete facts.dx;delete facts.dy;delete facts.候補;
    record(8,'呼び出し元の件数に代入しました。');
    if(opening){
      opened[locationIndex(x,y)]=true;record(9,'基準マスの開閉配列だけを更新。');
      record(10,facts.件数===0?'真。周囲も開きます。':'偽。基準マスだけを開きます。');
      if(facts.件数===0){
        for(const [dx,dy] of offsets){const a=x+dx,b=y+dy;if(a>=1&&a<=3&&b>=1&&b<=3)opened[locationIndex(a,b)]=true;}
        record(11,'隣接マスを一段だけ開きました。');
      }
    }
  }
  return {code,frames};
}

export function mountTrace(el,model,values){
  let {code,frames}=traceProgram(model,values);
  const cells=f=>[3,2,1].map(y=>'<tr><th>'+y+'</th>'+[1,2,3].map(x=>{
    const i=locationIndex(x,y),active=f.cursor?.[0]===x&&f.cursor?.[1]===y;
    return '<td class="'+(active?'sim-current':'')+'">'+f.grid[i]+(model==='visibility'?'<small>'+(f.opened[i]?'開':'閉')+'</small>':'')+'</td>';
  }).join('')+'</tr>').join('');
  let step=0;
  el.innerHTML='<div class="row"><button data-back>1行戻る</button><button data-forward>1行実行</button><output></output></div><div class="study-pair"><ol class="sim-code">'+code.map(x=>'<li><code>'+esc(x)+'</code></li>').join('')+'</ol><div data-memory></div></div><p role="status"></p>';
  const controls=el.querySelector('.row');
  if(model==='placement'){
    const roll=document.createElement('button');roll.textContent='出目列を引き直す';
    roll.onclick=()=>restart(values.map(()=>Math.floor(Math.random()*9)));controls.before(roll);
  }else{
    const label=document.createElement('label');label.textContent='探索の基準マス（変更すると先頭から）';
    const select=document.createElement('select');
    for(let i=0;i<9;i++){
      if(values[0]&(1<<i))continue;
      select.add(new Option('横 '+(i%3+1)+'、縦 '+(Math.floor(i/3)+1),String(i)));
    }
    select.value=String(values[1]+3*values[2]);select.onchange=()=>{
      const pos=Number(select.value);restart([values[0],pos%3,Math.floor(pos/3)]);
    };
    label.append(select);controls.before(label);
  }
  function restart(next){
    values=next;frames=traceProgram(model,values).frames;step=0;draw();
  }
  function draw(){
    const f=frames[step];el.querySelectorAll('li').forEach((li,i)=>li.classList.toggle('sim-current',i===f.line));
    el.querySelector('output').textContent=step+' / '+(frames.length-1);
    el.querySelector('[data-memory]').innerHTML='<b>変数</b><p>'+Object.entries(f.facts).map(([k,v])=>esc(k)+' = '+esc(v)).join('　')+'</p><b>盤面配列［横, 縦］</b><table class="sim-board"><thead><tr><th>y＼x</th><th>1</th><th>2</th><th>3</th></tr></thead><tbody>'+cells(f)+'</tbody></table>'+
      (model==='placement'?'<small>出目列（横, 縦）　'+values.map(n=>'('+ (n%3+1)+','+(Math.floor(n/3)+1)+')').join(' → ')+'</small>':'<small>移動表（dx, dy）　'+offsets.map(v=>'('+v.join(',')+')').join(' ')+'</small>');
    el.querySelector('[role=status]').textContent=f.message;
    el.querySelector('[data-back]').disabled=step===0;el.querySelector('[data-forward]').disabled=step===frames.length-1;
  }
  el.querySelector('[data-back]').onclick=()=>{step--;draw();};el.querySelector('[data-forward]').onclick=()=>{step++;draw();};draw();
}
