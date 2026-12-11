import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, getDocFromServer, getDocsFromServer, writeBatch } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyDt0G-IA3I_H2NGFXVa_Epug_3dN2JTTH0",
  authDomain: "shsd-bookap-android-studio.firebaseapp.com",
  projectId: "shsd-bookap-android-studio",
  appId: "1:487119698725:web:55f8c1e4b0e6ec3da038cc"
});
const auth = getAuth(app), db = getFirestore(app);
const ref = (c, id) => doc(db, c, id);

let screen = "login", user, bookings = [], accounts = [], date, selId = "", editCode = "", stops = [];
let month = new Date(); month.setDate(1);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const key = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const pretty = k => new Date(k+"T00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
const type = b => b.takeAway ? "Dibungkus" : "Makan di tempat";
const rupiah = n => "Rp " + Number(n).toLocaleString("id-ID");
const depoIcon = '<img src="ic_deposit.png" alt="Deposit" style="width:24px;height:24px;vertical-align:middle">';
const bagIcon = '<img src="ic_bungkus.png" alt="" style="width:24px;height:24px;vertical-align:middle">';
const admin = () => user.role !== "guest";
const btn = (a, t, c="", v="") => `<button class="${c}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
let timer;
function toast(t){ $("toast").textContent=t; clearTimeout(timer); timer=setTimeout(()=>$("toast").textContent="",3500); }
const fail = e => toast("Gagal: " + (e.message || "cek koneksi internet"));
const menu = note => (note||"").split("\n").map(l=>l.trim().replace(/^•|^- /,"").trim()).filter(Boolean)
  .map(l => { const c=l.replace(/:+$/,"").trim(); return /^(makanan|minuman)$/i.test(c) ? {head:true,t:c+" :"} : {t:"• "+l}; });
const edited = b => b.editedBy ? `<small>Terakhir diedit oleh: ${esc(b.editedBy)} (${esc(b.editedAt)})</small>` : "";

function accountList(){
  const list = accounts.filter(a=>a.role==="admin").sort((a,b)=>(a.name||"").localeCompare(b.name||""));
  return list.map(a=>`<div class="card row"><span><b>${esc(a.name)}</b><br>Kode: ${esc(a.id)}</span><span class="row">${btn("editAcc","Edit","o",a.id)}${btn("delAcc","Hapus","o",a.id)}</span></div>`).join("") || "Belum ada akun.";
}

const views = {
  login: () => `<img src="banner.png" alt="Banner SHSD BOOK" style="display:block;width:100%;max-width:250px;height:auto;margin:0 auto 12px">
    <input id="code" type="password" inputmode="numeric" maxlength="6" placeholder="Kode admin / developer">
    <div id="err" class="err"></div>
    ${btn("login","Login sebagai Admin")}${btn("guest","Login sebagai Waiter","o")}
    <div style="position:fixed;left:0;right:0;bottom:calc(24px + env(safe-area-inset-bottom, 0px));text-align:center;color:grey;font-size:12px;pointer-events:none">©GameZilla 2026</div>`,
  cal: () => {
    const y=month.getFullYear(), m=month.getMonth(), count={};
    bookings.forEach(b=>count[b.date]=(count[b.date]||0)+1);
    let cells="<span></span>".repeat(month.getDay());
    for(let d=1; d<=new Date(y,m+1,0).getDate(); d++){
      const k=key(new Date(y,m,d)), n=count[k];
      cells+=btn("day", d+(n?`<br><small style="color:inherit">•${n}</small>`:""), k===key(new Date())?"today":n?"has":"", k);
    }
    return `<div>Login sebagai: ${esc(user.name)}</div>
    <div class="row">${btn("month","&lt;","o",-1)}<h2>${month.toLocaleDateString("id-ID",{month:"long",year:"numeric"})}</h2>${btn("month","&gt;","o",1)}</div>
    <div class="cal">${["Min","Sen","Sel","Rab","Kam","Jum","Sab"].map(h=>`<b>${h}</b>`).join("")}${cells}</div>
    <small><i class="k" style="background:#e0e0e0"></i>Kosong &nbsp; <i class="k" style="background:#ffb74d"></i>Ada booking &nbsp; <i class="k" style="background:#1976d2"></i>Hari ini</small>
    ${btn("day","Cek Booking Hari Ini","",key(new Date()))}${btn("refresh","Refresh Data","o")}${btn("dev","Developer Options","o")}${btn("logout","Kembali ke Panel Awal","o")}`;
  },
  list: () => `
    <h2>List Booking</h2>
    <div>${pretty(date)}</div>
    ${bookings
      .filter(b => b.date === date)
      .sort((a,b) => (a.time || "").localeCompare(b.time || ""))
      .map(b => `
        <div class="card" data-a="open" data-v="${esc(b.id)}" role="button" tabindex="0" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px">
          <div style="min-width:0;overflow-wrap:anywhere">
            <b>${esc(b.name)}</b><br>
            Jam ${esc(b.time)} | ${type(b)}
            ${b.takeAway ? "" : `<br>Meja: ${esc(b.table || "-")}`}
          </div>
          <div style="display:flex;gap:12px;flex-shrink:0;margin-right:12px">
            ${b.deposit>0 ? depoIcon : ""}
            ${b.takeAway ? bagIcon : ""}
          </div>
        </div>
      `).join("") || "Belum ada booking."}
    ${admin() ? btn("add","+ Tambah Booking") : ""}
    ${btn("cal","Kembali ke Kalender","o")}
  `,
  detail: () => {
    const b=bookings.find(x=>x.id===selId);
    if(!b) return `Booking tidak ditemukan atau sedang dimuat.${btn("list","Kembali ke List","o")}`;
    const rows=[["Nama",b.name],["Tanggal",pretty(b.date)],["Jam",b.time],["Jumlah",b.people>0?b.people+" orang":"-"],["Telp",b.phone||"-"],["Jenis",type(b)]];
    if(!b.takeAway) rows.push(["Meja",b.table||"-"]);
    rows.push(["Deposit",b.deposit>0?rupiah(b.deposit):"-"]);
    const lines=menu(b.note);
    const msg=["*======== DATA BOOKING ========*", ...rows.filter(r=>r[0]!=="Telp"&&r[1]!=="-").map(r=>`*${r[0]}* : ${r[1]}`), "*============MENU============*", ...lines.map(l=>l.head?`*${l.t}*`:l.t)].join("\n");
    let no=(b.phone||"").replace(/\D/g,""); if(no.startsWith("0")) no="62"+no.slice(1); else if(no.startsWith("8")) no="62"+no;
    const link=(url,t,color)=>`<a class="btn" style="background:${color}" target="_blank" rel="noopener" href="${url}">${t}</a>`;
    return `<h2>Data Booking</h2><div class="card">${rows.map(r=>`<div><b>${r[0]}</b> : ${esc(r[1])} ${r[0]==="Deposit"&&b.deposit>0?depoIcon:""}${r[0]==="Jenis"&&b.takeAway?bagIcon:""}</div>`).join("")}
      <b>=========== MENU ===========</b>${lines.map(l=>`<div>${l.head?`<b>${esc(l.t)}</b>`:esc(l.t)}</div>`).join("")||"<div>-</div>"}${edited(b)}</div>
      ${admin()&&no.length>=8?link("https://wa.me/"+no,"Hubungi Tamu","#128c7e"):""}
      ${link("https://wa.me/?text="+encodeURIComponent(msg),"Bagikan ke WhatsApp","#1b7f3b")}
      ${admin()?btn("edit","Edit")+btn("del","Hapus","red"):""}${btn("list","Kembali ke List","o")}`;
  },
  form: () => {
    const b=bookings.find(x=>x.id===selId)||{};
    return `<h2>${selId?"Edit":"Tambah"} Booking</h2><div>${pretty(date)}</div>${edited(b)}
    <label>Nama<input id="name" value="${esc(b.name)}"></label>
    <label>Jumlah orang (opsional)<input id="people" type="number" inputmode="numeric" value="${esc(b.people||"")}"></label>
    <label>Nomor telp (opsional)<input id="phone" type="tel" value="${esc(b.phone)}"></label>
    <div><label><input type="radio" name="t" value="0" ${b.takeAway?"":"checked"}> Makan di tempat</label> &nbsp; <label><input type="radio" name="t" value="1" id="take" ${b.takeAway?"checked":""}> Dibungkus ${bagIcon}</label></div>
    <label id="tableBox" ${b.takeAway?"hidden":""}>Nama meja (opsional)<input id="table" value="${esc(b.table)}"></label>
    <div><label><input type="checkbox" role="switch" id="hasDepo" ${b.deposit>0?"checked":""}> Deposit ${depoIcon}</label></div>
    <label id="depoBox" ${b.deposit>0?"":"hidden"}>Nominal deposit (Rp)<input id="deposit" inputmode="numeric" value="${esc(b.deposit||"")}"></label>
    <label>Jam<input id="time" type="time" value="${esc(b.time)}"></label>
    <label>Menu (satu per baris)<textarea id="note" rows="6" placeholder="Makanan :&#10;Bakso&#10;Minuman :&#10;Jus">${esc(b.note)}</textarea></label>
    <div id="err" class="err"></div>${btn("save","Simpan")}${btn("back","Batal","o")}`;
  },
  dev: () => `<h2>Developer Options</h2><b>Tambah / edit akun admin</b>
    <input id="aname" placeholder="Nama"><input id="acode" inputmode="numeric" maxlength="6" placeholder="Kode (6 angka)">
    ${btn("saveAcc","Simpan Akun")}<b>Daftar admin</b><div id="accs">${accountList()}</div>
    <b>Ganti kode developer</b><input id="dcode" inputmode="numeric" maxlength="6" placeholder="Kode developer baru">
    ${btn("saveDev","Ganti Kode Developer")}${btn("cal","Kembali ke Kalender","o")}`
};

function show(s=screen){ screen=s; $("app").innerHTML=views[s](); }

function start(account){
  user=account;
  stops=[onSnapshot(collection(db,"bookings"), snap=>{
    bookings=snap.docs.map(d=>({...d.data(),id:d.id}));
    if(["cal","list","detail"].includes(screen)) show(); // form tidak ditimpa
  }, fail)];
  if(user.role==="developer") stops.push(onSnapshot(collection(db,"codes"), snap=>{
    accounts=snap.docs.map(d=>({...d.data(),id:d.id}));
    if(screen==="dev") $("accs").innerHTML=accountList();
  }, fail));
  show("cal");
}

async function signIn(){
  await auth.authStateReady();
  return auth.currentUser || (await signInAnonymously(auth)).user;
}

const actions = {
  async login(){
    const code=$("code").value.trim();
    if(!/^\d{6}$/.test(code)) return $("err").textContent="Kode harus 6 angka";
    const u=await signIn(), d=await getDocFromServer(ref("codes",code));
    if(!d.exists()) return $("err").textContent="Kode salah";
    await setDoc(ref("sessions",u.uid),{code});
    start({code, name:d.data().name||"", role:d.data().role||"admin"});
  },
  async guest(){
    const u=await signIn();
    deleteDoc(ref("sessions",u.uid)).catch(()=>{});
    start({role:"guest",name:"Waiter"});
  },
  logout(){
    stops.forEach(f=>f()); bookings=[]; accounts=[];
    if(auth.currentUser) deleteDoc(ref("sessions",auth.currentUser.uid)).catch(fail);
    show("login");
  },
  month(v){ month.setMonth(month.getMonth()+Number(v)); show(); },
  day(v){ date=v; show("list"); },
  cal(){ show("cal"); },
  list(){ show("list"); },
  open(v){ selId=v; show("detail"); },
  add(){ selId=""; show("form"); },
  edit(){ show("form"); },
  back(){ show(selId?"detail":"list"); },
  async refresh(){
    bookings=(await getDocsFromServer(collection(db,"bookings"))).docs.map(d=>({...d.data(),id:d.id}));
    show(); toast("Data sudah diperbarui");
  },
  del(){
    const b=bookings.find(x=>x.id===selId);
    if(!confirm(`Booking atas nama ${b.name} akan dihapus. Lanjutkan?`)) return;
    show("list"); deleteDoc(ref("bookings",b.id)).catch(fail);
  },
  save(){
    const v=id=>$(id).value.trim(), takeAway=$("take").checked, people=Math.max(parseInt(v("people"))||0, 0);
    const hasDepo=$("hasDepo").checked, deposit=hasDepo ? Number(v("deposit").replace(/\D/g,"")) : 0;
    const err=!v("name")?"Nama wajib diisi":!v("time")?"Jam wajib dipilih":hasDepo&&deposit<=0?"Isi nominal deposit atau matikan deposit":"";
    if(err) return $("err").textContent=err;
    const now=new Date(), editedAt=now.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})+" "+now.toTimeString().slice(0,5);
    selId=selId||(crypto.randomUUID?.() ?? String(Date.now()));
    setDoc(ref("bookings",selId),{date, time:v("time"), name:v("name"), people, phone:v("phone"), takeAway, table:takeAway?"":v("table"), deposit, note:v("note"), editedBy:user.name, editedAt}).catch(fail);
    show("detail");
  },
  dev(){
    if(user.role!=="developer") return toast("Pengaturan ini hanya untuk developer");
    editCode=""; show("dev");
  },
  editAcc(v){ editCode=v; $("acode").value=v; $("aname").value=accounts.find(a=>a.id===v).name; scrollTo(0,0); },
  async delAcc(v){
    if(confirm("Hapus akun ini?")) await deleteDoc(ref("codes",v));
  },
  async saveAcc(){
    const name=$("aname").value.trim(), code=$("acode").value;
    if(!name) return toast("Nama wajib diisi");
    if(/^(developer|guest)$/i.test(name)) return toast("Nama itu tidak boleh dipakai");
    if(!/^\d{6}$/.test(code)) return toast("Kode harus 6 angka");
    if(code!==editCode && accounts.some(a=>a.id===code)) return toast("Kode sudah dipakai");
    const batch=writeBatch(db);
    if(editCode && editCode!==code) batch.delete(ref("codes",editCode));
    batch.set(ref("codes",code),{name,role:"admin"});
    await batch.commit();
    editCode=""; $("aname").value=$("acode").value=""; toast("Akun disimpan");
  },
  async saveDev(){
    const code=$("dcode").value;
    if(!/^\d{6}$/.test(code)) return toast("Kode harus 6 angka");
    if(accounts.some(a=>a.id===code)) return toast("Kode sudah dipakai");
    await writeBatch(db).set(ref("codes",code),{name:"Developer",role:"developer"})
      .delete(ref("codes",user.code)).set(ref("sessions",auth.currentUser.uid),{code}).commit();
    user.code=code; $("dcode").value=""; toast("Kode developer diganti");
  }
};

let busy=false;
document.addEventListener("click", async e=>{
  const el=e.target.closest("[data-a]");
  if(!el || busy) return;
  busy=true; el.disabled=true;
  try { await actions[el.dataset.a](el.dataset.v); } catch(err){ fail(err); }
  busy=false; el.disabled=false;
});
document.addEventListener("change", e=>{
  if(e.target.name==="t") $("tableBox").hidden=$("take").checked;
  if(e.target.id==="hasDepo") $("depoBox").hidden=!e.target.checked;
});
show("login");
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
