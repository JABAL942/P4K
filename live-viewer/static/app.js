const $ = id => document.getElementById(id)
const video = $('video')
const TEXT = {
  offline: 'الحساب ليس على البث الآن.',
  paused: 'البث متوقف مؤقتاً. صاحبه خرج من شاشة اللايف على الأغلب.',
  restricted: 'الحساب على البث، لكن تيك توك لا يعطي الفيديو للزوار. غالباً اللايف مقيّد بالعمر أو بجمهور محدد.',
  bad_username: 'تأكد من اسم الحساب.',
  not_found: 'لم أجد هذا الحساب.',
  blocked: 'تيك توك يرفض طلبات السيرفر حالياً.',
  unreachable: 'تعذّر الوصول إلى تيك توك. حاول بعد قليل.',
  no_video: 'اللايف شغال، لكن الفيديو لم يصل. جرّب جودة ثانية أو أعد المحاولة.',
  busy: 'السيرفر مشغول الآن. حاول بعد قليل.',
  not_allowed: 'غير مصرّح لك. افتح الصفحة من البوت.',
}
let user = '', key = '', hls = null, poll = 0, turn = 0

const params = new URLSearchParams(location.hash.slice(1))
const access = params.get('key') || sessionStorage.getItem('access') || ''
if (params.get('key')) {
  sessionStorage.setItem('access', access)
  history.replaceState(null, '', location.pathname + location.search)
}

async function api(path, body) {
  const headers = { 'X-Telegram-Init-Data': window.Telegram?.WebApp?.initData || '', 'X-Access-Key': access }
  let res
  try {
    res = await fetch('api/' + path, body
      ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: path === 'stop' }
      : { headers })
  } catch { throw Error('انقطع الاتصال بالسيرفر.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const wait = data.retry ? ` المحاولة متاحة بعد ${Math.ceil(data.retry / 60)} د تقريباً.` : ''
    throw Error((TEXT[data.error] || 'حدث خطأ غير متوقع.') + wait)
  }
  return data
}

const say = text => { $('status').textContent = text }
const number = n => Number(n).toLocaleString('en')

function closePlayer() {
  hls?.destroy(); hls = null
  video.pause(); video.removeAttribute('src'); video.load()
  $('player').hidden = true
  if (key) api('stop', { key }).catch(() => {})
  key = ''
}

function reset() {
  turn++
  clearTimeout(poll)
  $('wait').hidden = true
  closePlayer()
}

function showCard(room) {
  $('card').hidden = false
  $('avatar').hidden = !room.avatar
  $('avatar').src = room.avatar || 'data:,'
  $('name').textContent = room.name + (room.verified ? ' ✓' : '')
  $('handle').textContent = '@' + room.user
  $('handle').href = 'https://www.tiktok.com/@' + room.user
  $('title').textContent = room.title
  $('bio').textContent = room.bio
  // Zero can mean "not shown to visitors", so it is left out.
  $('facts').textContent = [
    room.followers && `${number(room.followers)} متابع`,
    room.started && `بدأ ${new Date(room.started * 1000).toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' })}`,
  ].filter(Boolean).join(' · ')
}

function showViewers(room) { $('viewers').textContent = `${number(room.viewers)} مشاهد` }

function play(room) {
  key = room.key
  $('player').hidden = false
  $('sound').hidden = !video.muted
  showViewers(room)
  $('qualities').replaceChildren(...room.streams.map(s => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = s.label
    b.title = s.size
    b.setAttribute('aria-pressed', s.id === room.quality)
    b.onclick = () => s.id !== room.quality && open(s.id)
    return b
  }))
  const src = `hls/${key}/v.m3u8`
  if (window.Hls?.isSupported()) {
    hls = new Hls({ enableWorker: false })
    hls.on(Hls.Events.ERROR, (_, e) => e.fatal && ended())
    hls.loadSource(src)
    hls.attachMedia(video)
  } else video.src = src
  video.play().catch(() => {})
}

async function ended() {
  if (!key) return
  reset()
  say('انتهى البث أو انقطع.')
  $('wait').hidden = false
}
video.onerror = () => { if (video.getAttribute('src')) ended() }

function remember(name) {
  const list = [name, ...recent().filter(x => x !== name)].slice(0, 8)
  localStorage.setItem('recent', JSON.stringify(list))
  drawRecent()
}
function recent() { try { return JSON.parse(localStorage.getItem('recent')) || [] } catch { return [] } }
function drawRecent() {
  $('recent').replaceChildren(...recent().map(name => {
    const b = document.createElement('button')
    b.dir = 'ltr'
    b.textContent = '@' + name
    b.onclick = () => { $('user').value = name; user = name; open() }
    return b
  }))
}

async function open(quality) {
  reset()
  const mine = turn
  $('go').disabled = true
  say('جارٍ فتح اللايف…')
  try {
    const room = await api('start', { user, quality })
    if (mine !== turn) { if (room.key) api('stop', { key: room.key }).catch(() => {}); return }
    user = room.user
    remember(user)
    showCard(room)
    if (room.key) { say(''); play(room); watch(mine) }
    else { say(TEXT[room.state]); $('wait').hidden = false }
  } catch (e) {
    if (mine === turn) say(e.message)
  } finally {
    if (mine === turn) $('go').disabled = false
  }
}

function watch(mine) {
  poll = setTimeout(async () => {
    try {
      const room = await api('info?user=' + encodeURIComponent(user))
      if (mine !== turn) return
      if (room.state === 'offline') return ended()
      showViewers(room)
    } catch { /* the video goes on; ask again next time */ }
    if (mine === turn) watch(mine)
  }, 20000)
}

function waitForLive(mine) {
  poll = setTimeout(async () => {
    try {
      const room = await api('info?user=' + encodeURIComponent(user))
      if (mine !== turn) return
      if (room.state === 'live') return open()
    } catch (e) { if (mine === turn) say(e.message) }
    if (mine === turn) waitForLive(mine)
  }, 45000)
}

$('search').onsubmit = e => { e.preventDefault(); user = $('user').value; $('user').blur(); open() }
$('stop').onclick = () => { reset(); say('') }
$('wait').onclick = () => { reset(); say('أنتظر بدء اللايف… اترك الصفحة مفتوحة.'); waitForLive(turn) }
$('sound').onclick = () => { video.muted = false; video.play().catch(() => {}) }
video.onvolumechange = () => { $('sound').hidden = !video.muted }
window.addEventListener('pagehide', () => { if (key) closePlayer() })

$('link').oninput = () => {
  const text = $('link').value.trim()
  const id = text.match(/(?:video|photo)\/(\d{15,20})/)?.[1] || text.match(/^\d{15,20}$/)?.[0]
  // The first 32 bits of a TikTok id are the time it was created.
  $('linkinfo').textContent = !text ? '' : !id ? 'الصق الرابط الكامل الذي يحتوي على ‎/video/.'
    : `رقم الفيديو: ${id} · أُنشئ: ${new Date(Number(BigInt(id) >> 32n) * 1000).toLocaleString('ar', { dateStyle: 'long', timeStyle: 'short' })}`
}

$('avatar').onerror = () => { $('avatar').hidden = true }
window.Telegram?.WebApp?.ready?.()
window.Telegram?.WebApp?.expand?.()
drawRecent()
const first = new URLSearchParams(location.search).get('watch')
if (first) { user = $('user').value = first; open() }
