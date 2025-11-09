/* UI logic: switches, limit 2 active, login/create account, console, mailto code */
const $ = sel => document.querySelector(sel)
const $$ = sel => Array.from(document.querySelectorAll(sel))
const logEl = $('#log')
const statusCount = $('#status-count')
const switches = $$('[data-key]')
let state = {}
let lockedUntil = 0

/* helper log */
function log(text){
  const t = new Date().toLocaleTimeString()
  const line = document.createElement('div')
  line.className = 'line'
  line.innerHTML = `<strong>[${t}]</strong> ${text}`
  logEl.prepend(line)
}

/* init */
switches.forEach(s=>{
  const key = s.dataset.key
  state[key] = false
  s.addEventListener('click', ()=>{
    if(s.classList.contains('disabled')) {
      log(`${key} — Không thể thay đổi (bị khoá tạm)`)
      return
    }
    toggleSwitch(s)
  })
})

function countActive(){
  return Object.values(state).filter(Boolean).length
}
function updateStatusCount(){ statusCount.textContent = `Active: ${countActive()}` }

/* max two active: if user enables third -> show out sảnh notification and lock short */
function toggleSwitch(el){
  const key = el.dataset.key
  const curOn = el.classList.contains('on')
  if(!curOn){
    // trying to turn on
    const active = countActive()
    if(active >= 2){
      // too many -> out sảnh
      showToast('Chọn quá chức năng — Out sảnh!')
      log(`Người dùng bật ${key} nhưng vượt số lượng cho phép → OUT SẢNH`)
      // lock all switches for 4s and clear all
      switches.forEach(sw=> {
        sw.classList.remove('on')
        sw.classList.add('disabled')
        state[sw.dataset.key] = false
      })
      updateStatusCount()
      // unlock after timeout
      setTimeout(()=> {
        switches.forEach(sw=> sw.classList.remove('disabled'))
        showToast('Đã mở lại menu')
        log('Menu mở lại sau Out sảnh')
      }, 4000)
      return
    }
  }
  // normal toggle
  if(curOn){
    el.classList.remove('on'); state[key]=false; log(`${key} → Tắt`)
  } else {
    el.classList.add('on'); state[key]=true; log(`${key} → Bật`)
  }
  updateStatusCount()
}

/* small toast */
let toastTimer = null
function showToast(msg){
  let t = document.createElement('div'); t.className='toast'; t.textContent=msg
  document.body.appendChild(t)
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=> { t.remove() }, 2800)
}

/* buttons */
$('#close-btn').addEventListener('click', ()=> {
  showToast('Đóng menu')
  log('Người dùng đóng menu')
})
$('#open-ff-btn').addEventListener('click', ()=> {
  showToast('Mở FF (hành động demo)')
  log('Nhấn FF Thường')
})

/* login/create logic stored in localStorage */
/* admin preset: user=admin pass=Vp — when logging in as admin, ask "Sinh tháng mấy" -> answer must be "2462008" */
const ACC_KEY = 'menu_demo_accounts'
function loadAccounts(){
  try{ return JSON.parse(localStorage.getItem(ACC_KEY) || '{}') }catch(e){ return {} }
}
function saveAccounts(obj){ localStorage.setItem(ACC_KEY, JSON.stringify(obj)) }

function openModal(title, bodyHtml, actions=[]){
  $('#modal-title').textContent = title
  $('#modal-body').innerHTML = bodyHtml
  const ac = $('#modal-actions'); ac.innerHTML=''
  actions.forEach(a=>{
    const btn = document.createElement('button')
    btn.className = 'btn'
    if(a.primary) btn.classList.add('primary')
    btn.textContent = a.label
    btn.onclick = ()=> a.onClick && a.onClick()
    ac.appendChild(btn)
  })
  $('#modal').classList.remove('hidden')
}
function closeModal(){ $('#modal').classList.add('hidden') }

/* Create account flow: username, password, email -> generate code and open mailto with code.
   Then auto logout (we simply require login next). */
$('#btn-create').addEventListener('click', ()=>{
  openModal('Tạo tài khoản', `
    <div><label class="small">Tên đăng nhập</label><input id="new-user" class="input" /></div>
    <div style="margin-top:8px"><label class="small">Mật khẩu</label><input id="new-pass" class="input" type="password" /></div>
    <div style="margin-top:8px"><label class="small">Email (để gửi mã)</label><input id="new-email" class="input" type="email" /></div>
    <div class="small" style="margin-top:8px;color:rgba(230,238,248,0.7)">Sau khi tạo, hệ thống sẽ mở trình mail để bạn gửi mã xác nhận (mailto). Mã sẽ được hiển thị trong console.</div>
  `, [
    {label:'Huỷ', onClick:()=>closeModal()},
    {label:'Tạo & Gửi mã', primary:true, onClick:()=>{
      const u = $('#new-user').value.trim()
      const p = $('#new-pass').value.trim()
      const e = $('#new-email').value.trim()
      if(!u || !p || !e){ alert('Điền đủ thông tin'); return }
      const accounts = loadAccounts()
      if(accounts[u]){ alert('Tài khoản đã tồn tại'); return }
      const code = String(Math.floor(100000 + Math.random()*900000))
      accounts[u] = {pass:p, email:e, verified:false}
      saveAccounts(accounts)
      closeModal()
      log(`Tạo tài khoản '${u}'. Mã xác nhận: ${code}`)
      // attempt to open mail client via mailto (client-only)
      const subject = encodeURIComponent('Mã xác nhận tài khoản')
      const body = encodeURIComponent(`Mã xác nhận của bạn là: ${code}\nTài khoản: ${u}`)
      window.location.href = `mailto:${e}?subject=${subject}&body=${body}`
      showToast('Mở ứng dụng mail để gửi mã (client-side)')
      // Mark as unverified; for demo we store pending code in sessionStorage to check when user logs in
      sessionStorage.setItem('pending_verify_code', code)
      sessionStorage.setItem('pending_verify_user', u)
    }}
  ])
})

/* Login flow */
$('#btn-login').addEventListener('click', ()=>{
  openModal('Đăng nhập', `
    <div><label class="small">Tên đăng nhập</label><input id="login-user" class="input" /></div>
    <div style="margin-top:8px"><label class="small">Mật khẩu</label><input id="login-pass" class="input" type="password" /></div>
    <div style="margin-top:8px"><label class="small">(Hoặc bỏ qua)</label></div>
  `, [
    {label:'Huỷ', onClick:()=>closeModal()},
    {label:'Đăng nhập', primary:true, onClick:()=>{
      const u = $('#login-user').value.trim()
      const p = $('#login-pass').value.trim()
      const accounts = loadAccounts()
      if(!accounts[u]){ alert('Tài khoản không tồn tại'); return }
      if(accounts[u].pass !== p){ alert('Sai mật khẩu'); return }
      // if admin -> extra question
      if(u.toLowerCase()==='admin'){
        const ans = prompt('admin: Sinh tháng mấy?')
        if(ans !== '2462008'){ alert('Câu trả lời không đúng'); log('Đăng nhập admin thất bại: trả lời câu hỏi sai'); return }
      }
      // if pending verification exists, require code check (simulate)
      const pendingUser = sessionStorage.getItem('pending_verify_user')
      const pendingCode = sessionStorage.getItem('pending_verify_code')
      if(pendingUser === u){
        const ent = prompt('Nhập mã xác nhận đã gửi về email (nếu bạn đã gửi).')
        if(ent !== pendingCode){
          alert('Mã xác nhận sai hoặc chưa gửi mail')
          log(`Đăng nhập '${u}' thất bại: chưa xác nhận mã`)
          return
        }
        // mark verified
        const acc = accounts[u]; acc.verified = true; accounts[u]=acc; saveAccounts(accounts)
        sessionStorage.removeItem('pending_verify_user'); sessionStorage.removeItem('pending_verify_code')
        log(`Tài khoản '${u}' đã xác nhận thành công`)
        alert('Xác nhận thành công — vui lòng đăng nhập lại (auto sign-out simulated).')
        closeModal()
        // auto sign-out behavior: do nothing but require re-login - we just end here
        return
      }
      // success
      closeModal()
      log(`Đăng nhập thành công: ${u}`)
      showToast(`Đã đăng nhập: ${u}`)
    }}
  ])
})

/* Skip login: allow using menu without account */
$('#btn-skip').addEventListener('click', ()=>{
  log('Bỏ đăng nhập — sử dụng menu không cần tài khoản')
  showToast('Sử dụng menu mà không cần đăng nhập')
})

/* clear log */
$('#clear-log').addEventListener('click', ()=> { logEl.innerHTML=''; log('Xóa console') })

/* preset admin in storage */
(function ensureAdmin(){
  const accounts = loadAccounts()
  if(!accounts['admin']){
    accounts['admin'] = {pass: 'Vp', email:'admin@example.com', verified:true}
    saveAccounts(accounts)
    log('Đã tạo admin mặc định (admin / Vp)')
  }
})()

/* initial log */
log('Menu khởi tạo xong — không can thiệp game. Tối đa 2 chức năng đồng thời.')