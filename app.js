const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const SUPABASE_URL='https://amuoolrjegfukfdygntu.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_uWgMtMCHMtSgrBA7vGzXLA_oPJMdwAZ';
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const today=()=>new Date().toISOString().slice(0,10);
const emptyData=()=>({tasks:[],habits:[],study:[],goals:[]});
let data=JSON.parse(localStorage.getItem('minhaRotina.v1')||'null')||emptyData();
let currentUser=null, syncChannel=null, syncTimer=null, applyingRemote=false;
const saveLocal=()=>localStorage.setItem('minhaRotina.v1',JSON.stringify(data));
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(t){let el=$('#toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function setStatus(t,online=false){$('#syncText').textContent=t;$('#syncDot').classList.toggle('offline',!online)}
function go(page){$$('.page').forEach(x=>x.classList.toggle('show',x.id===page));$$('.nav').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('#pageTitle').textContent=({home:'Visão geral',tasks:'Minhas tarefas',habits:'Hábitos',study:'Estudos',goals:'Metas'})[page]}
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
function allRows(){return Object.entries(data).flatMap(([collection,items])=>items.map(x=>({user_id:currentUser.id,collection,item_id:String(x.id),payload:x,updated_at:new Date().toISOString()})))}
async function pushAll(){if(!currentUser||applyingRemote)return;setStatus('Sincronizando…',false);const rows=allRows();if(rows.length){const {error}=await supabase.from('user_items').upsert(rows,{onConflict:'user_id,collection,item_id'});if(error){console.error(error);setStatus('Erro ao sincronizar',false);toast('Não foi possível sincronizar. Confira a configuração do banco.');return}}setStatus('Sincronizado',true)}
function queueSync(){saveLocal();render();if(!currentUser)return;clearTimeout(syncTimer);syncTimer=setTimeout(pushAll,500)}
async function loadCloud(user){setStatus('Carregando dados…',false);const {data:rows,error}=await supabase.from('user_items').select('collection,payload').eq('user_id',user.id);if(error){console.error(error);setStatus('Erro de acesso ao banco',false);toast('O banco ainda não está configurado.');return false}
 const cloud=emptyData();for(const row of rows||[])if(cloud[row.collection])cloud[row.collection].push(row.payload);
 const cloudCount=Object.values(cloud).reduce((n,a)=>n+a.length,0),localCount=Object.values(data).reduce((n,a)=>n+a.length,0);
 if(cloudCount===0&&localCount>0){await pushAll()}else{data=cloud;saveLocal();render();setStatus('Sincronizado',true)}return true}
async function startSession(user){currentUser=user;$('#authPanel').hidden=true;$('#appShell').hidden=false;$('#userEmail').textContent=user.email||'Conta conectada';$('#logoutBtn').hidden=false;const ok=await loadCloud(user);if(!ok)return;
 if(syncChannel)supabase.removeChannel(syncChannel);
 syncChannel=supabase.channel('user-items-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'user_items',filter:'user_id=eq.'+user.id},async()=>{if(!currentUser)return;const {data:rows,error}=await supabase.from('user_items').select('collection,payload').eq('user_id',user.id);if(!error){applyingRemote=true;const next=emptyData();for(const r of rows||[])if(next[r.collection])next[r.collection].push(r.payload);data=next;saveLocal();render();applyingRemote=false;setStatus('Sincronizado',true)}}).subscribe();}
function showAuth(){currentUser=null;$('#appShell').hidden=true;$('#authPanel').hidden=false;$('#logoutBtn').hidden=true;setStatus('Entre para sincronizar',false)}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const email=$('#authEmail').value.trim(),password=$('#authPassword').value;$('#authSubmit').disabled=true;$('#authMessage').textContent='Entrando…';const {data:res,error}=await supabase.auth.signInWithPassword({email,password});$('#authSubmit').disabled=false;if(error){$('#authMessage').textContent=error.message;return}$('#authMessage').textContent='';await startSession(res.user)};
$('#signupBtn').onclick=async()=>{const email=$('#authEmail').value.trim(),password=$('#authPassword').value;if(!email||password.length<6){$('#authMessage').textContent='Informe um e-mail e uma senha com pelo menos 6 caracteres.';return}$('#signupBtn').disabled=true;$('#authMessage').textContent='Criando conta…';const {data:res,error}=await supabase.auth.signUp({email,password});$('#signupBtn').disabled=false;if(error){$('#authMessage').textContent=error.message;return}$('#authMessage').textContent=res.session?'Conta criada! Entrando…':'Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre.';if(res.user&&res.session)await startSession(res.user)};
$('#logoutBtn').onclick=async()=>{await supabase.auth.signOut();if(syncChannel)supabase.removeChannel(syncChannel);showAuth()};
$('#taskForm').onsubmit=e=>{e.preventDefault();data.tasks.unshift({id:id(),title:$('#taskInput').value.trim(),category:$('#taskCategory').value,date:$('#taskDate').value,done:false});e.target.reset();queueSync();toast('Tarefa adicionada!')};
$('#habitForm').onsubmit=e=>{e.preventDefault();data.habits.push({id:id(),title:$('#habitInput').value.trim(),checked:''});e.target.reset();queueSync();toast('Hábito criado!')};
$('#studyForm').onsubmit=e=>{e.preventDefault();data.study.unshift({id:id(),subject:$('#studySubject').value.trim(),note:$('#studyNote').value.trim(),date:$('#studyDate').value,done:false});e.target.reset();queueSync();toast('Atividade adicionada!')};
$('#goalForm').onsubmit=e=>{e.preventDefault();data.goals.push({id:id(),title:$('#goalInput').value.trim(),date:$('#goalDate').value,done:false});e.target.reset();queueSync();toast('Meta criada!')};
document.addEventListener('change',e=>{if(!e.target.matches('[data-action]'))return;let kind=e.target.dataset.action,key=kind==='task'?'tasks':kind==='habit'?'habits':kind==='study'?'study':'goals',x=data[key].find(y=>y.id===e.target.dataset.id);if(!x)return;if(kind==='habit')x.checked=e.target.checked?today():'';else x.done=e.target.checked;queueSync()});
document.addEventListener('click',async e=>{let b=e.target.closest('[data-delete]');if(!b)return;let kind=b.dataset.kind,key=kind==='task'?'tasks':kind==='habit'?'habits':kind==='study'?'study':'goals',deletedId=b.dataset.delete;data[key]=data[key].filter(x=>x.id!==deletedId);queueSync();if(currentUser){const {error}=await supabase.from('user_items').delete().eq('user_id',currentUser.id).eq('collection',key).eq('item_id',deletedId);if(error)toast('Item removido localmente; falha ao sincronizar exclusão.')}toast('Item excluído')});
render();showAuth();supabase.auth.getSession().then(({data:{session}})=>{if(session)startSession(session.user)});window.addEventListener('online',()=>{if(currentUser)pushAll()});window.addEventListener('focus',()=>{if(currentUser)loadCloud(currentUser)});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
