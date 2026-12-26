const {JSDOM}=require('jsdom'),fs=require('fs'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync('assets/'+f,'utf8')
let db='null',incoming='',alerts=[],files=[]
let w=new JSDOM(read('index.html'),{runScripts:'dangerously',url:'https://moneytrack.invalid/index.html'}).window,d=w.document
w.matchMedia=()=>({matches:false,addEventListener(){}})
w.scrollTo=()=>{}
w.Phone={requestAlerts:()=>{},locked:()=>false,load:()=>db,save:s=>{db=s;return true},restored:()=>{let a=incoming;incoming='';return a},notifyBudget:v=>alerts.push(v),secured:()=>false,document:(...a)=>files.push(a)}
for(let file of ['core.js','app.js']){
 const script=d.createElement('script')
 script.textContent=read(file)
 d.body.appendChild(script)
}
const book=()=>JSON.parse(db).books.PHP
function click(label){
 let a=[...d.querySelectorAll('button')].find(v=>v.textContent.trim()===label)
 assert.ok(a,label+' missing '+d.body.textContent.slice(0,400));a.click()
}
function save(fields={}){
 let f=d.querySelector('form')
 for(let [k,v] of Object.entries(fields))f.elements[k].value=v
 assert.ok(f.checkValidity(),f.outerHTML)
 f.requestSubmit()
 if(!['Travel','Transport fares'].includes(fields.name))assert.ok(d.querySelector('aside').hidden,d.querySelector('output').textContent)
}
assert.ok(d.querySelector('main').textContent.includes('Available balance'),d.body.textContent)
click('Income');save({amount:'50.25',cat:'Salary'})
click('Transfer');save({amount:'20',to:1})
w.go(2);click('+ Set limit');save({cat:'Food',amount:10})
w.go(0);click('Expense');save({amount:8,wallet:1,note:'<script>unsafe</script>'})
assert.equal(alerts.length,1)
assert.equal(book().tx.length,3)
w.historyView()
let search=d.querySelector('#search');search.value='unsafe';search.dispatchEvent(new w.Event('input',{bubbles:true}))
assert.equal(d.querySelectorAll('#results .item').length,1)
d.querySelector('#results .item').click();save({amount:11})
assert.equal(alerts.length,2)
w.go(0);click('Expense');click('+ New category');save({name:'Travel'})
save({amount:'1.20'})
assert.equal(book().tx[0].cat,'Travel')
w.go(6);click('+ New savings goal');save({name:'Trip',amount:'100',saved:'5'})
w.go(7);click('+ Schedule bill');save({name:'Rent',amount:'2',freq:'Monthly'})
click('Mark paid');save()
assert.equal(book().tx[0].note,'Rent')
w.go(5);click('CSV');click('PDF');assert.equal(files.length,2)
let backup=db
w.currency();save({currency:'USD'})
assert.equal(JSON.parse(db).books.USD.tx.length,0)
incoming='{"version":1}';let saved=db;w.refresh();assert.equal(saved,db)
incoming=backup;w.refresh();save();assert.equal(db,backup)
for(let i=0;i<11;i++)w.go(i)
w.historyView();d.querySelector('.item').click();click('Delete');save()
assert.equal(book().tx.length,4)
// A new category during an edit must not duplicate or replace another row.
w.historyView()
d.querySelector('.item').click();click('+ New category');save({name:'Transport fares'})
save({kind:'Expense',amount:'14.88'})
assert.equal(book().tx.length,4)
assert.equal(book().tx[0].cat,'Transport fares')
w.go(3);click('+ Add wallet');save({name:'Credit union',amount:'125.80'})
assert.equal(book().wallets[4].amount,12580)
w.go(10);click('+ Add debt or loan');save({name:'Lender',amount:100,paid:35})
assert.equal(book().debts[0].paid,3500)
w.go(0);click('Income');save({freq:'Monthly',amount:'55.22',wallet:4})
assert.equal(book().rules.length,1)
assert.equal(book().tx.length,5)
w.refresh();assert.equal(book().tx.length,5)
w.go(5);d.querySelector('.legend').click()
assert.ok(d.querySelectorAll('#results .item').length)
w.Phone.encrypt=(json,pass)=>'MoneyTrack-1.'+json
w.Phone.decrypt=(file,pass)=>file.slice('MoneyTrack-1.'.length)
w.backupSheet()
save({pass:'my password',again:'my password'})
assert.equal(files.at(-1)[0],'mtbackup')
incoming=files.at(-1)[1];w.refresh()
d.querySelector('form').elements.pass.value='my password'
d.querySelector('form').requestSubmit()
assert.ok(d.querySelector('form').textContent.includes('Replace all ledgers'))
save()
assert.equal(book().tx.length,5)
w.close()
console.log('Interface tests passed')

