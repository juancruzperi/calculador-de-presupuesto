'use strict';
const $=id=>document.getElementById(id);
const storageKey='creative-budget-v1';
const num=x=>Math.max(0,Math.min(1e12,Number(x)||0));
const clamp=(x,min,max)=>Math.min(max,Math.max(min,num(x)));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const task=(name='',hours=0,rate=0)=>({id:uid(),name,hours,rate,mode:'hourly',fixed:0});
const example=()=>({id:null,project:'Página web creativa',client:'',currency:'ARS',tasks:[task('Diseño UX/UI',10,12000),task('Programación y animaciones',25,12000),task('Edición audiovisual',10,12000),task('Pruebas y correcciones',4,12000)],expenses:0,margin:10,members:2,shares:[5000,5000],deposit:50});
const blank=()=>({id:null,project:'',client:'',currency:'ARS',tasks:[task()],expenses:0,margin:10,members:2,shares:[5000,5000],deposit:50});
function cleanTask(t){return {id:String(t.id||uid()),name:String(t.name||'').slice(0,100),hours:num(t.hours),rate:num(t.rate),mode:t.mode==='fixed'?'fixed':'hourly',fixed:num(t.fixed)};}
const shareTotal=shares=>shares.reduce((sum,share)=>sum+share,0);
const equalShares=n=>Array.from({length:n},(_,i)=>Math.floor(10000/n)+(i<10000%n?1:0));
const validShares=s=>shareTotal(s.shares)===10000;
const percent=share=>new Intl.NumberFormat("es-AR",{maximumFractionDigits:2}).format(share/100)+"%";
function clean(s){const members=Math.round(clamp(s.members,1,5));const shares=members>1&&Array.isArray(s.shares)&&s.shares.length===members?s.shares.map(v=>Math.round(clamp(v,0,10000))):equalShares(members);return {id:s.id?String(s.id):null,project:String(s.project||'').slice(0,100),client:String(s.client||'').slice(0,100),currency:s.currency==='USD'?'USD':'ARS',tasks:Array.isArray(s.tasks)?s.tasks.filter(Boolean).slice(0,100).map(cleanTask):[task()],expenses:num(s.expenses),margin:clamp(s.margin,0,50),members,shares,deposit:[0,25,30,50,70,100].includes(+s.deposit)?+s.deposit:50};}
function read(){try{return JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}catch{return {}}}
const store=read();
let state=store.draft?clean(store.draft):example();
let saved=Array.isArray(store.saved)?store.saved.filter(x=>x&&x.id).map(x=>({...clean(x),date:x.date||''})):[];
let toastTimer;
function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3200);}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify({draft:state,saved}));$('draft-label').textContent='Guardado en este dispositivo';return true}catch{$('draft-label').textContent='El navegador no permite guardar';return false}}
function format(value,currency=state.currency){return new Intl.NumberFormat('es-AR',{style:'currency',currency,minimumFractionDigits:currency==='ARS'?0:2,maximumFractionDigits:currency==='ARS'?0:2}).format(value);}
const amount=t=>t.mode==='fixed'?num(t.fixed):num(t.hours)*num(t.rate);
function calculate(s){const labor=s.tasks.reduce((a,t)=>a+amount(t),0);const margin=labor*s.margin/100;const net=labor+margin;const total=net+num(s.expenses);const hours=s.tasks.reduce((a,t)=>a+(t.mode==='hourly'?num(t.hours):0),0);const first=total*s.deposit/100;return {labor,margin,net,total,hours,first,final:total-first};}
function element(tag,cls,content){const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el;}
function input(type,label,value,placeholder){const el=document.createElement('input');el.type=type;el.setAttribute('aria-label',label);el.value=value;if(placeholder)el.placeholder=placeholder;if(type==='number'){el.min='0';el.step='any';el.inputMode='decimal';}else el.maxLength=100;return el;}
function numericField(cls,label,value,action){const wrap=element('div',cls);const lab=element('span','field-mini',label);const field=input('number',label,value);field.addEventListener('input',()=>{action(num(field.value));update()});field.addEventListener('blur',()=>{field.value=num(field.value)});wrap.append(lab,field);return wrap;}
function drawTasks(){
 const container=$('tasks');container.replaceChildren();
 state.tasks.forEach((t,index)=>{
  const row=element('div','task-row');row.dataset.id=t.id;
  const name=element('div','task-name');const nameInput=input('text','Nombre de la actividad '+(index+1),t.name,'Ej. Diseño');
  nameInput.addEventListener('input',()=>{t.name=nameInput.value;persist()});
  const toggle=element('button','task-mode',t.mode==='hourly'?'Cambiar a importe fijo':'Cambiar a horas');toggle.type='button';toggle.addEventListener('click',()=>{if(t.mode==='hourly'){t.fixed=amount(t);t.mode='fixed';}else{if(!t.rate && t.fixed){t.hours=1;t.rate=t.fixed;}t.mode='hourly';}drawTasks();update();});
  name.append(nameInput,toggle);row.append(name);
  if(t.mode==='hourly'){row.append(numericField('task-hours','Horas',t.hours,v=>t.hours=v),numericField('task-rate','Tarifa / h',t.rate,v=>t.rate=v));}
  else row.append(numericField('fixed-entry','Importe fijo',t.fixed,v=>t.fixed=v));
  const output=element('output','task-amount',format(amount(t)));output.dataset.amount=t.id;row.append(output);
  const remove=element('button','icon-button remove','×');remove.type='button';remove.setAttribute('aria-label','Eliminar actividad '+(index+1));remove.addEventListener('click',()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id);drawTasks();update()});row.append(remove);container.append(row);
 });
}
function drawShares(){
 const container=$('share-fields');container.replaceChildren();
 state.shares.forEach((share,i)=>{
  const row=element('div','share-field');const label=element('label','','Integrante '+(i+1));const field=input('number','Porcentaje del integrante '+(i+1),share/100);field.id='share-'+i;label.htmlFor=field.id;field.min='0';field.max='100';field.step='0.01';field.readOnly=state.members===1;field.setAttribute('aria-describedby','share-status');
  const wrap=element('div','share-input');wrap.append(field,element('span','','%'));wrap.lastElementChild.setAttribute('aria-hidden','true');row.append(label,wrap);container.append(row);
  field.addEventListener('input',()=>{state.shares[i]=Math.round(clamp(field.value,0,100)*100);if(state.members===2){state.shares[1-i]=10000-state.shares[i];$('share-'+(1-i)).value=state.shares[1-i]/100;}update()});
  field.addEventListener('blur',()=>{field.value=state.shares[i]/100});
 });
 $('share-reset').disabled=state.members===1;
}
function splitAmounts(net,shares,currency){const scale=currency==='ARS'?1:100;let cumulative=0,previous=0;return shares.map(share=>{cumulative+=share;const rounded=Math.round(net*scale*(cumulative/10000));const part=(rounded-previous)/scale;previous=rounded;return part;});}
function updateSplit(c){
 const sum=shareTotal(state.shares),valid=validShares(state);const status=$('share-status');const message=valid?'Total asignado: 100%':'Total asignado: '+percent(sum)+(sum<10000?' · Falta asignar '+percent(10000-sum):' · Hay un excedente de '+percent(sum-10000));
 if(status.textContent!==message)status.textContent=message;status.classList.toggle('share-invalid',!valid);$('save').disabled=!valid;
 $('split-caption').textContent=valid?'Total a repartir (sin gastos)':'Completá un reparto del 100% para calcular las ganancias.';
 $('member-bars').replaceChildren(...(valid?state.shares.filter(n=>n>0).map(share=>{const bar=element('span');bar.style.flex=share+' 1 0';return bar;}):[]));
 const amounts=valid?splitAmounts(c.net,state.shares,state.currency):[];
 $('member-amounts').replaceChildren(...state.shares.map((share,i)=>{const row=element('div');row.append(element('dt','','Integrante '+(i+1)+' · '+percent(share)),element('dd','',valid?format(amounts[i]):'—'));return row;}));
}
function update(){
 const c=calculate(state);
 for(const [id,value] of Object.entries({'total':c.total,'labor-total':c.labor,'margin-total':c.margin,'expenses-total':state.expenses,'per-member':c.net,'first-payment':c.first,'final-payment':c.final}))$(id).textContent=format(value);
 $('hours-summary').textContent=new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(c.hours)+' horas estimadas';
 $('currency-chip').textContent=state.currency;$('margin-value').textContent=state.margin+'%';
 updateSplit(c);
 const widths=c.total?[c.labor,c.margin,state.expenses].map(x=>100*x/c.total):[0,0,0];
 ['bar-labor','bar-margin','bar-expenses'].forEach((id,i)=>$(id).style.width=widths[i]+'%');
 document.querySelector('.bar').setAttribute('aria-label','Distribución: '+widths.map(x=>x.toFixed(1)+'%').join(', ')+' de honorarios, margen y gastos respectivamente');
 document.querySelectorAll('[data-amount]').forEach(el=>{const t=state.tasks.find(x=>x.id===el.dataset.amount);if(t)el.textContent=format(amount(t));});
 persist();
}
function syncForm(){for(const key of ['project','client','currency','expenses','margin','members','deposit'])$(key).value=state[key];drawTasks();drawShares();update();}
for(const key of ['project','client'])$(key).addEventListener('input',()=>{state[key]=$(key).value;persist()});
$('currency').addEventListener('change',()=>{state.currency=$('currency').value;update();drawSaved();toast('Moneda cambiada. Los importes no se convierten automáticamente.');});
$('expenses').addEventListener('input',()=>{state.expenses=num($('expenses').value);update()});
$('expenses').addEventListener('blur',()=>{$('expenses').value=state.expenses});
for(const key of ['margin','deposit'])$(key).addEventListener('input',()=>{state[key]=Number($(key).value);update()});
$('members').addEventListener('change',()=>{state.members=Number($('members').value);state.shares=equalShares(state.members);drawShares();update();});
$('share-reset').addEventListener('click',()=>{state.shares=equalShares(state.members);drawShares();update();});
$('add-task').addEventListener('click',()=>{if(state.tasks.length>=100){toast('Límite de 100 actividades.');return;}state.tasks.push(task());drawTasks();update();$('tasks').lastElementChild.querySelector('input').focus();});
function toggleSaved(value){$('saved-panel').hidden=!value;$('saved-toggle').setAttribute('aria-expanded',String(value));if(value)drawSaved();}
$('saved-toggle').addEventListener('click',()=>toggleSaved($('saved-panel').hidden));
$('saved-close').addEventListener('click',()=>{toggleSaved(false);$('saved-toggle').focus()});
function drawSaved(){
 $('saved-count').textContent=saved.length;
 const list=$('saved-list');list.replaceChildren();
 if(!saved.length){list.append(element('p','caption','Todavía no guardaste ningún presupuesto.'));return;}
 for(const s of saved){const row=element('div','saved-row');const text=element('div');text.append(element('strong','',s.project||'Sin título'),element('small','',format(calculate(s).total,s.currency)+' · '+(s.date?new Date(s.date).toLocaleDateString('es-AR'):'Sin fecha')));const open=element('button','button outline','Abrir');open.type='button';open.addEventListener('click',()=>{state=clean(s);syncForm();toggleSaved(false);toast('Presupuesto abierto.');});const del=element('button','icon-button','×');del.type='button';del.setAttribute('aria-label','Eliminar presupuesto guardado '+(s.project||'Sin título'));del.addEventListener('click',()=>{if(!confirm('¿Eliminar este presupuesto guardado?'))return;saved=saved.filter(x=>x.id!==s.id);if(state.id===s.id)state.id=null;persist();drawSaved();});row.append(text,open,del);list.append(row);}
}
$('save').addEventListener('click',()=>{if(!validShares(state)){toast('El reparto debe sumar 100%.');return;}if(!state.project.trim()){toast('Escribí un nombre para guardar el presupuesto.');$('project').focus();return}if(!state.id)state.id=uid();const entry={...clean(state),date:new Date().toISOString()};saved=[entry,...saved.filter(x=>x.id!==entry.id)];if(persist()){drawSaved();toast('Presupuesto guardado en este navegador.');}else toast('No se pudo guardar en el navegador.');});
$('new').addEventListener('click',()=>$('new-dialog').showModal());
$('cancel-new').addEventListener('click',()=>$('new-dialog').close());
$('confirm-new').addEventListener('click',()=>{state=blank();syncForm();$('new-dialog').close();$('project').focus();toast('Nuevo presupuesto.');});
function proposal(){const c=calculate(state);return [(state.project.trim()||'Propuesta de trabajo'),state.client.trim()?'Cliente: '+state.client.trim():'','','Servicios incluidos:',...state.tasks.filter(t=>t.name.trim()).map(t=>'• '+t.name.trim()),'', 'Honorarios: '+format(c.net)+' '+state.currency,state.expenses?'Gastos: '+format(state.expenses)+' '+state.currency:'','Presupuesto total: '+format(c.total)+' '+state.currency,'','Forma de pago:',state.deposit>0?'Al aprobar ('+state.deposit+'%): '+format(c.first):'Sin anticipo.',state.deposit<100?'Contra entrega: '+format(c.final):''].filter(x=>x!==undefined).join('\n').replace(/\n{3,}/g,'\n\n').trim();}
$('copy').addEventListener('click',async()=>{const text=proposal();try{await navigator.clipboard.writeText(text);toast('Propuesta copiada. Podés pegarla donde quieras.');}catch{const field=element('textarea');field.value=text;field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();toast(ok?'Propuesta copiada.':'No se pudo copiar. Revisá los permisos del navegador.');}});
syncForm();drawSaved();
