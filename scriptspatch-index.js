const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'www', 'index.html');
if (!fs.existsSync(filePath)) {
  console.error('Файл www/index.html не найден!');
  process.exit(1);
}

let html = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');

function applyPatch(label, findStr, replaceStr) {
  if (!html.includes(findStr)) {
    console.warn(`⚠ Пропущено (не найдено или уже применено): ${label}`);
    return;
  }
  html = html.replace(findStr, replaceStr);
  console.log(`✔ Применено: ${label}`);
}

// 1. Локальные библиотеки и стили вместо CDN
applyPatch(
  'Офлайн-стили и библиотеки в <head>',
  `<script src="https://cdn.tailwindcss.com/3.4.17"></script>
<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js"></script>
<script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script>
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');`,
  `<link rel="stylesheet" href="./styles.css" />
<script src="./libs/xlsx.full.min.js"></script>
<script src="./libs/html5-qrcode.min.js"></script>
<style>`
);

// 2. Жёлтый статус бейджа для no-cors
applyPatch(
  'Статус warn в updateStorageBadge',
  `} else if (cloudSyncState === 'syncing') {
el.className = 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-blue-950/80 border border-blue-600 text-blue-200 whitespace-nowrap';
el.textContent = '↻ Синхронизация...';
} else {`,
  `} else if (cloudSyncState === 'syncing') {
el.className = 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-blue-950/80 border border-blue-600 text-blue-200 whitespace-nowrap';
el.textContent = '↻ Синхронизация...';
} else if (cloudSyncState === 'warn') {
el.className = 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-950/80 border border-amber-600 text-amber-200 whitespace-nowrap';
el.textContent = '☁ Отправлено (без ответа)';
} else {`
);

// 3. Честный статус при no-cors в pushStateToCloud
applyPatch(
  'Статус warn при no-cors в pushStateToCloud',
  `body: payloadStr,
});
cloudSyncState = 'ok';
lastCloudSyncTime = nowTime();
lastCloudError = '';
updateStorageBadge();
if (!silent) showToast('База отправлена в Google Таблицу (режим iframe)');`,
  `body: payloadStr,
});
cloudSyncState = 'warn';
lastCloudSyncTime = nowTime();
lastCloudError = '';
updateStorageBadge();
if (!silent) showToast('База отправлена в Google Таблицу (режим iframe)', 'warn');`
);

// 4. Лёгкий ping перед полной загрузкой базы в pullStateFromCloud
applyPatch(
  'Лёгкий ping в pullStateFromCloud',
  `cloudSyncState = 'syncing';
lastCloudError = '';
updateStorageBadge();
try {
let data = null;`,
  `cloudSyncState = 'syncing';
lastCloudError = '';
updateStorageBadge();
try {
if (silent && !IS_GAS_WEBAPP) {
const sep = state.syncUrl.includes('?') ? '&' : '?';
const pingRes = await fetch(\`\${state.syncUrl}\${sep}action=ping&t=\${Date.now()}\`, {
method: 'GET', redirect: 'follow', credentials: 'omit'
});
if (pingRes.ok) {
const pingData = await pingRes.json();
const remoteTs = Number(pingData && pingData.updatedAt || 0);
if (remoteTs <= Number(state.updatedAt || 0)) {
cloudSyncState = 'ok';
lastCloudSyncTime = nowTime();
updateStorageBadge();
return true;
}
}
}
let data = null;`
);

// 5. Обработка системной кнопки «Назад» на Android в bindEvents
applyPatch(
  'Кнопка Назад для Android в bindEvents',
  `function bindEvents() {
document.getElementById('btn-switch-user').addEventListener('click', () => openLoginModal(true));`,
  `function bindEvents() {
const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
if (IS_CAPACITOR_NATIVE && capApp) {
capApp.addListener('backButton', () => {
const camModal = document.getElementById('modal-camera-scan');
if (camModal && !camModal.classList.contains('hidden')) {
stopWebCameraScanner();
return;
}
const openModal = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'))
.find((m) => m.id !== 'modal-login' || !document.getElementById('btn-close-login').classList.contains('hidden'));
if (openModal) {
openModal.classList.add('hidden');
return;
}
if (activeTab === 'packing' && packViewTab === 'pack' && packMobileStep === 'sizes') {
packMobileStep = 'select';
applyPackViewLayout();
return;
}
capApp.minimizeApp();
});
}
document.getElementById('btn-switch-user').addEventListener('click', () => openLoginModal(true));`
);

fs.writeFileSync(filePath, html, 'utf8');
console.log('Готово! www/index.html обновлён.');