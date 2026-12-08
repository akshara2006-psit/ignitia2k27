const state = {
  arenas: [],
  passes: [],
  events: [],
  schedule: [],
  activeArenaIndex: 0,
  savedIds: new Set(['pronite-main', 'igniscode-24h']),
  stageMode: 'showcase',
  category: 'All',
  search: '',
  scheduleDay: 'Day 1',
  selectedPassId: 'pass-all-access',
  selectedEventId: '',
  paymentMethod: 'upi',
  currentOrder: null,
  lastPass: null,
  issuedPasses: [],
};

const $ = (id) => document.getElementById(id);

async function init() {
  const res = await fetch('/api/catalog');
  const data = await res.json();
  state.arenas = data.arenas || [];
  state.passes = data.passes || [];
  state.events = data.events || [];
  state.schedule = data.schedule || [];

  bindControls();
  renderAll();
}

function bindControls() {
  $('navStageToggle').addEventListener('click', () => setStageMode(state.stageMode === 'stage' ? 'showcase' : 'stage'));
  $('enterStageBtn').addEventListener('click', () => setStageMode('stage'));
  $('exitStageBtn').addEventListener('click', () => setStageMode('showcase'));
  $('brandLink').addEventListener('click', () => setStageMode('showcase'));
  $('navShowcase').addEventListener('click', () => setStageMode('showcase'));

  $('toggleDockBtn').addEventListener('click', () => {
    const dock = $('stageDock');
    const hidden = dock.classList.toggle('hidden');
    $('toggleDockBtn').textContent = hidden ? 'Show Controls' : 'Hide Controls';
  });

  $('explodeSlider').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    const rings = document.querySelectorAll('.gyro-ring');
    rings[0].style.transform = `translateZ(${val * 90}px) rotateX(55deg)`;
    rings[1].style.transform = `translateZ(${val * 45}px) rotateY(45deg)`;
    rings[2].style.transform = `translateZ(${-val * 45}px) rotateX(25deg)`;
  });

  document.querySelectorAll('.finish-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.finish-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.documentElement.style.setProperty('--accent', btn.dataset.color);
    });
  });

  // Pointer 3D tilt for CSS gyroscope stage
  $('showcase').addEventListener('pointermove', (e) => {
    const rect = $('showcase').getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -22;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 26;
    $('gyroAssembly').style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });

  // Coverflow navigation
  $('prevCardBtn').addEventListener('click', () => {
    state.activeArenaIndex = (state.activeArenaIndex - 1 + state.arenas.length) % state.arenas.length;
    renderCoverflow();
  });
  $('nextCardBtn').addEventListener('click', () => {
    state.activeArenaIndex = (state.activeArenaIndex + 1) % state.arenas.length;
    renderCoverflow();
  });
  $('railSaveBtn').addEventListener('click', toggleActiveSave);
  $('capsuleSaveBtn').addEventListener('click', toggleActiveSave);
  $('capsuleInfoBtn').addEventListener('click', () => openDetail(state.arenas[state.activeArenaIndex]));

  // Events filter & search
  $('categoryTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.category = btn.dataset.cat;
    document.querySelectorAll('#categoryTabs .tab').forEach((t) => t.classList.toggle('active', t === btn));
    renderEvents();
  });
  $('eventSearch').addEventListener('input', (e) => {
    state.search = e.target.value.trim().toLowerCase();
    renderEvents();
  });

  // Schedule tabs
  $('dayTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (!btn) return;
    state.scheduleDay = btn.dataset.day;
    document.querySelectorAll('#dayTabs .tab').forEach((t) => t.classList.toggle('active', t === btn));
    renderSchedule();
  });

  // Modals & Checkout
  $('headerPassBtn').addEventListener('click', () => openCheckout('pass-all-access', ''));
  $('closeDetailBtn').addEventListener('click', () => $('detailModal').classList.add('hidden'));
  $('closeCheckoutBtn').addEventListener('click', () => $('checkoutModal').classList.add('hidden'));
  $('doneCheckoutBtn').addEventListener('click', () => $('checkoutModal').classList.add('hidden'));
  $('railWalletBtn').addEventListener('click', openWallet);
  $('openWalletBtn').addEventListener('click', openWallet);
  $('footerWalletBtn').addEventListener('click', openWallet);
  $('closeWalletBtn').addEventListener('click', () => $('walletModal').classList.add('hidden'));

  $('inputQty').addEventListener('change', updateCheckoutTotal);
  $('checkoutForm').addEventListener('submit', handleCreateOrder);
  $('payNowBtn').addEventListener('click', handlePayAndVerify);
  $('downloadSvgBtn').addEventListener('click', () => state.lastPass && downloadPassSvg(state.lastPass));
  $('walletLookupForm').addEventListener('submit', handleWalletLookup);

  document.querySelectorAll('.pay-method').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pay-method').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.paymentMethod = btn.dataset.method;
    });
  });
}

function setStageMode(mode) {
  state.stageMode = mode;
  $('showcaseOverlay').classList.toggle('hidden', mode === 'stage');
  $('stageDockWrap').classList.toggle('hidden', mode !== 'stage');
  $('navStageToggle').classList.toggle('active', mode === 'stage');
}

function toggleActiveSave() {
  const arena = state.arenas[state.activeArenaIndex];
  if (!arena) return;
  if (state.savedIds.has(arena.id)) state.savedIds.delete(arena.id);
  else state.savedIds.add(arena.id);
  renderCoverflow();
  renderEvents();
}

function renderAll() {
  renderCoverflow();
  renderEvents();
  renderSchedule();
  renderPasses();
}

function renderCoverflow() {
  const track = $('coverflowTrack');
  const dots = $('coverflowDots');
  track.replaceChildren();
  dots.replaceChildren();

  state.arenas.forEach((arena, idx) => {
    let offset = idx - state.activeArenaIndex;
    const half = Math.floor(state.arenas.length / 2);
    if (offset > half) offset -= state.arenas.length;
    if (offset < -half) offset += state.arenas.length;

    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `dot ${idx === state.activeArenaIndex ? 'active' : ''}`;
    dot.addEventListener('click', () => {
      state.activeArenaIndex = idx;
      renderCoverflow();
    });
    dots.appendChild(dot);

    const abs = Math.abs(offset);
    if (abs > 3) return;
    const isCenter = offset === 0;

    const card = document.createElement('div');
    card.className = 'arena-card';
    card.style.transform = `translate3d(${offset * 180}px, 0, ${-abs * 130}px) rotateY(${offset * -22}deg) scale(${isCenter ? 1 : Math.max(0.72, 1 - abs * 0.11)})`;
    card.style.opacity = String(isCenter ? 1 : Math.max(0.45, 1 - abs * 0.22));
    card.style.zIndex = String(20 - abs);
    if (!isCenter) {
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        state.activeArenaIndex = idx;
        renderCoverflow();
      });
    }

    if (arena.imageUrl) {
      const img = document.createElement('img');
      img.src = arena.imageUrl;
      img.alt = arena.title;
      card.appendChild(img);
    } else {
      const fb = document.createElement('div');
      fb.className = 'arena-fallback';
      fb.textContent = 'PSIT KANPUR · 3-DAY PASS';
      card.appendChild(fb);
    }

    const scrim = document.createElement('div');
    scrim.className = 'arena-card-scrim';
    card.appendChild(scrim);

    if (isCenter) {
      const expand = document.createElement('button');
      expand.type = 'button';
      expand.className = 'expand-btn';
      expand.textContent = 'Expand';
      expand.addEventListener('click', () => openDetail(arena));
      card.appendChild(expand);
    }

    const body = document.createElement('div');
    body.className = 'arena-card-body';

    const row = document.createElement('div');
    row.className = 'arena-title-row';
    const h2 = document.createElement('h2');
    h2.textContent = arena.title;
    row.appendChild(h2);

    if (isCenter) {
      const idxSpan = document.createElement('span');
      idxSpan.className = 'arena-index';
      idxSpan.textContent = arena.indexLabel;
      row.appendChild(idxSpan);
    }
    body.appendChild(row);

    if (isCenter) {
      const desc = document.createElement('p');
      desc.className = 'arena-desc';
      desc.textContent = arena.description;
      const meta = document.createElement('div');
      meta.className = 'arena-meta';
      const venue = document.createElement('span');
      venue.textContent = arena.venue;
      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = arena.scheduleSlot;
      meta.append(venue, time);
      body.append(desc, meta);
    } else {
      const sub = document.createElement('p');
      sub.className = 'meta-line';
      sub.textContent = arena.subtitle;
      body.appendChild(sub);
    }

    card.appendChild(body);
    track.appendChild(card);
  });

  const active = state.arenas[state.activeArenaIndex];
  if (active) {
    $('capsuleTitle').textContent = active.title;
    $('capsuleSub').textContent = active.subtitle;
    $('capsuleThumb').src = active.imageUrl || '';
    $('capsuleThumb').style.display = active.imageUrl ? 'block' : 'none';
    const saved = state.savedIds.has(active.id);
    $('capsuleSaveBtn').textContent = saved ? '♥' : '♡';
    $('capsuleSaveBtn').classList.toggle('saved', saved);
    $('railHeart').textContent = saved ? '♥' : '♡';
    $('railCount').textContent = String(state.savedIds.size);
  }
}

function renderEvents() {
  const grid = $('eventsGrid');
  grid.replaceChildren();
  const list = state.events.filter((ev) => {
    const catOk = state.category === 'All' || ev.category === state.category;
    const qOk = !state.search || ev.title.toLowerCase().includes(state.search) || ev.venue.toLowerCase().includes(state.search);
    return catOk && qOk;
  });

  list.forEach((ev) => {
    const card = document.createElement('div');
    card.className = 'card';

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.textContent = `${ev.category} · ${ev.day} · ${ev.teamSize}`;

    const h3 = document.createElement('h3');
    h3.textContent = ev.title;

    const p = document.createElement('p');
    p.textContent = ev.description;

    const footer = document.createElement('div');
    footer.className = 'card-footer';
    const prize = document.createElement('span');
    prize.className = 'price-text';
    prize.textContent = ev.prizePool;

    const btns = document.createElement('div');
    btns.className = 'action-row';
    btns.style.marginTop = '0';

    const detBtn = document.createElement('button');
    detBtn.type = 'button';
    detBtn.className = 'btn-outline';
    detBtn.textContent = 'Details';
    detBtn.addEventListener('click', () => openDetail(null, ev));

    const regBtn = document.createElement('button');
    regBtn.type = 'button';
    regBtn.className = 'btn-primary';
    regBtn.textContent = 'Register';
    regBtn.addEventListener('click', () => openCheckout(ev.linkedPassId, ev.id));

    btns.append(detBtn, regBtn);
    footer.append(prize, btns);
    card.append(meta, h3, p, footer);
    grid.appendChild(card);
  });
}

function renderSchedule() {
  const list = $('scheduleList');
  list.replaceChildren();
  state.schedule
    .filter((s) => s.day === state.scheduleDay)
    .forEach((slot) => {
      const row = document.createElement('div');
      row.className = 'schedule-row';
      const left = document.createElement('div');
      const small = document.createElement('small');
      small.textContent = `${slot.category} · ${slot.stage}`;
      const strong = document.createElement('strong');
      strong.textContent = slot.title;
      left.append(small, strong);

      const time = document.createElement('span');
      time.className = 'schedule-time';
      time.textContent = slot.time;
      row.append(left, time);
      list.appendChild(row);
    });
}

function renderPasses() {
  const grid = $('passesGrid');
  grid.replaceChildren();
  state.passes.forEach((tier) => {
    const card = document.createElement('div');
    card.className = 'card';
    const top = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = tier.name;
    const price = document.createElement('div');
    price.className = 'price-text';
    price.textContent = `₹${tier.priceInr}`;
    const val = document.createElement('p');
    val.textContent = tier.validity;
    top.append(h3, price, val);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-primary';
    btn.textContent = 'Book Pass';
    btn.addEventListener('click', () => openCheckout(tier.id, ''));
    card.append(top, btn);
    grid.appendChild(card);
  });
}

function openDetail(arena, eventObj = null) {
  const ev = eventObj || state.events.find((e) => e.id === arena?.linkedEventId);
  const ar = arena || state.arenas.find((a) => a.linkedEventId === ev?.id);
  $('detailMeta').textContent = `${ev?.category || 'Arena'} · ${ev ? `${ev.day} · ${ev.timeWindow}` : ar?.scheduleSlot}`;
  $('detailTitle').textContent = ev?.title || ar?.title || '';
  $('detailDesc').textContent = ev?.description || ar?.description || '';
  $('detailVenue').textContent = `Venue: ${ev?.venue || ar?.venue} · Prize: ${ev?.prizePool || 'Flagship'}`;
  $('detailFee').textContent = `₹${ev?.registrationFeeInr || 299}`;
  $('detailBookBtn').onclick = () => {
    $('detailModal').classList.add('hidden');
    openCheckout(ev?.linkedPassId || ar?.linkedPassId || 'pass-all-access', ev?.id || '');
  };
  $('detailModal').classList.remove('hidden');
}

function openCheckout(passId, eventId) {
  state.selectedPassId = passId || 'pass-all-access';
  state.selectedEventId = eventId || '';
  $('checkoutError').classList.add('hidden');
  $('checkoutForm').classList.remove('hidden');
  $('gatewayStep').classList.add('hidden');
  $('confirmedStep').classList.add('hidden');
  $('checkoutTitle').textContent = 'Book IGNITIA Pass';

  const grid = $('modalPassGrid');
  grid.replaceChildren();
  state.passes.forEach((tier) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pass-option ${tier.id === state.selectedPassId ? 'active' : ''}`;
    const strong = document.createElement('strong');
    strong.textContent = tier.name;
    const span = document.createElement('span');
    span.textContent = `₹${tier.priceInr}`;
    btn.append(strong, span);
    btn.addEventListener('click', () => {
      state.selectedPassId = tier.id;
      document.querySelectorAll('.pass-option').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      updateCheckoutTotal();
    });
    grid.appendChild(btn);
  });

  const ev = state.events.find((e) => e.id === state.selectedEventId);
  $('checkoutEventNote').textContent = ev ? `Event: ${ev.title} (${ev.eligibility})` : '';
  $('checkoutEventNote').classList.toggle('hidden', !ev);
  updateCheckoutTotal();
  $('checkoutModal').classList.remove('hidden');
}

function updateCheckoutTotal() {
  const tier = state.passes.find((p) => p.id === state.selectedPassId) || state.passes[0];
  const qty = Number($('inputQty').value || 1);
  if (tier) $('checkoutTotal').textContent = `Total: ₹${tier.priceInr * qty}`;
}

async function handleCreateOrder(e) {
  e.preventDefault();
  $('checkoutError').classList.add('hidden');
  const res = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      passId: state.selectedPassId,
      eventId: state.selectedEventId || undefined,
      quantity: Number($('inputQty').value),
      attendeeName: $('inputName').value,
      attendeeEmail: $('inputEmail').value,
      collegeName: $('inputCollege').value,
      academicYear: $('inputYear').value,
      phone: $('inputPhone').value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    $('checkoutError').textContent = data.error || 'Failed to create order.';
    $('checkoutError').classList.remove('hidden');
    return;
  }
  state.currentOrder = data;
  $('orderIdLabel').textContent = data.orderId;
  $('orderTitleLabel').textContent = `${data.passTitle} × ${$('inputQty').value}`;
  $('orderAmountLabel').textContent = `₹${data.amountInr}`;
  $('checkoutTitle').textContent = 'IGNITIA Payment Gateway';
  $('checkoutForm').classList.add('hidden');
  $('gatewayStep').classList.remove('hidden');
}

async function handlePayAndVerify() {
  if (!state.currentOrder) return;
  $('checkoutError').classList.add('hidden');

  const authRes = await fetch('/api/payments/authorize-sandbox', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: state.currentOrder.orderId, paymentMethod: state.paymentMethod }),
  });
  const authData = await authRes.json();
  if (!authRes.ok) {
    $('checkoutError').textContent = authData.error || 'Authorization failed.';
    $('checkoutError').classList.remove('hidden');
    return;
  }

  const verifyRes = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(authData),
  });
  const verifyData = await verifyRes.json();
  if (!verifyRes.ok) {
    $('checkoutError').textContent = verifyData.error || 'Verification failed.';
    $('checkoutError').classList.remove('hidden');
    return;
  }

  state.lastPass = verifyData.pass;
  state.issuedPasses.unshift(verifyData.pass);
  $('walletCount').textContent = String(state.issuedPasses.length);
  $('ticketCode').textContent = verifyData.pass.passCode;
  $('ticketPassTitle').textContent = verifyData.pass.passTitle;
  $('ticketAttendee').textContent = `${verifyData.pass.attendeeName} · ${verifyData.pass.collegeName}`;
  renderQrSvg($('ticketQrWrap'), verifyData.pass.passCode);

  $('checkoutTitle').textContent = 'E-Pass Confirmed';
  $('gatewayStep').classList.add('hidden');
  $('confirmedStep').classList.remove('hidden');
}

function generateQrGrid(seed) {
  const n = 13;
  const grid = Array.from({ length: n }, () => Array(n).fill(false));
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const box = (r0, c0) => {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        grid[r0 + r][c0 + c] = r === 0 || r === 3 || c === 0 || c === 3 || (r === 1 && c === 1);
  };
  box(0, 0); box(0, n - 4); box(n - 4, 0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r < 5 && c < 5) || (r < 5 && c >= n - 5) || (r >= n - 5 && c < 5)) continue;
      h = Math.imul(h ^ (r * 19 + c * 7), 16777619);
      grid[r][c] = (h >>> 28) % 2 === 0;
    }
  }
  return grid;
}

function renderQrSvg(container, code) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '78');
  svg.setAttribute('height', '78');
  svg.setAttribute('viewBox', '0 0 13 13');
  generateQrGrid(code).forEach((row, r) =>
    row.forEach((on, c) => {
      if (!on) return;
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', String(c));
      rect.setAttribute('y', String(r));
      rect.setAttribute('width', '1');
      rect.setAttribute('height', '1');
      rect.setAttribute('fill', '#090d16');
      svg.appendChild(rect);
    })
  );
  container.replaceChildren(svg);
}

function downloadPassSvg(pass) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const qr = generateQrGrid(pass.passCode)
    .flatMap((row, r) => row.map((on, c) => (on ? `<rect x="${400 + c * 7}" y="${62 + r * 7}" width="7" height="7" fill="#0f172a"/>` : '')))
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="220" viewBox="0 0 520 220">
  <rect width="520" height="220" rx="16" fill="#0d111a" stroke="#f59e0b" stroke-width="2"/>
  <text x="28" y="40" fill="#f59e0b" font-family="sans-serif" font-size="12" font-weight="700">IGNITIA PSIT · OFFICIAL E-PASS</text>
  <text x="28" y="72" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="700">${esc(pass.passTitle)}</text>
  <text x="28" y="102" fill="#cbd5e1" font-family="sans-serif" font-size="13">${esc(pass.attendeeName)} · ${esc(pass.collegeName)}</text>
  <text x="28" y="130" fill="#fbbf24" font-family="monospace" font-size="14">INR ${pass.amountPaidInr} (${pass.quantity}x) · ${esc(pass.passCode)}</text>
  <rect x="390" y="52" width="110" height="110" rx="8" fill="#ffffff"/>${qr}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${pass.passCode}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

function openWallet() {
  renderWalletList();
  $('walletModal').classList.remove('hidden');
}

function renderWalletList() {
  $('walletModalCount').textContent = String(state.issuedPasses.length);
  const list = $('walletList');
  list.replaceChildren();
  if (state.issuedPasses.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'meta-line';
    empty.textContent = 'No passes booked yet.';
    list.appendChild(empty);
    return;
  }
  state.issuedPasses.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'wallet-item';
    const info = document.createElement('div');
    const code = document.createElement('div');
    code.className = 'mono-amber';
    code.textContent = p.passCode;
    const title = document.createElement('strong');
    title.textContent = p.passTitle;
    info.append(code, title);
    const dl = document.createElement('button');
    dl.type = 'button';
    dl.className = 'btn-outline';
    dl.textContent = 'SVG';
    dl.addEventListener('click', () => downloadPassSvg(p));
    row.append(info, dl);
    list.appendChild(row);
  });
}

async function handleWalletLookup(e) {
  e.preventDefault();
  const email = $('lookupEmailInput').value;
  const res = await fetch(`/api/passes/lookup?email=${encodeURIComponent(email)}`);
  const data = await res.json();
  if (data.passes?.length) {
    state.issuedPasses = data.passes;
    $('walletCount').textContent = String(data.passes.length);
    $('walletStatusMsg').textContent = `Synced ${data.passes.length} pass(es).`;
    renderWalletList();
  } else {
    $('walletStatusMsg').textContent = 'No passes found for that email.';
  }
}

init();
