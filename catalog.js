import {safeUrl,examCategory,examCategories} from './core.js';

const coachFields=['first','focus','misconception','hints','check','reflection','context','foundation','reading','reasoning','materialsRequired','materialsNote','dependency'];
const questionFields=['label','symbols','pages','goal'];

export function validate(data,{allowLegacyCategories=false}={}){
  const errors=[];
  const check=(valid,path)=>{if(!valid)errors.push(path);};
  const string=x=>typeof x==='string' && x.trim().length>0;
  const strings=(o,keys,path)=>keys.forEach(k=>check(string(o[k]),path+'.'+k));
  const validateCoach=(item,path)=>{
    for(const k of coachFields){
      const value=item[k];
      if(value===undefined)continue;
      if(k==='materialsRequired')check(typeof value==='boolean',path+'.'+k);
      else if(k==='hints')check(Array.isArray(value)&&value.every(string),path+'.'+k);
      else check(string(value),path+'.'+k);
    }
    if(item.materialsRequired===true)check(string(item.materialsNote),path+'.materialsNote（追加資料の案内を入力）');
  };
  const practice=(p,path)=>{
    if(!p || typeof p!=='object'){check(false,path);return;}
    strings(p,['prompt','explanation'],path);
    if(p.hint!==undefined)check(string(p.hint),path+'.hint');
    check(Array.isArray(p.options)&&p.options.length>=2&&p.options.every(string)&&Number.isInteger(p.answer)&&p.answer>=0&&p.answer<p.options.length,path+'.options / answer');
  };
  if(!data||data.version!==1||!Array.isArray(data.lessons)||!data.settings)return ['version / settings / lessons'];
  strings(data.settings,['footer'],'settings');
  const ids=new Set();
  data.lessons.forEach((l,i)=>{
    const path='lessons['+i+']';
    if(!l || typeof l!=='object'){errors.push(path);return;}
    strings(l,['id','date','category','title','summary'],path);
    if(!allowLegacyCategories)check(examCategories.includes(examCategory(l.category)),path+'.category（模試・模擬試験・定期考査から選択）');
    check(typeof l.id==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.id) && !ids.has(l.id),path+'.id（重複または形式）');
    ids.add(l.id);
    check(Number.isInteger(l.year)&&Number.isFinite(l.order),path+'.year / order');
    for(const k of ['approved','rightsApproved','published']) if(l[k]!==undefined) check(typeof l[k]==='boolean',path+'.'+k);
    if(!Array.isArray(l.groups)){errors.push(path+'.groups');return;}
    l.groups.forEach((g,j)=>{
      const gp=path+'.groups['+j+']';
      if(!g || !Array.isArray(g.questions)){errors.push(gp);return;}
      strings(g,['label','topic'],gp);
      if(g.rules!==undefined)check(string(g.rules),gp+'.rules');
      g.questions.forEach((q,n)=>{
        const qp=gp+'.questions['+n+']';
        if(!q){errors.push(qp);return;}
        strings(q,questionFields,qp);
        validateCoach(q,qp);
        for(const k of ['priority','priorityBasis'])if(q[k]!==undefined)check(string(q[k]),qp+'.'+k);
        if(q.coachUnits!==undefined){
          const units=q.coachUnits;
          check(Array.isArray(units)&&units.length>0,qp+'.coachUnits');
          if(Array.isArray(units)){
            const choices=new Set();
            units.forEach((unit,index)=>{
              const path=qp+'.coachUnits['+index+']';
              if(!unit || typeof unit!=='object'){check(false,path);return;}
              strings(unit,[...questionFields,'first'],path);
              validateCoach(unit,path);
              const key=JSON.stringify([unit.label,unit.symbols]);
              check(!choices.has(key),path+'（問題番号と解答記号の組が重複）');
              choices.add(key);
            });
          }
        }
        if(q.comparison!==undefined)check(['全国でも難しい','校内で優先して復習'].includes(q.comparison),qp+'.comparison');
        check(q.points==null || (Number.isFinite(q.points)&&q.points>=0),qp+'.points');
        if(q.metrics){
          const m=q.metrics;
          check(['平均得点率','正答率'].includes(m.kind)&&typeof m.approved==='boolean'&&[m.national,m.school].every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=100)),qp+'.metrics');
          if(m.approved)strings(m,['source','population'],qp+'.metrics');
        }
        if(q.lab?.type==='prediction'){
          const lab=q.lab, lp=qp+'.lab';
          strings(lab,['title','intro'],lp);
          check(Array.isArray(lab.columns)&&lab.columns.length>0&&lab.columns.every(string),lp+'.columns');
          check(Array.isArray(lab.rows)&&lab.rows.length>0&&lab.rows.every(row=>Array.isArray(row)&&row.length===lab.columns?.length&&row.every(string)),lp+'.rows');
          check(Array.isArray(lab.steps)&&lab.steps.length>0,lp+'.steps');
          if(Array.isArray(lab.steps))lab.steps.forEach((step,i)=>practice(step,lp+'.steps['+i+']'));
        }else if(q.lab) check(q.lab.type==='board'||(q.lab.type==='link'&&safeUrl(q.lab.url)),qp+'.lab');
        if(q.practice)practice(q.practice,qp+'.practice');
      });
    });
    if(l.rules!==undefined)check(string(l.rules),path+'.rules');
  });
  return errors;
}

function pick(object,keys){
  return Object.fromEntries(keys.filter(k=>object[k]!==undefined).map(k=>[k,object[k]]));
}

const publicExercise=exercise=>pick(exercise,['prompt','options','answer','explanation','hint']);
function publicLab(lab){
  if(lab.type==='prediction')return {...pick(lab,['type','title','intro','columns','rows']),steps:lab.steps.map(publicExercise)};
  return pick(lab,['type','url']);
}

export function publicCatalog(data){
  const errors=validate(data,{allowLegacyCategories:true});
  if(errors.length)throw Error(errors.join('\n'));
  return {version:1,settings:pick(data.settings,['footer']),lessons:data.lessons.filter(l=>examCategories.includes(examCategory(l.category))&&l.approved===true&&l.rightsApproved===true&&l.published===true).map(l=>({
    ...pick(l,['id','year','date','order','title','summary','updated','rules']),
    category:examCategory(l.category),
    groups:l.groups.map(g=>({...pick(g,['label','topic','rules']),questions:g.questions.map(q=>{
      const base=pick(q,['label','symbols','pages','goal','points']);
      if(q.approved!==true)return base;
      if(q.coachUnits)base.coachUnits=q.coachUnits.map(unit=>pick(unit,[...questionFields,...coachFields]));
      else Object.assign(base,pick(q,coachFields));
      if(q.practice)base.practice=publicExercise(q.practice);
      if(q.lab)base.lab=publicLab(q.lab);
      return base;
    })}))
  }))};
}
