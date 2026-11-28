import {lessonView} from './student.mjs';
import {esc} from './core.mjs';
const app = document.querySelector('#app');
const catalog = await fetch('./data/catalog.json').then(r=>{
  if (!r.ok) throw Error('教材データを読み込めません。');
  return r.json();
}).catch(()=>null);
const units = ['プログラミング','データ分析','ネットワーク','データベース','コンピュータの仕組み','シミュレーション'];
const views = [['analysis','模試分析・解説'],['coach','AI伴走型やり直し'],['lab','解説Webアプリ'],['practice','確認・類題演習']];
function home(){
  const exams = catalog.lessons.filter(x=>x.category==='模試'||x.category==='考査').sort((a,b)=>a.order-b.order || b.date.localeCompare(a.date));
  return `<h1 class="sr">情報Ⅰ 学習LAB</h1><section class="hero"><picture><source media="(max-width: 500px)" srcset="./art/logo.webp"><img src="./art/banner.webp" alt="情報Ⅰ 学習LAB。分からないを、分かるに。分かるを、解けるに。"></picture></section>
  <section class="section" id="exams"><span class="eyebrow">EXAM REVIEW</span><h2>模擬試験・考査の振り返り</h2>
  ${exams.map((x,i)=>`<article class="panel ${i===0?'cover':''}"><div class="cover-head"><div><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p></div>${i===0?'<img src="./art/check.webp" alt="">':''}</div><details ${i===0?'open':''}><summary>復習メニュー</summary><div class="actions">${views.map(([key,label])=>`<a class="button" href="?lesson=${encodeURIComponent(x.id)}&amp;view=${key}">${label}</a>`).join('')}</div></details></article>`).join('')||'<p>準備中</p>'}</section>
  <section class="section" id="units"><span class="eyebrow">BY TOPIC</span><h2>単元別学習コンテンツ</h2><div class="grid">${units.map(u=>{const lessons=catalog.lessons.filter(x=>x.category===u);return `<article class="panel unit"><h3>${u}</h3>${lessons.map(x=>`<p><a href="?lesson=${encodeURIComponent(x.id)}&amp;view=analysis">${esc(x.title)}</a></p>`).join('')||'<p class="muted">準備中</p>'}</article>`;}).join('')}</div></section>
  <section class="section panel boost"><div><h2>BOOST DAY</h2><p>${esc(catalog.settings.boost)}</p></div><img src="./art/boost.webp" alt=""></section>`;
}
if(catalog){
  const params = new URLSearchParams(location.search);
  const lesson = catalog.lessons.find(x=>x.id===params.get('lesson'));
  document.querySelector('#footer').textContent = catalog.settings.footer;
  if(lesson) lessonView(app,lesson,params.get('view'),views);
  else if(params.has('lesson')) app.innerHTML='<section class="sub"><h1>教材が見つかりません</h1><a href="./">TOPへ戻る</a></section>';
  else {
    app.innerHTML=home();
    if(['#exams','#units'].includes(location.hash)) document.getElementById(location.hash.slice(1)).scrollIntoView();
  }
}else app.querySelector('[role=status]').textContent='教材を読み込めません。ページを再読み込みしてください。';
