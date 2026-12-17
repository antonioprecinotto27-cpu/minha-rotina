const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const today=()=>new Date().toISOString().slice(0,10);
let data=JSON.parse(localStorage.getItem('minhaRotina.v1')||'{"tasks":[],"habits":[],"study":[],"goals":[]}');
const save=()=>{localStorage.setItem('minhaRotina.v1',JSON.stringify(data));render();};
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(t){let el=$('#toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),1800)}
function go(page){$$('.page').forEach(x=>x.classList.toggle('show',x.id===page));$$('.nav').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('#pageTitle').textContent=({home:'Visão geral',tasks:'Minhas tarefas',habits:'Hábitos',study:'Estudos',goals:'Metas'})[page];}
$$('.nav').forEach(b=>b.onclick=()=>go(b.dataset.page));$$('[data-goto]').forEach(b=>b.onclick=()=>go(b.dataset.goto));
$('#todayLabel').textContent=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
$('#quickAdd').onclick=()=>{go('tasks');$('#taskInput').focus()};
$$('[data-add]').forEach(b=>b.onclick=()=>{(b.dataset.add==='task'?$('#taskInput'):$('#habitInput')).focus()});
function item(title,sub,checked,action,del,tag=''){return `<div class="item ${checked?'done':''}"><input class="check" type="checkbox" ${checked?'checked':''} data-action="${action}" data-id="${del}"><div class="label"><b>${esc(title)}</b>${sub?`<small>${esc(sub)}</small>`:''}</div>${tag?`<span class="tag">${esc(tag)}</span>`:''}<button class="delete" data-delete="${del}" data-kind="${action}" aria-label="Excluir">×</button></div>`}
function list(el,html,empty){el.innerHTML=html||`<div class="empty">${empty}</div>`}
function render(){
 const pending=data.tasks.filter(x=>!x.done).length, done=data.habits.filter(x=>x.checked===today()).length;
 $('#pendingCount').textContent=pending;$('#habitCount').textContent=`${done}/${data.habits.length}`;$('#goalCount').textContent=data.goals.length;
 const taskHtml=data.tasks.filter(x=>!x.done).slice(0,5).map(x=>item(x.title,x.date||x.category,false,'task',x.id,x.category)).join('');
 list($('#homeTasks'),taskHtml,'Nenhuma tarefa pendente.'); 
 const habitHtml=data.habits.map(x=>item(x.title,'',x.checked===today(),'habit',x.id)).join('');
 list($('#homeHabits'),habitHtml,'Adicione seus primeiros hábitos.');
 list($('#taskList'),data.tasks.map(x=>item(x.title,x.date||'',x.done,'task',x.id,x.category)).join(''),'Suas tarefas aparecerão aqui.');
 list($('#habitList'),habitHtml,'Crie hábitos que deseja acompanhar.');
 list($('#studyList'),data.study.map(x=>item(x.subject+' — '+x.note,x.date||'',x.done,'study',x.id)).join(''),'Organize matérias, atividades e provas.');
 list($('#goalList'),data.goals.map(x=>item(x.title,x.date?'Prazo: '+x.date:'',x.done,'goal',x.id)).join(''),'Defina objetivos que deseja alcançar.');
}
$('#taskForm').onsubmit=e=>{e.preventDefault();data.tasks.unshift({id:id(),title:$('#taskInput').value.trim(),category:$('#taskCategory').value,date:$('#taskDate').value,done:false});e.target.reset();save();toast('Tarefa adicionada!')};
$('#habitForm').onsubmit=e=>{e.preventDefault();data.habits.push({id:id(),title:$('#habitInput').value.trim(),checked:''});e.target.reset();save();toast('Hábito criado!')};
$('#studyForm').onsubmit=e=>{e.preventDefault();data.study.unshift({id:id(),subject:$('#studySubject').value.trim(),note:$('#studyNote').value.trim(),date:$('#studyDate').value,done:false});e.target.reset();save();toast('Atividade adicionada!')};
$('#goalForm').onsubmit=e=>{e.preventDefault();data.goals.push({id:id(),title:$('#goalInput').value.trim(),date:$('#goalDate').value,done:false});e.target.reset();save();toast('Meta criada!')};
document.addEventListener('change',e=>{if(!e.target.matches('[data-action]'))return;let kind=e.target.dataset.action,id=e.target.dataset.id,x=data[kind==='task'?'tasks':kind==='habit'?'habits':kind==='study'?'study':'goals'].find(y=>y.id===id);if(!x)return;if(kind==='habit')x.checked=e.target.checked?today():'';else x.done=e.target.checked;save()});
document.addEventListener('click',e=>{let b=e.target.closest('[data-delete]');if(!b)return;let k=b.dataset.kind==='task'?'tasks':b.dataset.kind==='habit'?'habits':b.dataset.kind==='study'?'study':'goals';data[k]=data[k].filter(x=>x.id!==b.dataset.delete);save();toast('Item excluído')});
render();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
