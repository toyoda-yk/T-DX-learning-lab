export function catalogInventory(catalog){
  const lessons={};
  for(const lesson of catalog.lessons){
    const prompts=[];
    for(const group of lesson.groups){
      for(const question of group.questions){
        for(const unit of question.coachUnits||[question]){
          if(typeof unit.first!=='string'||!unit.first.trim())continue;
          const label=group.label+' '+unit.label+'（'+unit.symbols+'）';
          prompts.push({id:unit.coachId||'legacy:'+label,label});
        }
      }
    }
    Object.defineProperty(lessons,lesson.id,{value:prompts,enumerable:true});
  }
  return lessons;
}

export function catalogLoss(previous,current){
  const missing=[];
  for(const [lessonId,prompts] of Object.entries(previous)){
    if(!Object.hasOwn(current,lessonId)){
      missing.push(lessonId+'：教材がありません（伴走 '+prompts.length+'件）');
      continue;
    }
    const remaining=new Map();
    for(const prompt of current[lessonId])remaining.set(prompt.id,(remaining.get(prompt.id)||0)+1);
    for(const prompt of prompts){
      const count=remaining.get(prompt.id)||0;
      if(count===0)missing.push(lessonId+'：'+prompt.label+' の伴走がありません');
      else remaining.set(prompt.id,count-1);
    }
  }
  return missing;
}
