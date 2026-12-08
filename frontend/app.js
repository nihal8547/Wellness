// Wellness CRM frontend: display only.
// Every number, total, filter, permission and default comes from the API. This file only draws what it receives.
'use strict';
(() => {
  const AR = { Dashboard: 'لوحة التحكم', Customers: 'العملاء', Dietitians: 'أخصائيو التغذية', Appointments: 'المواعيد', 'Meal plans': 'خطط الوجبات', Packages: 'الباقات', Subscriptions: 'الاشتراكات', Payments: 'المدفوعات', Leads: 'العملاء المحتملون', Reports: 'التقارير', Staff: 'الموظفون', 'Audit log': 'سجل التدقيق',
    'Active clients': 'العملاء النشطون', 'Appointments today': 'مواعيد اليوم', 'Revenue this month': 'إيرادات هذا الشهر', 'Outstanding dues': 'المبالغ المستحقة', 'Open leads': 'عملاء محتملون مفتوحون', 'Renewals in 14 days': 'تجديدات خلال 14 يوماً',
    "Today's schedule": 'جدول اليوم', 'Follow-ups due': 'متابعات مستحقة', 'Renewals coming up': 'تجديدات قادمة', 'Revenue, last 6 months': 'الإيرادات آخر 6 أشهر', Add: 'إضافة', Save: 'حفظ', Cancel: 'إلغاء', Close: 'إغلاق', Delete: 'حذف', 'Confirm delete': 'تأكيد الحذف', Edit: 'تعديل', Search: 'بحث', 'Download CSV': 'تنزيل CSV', 'Sign out': 'تسجيل الخروج', 'Change password': 'تغيير كلمة المرور', 'Sign in': 'تسجيل الدخول',
    'Full name': 'الاسم الكامل', Phone: 'الهاتف', Email: 'البريد الإلكتروني', Gender: 'الجنس', 'Date of birth': 'تاريخ الميلاد', Area: 'المنطقة', Nationality: 'الجنسية', 'Height (cm)': 'الطول (سم)', 'Target weight (kg)': 'الوزن المستهدف (كغ)', Goal: 'الهدف', 'Medical conditions': 'الحالات الطبية', 'Allergies / dislikes': 'الحساسية / ما لا يحب', Dietitian: 'أخصائي التغذية', Status: 'الحالة', Notes: 'ملاحظات',
    Customer: 'العميل', Date: 'التاريخ', Time: 'الوقت', Type: 'النوع', Mode: 'الطريقة', Package: 'الباقة', Start: 'البداية', End: 'النهاية', Price: 'السعر', Total: 'الإجمالي', Amount: 'المبلغ', Method: 'طريقة الدفع', Invoice: 'الفاتورة', Paid: 'المدفوع', Due: 'المتبقي', Source: 'المصدر', Stage: 'المرحلة', 'Follow-up': 'المتابعة', 'Follow-up date': 'تاريخ المتابعة', Interest: 'الاهتمام', Role: 'الدور', Specialty: 'التخصص', Languages: 'اللغات', 'Working days': 'أيام العمل', Title: 'العنوان', Calories: 'السعرات', Clients: 'العملاء', Weight: 'الوزن', Change: 'التغيير', 'To target': 'إلى الهدف', BMI: 'مؤشر كتلة الجسم',
    'Customer file': 'ملف العميل', 'Weight progress': 'تطور الوزن', 'Log weight': 'تسجيل الوزن', 'New appointment': 'موعد جديد', 'New meal plan': 'خطة وجبات جديدة', 'New subscription': 'اشتراك جديد', 'Record payment': 'تسجيل دفعة', 'Convert to customer': 'تحويل إلى عميل', Back: 'رجوع', WhatsApp: 'واتساب', Previous: 'السابق', Next: 'التالي', Lead: 'عميل محتمل' };
  let lang = 'en';
  try { lang = localStorage.getItem('wcrm-lang') || 'en'; } catch { /* storage blocked */ }
  const t = s => (lang === 'ar' && AR[s]) || s;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = s => document.querySelector(s);
  const UUID = /^[0-9a-f-]{36}$/i;
  const safeUrl = u => (typeof u === 'string' && u.startsWith('https://wa.me/') ? u : null);

  // ---------- API ----------
  async function api(method, path, body) {
    const res = await fetch('/api' + path, {
      method, credentials: 'same-origin',
      headers: Object.assign({ 'X-Requested-With': 'wcrm' }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (res.status === 401 && path !== '/auth/login') { showLogin(); throw Object.assign(new Error(data.error || 'Please sign in.'), { quiet: true }); }
    if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { fields: data.fields });
    return data;
  }
  let tt;
  function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2800); }
  const fail = e => { if (!e.quiet) toast(e.message); };

  // ---------- sign in ----------
  function showLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); closeModal(); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    $('#loginErr').textContent = '';
    try {
      await api('POST', '/auth/login', { email: f.get('email'), password: f.get('password') });
      e.target.reset();
      $('#login').classList.add('hidden');
      boot();
    } catch (err) { $('#loginErr').textContent = err.message; }
  });

  // ---------- shell ----------
  let me = null;
  async function boot() {
    try { me = await api('GET', '/me'); } catch (e) { if (!e.quiet) showLogin(); return; }
    $('#app').classList.remove('hidden');
    $('#who').innerHTML = `<b>${esc(me.user.name)}</b>${esc(me.user.role)}`;
    route();
  }
  function drawNav(active) {
    $('#nav').innerHTML = me.nav.map(n => `<a href="#${esc(n.k)}"${n.k === active ? ' class="on" aria-current="page"' : ''}><span>${esc(t(n.l))}</span>${n.count ? `<small>${esc(n.count)}</small>` : ''}</a>`).join('');
  }
  function applyLang() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية';
    $('#pw').textContent = t('Change password'); $('#logout').textContent = t('Sign out');
  }

  const state = { q: '', filter: '', page: 1 };
  let seq = 0;
  async function route() {
    if (!me) return;
    applyLang();
    const h = (location.hash || '#dashboard').slice(1);
    const allowed = me.nav.map(n => n.k);
    const isFile = h.startsWith('c-') && UUID.test(h.slice(2));
    const view = isFile ? 'customers' : allowed.includes(h) ? h : 'dashboard';
    drawNav(view);
    const my = ++seq;
    $('#main').classList.add('loading');
    try {
      let html;
      if (isFile) html = fileView(await api('GET', `/customers/${h.slice(2)}/file`));
      else if (view === 'dashboard') html = dashView(await api('GET', '/dashboard'));
      else if (view === 'reports') html = reportView(await api('GET', '/reports'));
      else if (view === 'audit') html = listView(await api('GET', `/audit?page=${state.page}`));
      else html = listView(await api('GET', `/list/${view}?${new URLSearchParams({ q: state.q, filter: state.filter, page: state.page })}`));
      if (my !== seq) return;
      const a = document.activeElement, keep = a && a.id === 'q', pos = keep ? a.selectionStart : 0;
      $('#main').innerHTML = html;
      if (keep && $('#q')) { $('#q').focus(); try { $('#q').setSelectionRange(pos, pos); } catch { /* ignore */ } }
    } catch (e) { fail(e); } finally { $('#main').classList.remove('loading'); }
  }

  // ---------- small renderers ----------
  const kpi = k => `<div class="card kpi${k.hl ? ' hl' : ''}"><span>${esc(t(k.l))}</span><b>${esc(k.v)}</b></div>`;
  const PILL = { Active: '', Completed: '', Won: '', Scheduled: 'b', New: 'b', Upcoming: 'b', Contacted: 'a', 'Consult booked': 'a', 'On hold': 'a', Frozen: 'a', 'On leave': 'a', Expired: 'r', 'No-show': 'r', Lost: 'r', Cancelled: 'g', Inactive: 'g', Retired: 'g' };
  const pill = s => (s ? `<span class="pill ${PILL[s] ?? 'g'}">${esc(s)}</span>` : '');
  function cellHtml(c, col, label = '') {
    const dl = ` data-l="${esc(label)}"`;
    const text = c && typeof c === 'object' ? c.text : c;
    const alert = c && typeof c === 'object' && c.alert;
    if (col.kind === 'pill') return `<td${dl}>${pill(text)}</td>`;
    const num = ['num', 'qar', 'due'].includes(col.kind);
    const inner = alert ? `<b class="due">${esc(text)}</b>` : col.kind === 'strong' ? `<b>${esc(text)}</b>` : esc(text);
    return `<td${dl}${num ? ' class="n"' : ''}>${inner}</td>`;
  }
  function table(data, entity, link) {
    if (!data.rows.length) return `<div class="tw"><div class="empty">Nothing here yet.</div></div>`;
    return `<div class="tw scroll"><table class="stack"><thead><tr>${data.columns.map(c => `<th${['num', 'qar', 'due'].includes(c.kind) ? ' class="n"' : ''}>${esc(t(c.l))}</th>`).join('')}</tr></thead><tbody>${
      data.rows.map(r => `<tr${link === 'none' ? '' : ` data-open="${esc(entity)}" data-id="${esc(r.id)}" data-link="${esc(link)}" tabindex="0"`}>${r.cells.map((c, i) => cellHtml(c, data.columns[i], t(data.columns[i].l))).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const waBtn = (u, label = 'WhatsApp', cls = 'btn sm') => (safeUrl(u) ? `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(safeUrl(u))}">${esc(t(label))}</a>` : '');
  const cols = items => `<div class="cols">${items.map(d => `<div class="${d.last ? 'last' : ''}"><em>${esc(d.v)}</em><i style="height:${Number(d.pct) * 0.78}%"></i><span>${esc(d.l)}</span></div>`).join('')}</div>`;
  const bars = items => (items.length ? `<div class="bars">${items.map(d => `<div><span title="${esc(d.l)}">${esc(d.l)}</span><s style="width:${Number(d.pct)}%"></s><b>${esc(d.v)}</b></div>`).join('')}</div>` : '<p class="note">No data yet.</p>');

  // ---------- views ----------
  function dashView(d) {
    const sched = d.schedule.length ? `<div class="sched">${d.schedule.map(a => `<div><time>${esc(a.time)}</time><p><a href="#c-${esc(a.customerId)}"><b>${esc(a.name)}</b></a><small>${esc(a.sub)}</small></p><span class="row">${pill(a.status)}${waBtn(a.wa)}</span></div>`).join('')}</div>` : '<p class="note">No appointments today.</p>';
    let html = `<div class="top"><div><h1>${esc(t(d.title))}</h1><p class="sub">${esc(d.date)}</p></div><div class="row">${d.actions.map(a => `<button class="btn${a.primary ? ' pri' : ''}" data-new="${esc(a.entity)}">+ ${esc(t(a.l))}</button>`).join('')}</div></div>
      <div class="grid k6">${d.kpis.map(kpi).join('')}</div>
      <div class="grid two" style="margin-top:12px"><div class="card"><h2>${esc(t("Today's schedule"))}</h2>${sched}</div>`;
    html += d.revenue ? `<div class="card"><h2>${esc(t('Revenue, last 6 months'))}</h2>${cols(d.revenue)}</div></div>` : '</div>';
    if (d.followups || d.renewals) {
      html += '<div class="grid two" style="margin-top:12px">';
      if (d.followups) html += `<div class="card"><h2>${esc(t('Follow-ups due'))}</h2>${d.followups.length ? `<div class="list">${d.followups.map(l => `<div><span><b>${esc(l.name)}</b> <small>${esc(l.sub)}</small></span><span class="row"><small>${esc(l.date)}</small><button class="btn sm" data-open="leads" data-id="${esc(l.id)}">${esc(t('Edit'))}</button></span></div>`).join('')}</div>` : '<p class="note">No follow-ups due.</p>'}</div>`;
      if (d.renewals) html += `<div class="card"><h2>${esc(t('Renewals coming up'))}</h2>${d.renewals.length ? `<div class="list">${d.renewals.map(r => `<div><span><a href="#c-${esc(r.customerId)}"><b>${esc(r.name)}</b></a> <small>${esc(r.sub)}</small></span>${waBtn(r.wa)}</div>`).join('')}</div>` : '<p class="note">No packages ending in the next 14 days.</p>'}</div>`;
      html += '</div>';
    }
    return html;
  }

  function listView(d) {
    const csv = d.key !== 'audit' ? `<a class="btn" href="/api/export/${esc(d.key)}?${esc(new URLSearchParams({ q: state.q, filter: state.filter }))}">${esc(t('Download CSV'))}</a>` : '';
    return `<div class="top"><div><h1>${esc(t(d.title))}</h1><p class="sub">${esc(d.total)} total</p></div><div class="row">${csv}${d.canAdd ? `<button class="btn pri" data-new="${esc(d.key)}">+ ${esc(t('Add'))} ${esc(d.one.toLowerCase())}</button>` : ''}</div></div>
      ${d.key !== 'audit' ? `<div class="tools"><input type="search" id="q" placeholder="${esc(t('Search'))}…" value="${esc(state.q)}" aria-label="Search" maxlength="100">${d.filter ? `<select id="flt" aria-label="Filter"><option value="">${esc(d.filter.label)}</option>${d.filter.options.map(o => `<option${o === d.filter.value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}</div>` : ''}
      ${table(d, d.key, d.link)}
      ${d.pages > 1 ? `<div class="pager"><button class="btn sm" data-page="${d.page - 1}"${d.page <= 1 ? ' disabled' : ''}>${esc(t('Previous'))}</button><span>${esc(d.page)} / ${esc(d.pages)}</span><button class="btn sm" data-page="${d.page + 1}"${d.page >= d.pages ? ' disabled' : ''}>${esc(t('Next'))}</button></div>` : ''}`;
  }

  function reportView(d) {
    return `<div class="top"><div><h1>${esc(t(d.title))}</h1><p class="sub">${esc(d.date)}</p></div></div><div class="grid k6">${d.kpis.map(kpi).join('')}</div>
      ${d.charts.filter(c => c.wide).map(c => `<div class="card" style="margin-top:12px"><h2>${esc(c.title)}</h2>${cols(c.items)}</div>`).join('')}
      <div class="grid two" style="margin-top:12px">${d.charts.filter(c => !c.wide).map(c => `<div class="card"><h2>${esc(c.title)}</h2>${bars(c.items)}</div>`).join('')}</div>`;
  }

  function fileView(f) {
    const w = f.weights;
    const weightCard = w ? `<div class="card"><h2>${esc(t('Weight progress'))}</h2>${w.line ? `<svg class="spark" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><polyline points="${esc(w.line)}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>` : '<p class="note">Log at least two weigh-ins to see the trend.</p>'}
      ${w.canLog ? `<form class="row" id="wform" data-id="${esc(f.id)}" style="margin:10px 0"><input class="inl" type="date" name="date" value="${esc(w.today)}" required><input class="inl" style="width:90px" type="number" step="0.1" min="10" max="400" name="weight" placeholder="kg" required><button class="btn pri sm">${esc(t('Log weight'))}</button></form>` : ''}
      ${w.list.length ? `<div class="list">${w.list.map(x => `<div><span>${esc(x.date)}</span><span class="row"><b>${esc(x.v)}</b>${w.canDelete ? `<button class="btn sm dan" data-delw="${esc(x.id)}" aria-label="Remove">×</button>` : ''}</span></div>`).join('')}</div>` : ''}</div>` : '';
    return `<div class="top"><div><p class="sub"><a href="#customers">← ${esc(t('Customers'))}</a></p><h1>${esc(f.name)}</h1><p class="sub">${pill(f.status)} ${esc(f.sub)}</p></div><div class="row">${waBtn(f.wa, 'WhatsApp', 'btn')}${f.canEdit ? `<button class="btn" data-open="customers" data-id="${esc(f.id)}">${esc(t('Edit'))}</button>` : ''}</div></div>
      ${f.kpis.length ? `<div class="grid k6">${f.kpis.map(kpi).join('')}</div>` : ''}
      <div class="grid ${w ? 'two' : ''}" style="margin-top:12px"><div class="card"><h2>${esc(t('Customer file'))}</h2><div class="prof">${f.profile.map(p => `<div><small>${esc(t(p.l))}</small>${esc(p.v)}</div>`).join('')}</div>
      ${f.health.map(h => `<p><b>${esc(t(h.l))}:</b> ${esc(h.v)}</p>`).join('')}${f.notes ? `<p class="note">${esc(f.notes)}</p>` : ''}</div>${weightCard}</div>
      ${f.sections.map(s => `<div style="margin-top:22px"><div class="top" style="margin-bottom:10px"><h2 style="margin:0">${esc(t(s.title))}</h2>${s.add ? `<button class="btn sm" data-new="${esc(s.key)}" data-cust="${esc(f.id)}">+ ${esc(t(s.add))}</button>` : ''}</div>${table(s, s.key, 'form')}</div>`).join('')}`;
  }

  // ---------- forms (fields, options and defaults all come from the API) ----------
  let cur = null;
  const closeModal = () => { $('#ov').classList.remove('on'); cur = null; };
  async function openForm(entity, id, extra = {}) {
    try {
      const params = new URLSearchParams(Object.assign(id ? { id } : {}, extra));
      const f = await api('GET', `/forms/${entity}?${params}`);
      cur = { entity, id, form: f };
      drawForm(f);
      $('#ov').classList.add('on');
      setTimeout(() => { const x = $('#mf [name]'); x && x.focus(); }, 30);
    } catch (e) { fail(e); }
  }
  function input(fd, dis) {
    const a = ` name="${esc(fd.k)}" id="f-${esc(fd.k)}"${fd.req ? ' required' : ''}${dis ? ' disabled' : ''}${fd.refresh ? ' data-refresh="1"' : ''}`;
    const v = fd.value ?? '';
    if (fd.options) return `<select${a}><option value="">—</option>${fd.options.map(o => `<option value="${esc(o.v)}"${String(o.v) === String(v) ? ' selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
    if (fd.t === 'textarea') return `<textarea${a} maxlength="${esc(fd.max || 2000)}">${esc(v)}</textarea>`;
    const type = { tel: 'tel', email: 'email', date: 'date', time: 'time', password: 'password', int: 'number', num: 'number' }[fd.t] || 'text';
    const extra = type === 'number' ? ` step="${fd.t === 'int' ? 1 : 'any'}" inputmode="decimal"${fd.min !== undefined ? ` min="${esc(fd.min)}"` : ''}${fd.max !== undefined ? ` max="${esc(fd.max)}"` : ''}` : ` maxlength="${esc(fd.max || 120)}"`;
    return `<input type="${type}"${a}${extra} value="${esc(v)}"${fd.t === 'password' ? ' autocomplete="new-password"' : ''}>`;
  }
  function drawForm(f, errors = {}, msg = '') {
    $('#modal').innerHTML = `<form id="mf" novalidate><h2 style="font-size:20px;margin:0">${esc(t(f.title))}</h2>${f.subtitle ? `<p class="note" style="margin:4px 0 0">${esc(f.subtitle)}</p>` : ''}
      <div class="form">${f.fields.map(fd => `<label class="${fd.w ? 'w' : ''}${errors[fd.k] ? ' bad' : ''}" for="f-${esc(fd.k)}">${esc(t(fd.l))}${fd.req ? ' *' : ''}${input(fd, !f.editable)}${errors[fd.k] ? `<span class="ferr">${esc(errors[fd.k])}</span>` : ''}</label>`).join('')}</div>
      <p class="err" role="alert">${esc(msg)}</p>
      <div class="mfoot"><div>${f.actions.delete ? `<button type="button" class="btn dan" id="mdel">${esc(t('Delete'))}</button>` : ''}${f.actions.convert ? `<button type="button" class="btn" id="mconv">${esc(t('Convert to customer'))}</button>` : ''}${f.actions.file ? `<a class="btn" href="#c-${esc(cur.id)}" id="mfile">${esc(t('Customer file'))}</a>` : ''}</div>
      <div><button type="button" class="btn" id="mcancel">${esc(t(f.editable ? 'Cancel' : 'Close'))}</button>${f.editable ? `<button class="btn pri">${esc(t('Save'))}</button>` : ''}</div></div></form>`;
  }
  const formValues = () => Object.fromEntries([...document.querySelectorAll('#mf [name]')].map(el => [el.name, el.value]));

  async function submitForm() {
    const { entity, id } = cur;
    const btn = $('#mf button.pri'); if (btn) btn.disabled = true;
    try {
      const r = await api(id ? 'PUT' : 'POST', id ? `/records/${entity}/${id}` : `/records/${entity}`, formValues());
      closeModal(); toast(r.message || 'Saved.'); refreshMe(); route();
    } catch (e) {
      if (!cur) return;
      const vals = formValues();
      cur.form.fields.forEach(fd => { if (fd.k in vals) fd.value = vals[fd.k]; });
      drawForm(cur.form, e.fields || {}, e.message);
    }
  }
  async function refreshMe() { try { me = await api('GET', '/me'); } catch { /* ignore */ } }

  // ---------- events ----------
  document.addEventListener('click', async e => {
    if (e.target.id === 'ov') { closeModal(); return; }
    const b = e.target.closest('[data-new],[data-open],[data-delw],[data-page],#mdel,#mcancel,#mconv,#mfile');
    if (!b) return;
    if (b.dataset.new) { openForm(b.dataset.new, null, b.dataset.cust ? { customer: b.dataset.cust } : {}); return; }
    if (b.dataset.open) { if (b.dataset.link === 'customer') { location.hash = 'c-' + b.dataset.id; return; } openForm(b.dataset.open, b.dataset.id); return; }
    if (b.dataset.page) { state.page = Math.max(1, Number(b.dataset.page) || 1); route(); return; }
    if (b.dataset.delw) { try { toast((await api('DELETE', `/measurements/${b.dataset.delw}`)).message); route(); } catch (err) { fail(err); } return; }
    if (b.id === 'mcancel' || b.id === 'mfile') { closeModal(); return; }
    if (b.id === 'mdel') {
      if (!b.classList.contains('on')) { b.classList.add('on'); b.textContent = t('Confirm delete'); return; }
      const { entity, id } = cur;
      try { const r = await api('DELETE', `/records/${entity}/${id}`); closeModal(); toast(r.message); if (location.hash === '#c-' + id) location.hash = 'customers'; else route(); refreshMe(); }
      catch (err) { drawForm(cur.form, {}, err.message); }
      return;
    }
    if (b.id === 'mconv') {
      try { const r = await api('POST', `/leads/${cur.id}/convert`); closeModal(); toast(r.message); location.hash = 'c-' + r.customerId; }
      catch (err) { drawForm(cur.form, {}, err.message); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && cur) closeModal();
    if (e.key === 'Enter' && e.target.matches('tr[data-open]')) e.target.click();
  });
  document.addEventListener('submit', async e => {
    if (e.target.id === 'mf') { e.preventDefault(); submitForm(); }
    if (e.target.id === 'wform') {
      e.preventDefault();
      const f = new FormData(e.target);
      try { toast((await api('POST', `/customers/${e.target.dataset.id}/measurements`, { date: f.get('date'), weight: f.get('weight') })).message); route(); } catch (err) { fail(err); }
    }
    if (e.target.id === 'pwf') {
      e.preventDefault();
      const f = new FormData(e.target);
      try { await api('POST', '/auth/password', { current: f.get('current'), next: f.get('next') }); closeModal(); toast('Password changed.'); }
      catch (err) { $('#pwf .err').textContent = err.message; }
    }
  });
  let st;
  document.addEventListener('input', e => {
    if (e.target.id !== 'q') return;
    clearTimeout(st);
    st = setTimeout(() => { if (state.q !== e.target.value) { state.q = e.target.value.slice(0, 100); state.page = 1; route(); } }, 300);   // one API call after typing stops
  });
  document.addEventListener('change', async e => {
    if (e.target.id === 'flt') { state.filter = e.target.value; state.page = 1; route(); return; }
    if (e.target.dataset && e.target.dataset.refresh && cur) {   // ask the API to recalculate the form (e.g. amount due)
      try {
        const params = new URLSearchParams(Object.assign(cur.id ? { id: cur.id } : {}, { values: JSON.stringify(formValues()), changed: e.target.name }));
        cur.form = await api('GET', `/forms/${cur.entity}?${params}`);
        drawForm(cur.form);
      } catch (err) { fail(err); }
    }
  });
  window.addEventListener('hashchange', () => { state.q = ''; state.filter = ''; state.page = 1; window.scrollTo(0, 0); route(); });
  $('#lang').addEventListener('click', () => { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('wcrm-lang', lang); } catch { /* ignore */ } route(); });
  $('#logout').addEventListener('click', async () => { try { await api('POST', '/auth/logout'); } catch { /* ignore */ } me = null; showLogin(); });
  $('#pw').addEventListener('click', () => {
    cur = { entity: null };
    $('#modal').innerHTML = `<form id="pwf" class="login" style="min-height:0;padding:0"><h2>${esc(t('Change password'))}</h2>
      <label>Current password<input type="password" name="current" autocomplete="current-password" required maxlength="200"></label>
      <label>New password (10+ characters)<input type="password" name="next" autocomplete="new-password" required minlength="10" maxlength="200"></label>
      <p class="err" role="alert"></p><div class="row"><button type="button" class="btn" id="mcancel">${esc(t('Cancel'))}</button><button class="btn pri">${esc(t('Save'))}</button></div></form>`;
    $('#ov').classList.add('on');
  });

  applyLang();
  boot();
})();
