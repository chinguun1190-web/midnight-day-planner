/* Runs inside the planner document: always use its validated, conflict-aware save. */
window.__mmPlannerAction = function (a) {
  if (noteDirty || document.querySelector('#modal').textContent) throw Error('Төлөвлөгөөний нээлттэй засварыг эхлээд хадгалж эсвэл хаана уу.');
  const before = structuredClone(data), next = structuredClone(data), deleting = a.operation === 'delete';
  if (a.type === 'note') {
    if (deleting) { if (!(a.date in next.notes)) throw Error('Тэмдэглэл олдсонгүй.'); delete next.notes[a.date]; }
    else next.notes[a.date] = (next.notes[a.date] ? next.notes[a.date] + '\n' : '') + a.note;
  } else {
    const key = a.type === 'task' ? 'tasks' : 'goals';
    if (deleting) {
      if (!next[key].some(r => r.id === a.id)) throw Error('Бүртгэл олдсонгүй.');
      next[key] = next[key].filter(r => r.id !== a.id);
      if (key === 'goals') next.tasks.forEach(t => { if (t.goalId === a.id) t.goalId = ''; });
    } else {
      const r = {id:a.newId,title:a.title,note:a.note||'',done:false};
      if (key === 'tasks') Object.assign(r,{date:a.date,time:a.time||'',dur:String(a.duration||60),priority:a.priority||'normal',goalId:''});
      else Object.assign(r,{category:CATS().includes(a.category)?a.category:'Хувийн',due:a.dueDate||''});
      next[key].push(r);
    }
  }
  if (!save(next)) throw Error('Төлөвлөгөө хадгалагдсангүй. Хуудсаа шинэчлээд дахин оролдоно уу.');
  render(); const after = JSON.stringify(data);
  return { undo: function () { if (JSON.stringify(data)!==after || localStorage.getItem(KEY)!==raw) throw Error('Дараа нь өөрчлөгдсөн тул буцаах боломжгүй.'); if (!save(before)) throw Error('Буцааж чадсангүй.'); render(); } };
};
window.__mmPlannerSnapshot = () => structuredClone(data);
