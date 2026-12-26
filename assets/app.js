'use strict'
const $=q=>document.querySelector(q),main=$('main'),nav=$('nav'),modal=$('aside')
let state,b,cur,pageIndex=0,period='Month',offset=today(),filter={},pages=50,actions=[],timeout,lastDay=today(),visible=true
const icons=[
'M3 10L12 3L21 10V21H15V14H9V21H3Z',
'M4 7H20L16 3M20 17H4L8 21',
'M10 3A9 9 0 1 0 21 14H10ZM14 2V10H22A9 9 0 0 0 14 2',
'M21 8H4Q2 8 3 5L18 2V8M3 6V20H21V8M21 12H15V16H21',
'M3 6H8M12 6H21M3 18H13M17 18H21M8 3V9H12V3ZM13 15V21H17V15Z',
'M12 5V19M5 12H19','M6 6L18 18M6 18L18 6','M6 18L18 6M7 6H18V17','M18 6L6 18M6 7V18H17',
'M4 20V12M12 20V4M20 20V9','M6 17V6L12 13L18 6V17','M5 17H19L17 13V9A5 5 0 0 0 7 9V13ZM10 20H14',
'M15 5L8 12L15 19','M9 5L16 12L9 19','M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
'M5 21V3H19V21L15 18L12 21L9 18ZM9 8H15M9 12H14','M4 10H20V21H4ZM7 10V7A5 5 0 0 1 17 7V10M12 14V17',
'M12 3V15L7 10M12 15L17 10M4 17V21H20V17','M4 11H20M4 6H20M4 16H15']
const ic=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const btn=(label,fn,cls='link',title='')=>`<button type="button" class="${cls}" data-a="${actions.push(fn)-1}" ${title?'aria-label="'+title+'"':''}>${label}</button>`
document.addEventListener('click',e=>{let t=e.target.closest('[data-a]');if(t)try{actions[t.dataset.a]()}catch(err){toast(err.message)}})
function toast(t){let o=$('output');o.textContent=t;o.hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>o.hidden=true,3400)}
const raw=n=>(n/10**digits(cur)).toFixed(digits(cur))
const money=n=>new Intl.NumberFormat('en-PH',{style:'currency',currency:cur,minimumFractionDigits:digits(cur),maximumFractionDigits:digits(cur)}).format(n/10**digits(cur))
const pretty=s=>date(s).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
const month=s=>date(s).toLocaleDateString('en-US',{month:'long',year:'numeric'})
const heading=(a,z='')=>`<div class="heading"><h2>${a}</h2>${z}</div>`
const emptyText=t=>`<p class="empty">${t}</p>`
const list=html=>`<div class="card list">${html}</div>`
const tile=(i,c='')=>`<span class="tile ${c}">${ic(i)}</span>`
const item=(i,name,sub,fn,right='',c='')=>btn(`${tile(i,c)}<span class="grow">${esc(name)}<small>${esc(sub)}</small></span>${right||ic(13)}`,fn,'item')
const names=['Home','Transactions','Budget','Wallets','Settings','Reports','Savings goals','Bills & reminders','Recurring entries','Categories','Debt & loans']
function go(n){pageIndex=n;pages=50;render();scrollTo(0,0)}
function historyView(f={}){filter=f;go(1)}
function render(){
 main.removeAttribute('inert');nav.removeAttribute('inert')

 actions=[];modal.hidden=true;modal.innerHTML=''
 cur=state.currency;b=state.books[cur]
 document.documentElement.classList.toggle('dark',state.theme==='Dark'||state.theme==='Auto'&&(Phone.nightMode?Phone.nightMode():matchMedia('(prefers-color-scheme: dark)').matches))
 let head=pageIndex>4?btn(ic(12),()=>go([0,2,0,1,4,3][pageIndex-5]),'icon','Back'):pageIndex===0?'<img class="tile brand" src="wallet.png" alt="">':''
 let right=pageIndex===0?btn(ic(11),()=>go(7),'icon','Bills'):pageIndex===1?btn(ic(5),()=>entry(),'icon','New transaction'):''
 main.innerHTML=`<header>${head}<h1 class="grow">${pageIndex?names[pageIndex]:'MoneyTrack'}</h1>${btn(cur,currency,'pill')}${right}</header><div class="enter">${[home,historyPage,budget,wallets,settings,reports,goals,bills,rules,categories,debts][pageIndex]()}</div>`
 nav.innerHTML=names.slice(0,5).map((x,i)=>btn(`<span>${ic(i)}</span>${x}`,()=>i===1?historyView():go(i),i===pageIndex?'active':'')).join('')
}
function refresh(){
 if(Phone.locked()||!state)return
 try{
  if(offset===lastDay)offset=today();lastDay=today()
  let copy=JSON.parse(JSON.stringify(state))
  if(modal.hidden&&processDue(copy))commit(copy)
  else if(modal.hidden)render()
  let data=Phone.restored()
  if(data){
   const offer=raw=>{
    let incoming=validate(JSON.parse(raw))
    processDue(incoming);validate(incoming)
    confirmSheet('Replace all ledgers?','The selected backup will replace every currency, transaction and goal. Your PIN stays the same.',()=>{pageIndex=0;filter={};commit(incoming,true)})
   }
   if(data.startsWith('MoneyTrack-1.')){
    sheet('Unlock backup',passwordField('pass','Backup password'),v=>{
     let json=Phone.decrypt(data,v.pass)
     need(json,'Wrong password or damaged backup.')
     offer(json)
    },'Continue')
   }else offer(data)
  }
 }catch(e){toast('Unable to load data. '+e.message)}
}
function commit(s,restoring=false){
 validate(s)
 need(Phone.save(JSON.stringify(s)),'Unable to save. Check storage space or ledger size.')
 let notices=[]
 if(!restoring)for(let [c,book] of Object.entries(s.books)){
  let before=budgetStatus(state.books[c]||empty())
  for(let x of budgetStatus(book)){
   let old=before.find(y=>x.cat===y.cat)
   if(x.level>(old?old.level:0))notices.push(c+' '+(x.cat||'Overall')+(x.level===2?' budget reached':' budget at 80% or more'))
  }
 }
 state=s;render()
 if(restoring){
  if(s.bills.length||Object.values(s.books).some(book=>book.limits.length))Phone.requestAlerts()
  toast('Backup restored')
 }
 if(notices.length){toast(notices.join(' • '));Phone.notifyBudget(notices.join(' • '))}
}
function change(fn){let s=JSON.parse(JSON.stringify(state));fn(s.books[cur],s);commit(s)}
function back(){
 if(Phone.locked())return false
 if(!modal.hidden){$('.sheet .icon').click();return true}
 if(pageIndex){go(0);return true}
 return false
}
function closeSheet(){main.removeAttribute('inert');nav.removeAttribute('inert');modal.hidden=true;modal.innerHTML=''}
function sheet(title,fields,submit,caption='Save',extra=''){
 main.setAttribute('inert','');nav.setAttribute('inert','')
 modal.hidden=false
 modal.innerHTML=`<form class="sheet"><div class="line"><h2>${title}</h2>${btn(ic(6),closeSheet,'icon','Close')}</div>${fields}<button class="primary">${caption}</button>${extra}</form>`
 let f=$('form');f.scrollTop=0
 f.addEventListener('invalid',e=>toast(e.target.validationMessage),true)
 f.onsubmit=e=>{e.preventDefault();try{submit(Object.fromEntries(new FormData(f)))}catch(err){toast(err.message)}}
 return f
}
const confirmSheet=(title,msg,fn)=>sheet(title,`<p>${esc(msg)}</p>`,fn,'Confirm')
const input=(name,label,value='',type='text',attrs='required')=>`<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" maxlength="${name==='note'?200:60}" ${attrs}></label>`
const cash=(x,label='Amount · '+cur,k='amount')=>input(k,label,x==null?'':raw(x),'text','required inputmode="decimal" placeholder="0"')
const day=(v=today(),max='2099-12-31',name='date',label='Date')=>input(name,label,v,'date',`required min="2000-01-01" max="${max}"`)
const select=(name,label,values,v)=>`<label>${label}<select name="${name}">${values.map(option=>{let [k,t]=Array.isArray(option)?option:[option,option];return `<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(t)}</option>`}).join('')}</select></label>`
const removeBtn=(fn,msg='This action cannot be undone.')=>btn('Delete',()=>confirmSheet('Delete entry?',msg,fn),'danger')
const walletOptions=()=>b.wallets.map((w,i)=>[i,w.name])
const repeats=['Once','Daily','Weekly','Monthly','Yearly']
function entry(kind='Expense',x=null,rule=false,bill=null){
 const a=x||{},k=rule?'rules':'tx',i=b[k].indexOf(x)
 let form=sheet(x?'Edit '+(rule?'recurring entry':'transaction'):bill?'Pay '+esc(bill.name):'New transaction',
 select('kind','Type',bill?['Expense']:['Expense','Income','Transfer'],a.kind||kind)+cash(bill?bill.amount:a.amount)+
 select('wallet','Wallet',walletOptions(),a.wallet)+select('to','Destination wallet',walletOptions(),a.to==null?(a.wallet===1?0:1):a.to)+
 select('cat','Category',b.cats,bill?'Bills':a.cat)+btn('+ New category',()=>categoryForm(form),'link')+
 day(a.date,(x&&!rule)||bill?today():'2099-12-31')+
 (rule||(!x&&!bill)?select('freq','Repeat',rule?repeats.slice(1):repeats,a.freq):'')+
 input('method','Payment method',a.method||'Wallet','text','required list="methods"')+'<datalist id="methods"><option>Cash</option><option>Card</option><option>Bank transfer</option><option>E-wallet</option></datalist>'+
 input('note','Notes',bill?bill.name:a.note||'','text','') ,
 v=>{
  let transfer=v.kind==='Transfer',rec=v.freq&&v.freq!=='Once'
  need(!transfer||b.wallets.length>1,'Add a second wallet before transferring.')
  need(rec||v.date<=today(),'Use recurring entries or bills for future dates.')
  need(!bill||v.kind==='Expense','A bill payment must be an expense.')
  let row={kind:v.kind,amount:amount(v.amount,cur),wallet:+v.wallet,to:transfer?+v.to:null,cat:transfer?'':v.cat,date:v.date,note:v.note.trim(),method:v.method.trim()}
  if(rec)Object.assign(row,{freq:v.freq,anchor:x&&x.date===v.date?x.anchor:date(v.date).getDate()})
  change((book,s)=>{
   if(!transfer&&!book.cats.includes(row.cat))book.cats.push(row.cat)
   if(x)book[k][i]=row
   else book[rec?'rules':'tx'].unshift(row)
   if(bill){let j=state.bills.indexOf(bill);if(bill.freq==='Once')s.bills.splice(j,1);else next(s.bills[j])}
   processDue(s)
  })
 },bill?'Record payment':'Save',x?removeBtn(()=>change(book=>book[k].splice(i,1))):'')
 function toggle(){
  let t=form.elements.kind.value==='Transfer'
  form.elements.to.disabled=!t
  form.elements.to.parentNode.hidden=!t
  form.elements.cat.parentNode.hidden=t
  form.elements.cat.parentNode.nextElementSibling.hidden=t
 }
 form.elements.wallet.onchange=()=>{
  if(form.elements.to.value===form.elements.wallet.value)form.elements.to.value=form.elements.wallet.value==='0'?'1':'0'
 }
 form.elements.kind.onchange=toggle;toggle()
}
function categoryForm(previous){
 const old=actions.slice()
 function resume(){
  actions=old;modal.hidden=false;modal.innerHTML="";modal.appendChild(previous)
 }
 let dialog=sheet('New category',input('name','Category name'),v=>{
  let n=v.name.trim()
  need(n&&!b.cats.some(c=>c.toLowerCase()===n.toLowerCase()),'Enter a unique category.')
  if(!previous)change(book=>book.cats.push(n))
  if(previous){
   need(!Array.from(previous.elements.cat.options).some(o=>o.value.toLowerCase()===n.toLowerCase()),'Enter a unique name.')
   resume()
   previous.elements.cat.add(new Option(n,n,true,true));previous.elements.cat.value=n
  }
 })
 if(previous)actions[dialog.querySelector('.icon').dataset.a]=resume
}
function periodPicker(){
 const bounds=range(offset,period)
 const move=n=>{offset=shift(offset,n*({Day:1,Week:7,Month:1,Year:12}[period]),['Month','Year'].includes(period));render()}
 let title=period==='Month'?month(offset):period==='Year'?offset.slice(0,4):period==='Day'?pretty(offset):pretty(bounds[0])+' – '+pretty(bounds[1])
 return `<div class="tabs">${['Day','Week','Month','Year'].map(p=>btn(p,()=>{period=p;offset=today();render()},p===period?'active':'')).join('')}</div><div class="line">${btn(ic(12),()=>move(-1),'','Previous')}${btn(title,()=>{offset=today();render()},'link')}${btn(ic(13),()=>move(1),'','Next')}</div>`
}
const dateFilter=()=>({from:range(offset,period)[0],until:range(offset,period)[1]})
function summary(rows){
 let t=totals(rows)
 return `<div class="cols">${['Income','Expense'].map((k,i)=>btn(`<div class="row">${ic(i?7:8)}${k}${i?'s':''}</div><b class="big">${money(i?t.expense:t.income)}</b>`,()=>historyView({...dateFilter(),kind:k}),'card '+(i?'bad':'good')+' metric')).join('')}</div>`
}
const palette=['#299775','#ff9b64','#7f83d7','#edc451','#48a6c0','#ed778b']
function pie(rows){
 let {expense,cats}=totals(rows),start=0,segments=[],legend=''
 for(let [cat,n] of [...cats].sort((a,b)=>b[1]-a[1])){
  let pct=n*100/expense,color=palette[segments.length%palette.length]
  segments.push(`${color} ${start}% ${start+pct}%`);start+=pct
  legend+=btn(`<i class="dot" style="background:${color}"></i><span class="grow">${esc(cat)}<small>${money(n)}</small></span>${+pct.toFixed(1)}%`,()=>historyView({...dateFilter(),kind:'Expense',cat}),'legend')
 }
 return `<div class="card"><div class="row"><div class="ring" style="background:${expense?'conic-gradient('+segments.join(',')+')':'var(--line)'}"><div><strong>${cats.size}</strong><small>${cats.size===1?'category':'categories'}</small></div></div><div class="grow">${legend||'<p>Expenses will appear here by category.</p>'}</div></div></div>`
}
function rowsHtml(rows){
 return list(rows.map(x=>{
  let t=x.kind==='Transfer',e=x.kind==='Expense'
  return item(t?1:e?7:8,t?b.wallets[x.wallet].name+' → '+b.wallets[x.to].name:x.cat,pretty(x.date)+' · '+(t?'Transfer':b.wallets[x.wallet].name)+(x.note?' · '+x.note:''),()=>entry(x.kind,x),`<b class="${e?'bad':t?'':'good'}">${t?'':e?'−':'+'}${money(x.amount)}</b>`,e?'out':'')
 }).join('')||emptyText('No transactions here yet.'))
}
const sorted=rows=>rows.slice().sort((a,b)=>b.date.localeCompare(a.date))
const currentBills=()=>state.bills.filter(x=>x.currency===cur).sort((a,b)=>a.date.localeCompare(b.date))
function home(){
 let {available,saved}=balances(b),rows=within(b.tx,range(offset,period)),t=totals(rows)
 let due=currentBills().filter(x=>x.date<=shift(today(),3))
 return `<div class="hero"><div class="row"><p>Available balance</p>${btn(ic(14),()=>{visible=!visible;render()},'link','Toggle balance')}</div><h1>${visible?money(available):'••••••'}</h1>${btn('Savings &nbsp; '+(visible?money(saved):'••••')+' '+ic(13),()=>go(6),'link')}<div class="quick">${btn(ic(5)+' Expense',()=>entry(),'')}${btn(ic(8)+' Income',()=>entry('Income'),'')}${btn(ic(1)+' Transfer',()=>entry('Transfer'),'')}</div></div>`+
 (due.length?list(item(11,due.length+' due soon or overdue',due[0].name+' · '+pretty(due[0].date),()=>go(7))):'')+
 heading('Overview',btn(ic(9)+' Reports',()=>go(5)))+periodPicker()+summary(rows)+
 `<div class="line net"><p>Net income</p><strong>${money(t.income-t.expense)}</strong></div>`+heading('Spending breakdown')+pie(rows)+heading('Recent transactions',btn('See all',()=>historyView()))+rowsHtml(sorted(b.tx).slice(0,4))
}
function filtered(){
 let f=filter
 return sorted(b.tx.filter(x=>(!f.from||x.date>=f.from)&&(!f.until||x.date<=f.until)&&(!f.kind||f.kind===x.kind)&&(!f.cat||f.cat===x.cat)&&
 (!f.wallet||String(x.wallet)===f.wallet||(x.kind==='Transfer'&&String(x.to)===f.wallet))&&
 (!f.query||[x.cat,x.note,x.method,x.kind,b.wallets[x.wallet].name,x.kind==='Transfer'?b.wallets[x.to].name:'',raw(x.amount)].join(' ').toLowerCase().includes(f.query.toLowerCase()))))
}
function historyPage(){
 let rows=filtered()
 return `<div class="row"><input class="grow" id="search" type="search" value="${esc(filter.query||'')}" placeholder="Search transactions">${btn(ic(18)+' Filter',filters,'pill')}</div>`+
 `<div class="line">${btn('Clear filters',()=>historyView())}${btn('Recurring entries',()=>go(8))}</div><div id="results">${results(rows)}</div><div id="exports">${exportsBar(filtered)}</div>`
}
function results(rows){
 let t=totals(rows)
 return heading(rows.length+' records')+`<p>In ${money(t.income)} · Out ${money(t.expense)}</p><br>`+rowsHtml(rows.slice(0,pages))+(rows.length>pages?btn('Show more',()=>{pages+=50;render()},'secondary'):'')
}
document.addEventListener('input',e=>{if(e.target.id==='search'){filter.query=e.target.value;pages=50;$('#results').innerHTML=results(filtered())}})
function filters(){
 const f=filter
 sheet('Filter history',select('kind','Type',[['','All'],'Expense','Income','Transfer'],f.kind)+select('cat','Category',[['','All'],...b.cats],f.cat)+select('wallet','Wallet',[['','All'],...walletOptions()],f.wallet)+input('from','From',f.from,'date','')+input('until','Through',f.until,'date',''),v=>{
  need(!v.from||!v.until||v.from<=v.until,'Check the date range.');historyView({...f,...v})
 },'Apply filters')
}
function reports(){
 let rows=sorted(within(b.tx,range(offset,period)))
 let trends=Array.from({length:6},(_,i)=>{let m=shift(offset,i-5,true);return {m,...totals(within(b.tx,range(m,'Month')))}})
 let peak=Math.max(1,...trends.map(x=>Math.max(x.income,x.expense)))
 let bars=trends.map(x=>btn(`<span class="pair"><i class="inBar" style="height:${100*x.income/peak}%"></i><i class="outBar" style="height:${100*x.expense/peak}%"></i></span>${month(x.m).slice(0,3)}`,()=>{$('#trend').textContent=trendLabel(x)},'')).join('')
 function trendLabel(x){return month(x.m)+' · In '+money(x.income)+' · Out '+money(x.expense)}
 return periodPicker()+summary(rows)+heading('Expense categories')+pie(rows)+heading('Monthly trends')+`<div class="card"><p><i class="dot inBar"></i> Income &nbsp; <i class="dot outBar"></i> Expenses</p><div class="bars">${bars}</div><p id="trend">${trendLabel(trends[5])}</p></div>`+heading('Selected period')+exportsBar(()=>rows)+btn('View transactions',()=>historyView(dateFilter()),'secondary')
}
function exportsBar(get){
 return '<div class="cols">'+['CSV','PDF'].map(type=>btn(ic(17)+' '+type,()=>exportFile(type,get()),'secondary')).join('')+'</div>'
}
function exportFile(type,rows){
 let t=totals(rows)
 let lines=rows.map(x=>[x.date,x.kind,cur,raw(x.amount),x.cat,b.wallets[x.wallet].name,x.kind==='Transfer'?b.wallets[x.to].name:'',x.method,x.note])
 if(type==='CSV'){
  const quote=v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replace(/"/g,'""')+'"'
  Phone.document('csv','\ufeff'+[['Date','Type','Currency','Amount','Category','Wallet','Destination','Method','Notes'],...lines].map(r=>r.map(quote).join(',')).join('\r\n'))
 }else Phone.document('pdf',JSON.stringify([cur+'    |    '+rows.length+' records    |    Generated '+today(),'Income '+money(t.income)+'     Expenses '+money(t.expense)+'     Net '+money(t.income-t.expense),'',...[...t.cats].map(([c,n])=>c+'   '+money(n)),'',...lines.flatMap(r=>[r.slice(0,5).join('   '),r.slice(5).filter(Boolean).join('   ·   '),''])]))
}
function progress(n,target,warn=false){
 let p=Math.round(1000*n/target)/10
 return `<div class="track"><div style="background:${warn&&n>=target?'#e67358':warn&&p>=80?'#efa348':'#32ad84'};width:${Math.min(100,p)}%"></div></div><div class="line"><p>${money(n)} of ${money(target)}</p><strong>${p}%</strong></div>`
}
function budget(){
 let limits=budgetStatus(b)
 return list(item(2,'Savings goals',money(balances(b).saved)+' reserved',()=>go(6))+item(11,'Bills & reminders',currentBills().length+' scheduled',()=>go(7)))+
 heading(month(today()),btn('+ Set limit',()=>limitEdit()))+'<p>Limits reset each month. Alerts start at 80%.</p><br>'+
 (limits.map((x,i)=>`<div class="card"><div class="line"><h2>${esc(x.cat||'All expenses')}</h2>${btn('Edit',()=>limitEdit(i))}</div>${progress(x.spent,x.amount,true)}<p class="${x.level?'bad':''}">${money(Math.abs(x.amount-x.spent))} ${x.spent>x.amount?'over budget':'remaining'}</p></div>`).join('')||btn('Set a monthly spending limit',()=>limitEdit(),'secondary'))+
 btn(ic(11)+' Notification settings',()=>Phone.notifications(),'secondary')
}
function limitEdit(i){
 let a=b.limits[i]||{}
 sheet('Monthly spending limit',select('cat','Category',[['','All expenses'],...b.cats],a.cat)+cash(a.amount),v=>{
  let x={cat:v.cat,amount:amount(v.amount,cur)}
  change(book=>book.limits[i==null?book.limits.length:i]=x);Phone.requestAlerts()
 },'Save',i==null?'':removeBtn(()=>change(book=>book.limits.splice(i,1))))
}
function wallets(){
 const {wallets:w,saved,available}=balances(b)
 return `<div class="hero"><p>Total across wallets</p><h1>${money(available+saved)}</h1><p>${money(saved)} reserved for savings</p></div>`+
 btn(ic(1)+' Transfer between wallets',()=>entry('Transfer'),'primary')+
 heading('My wallets',btn('+ Add wallet',()=>walletEdit()))+
 list(b.wallets.map((x,i)=>item(3,x.name,'Edit wallet',()=>walletEdit(i),'<b>'+money(w[i])+'</b>')).join(''))+
 '<p>Opening balances are excluded from income. Negative balances show overdrafts.</p>'+heading('Tracking')+list(item(15,'Debt & loans','Track amounts owed and repaid',()=>go(10)))
}
function walletEdit(i){
 let a=b.wallets[i]||{}
 sheet(i==null?'New wallet':'Edit wallet',input('name','Name',a.name)+cash(a.amount||0,'Opening balance · '+cur),v=>{
  let name=v.name.trim();need(name,'Enter a name.')
  change(book=>book.wallets[i==null?book.wallets.length:i]={name,amount:amount(v.amount,cur,true)})
 },'Save',i==null?'':btn('View history',()=>historyView({wallet:String(i)}),'secondary')+
 removeBtn(()=>change(book=>{
  need(book.wallets.length>1,'Keep at least one wallet.')
  for(let x of [...book.tx,...book.rules]){
   need(x.wallet!==i&&x.to!==i,'This wallet is used by transactions.')
   if(x.wallet>i)x.wallet--;if(x.to>i)x.to--
  }
  book.wallets.splice(i,1)
 })))
}
function goals(){
 return `<div class="card"><p>Total reserved</p><h1>${money(balances(b).saved)}</h1><p>Reserved savings reduce available money while staying in your wallets.</p></div>`+
 btn('+ New savings goal',()=>goalEdit(),'primary')+b.goals.map((x,i)=>`<div class="card"><div class="line"><h2>${esc(x.name)}</h2>${btn('Update',()=>goalEdit(i))}</div><p>${x.saved>=x.amount?'Reached':x.date<today()?'Past deadline':'Target'} · ${pretty(x.date)}</p>${progress(x.saved,x.amount)}</div>`).join('')
}
function goalEdit(i){
 let a=b.goals[i]||{}
 sheet('Savings goal',input('name','Goal name',a.name)+cash(a.amount,'Target · '+cur)+cash(a.saved||0,'Total reserved so far · '+cur,'saved')+day(a.date||shift(today(),1,true),'2099-12-31','date','Deadline'),v=>{
  let x={name:v.name.trim(),amount:amount(v.amount,cur),saved:amount(v.saved,cur,true),date:v.date}
  need(x.name,'Name your goal.')
  need(x.saved-(a.saved||0)<=Math.max(0,balances(b).available),'Not enough available funds.')
  change(book=>book.goals[i==null?book.goals.length:i]=x)
 },'Save',i==null?'':removeBtn(()=>change(book=>book.goals.splice(i,1)),'Reserved funds will return to your available balance.'))
}
function bills(){
 return btn('+ Schedule bill',()=>billEdit(),'primary')+'<p>Daily reminders start three days before the due date. Mark a payment to record the expense.</p>'+btn('Notification settings',()=>Phone.notifications())+
 currentBills().map(x=>`<div class="card"><div class="line"><h2>${esc(x.name)}</h2>${btn('Edit',()=>billEdit(x))}</div><p class="${x.date<today()?'bad':''}">${pretty(x.date)} · ${x.freq}</p><div class="line"><b class="big">${money(x.amount)}</b>${btn('Mark paid',()=>entry('Expense',null,false,x),'pill')}</div></div>`).join('')
}
function billEdit(a={}){
 let i=state.bills.indexOf(a)
 sheet('Bill reminder',input('name','Bill name',a.name)+cash(a.amount)+day(a.date,'2099-12-31','date','Due date')+select('freq','Repeat',repeats,a.freq),v=>{
  need(v.name.trim(),'Name your bill.')
  change((book,s)=>s.bills[i<0?s.bills.length:i]={name:v.name.trim(),date:v.date,amount:amount(v.amount,cur),freq:v.freq,currency:cur,anchor:a.date===v.date?a.anchor:date(v.date).getDate()});Phone.requestAlerts()
 },'Save',i<0?'':removeBtn(()=>change((book,s)=>s.bills.splice(i,1))))
}
function rules(){
 return '<p>Choose Repeat on a new transaction. Due entries post automatically when you open MoneyTrack. Editing a schedule leaves posted entries unchanged.</p>'+
 btn('+ New transaction',()=>entry(),'primary')+
 list(b.rules.map(x=>item(1,x.cat||x.kind,x.freq+' · Next '+pretty(x.date),()=>entry(x.kind,x,true),'<b>'+money(x.amount)+'</b>')).join('')||emptyText('No recurring entries.'))
}
function categories(){
 return btn('+ Add category',()=>categoryForm(),'primary')+list(b.cats.map((c,i)=>item(18,c,'Rename',()=>{
  sheet('Rename category',input('name','Category name',c),v=>{
   let n=v.name.trim()
   need(n&&!b.cats.some((x,j)=>i!==j&&x.toLowerCase()===n.toLowerCase()),'Enter a unique name.')
   change(book=>{book.cats[i]=n;for(let x of [...book.tx,...book.rules,...book.limits])if(x.cat===c)x.cat=n})
  })
 })).join(''))
}
function currency(){
 sheet('Currency',select('currency','Active ledger',currencies,cur)+'<p>Each currency has its own wallets and history. Switch back at any time. No conversion is applied.</p>',v=>{
  pageIndex=0;filter={};change((book,s)=>{s.currency=v.currency;if(!s.books[v.currency])s.books[v.currency]=empty()})
 },'Switch ledger')
}
function settings(){
 return heading('Preferences')+list(item(3,'Currency',cur,currency)+item(14,'Appearance',state.theme,()=>sheet('Appearance',select('theme','Theme',['Auto','Light','Dark'],state.theme),v=>change((book,s)=>s.theme=v.theme)))+
 item(18,'Categories',b.cats.length+' categories',()=>go(9))+item(11,'Notifications','Budgets and upcoming bills',()=>Phone.notifications()))+
 heading('Tools')+list(item(9,'Financial reports','Charts, CSV and PDF',()=>go(5))+item(1,'Recurring entries','Manage automatic transactions',()=>go(8))+item(15,'Bills & reminders','Upcoming payments',()=>go(7)))+
 heading('Privacy & data')+list(item(16,'App lock',Phone.secured()?'Enabled':'Set PIN and biometrics',security)+
 item(17,'Back up all ledgers','Save a password-protected copy',backupSheet)+
 item(8,'Restore backup','Choose a MoneyTrack backup',()=>Phone.document('open','')))+emptyText('MoneyTrack · 1.1 · Offline')
}
function passwordField(key,label){
 return input(key,label,'','password','required minlength="10" autocomplete="off"')
}
function backupSheet(){
 sheet('Back up all ledgers',passwordField('pass','Password · at least 10 characters')+passwordField('again','Repeat password')+'<p>Keep the password safe. It cannot be recovered. Your app PIN and biometric settings stay on this device.</p>',v=>{
  need(v.pass===v.again&&v.pass.length>=10,'Enter matching passwords of at least 10 characters.')
  const data=Phone.encrypt(JSON.stringify(state),v.pass)
  need(data,'Could not protect the backup. Try again.')
  closeSheet();Phone.document('mtbackup',data)
 },'Choose save location')
}
const pin=(k,l)=>input(k,l,'','password','required inputmode="numeric" pattern="[0-9]{6,12}" autocomplete="off"')
function security(){
 const enabled=Phone.secured()
 let f=sheet('App lock',(enabled?pin('old','Current PIN'):'')+pin('p','New PIN · 6–12 digits')+pin('repeat','Repeat PIN')+select('bio','Allow device biometrics',['No','Yes'],Phone.bio()?'Yes':'No')+'<p>Use your PIN if biometrics are unavailable. There is no PIN recovery.</p>',v=>{
  need(v.p===v.repeat,'PINs must match.')
  need(Phone.secure(v.old||'',v.p,v.bio==='Yes'),'Check your current PIN or try again in 30 seconds.')
  render();toast('App lock enabled')
 },'Enable lock',enabled?btn('Disable with current PIN',()=>{
  need(Phone.secure(f.elements.old.value,'',false),'Enter your current PIN or wait 30 seconds.')
  render()
 },'danger'):'')
}
function start(){
 if(Phone.locked()){
  main.innerHTML='<h1>MoneyTrack</h1><p>Unlock your ledger</p>'
  sheet('Welcome back',pin('p','Enter PIN'),v=>{
   need(Phone.check(v.p),'Incorrect PIN. After five attempts wait 30 seconds.')
   closeSheet();start()
  },'Unlock',Phone.bio()?btn('Use biometrics',()=>Phone.authenticate(),'secondary'):'')
  $('.sheet .icon').remove();Phone.lockReady()
  return
 }
 try{
  state=validate(JSON.parse(Phone.load())||fresh());render();refresh()
 }catch(e){main.textContent='Unable to open ledger. '+e.message}
}
start()
setInterval(()=>{if(lastDay!==today()&&modal.hidden)refresh()},60000)
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(state&&modal.hidden)render()})
function debts(){
 return btn('+ Add debt or loan',()=>debtEdit(),'primary')+'<p>Track repayments separately. Record money moving through a wallet in Transactions.</p>'+
 ['I owe','Owed to me'].map(d=>{
  let items=b.debts.filter(x=>x.direction===d)
  return heading(d,money(sum(items)-sum(items,'paid')))+items.map(x=>`<div class="card"><div class="line"><h2>${esc(x.name)}</h2>${btn('Update',()=>debtEdit(x))}</div><p>${x.amount===x.paid?'Paid in full':x.date<today()?'Overdue':'Due'} · ${pretty(x.date)}</p>${progress(x.paid,x.amount)}</div>`).join('')
 }).join('')
}
function debtEdit(a={}){
 let i=b.debts.indexOf(a)
 sheet('Debt or loan',select('direction','Direction',['I owe','Owed to me'],a.direction)+input('name','Person or lender',a.name)+cash(a.amount,'Original amount · '+cur)+cash(a.paid||0,'Total repaid · '+cur,'paid')+day(a.date,'2099-12-31','date','Due date'),v=>{
  let x={direction:v.direction,name:v.name.trim(),date:v.date,amount:amount(v.amount,cur),paid:amount(v.paid,cur,true)}
  change(book=>book.debts[i<0?book.debts.length:i]=x)
 },'Save',i<0?'':removeBtn(()=>change(book=>book.debts.splice(i,1))))
}
