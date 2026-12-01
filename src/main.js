import './style.css';
import { supabase, configured } from './supabase.js';

const app = document.querySelector('#app');
const categories = {
  morning: { title: 'أذكار الصباح', subtitle: 'ابدأ يومك بذكر الله', icon: '☀', color: 'morning' },
  evening: { title: 'أذكار المساء', subtitle: 'اختم يومك بطمأنينة الذكر', icon: '☾', color: 'evening' },
  quran: { title: 'القرآن الكريم', subtitle: 'نورٌ للقلوب وشفاءٌ للصدور', icon: '۞', color: 'quran' }
};

const safe = (value = '') => String(value).replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[ch]));

function shell() {
  app.innerHTML = `
    <div class="site-shell">
      <header class="topbar">
        <a class="brand" href="#" aria-label="الصفحة الرئيسية">
          <span class="brand-mark">۞</span>
          <span><strong>اذْكُرُونِي أَذْكُرْكُمْ</strong><small>وَاذْكُرُوا اللَّهَ كَثِيرًا</small></span>
        </a>
        <button class="admin-link" id="admin-open"><span>⌘</span> لوحة الإدارة</button>
      </header>

      <main>
        <section class="hero">
          <div class="hero-art" aria-hidden="true">
            <div class="arch"></div><div class="mosque-dome"></div>
            <div class="kaaba"><div class="kaaba-band"></div><div class="kaaba-door"></div></div>
            <span class="star star-a">✦</span><span class="star star-b">✧</span><span class="star star-c">✦</span>
          </div>
          <div class="hero-copy">
            <span class="eyebrow">مَسَاحَةٌ لِلسَّكِينَةِ وَالذِّكْرِ</span>
            <h1>اذْكُرُونِي<br><em>أَذْكُرْكُمْ</em></h1>
            <p class="hero-verse">﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ ﴾</p>
            <span class="verse-source">سورة البقرة · الآية ١٥٢</span>
            <a href="#sections" class="hero-cta">ابدأ رحلتك مع الذكر <span>←</span></a>
          </div>
          <div class="hero-bottom">بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ</div>
        </section>

        <section class="sections-section" id="sections">
          <div class="section-heading">
            <span class="eyebrow">اخْتَرْ مَا يُنِيرُ قَلْبَكَ</span>
            <h2>أبوابٌ إلى الطمأنينة</h2>
            <p>لحظاتٌ قصيرة مع الذكر، وأثرٌ يبقى في القلب</p>
          </div>
          <div class="main-grid">
            ${Object.entries(categories).map(([key, c]) => `
              <button class="feature-card ${c.color}" data-category="${key}">
                <span class="card-icon">${c.icon}</span>
                <span class="card-title">${c.title}</span>
                <span class="card-subtitle">${c.subtitle}</span>
                <span class="card-action">تصفّح واستمع <b>←</b></span>
                <span class="card-decoration">۞</span>
              </button>`).join('')}
            <button class="feature-card heart-card" id="daily-open">
              <span class="card-icon">♡</span>
              <span class="card-title">رسالة اليوم لقلبك</span>
              <span class="card-subtitle">كلماتٌ تأتيك في وقتها</span>
              <span class="card-action">افتح رسالة اليوم <b>←</b></span>
              <span class="card-decoration">✧</span>
            </button>
          </div>
        </section>

        <section class="daily-preview" id="daily-preview">
          <div class="daily-ornament">۞</div>
          <div><span class="eyebrow">وَرْدُ الْيَوْم</span><h2>رسالةٌ لقلبك</h2><p>لعلّ كلمةً طيبة تكون سببًا في طمأنينة قلبك اليوم.</p></div>
          <button class="outline-button" id="daily-open-2">اقرأ رسالة اليوم</button>
        </section>
      </main>

      <footer><span>اذْكُرُونِي أَذْكُرْكُمْ</span><span>اللَّهُمَّ اجْعَلْنَا مِنَ الذَّاكِرِينَ الشَّاكِرِينَ</span></footer>
    </div>
    <div class="modal-backdrop hidden" id="modal-backdrop">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <button class="modal-close" id="modal-close" aria-label="إغلاق">×</button>
        <div id="modal-content"></div>
      </section>
    </div>`;
  document.querySelectorAll('[data-category]').forEach(btn => btn.addEventListener('click', () => openCategory(btn.dataset.category)));
  document.querySelectorAll('#daily-open,#daily-open-2').forEach(btn => btn.addEventListener('click', openDaily));
  document.querySelector('#admin-open').addEventListener('click', openAdminLogin);
  document.querySelector('#modal-close').addEventListener('click', closeModal);
  document.querySelector('#modal-backdrop').addEventListener('click', e => { if (e.target.id === 'modal-backdrop') closeModal(); });
}

function showModal(html) {
  document.querySelector('#modal-content').innerHTML = html;
  document.querySelector('#modal-backdrop').classList.remove('hidden');
}
function closeModal() {
  document.querySelector('#modal-backdrop').classList.add('hidden');
}

async function openCategory(category) {
  const c = categories[category];
  showModal(`<span class="eyebrow">${c.subtitle}</span><h2 id="modal-title">${c.title}</h2><div class="loading">نبحث عن الملفات الصوتية...</div>`);
  if (!configured) return showSetupNotice('لم يتم ربط قاعدة البيانات بعد. بعد إعداد Supabase ستظهر الملفات التي ترفعينها من لوحة الإدارة.');
  const { data, error } = await supabase.from('audio_tracks').select('*').eq('category', category).order('created_at', { ascending: false });
  if (error) return showModal(`<h2 id="modal-title">${c.title}</h2><p class="error">${safe(error.message)}</p>`);
  const list = (data || []).map(track => {
    const { data: urlData } = supabase.storage.from('audio-library').getPublicUrl(track.storage_path);
    return `<article class="audio-row">
      <div class="audio-info"><span class="audio-symbol">♫</span><div><strong>${safe(track.title)}</strong><small>${safe(track.description || 'استمع بخشوع وطمأنينة')}</small></div></div>
      <audio controls preload="none" src="${safe(urlData.publicUrl)}"></audio>
    </article>`;
  }).join('');
  showModal(`<span class="eyebrow">${c.subtitle}</span><h2 id="modal-title">${c.title}</h2>${list || '<div class="empty-state">لا توجد ملفات صوتية مضافة لهذا القسم حتى الآن.<br><small>سيظهر المحتوى هنا بعد إضافته من لوحة الإدارة.</small></div>'}`);
}

async function openDaily() {
  showModal(`<span class="eyebrow">وَرْدُ الْيَوْم</span><h2 id="modal-title">رسالة اليوم لقلبك</h2><div class="loading">نختار لك رسالة اليوم...</div>`);
  if (!configured) return showSetupNotice('بعد ربط قاعدة البيانات وإضافة الرسائل، ستظهر هنا رسالة واحدة ثابتة لجميع الزوار طوال اليوم.');
  const { data, error } = await supabase.rpc('get_daily_message');
  if (error) return showModal(`<h2 id="modal-title">رسالة اليوم لقلبك</h2><p class="error">تعذر تحميل الرسالة. تأكدي من تنفيذ ملف قاعدة البيانات.</p>`);
  const msg = data?.[0];
  if (!msg) return showModal(`<h2 id="modal-title">رسالة اليوم لقلبك</h2><div class="empty-state">لم تُضف رسائل بعد. أضيفي بعض الرسائل من لوحة الإدارة لتبدأ الرسائل اليومية.</div>`);
  showModal(`<div class="daily-message"><span class="daily-flower">۞</span><span class="eyebrow">${safe(msg.kind)}</span><h2 id="modal-title">رسالة اليوم لقلبك</h2><blockquote>${safe(msg.body)}</blockquote>${msg.source ? `<p class="message-source">${safe(msg.source)}</p>` : ''}<span class="daily-dua">اللَّهُمَّ أَنْزِلِ السَّكِينَةَ فِي قُلُوبِنَا</span></div>`);
}

function showSetupNotice(message) {
  showModal(`<div class="setup-notice"><span class="notice-icon">۞</span><h2 id="modal-title">الموقع قيد التجهيز</h2><p>${safe(message)}</p><small>راجعي ملف README لمعرفة خطوات الربط.</small></div>`);
}

function openAdminLogin() {
  if (!configured) return showSetupNotice('يجب أولًا إعداد مشروع Supabase وملف البيئة كما هو موضح في README، ثم يمكنك تسجيل الدخول للوحة الإدارة.');
  showModal(`<span class="eyebrow">إدارة المحتوى</span><h2 id="modal-title">مرحبًا بعودتكِ</h2><p class="muted">هذه المساحة مخصصة لمديرة الموقع فقط.</p>
    <form id="login-form" class="admin-form">
      <label>البريد الإلكتروني<input type="email" name="email" required autocomplete="username" placeholder="admin@example.com"></label>
      <label>كلمة المرور<input type="password" name="password" required autocomplete="current-password" placeholder="كلمة المرور"></label>
      <button class="gold-button" type="submit">تسجيل الدخول</button><p class="form-feedback" id="login-feedback"></p>
    </form>`);
  document.querySelector('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const feedback = document.querySelector('#login-feedback');
    feedback.textContent = 'جارٍ التحقق...';
    const { error } = await supabase.auth.signInWithPassword({ email: form.get('email'), password: form.get('password') });
    if (error) { feedback.textContent = 'تعذر تسجيل الدخول. راجعي البريد وكلمة المرور.'; return; }
    await renderAdmin();
  });
}

async function renderAdmin() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return openAdminLogin();
  const { data: admin } = await supabase.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    return showModal(`<h2 id="modal-title">لا توجد صلاحية إدارية</h2><p class="error">هذا الحساب غير مضاف كمدير للموقع. اتبعي خطوة إضافة UUID في README.</p>`);
  }
  showModal(`<div class="admin-header"><div><span class="eyebrow">مساحة خاصة</span><h2 id="modal-title">لوحة الإدارة</h2><p class="muted">${safe(user.email)}</p></div><button id="logout" class="text-button">تسجيل الخروج</button></div>
    <div class="admin-tabs"><button class="tab active" data-tab="audio">الملفات الصوتية</button><button class="tab" data-tab="messages">رسائل القلب</button></div>
    <div id="admin-panel"><div class="loading">تحميل لوحة الإدارة...</div></div>`);
  document.querySelector('#logout').addEventListener('click', async () => { await supabase.auth.signOut(); openAdminLogin(); });
  document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === btn));
    btn.dataset.tab === 'audio' ? renderAudioAdmin() : renderMessagesAdmin();
  }));
  renderAudioAdmin();
}

async function renderAudioAdmin() {
  const panel = document.querySelector('#admin-panel');
  const { data: tracks, error } = await supabase.from('audio_tracks').select('*').order('created_at', { ascending: false });
  if (error) return panel.innerHTML = `<p class="error">تعذر تحميل الملفات.</p>`;
  panel.innerHTML = `<form id="audio-form" class="admin-form compact">
      <h3>إضافة ملف صوتي</h3>
      <label>القسم<select name="category"><option value="morning">أذكار الصباح</option><option value="evening">أذكار المساء</option><option value="quran">القرآن الكريم</option></select></label>
      <label>اسم الملف<input name="title" required maxlength="100" placeholder="مثال: أذكار الصباح بصوت خاشع"></label>
      <label>وصف مختصر<input name="description" maxlength="180" placeholder="اختياري"></label>
      <label>الملف الصوتي<input name="audio" type="file" accept="audio/*" required></label>
      <small class="hint">الحد الأقصى للملف 50 ميجابايت. يُفضّل ضغط الصوت لتوفير مساحة التخزين.</small>
      <button class="gold-button" type="submit">رفع وإضافة الملف</button><p class="form-feedback" id="audio-feedback"></p>
    </form>
    <h3 class="list-heading">الملفات الحالية (${tracks?.length || 0})</h3>
    <div class="admin-list">${(tracks || []).map(t => `<div class="admin-list-row"><div><strong>${safe(t.title)}</strong><small>${categories[t.category].title}</small></div><button class="delete-button" data-delete-track="${t.id}" data-path="${safe(t.storage_path)}">حذف</button></div>`).join('') || '<p class="empty-state">لا توجد ملفات حتى الآن.</p>'}</div>`;
  document.querySelector('#audio-form').addEventListener('submit', uploadTrack);
  document.querySelectorAll('[data-delete-track]').forEach(btn => btn.addEventListener('click', () => deleteTrack(btn.dataset.deleteTrack, btn.dataset.path)));
}

async function uploadTrack(e) {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  const file = form.get('audio');
  const feedback = document.querySelector('#audio-feedback');
  if (!file || !file.size) return;
  if (file.size > 50 * 1024 * 1024) { feedback.textContent = 'حجم الملف أكبر من 50 ميجابايت.'; return; }
  feedback.textContent = 'جارٍ رفع الملف...';
  const ext = (file.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${form.get('category')}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from('audio-library').upload(path, file, { contentType: file.type || 'audio/mpeg', upsert: false });
  if (uploadError) { feedback.textContent = 'فشل رفع الملف: ' + uploadError.message; return; }
  const { error: insertError } = await supabase.from('audio_tracks').insert({
    category: form.get('category'), title: form.get('title').trim(),
    description: form.get('description').trim(), storage_path: path, file_name: file.name
  });
  if (insertError) {
    await supabase.storage.from('audio-library').remove([path]);
    feedback.textContent = 'تم رفع الملف لكن تعذرت إضافة بياناته: ' + insertError.message;
    return;
  }
  await renderAudioAdmin();
}

async function deleteTrack(id, path) {
  if (!confirm('هل أنتِ متأكدة من حذف هذا الملف الصوتي؟')) return;
  const { error: rowError } = await supabase.from('audio_tracks').delete().eq('id', id);
  if (rowError) return alert('تعذر حذف بيانات الملف.');
  const { error: fileError } = await supabase.storage.from('audio-library').remove([path]);
  if (fileError) alert('حُذفت بيانات الملف، لكن تعذر حذف الملف من التخزين. راجعي Storage.');
  await renderAudioAdmin();
}

async function renderMessagesAdmin() {
  const panel = document.querySelector('#admin-panel');
  const { data: messages, error } = await supabase.from('daily_messages').select('*').order('created_at', { ascending: false });
  if (error) return panel.innerHTML = `<p class="error">تعذر تحميل الرسائل.</p>`;
  panel.innerHTML = `<form id="message-form" class="admin-form compact">
      <h3>إضافة رسالة جديدة</h3>
      <label>نوع الرسالة<select name="kind"><option>دعاء</option><option>آية قرآنية</option><option>رسالة إيمانية</option></select></label>
      <label>نص الرسالة<textarea name="body" rows="3" required maxlength="1200" placeholder="اكتبي الرسالة أو الدعاء..."></textarea></label>
      <label>المصدر أو التوثيق<input name="source" maxlength="180" placeholder="مثال: سورة البقرة، الآية ١٥٢"></label>
      <button class="gold-button" type="submit">إضافة الرسالة</button><p class="form-feedback" id="message-feedback"></p>
    </form>
    <h3 class="list-heading">الرسائل المضافة (${messages?.length || 0})</h3>
    <div class="admin-list">${(messages || []).map(m => `<div class="admin-list-row message-admin-row"><div><strong>${safe(m.kind)} ${m.active ? '' : '· غير نشطة'}</strong><small>${safe(m.body)}</small>${m.source ? `<small>${safe(m.source)}</small>` : ''}</div><div class="row-actions"><button class="edit-button" data-edit-message="${m.id}">تعديل</button><button class="delete-button" data-delete-message="${m.id}">حذف</button></div></div>`).join('') || '<p class="empty-state">أضيفي رسائل ليتم الاختيار العشوائي اليومي منها.</p>'}</div>`;
  document.querySelector('#message-form').addEventListener('submit', addMessage);
  document.querySelectorAll('[data-delete-message]').forEach(btn => btn.addEventListener('click', () => deleteMessage(btn.dataset.deleteMessage)));
  document.querySelectorAll('[data-edit-message]').forEach(btn => btn.addEventListener('click', () => editMessage(btn.dataset.editMessage)));
}

async function addMessage(e) {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  const feedback = document.querySelector('#message-feedback');
  feedback.textContent = 'جارٍ الحفظ...';
  const { error } = await supabase.from('daily_messages').insert({
    kind: form.get('kind'), body: form.get('body').trim(), source: form.get('source').trim()
  });
  if (error) { feedback.textContent = 'تعذر الحفظ: ' + error.message; return; }
  await renderMessagesAdmin();
}

async function deleteMessage(id) {
  if (!confirm('هل تريدين حذف هذه الرسالة؟')) return;
  const { error } = await supabase.from('daily_messages').delete().eq('id', id);
  if (error) return alert('تعذر حذف الرسالة.');
  await renderMessagesAdmin();
}

async function editMessage(id) {
  const { data: m, error } = await supabase.from('daily_messages').select('*').eq('id', id).single();
  if (error || !m) return alert('تعذر تحميل الرسالة.');
  const panel = document.querySelector('#admin-panel');
  panel.innerHTML = `<form id="edit-message-form" class="admin-form compact">
    <h3>تعديل الرسالة</h3>
    <label>النوع<select name="kind">${['دعاء','آية قرآنية','رسالة إيمانية'].map(x => `<option ${m.kind === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label>النص<textarea name="body" rows="4" required maxlength="1200">${safe(m.body)}</textarea></label>
    <label>المصدر<input name="source" maxlength="180" value="${safe(m.source || '')}"></label>
    <label class="check-label"><input type="checkbox" name="active" ${m.active ? 'checked' : ''}> مشاركة الرسالة ضمن الاختيار اليومي</label>
    <div class="form-actions"><button class="gold-button" type="submit">حفظ التعديلات</button><button class="outline-button" type="button" id="cancel-edit">إلغاء</button></div>
    <p class="form-feedback" id="edit-feedback"></p>
  </form>`;
  document.querySelector('#cancel-edit').addEventListener('click', renderMessagesAdmin);
  document.querySelector('#edit-message-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error: updateError } = await supabase.from('daily_messages').update({
      kind: f.get('kind'), body: f.get('body').trim(), source: f.get('source').trim(), active: f.has('active')
    }).eq('id', id);
    if (updateError) { document.querySelector('#edit-feedback').textContent = 'تعذر الحفظ.'; return; }
    await renderMessagesAdmin();
  });
}

shell();
