'use strict'
const currencies=['PHP','USD','EUR','GBP','JPY','AUD','CAD','SGD','HKD','INR','AED','SAR','KRW','CNY','THB','MYR','NZD','CHF','IDR','TWD','VND']
const digits=c=>['JPY','KRW','VND'].includes(c)?0:2
const empty=()=>({wallets:['Cash','GCash','Maya','Bank'].map(name=>({name,amount:0})),cats:['Food','Transportation','Shopping','Bills','Other','Salary','Freelance'],tx:[],limits:[],goals:[],rules:[],debts:[]})
const fresh=()=>({version:1,currency:'PHP',theme:'Auto',books:{PHP:empty()},bills:[]})
function need(test,msg='Invalid backup or entry'){if(!test)throw Error(msg)}
function amount(raw,c='PHP',zero=false){
 const d=digits(c),v=String(raw).trim()
 need((d?/^\d{1,11}(\.\d{1,2})?$/:/^\d{1,11}$/).test(v),d?'Enter an amount with up to two decimals.':'Enter a whole amount.')
 const [a,b='']=v.split('.'),n=Number(a+b.padEnd(d,'0'))
 need(zero||n>0,'Amount must be positive.');return n
}
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const date=s=>new Date(s+'T12:00:00')
const today=()=>iso(new Date())
function shift(s,n,months=false,anchor){
 let d=date(s)
 if(months){let day=anchor||d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}
 else d.setDate(d.getDate()+n)
 return iso(d)
}
function range(s,p){
 if(p==='All')return ['','9999']
 if(p==='Week'){let a=shift(s,-((date(s).getDay()+6)%7));return [a,shift(a,6)]}
 if(p==='Month')return [s.slice(0,7)+'-01',shift(shift(s.slice(0,7)+'-01',1,true),-1)]
 if(p==='Year')return [s.slice(0,4)+'-01-01',s.slice(0,4)+'-12-31']
 return [s,s]
}
const within=(rows,[a,b])=>rows.filter(x=>x.date>=a&&x.date<=b)
const sum=(rows,key='amount')=>rows.reduce((v,x)=>v+x[key],0)
function totals(rows){
 let income=0,expense=0,cats=new Map()
 for(let x of rows){
  if(x.kind==='Income')income+=x.amount
  if(x.kind==='Expense'){expense+=x.amount;cats.set(x.cat,(cats.get(x.cat)||0)+x.amount)}
 }
 return {income,expense,cats}
}
function balances(b){
 let wallets=b.wallets.map(x=>x.amount)
 for(let x of b.tx){wallets[x.wallet]+=x.kind==='Income'?x.amount:-x.amount;if(x.kind==='Transfer')wallets[x.to]+=x.amount}
 let saved=sum(b.goals,'saved')
 return {wallets,saved,available:wallets.reduce((a,b)=>a+b,0)-saved}
}
function next(r){
 r.date=r.freq==='Monthly'?shift(r.date,1,true,r.anchor):r.freq==='Yearly'?shift(r.date,12,true,r.anchor):shift(r.date,r.freq==='Weekly'?7:1)
}
function processDue(state,now=today()){
 let count=0
 for(let b of Object.values(state.books))for(let r of b.rules){
  while(r.date<=now){
   need(++count<=50000,'Too many overdue transactions.')
   b.tx.unshift({...r});next(r)
  }
 }
 return count
}
function validate(s){
 need(s.version===1&&currencies.includes(s.currency)&&s.books[s.currency]&&['Auto','Dark','Light'].includes(s.theme)&&Array.isArray(s.bills))
 const str=(v,max=60,min=1)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!/[\x00-\x1f]/.test(v)
 const money=(v,min=1)=>Number.isSafeInteger(v)&&v>=min&&v<1e13
 const validDate=v=>typeof v==='string'&&/^20\d\d-\d\d-\d\d$/.test(v)&&iso(date(v))===v
 const recur=x=>Number.isInteger(x.anchor)&&x.anchor>=1&&x.anchor<=31&&['Daily','Weekly','Monthly','Yearly'].includes(x.freq)
 for(let [c,b] of Object.entries(s.books)){
  need(currencies.includes(c)&&['wallets','cats','tx','limits','goals','rules','debts'].every(k=>Array.isArray(b[k])))
  need(b.wallets.length&&b.cats.length&&new Set(b.cats).size===b.cats.length&&b.cats.every(x=>str(x)))
  need(new Set(b.wallets.map(x=>x.name)).size===b.wallets.length,'Wallet names must be unique.')
  for(let w of b.wallets)need(str(w.name)&&money(w.amount,0))
  const wallet=i=>Number.isInteger(i)&&i>=0&&i<b.wallets.length
  function entry(x){
   need(wallet(x.wallet)&&validDate(x.date)&&money(x.amount)&&str(x.note,200,0)&&str(x.method)&&['Income','Expense','Transfer'].includes(x.kind))
   if(x.kind==='Transfer')need(wallet(x.to)&&x.to!==x.wallet,'Choose two different wallets.')
   else need(b.cats.includes(x.cat))
  }
  for(let x of b.tx){entry(x);need(x.kind==='Transfer'||x.to==null)}
  for(let x of b.rules){entry(x);need(recur(x))}
  for(let x of b.goals)need(str(x.name)&&money(x.amount)&&money(x.saved,0)&&validDate(x.date))
  for(let x of b.debts)need(str(x.name)&&money(x.amount)&&money(x.paid,0)&&x.paid<=x.amount&&validDate(x.date)&&['I owe','Owed to me'].includes(x.direction),'Check the balance and repayment amount.')
  need(Number.isSafeInteger(sum(b.debts)),'Debt total is too large.')
  for(let x of b.limits)need((x.cat===''||b.cats.includes(x.cat))&&money(x.amount))
  need(new Set(b.limits.map(x=>x.cat)).size===b.limits.length,'Edit the existing limit for this category.')
  need(Number.isSafeInteger(sum(b.wallets)+sum(b.tx)+sum(b.goals,'saved')),'Ledger total is too large.')
 }
 for(let x of s.bills)need(currencies.includes(x.currency)&&s.books[x.currency]&&validDate(x.date)&&money(x.amount)&&str(x.name)&&(x.freq==='Once'||recur(x)))
 return s
}
function budgetStatus(b,now=today()){
 let t=totals(within(b.tx,range(now,'Month')))
 return b.limits.map(x=>{
  let spent=x.cat?t.cats.get(x.cat)||0:t.expense
  return {...x,spent,level:spent>=x.amount?2:spent*5>=x.amount*4?1:0}
 })
}
if(typeof module!=='undefined')module.exports={fresh,amount,range,within,totals,balances,shift,next,processDue,validate,budgetStatus}
