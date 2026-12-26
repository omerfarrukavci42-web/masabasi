// =========================================================================
// GERÇEK ZAMANLI (CANLI) ARKADAŞ EŞİTLEMESİ AYARI:
// 1) console.firebase.google.com adresinden ücretsiz proje aç.
// 2) Realtime Database -> Create Database (Test Mode seç).
// 3) Verilen URL'yi aşağıdaki tırnakların içine yapıştır:
const FIREBASE_DB_URL = "https://console.firebase.google.com/project/masabasi-c386e/database/masabasi-c386e-default-rtdb/data/~2F"; 
// Örnek: "https://masabasi-default-rtdb.europe-west1.firebasedatabase.app"
// =========================================================================

const GIFTS = [
  { id: 'lamp', name: 'Sıcak Masa Lambası', hours: 1, icon: 'light', desc: 'Masana sıcak kehribar ışığı ekler. Odadaki herkes lambanı görür.' },
  { id: 'matcha', name: 'Matcha Fincanı', hours: 3, icon: 'local_cafe', desc: '3 saatlik odaklanma sonrası masanın köşesine yerleşir.' },
  { id: 'keyboard', name: 'Mekanik Klavye', hours: 5, icon: 'keyboard', desc: '5 saat çalışmaya ulaştığında açılır. Masanı özelleştirir.' },
  { id: 'plant', name: 'Loft Sukulenti', hours: 8, icon: 'potted_plant', desc: '8 saat odaklanmanın simgesi canlı masa bitkisi.' },
  { id: 'vinyl', name: 'Gece Plakçaları', hours: 12, icon: 'album', desc: '12 saatlik maraton sonrası efsanevi masa ödülü!' }
];

const DEFAULT_ROOMS = {
  'room-1': { id: 'room-1', name: 'Kütüphane 304', topic: 'Vize / Final Hazırlık', members: {} },
  'room-2': { id: 'room-2', name: 'Gece Loftu', topic: 'Sessiz Odaklanma', members: {} }
};

// Her cihaza benzersiz kalıcı bir kullanıcı kimliği ver
let userId = localStorage.getItem('masabasi_uid');
if (!userId) {
  userId = 'u_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
  localStorage.setItem('masabasi_uid', userId);
}

let userName = localStorage.getItem('masabasi_name') || 'Arkadaş ' + userId.slice(-3).toUpperCase();
let totalSeconds = parseInt(localStorage.getItem('masabasi_total_sec') || '0', 10);
let isStudying = false;
let activeRoomId = localStorage.getItem('masabasi_room') || 'room-1';
let activeTab = localStorage.getItem('masabasi_tab') || 'active-room';

let roomsData = JSON.parse(JSON.stringify(DEFAULT_ROOMS));
let friendRewardsData = {};
let db = null;
let isLiveConnected = false;

function initSync() {
  const badge = document.getElementById('sync-status-badge');
  const warning = document.getElementById('firebase-warning');

  if (!FIREBASE_DB_URL || FIREBASE_DB_URL.trim() === '') {
    warning.classList.remove('hidden');
    badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-secondary"></span> Sadece Yerel';
    badge.className = 'text-[11px] text-secondary flex items-center gap-1';
    const localRooms = localStorage.getItem('masabasi_local_rooms');
    if (localRooms) roomsData = JSON.parse(localRooms);
    render();
    return;
  }

  try {
    firebase.initializeApp({ databaseURL: FIREBASE_DB_URL.trim() });
    db = firebase.database();

    // Bağlantı durumunu izle
    db.ref('.info/connected').on('value', (snap) => {
      isLiveConnected = snap.val() === true;
      if (isLiveConnected) {
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-tertiary"></span> Canlı Bağlı';
        badge.className = 'text-[11px] text-tertiary flex items-center gap-1';
      } else {
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-error"></span> Bağlantı Yok';
        badge.className = 'text-[11px] text-error flex items-center gap-1';
      }
    });

    // Odaları canlı dinle (biri oturunca veya çıkınca anında güncellenir)
    db.ref('rooms').on('value', (snap) => {
      const val = snap.val();
      if (!val) {
        db.ref('rooms').set(DEFAULT_ROOMS);
      } else {
        roomsData = val;
        if (!roomsData[activeRoomId]) {
          activeRoomId = Object.keys(roomsData)[0] || 'room-1';
        }
        render();
      }
    });

    // Özel arkadaş ödüllerini canlı dinle
    db.ref('friendRewards').on('value', (snap) => {
      friendRewardsData = snap.val() || {};
      render();
    });

  } catch (err) {
    console.error('Firebase hatası:', err);
    warning.classList.remove('hidden');
  }
}

function getMemberSeconds(m) {
  if (!m) return 0;
  let sec = m.baseSeconds || 0;
  if (m.active && m.startedAt) {
    sec += Math.max(0, Math.floor((Date.now() - m.startedAt) / 1000));
  }
  return sec;
}

function saveLocalFallback() {
  localStorage.setItem('masabasi_total_sec', String(totalSeconds));
  localStorage.setItem('masabasi_name', userName);
  localStorage.setItem('masabasi_room', activeRoomId);
  localStorage.setItem('masabasi_tab', activeTab);
  if (!db) {
    localStorage.setItem('masabasi_local_rooms', JSON.stringify(roomsData));
  }
}

function formatHMS(sec) {
  const s = Math.floor(sec);
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${r}`;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('opacity-0');
  setTimeout(() => t.classList.add('opacity-0'), 2500);
}

function getUnlockedGifts(seconds) {
  return GIFTS.filter(g => seconds >= g.hours * 3600);
}

function getActiveRoom() {
  return roomsData[activeRoomId] || Object.values(roomsData)[0] || DEFAULT_ROOMS['room-1'];
}

function getMembersArray(room) {
  if (!room || !room.members) return [];
  return Object.values(room.members);
}

function switchTab(tab) {
  activeTab = tab;
  ['rooms', 'active-room', 'rewards'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
    const dBtn = document.getElementById(`nav-${t}`);
    if (dBtn) {
      dBtn.className = t === tab
        ? 'nav-btn w-full px-4 py-2.5 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-between text-sm font-semibold text-on-surface'
        : 'nav-btn w-full px-4 py-2.5 rounded-xl bg-transparent border border-transparent hover:bg-surface-container flex items-center justify-between text-sm font-semibold text-on-surface-variant transition-colors';
    }
    const mBtn = document.getElementById(`mnav-${t}`);
    if (mBtn) {
      mBtn.className = t === tab
        ? 'mnav-btn flex flex-col items-center py-1.5 rounded-xl bg-surface-container-high text-primary'
        : 'mnav-btn flex flex-col items-center py-1.5 rounded-xl text-on-surface-variant';
    }
  });
  saveLocalFallback();
  render();
}

function toggleStudy() {
  const room = getActiveRoom();
  const members = room.members || {};
  const mySeat = members[userId];

  if (!isStudying) {
    const count = Object.keys(members).length;
    if (!mySeat && count >= 5) {
      showToast('Bu oda dolu (maks. 5 kişi)! Başka oda seç.');
      return;
    }
    isStudying = true;
    const seatData = {
      id: userId,
      name: userName,
      baseSeconds: totalSeconds,
      startedAt: Date.now(),
      active: true,
      note: 'Odaklanıyor'
    };

    if (db) {
      const ref = db.ref(`rooms/${room.id}/members/${userId}`);
      ref.set(seatData);
      // Kullanıcı sekmeyi kapatırsa otomatik molaya/çıkışa düşür
      ref.onDisconnect().remove();
    } else {
      if (!room.members) room.members = {};
      room.members[userId] = seatData;
    }
    switchTab('active-room');
    showToast(`${room.name} odasında masana oturdun!`);
  } else {
    isStudying = false;
    if (mySeat) {
      totalSeconds = getMemberSeconds(mySeat);
    }
    if (db) {
      db.ref(`rooms/${room.id}/members/${userId}`).remove();
    } else if (room.members) {
      delete room.members[userId];
    }
    showToast('Masadan kalktın. Süren kaydedildi.');
  }
  saveLocalFallback();
  render();
}

function sitInRoom(roomId) {
  if (activeRoomId !== roomId) {
    if (isStudying) {
      const oldRoom = getActiveRoom();
      if (oldRoom && oldRoom.members && oldRoom.members[userId]) {
        totalSeconds = getMemberSeconds(oldRoom.members[userId]);
      }
      if (db) {
        db.ref(`rooms/${activeRoomId}/members/${userId}`).remove();
      } else if (oldRoom && oldRoom.members) {
        delete oldRoom.members[userId];
      }
      isStudying = false;
    }
    activeRoomId = roomId;
    saveLocalFallback();
  }
  switchTab('active-room');
}

function createNewRoom() {
  const name = prompt('Yeni oda adı:', 'Final Kampı');
  if (!name || !name.trim()) return;
  const newId = 'room-' + Date.now();
  const newRoom = { id: newId, name: name.trim(), topic: 'Özel Arkadaş Odası', members: {} };
  if (db) {
    db.ref(`rooms/${newId}`).set(newRoom);
  } else {
    roomsData[newId] = newRoom;
  }
  sitInRoom(newId);
  showToast(`"${newRoom.name}" odası oluşturuldu!`);
}

function changeUserName() {
  const n = prompt('Arkadaşlarının seni hangi isimle görmesini istersin?', userName);
  if (!n || !n.trim()) return;
  userName = n.trim();
  saveLocalFallback();
  if (isStudying) {
    const room = getActiveRoom();
    if (db) {
      db.ref(`rooms/${room.id}/members/${userId}/name`).set(userName);
    } else if (room.members && room.members[userId]) {
      room.members[userId].name = userName;
    }
  }
  render();
}

function addCustomFriendReward() {
  const title = prompt('Arkadaş ödülü (örn: Haftalık 10 Saat: Kahve Benden):');
  if (!title) return;
  const hrs = parseFloat(prompt('Hedef saat:', '10')) || 10;
  const id = 'fr-' + Date.now();
  const reward = { id, author: userName, title: title.trim(), targetHours: hrs, note: 'Grup içi özel ödül' };
  if (db) {
    db.ref(`friendRewards/${id}`).set(reward);
  } else {
    friendRewardsData[id] = reward;
  }
  render();
  showToast('Özel ödül eklendi!');
}

function copyInviteLink() {
  const url = window.location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
  document.querySelectorAll('.invite-label').forEach(el => el.textContent = 'Kopyalandı!');
  showToast('Özel davet linki kopyalandı!');
  setTimeout(() => {
    document.querySelectorAll('.invite-label').forEach(el => el.textContent = 'Daveti Kopyala');
  }, 2000);
}

function render() {
  const room = getActiveRoom();
  const membersArr = getMembersArray(room);
  const mySeat = room.members ? room.members[userId] : null;
  const displayTotalSec = isStudying && mySeat ? getMemberSeconds(mySeat) : totalSeconds;

  document.getElementById('user-display-name').textContent = userName;
  document.getElementById('user-avatar-initial').textContent = userName.charAt(0).toUpperCase();
  document.getElementById('topbar-total-time').textContent = formatHMS(displayTotalSec);

  const gBtn = document.getElementById('global-study-btn');
  const gIcon = document.getElementById('global-study-icon');
  const gLabel = document.getElementById('global-study-label');
  if (isStudying) {
    gIcon.textContent = 'pause';
    gLabel.textContent = 'Masadan Kalk';
    gBtn.className = 'px-5 py-2 rounded-full bg-tertiary-container text-on-tertiary-container border border-tertiary/40 text-sm font-semibold flex items-center gap-2 transition-colors';
  } else {
    gIcon.textContent = 'play_arrow';
    gLabel.textContent = 'Masaya Otur';
    gBtn.className = 'px-5 py-2 rounded-full bg-primary-container hover:bg-primary hover:text-on-primary text-on-primary-container text-sm font-semibold flex items-center gap-2 transition-colors';
  }

  const unlocked = getUnlockedGifts(displayTotalSec);
  const nextGift = GIFTS.find(g => displayTotalSec < g.hours * 3600);
  document.getElementById('sidebar-reward-count').textContent = `${unlocked.length}/${GIFTS.length}`;
  document.getElementById('mobile-live-badge').textContent = `${membersArr.length}/5 Aktif`;

  document.getElementById('sidebar-room-name').textContent = room.name;
  document.getElementById('sidebar-room-count').textContent = `${membersArr.length}/5`;

  document.getElementById('sidebar-online-list').innerHTML = membersArr.length > 0
    ? membersArr.map(m => {
      const mSec = getMemberSeconds(m);
      return `
        <li class="flex items-center justify-between px-2 py-1.5 rounded-lg bg-surface-container/50">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full ${m.active ? 'bg-tertiary' : 'bg-outline'} shrink-0"></span>
            <span class="text-sm truncate">${m.name}</span>
          </div>
          <span class="font-mono text-xs ${m.active ? 'text-tertiary' : 'text-outline'} tabular-nums">${(mSec / 3600).toFixed(1)} sa</span>
        </li>`;
    }).join('')
    : '<li class="text-xs text-outline px-2 py-1">Şu an çalışan kimse yok</li>';

  document.getElementById('rooms-grid').innerHTML = Object.values(roomsData).map(r => {
    const rMembers = getMembersArray(r);
    const isFull = rMembers.length >= 5 && !(r.members && r.members[userId]);
    const isCurrent = r.id === activeRoomId;
    return `
      <article class="rounded-2xl bg-surface-container border ${isCurrent ? 'border-primary-container' : 'border-outline-variant'} p-5 flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between mb-2">
            <h3 class="font-headline font-bold text-lg">${r.name}</h3>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold ${isFull ? 'bg-surface-container-highest text-outline' : 'bg-tertiary-container text-on-tertiary-container'}">${rMembers.length}/5</span>
          </div>
          <p class="text-xs text-on-surface-variant">${r.topic}</p>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-outline-variant/50">
          <div class="flex -space-x-2">
            ${rMembers.slice(0, 5).map(m => `<div class="w-7 h-7 rounded-full bg-surface-container-high border border-surface text-[11px] font-bold flex items-center justify-center text-secondary" title="${m.name}">${m.name.charAt(0).toUpperCase()}</div>`).join('')}
          </div>
          <button onclick="sitInRoom('${r.id}')" class="px-4 py-1.5 rounded-full text-xs font-semibold ${isCurrent ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline-variant'}">
            ${isCurrent ? 'Odaya Gir' : 'Katıl'}
          </button>
        </div>
      </article>`;
  }).join('');

  document.getElementById('room-title').textContent = room.name;
  document.getElementById('room-capacity-badge').textContent = `${membersArr.length} / 5 Masa`;
  if (nextGift) {
    const pct = Math.min(100, (displayTotalSec / (nextGift.hours * 3600)) * 100);
    document.getElementById('next-gift-label').textContent = `${nextGift.name} (${nextGift.hours} sa)`;
    document.getElementById('next-gift-bar').style.width = `${pct}%`;
  } else {
    document.getElementById('next-gift-label').textContent = 'Tüm masa hediyeleri açıldı!';
    document.getElementById('next-gift-bar').style.width = '100%';
  }

  let desksHtml = '';
  for (let i = 0; i < 5; i++) {
    const member = membersArr[i];
    if (member) {
      const mSec = getMemberSeconds(member);
      const mGifts = getUnlockedGifts(mSec);
      const isMe = member.id === userId;
      desksHtml += `
        <article class="rounded-2xl bg-surface-container border ${member.active ? 'border-tertiary/60 glow-active' : 'border-outline-variant'} p-5 flex flex-col justify-between gap-4 min-h-[180px]">
          <div class="flex items-start justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl ${isMe ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-secondary'} flex items-center justify-center font-headline font-bold text-base">
                ${member.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h4 class="font-headline font-semibold text-base flex items-center gap-1.5">
                  ${member.name} ${isMe ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-primary-container/20 text-primary">Sen</span>' : ''}
                </h4>
                <span class="text-xs text-on-surface-variant">Masa #${i + 1} · ${member.note || 'Ders çalışıyor'}</span>
              </div>
            </div>
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${member.active ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container-high text-outline'}">
              <span class="w-1.5 h-1.5 rounded-full ${member.active ? 'bg-tertiary' : 'bg-outline'}"></span>
              ${member.active ? 'Çalışıyor' : 'Mola'}
            </span>
          </div>
          <div class="flex items-end justify-between">
            <div>
              <span class="text-[11px] text-outline block mb-0.5">Çalışma Süresi</span>
              <span class="font-mono text-2xl font-bold ${member.active ? 'text-tertiary' : 'text-on-surface-variant'} tabular-nums">${formatHMS(mSec)}</span>
            </div>
            <div class="flex items-center gap-1">
              ${mGifts.length > 0
                ? mGifts.map(g => `<span class="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center" title="${g.name}"><span class="material-symbols-outlined text-[15px]">${g.icon}</span></span>`).join('')
                : '<span class="text-[11px] text-outline">Henüz hediye yok</span>'
              }
            </div>
          </div>
        </article>`;
    } else {
      desksHtml += `
        <button onclick="toggleStudy()" class="rounded-2xl bg-surface-container-low/60 hover:bg-surface-container border border-dashed border-outline-variant hover:border-primary-container p-5 flex flex-col items-center justify-center gap-2 min-h-[180px] text-outline hover:text-primary transition-colors">
          <span class="material-symbols-outlined text-3xl">chair_alt</span>
          <span class="font-semibold text-sm">Masa #${i + 1} Boş</span>
          <span class="text-xs">Oturmak için tıkla</span>
        </button>`;
    }
  }
  document.getElementById('desks-grid').innerHTML = desksHtml;

  document.getElementById('rewards-total-time').textContent = formatHMS(displayTotalSec);
  document.getElementById('rewards-unlocked-ratio').textContent = `${unlocked.length} / ${GIFTS.length}`;
  document.getElementById('rewards-next-text').textContent = nextGift
    ? `${nextGift.name} (${Math.max(0, (nextGift.hours - displayTotalSec / 3600)).toFixed(1)} sa kaldı)`
    : 'Hepsi açıldı!';

  document.getElementById('gifts-grid').innerHTML = GIFTS.map(g => {
    const isUnlocked = displayTotalSec >= g.hours * 3600;
    return `
      <article class="rounded-2xl ${isUnlocked ? 'bg-surface-container border-secondary glow-gift' : 'bg-surface-container-low border-outline-variant'} border p-5 flex flex-col justify-between gap-4">
        <div class="flex items-center justify-between">
          <div class="w-11 h-11 rounded-full ${isUnlocked ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-outline'} flex items-center justify-center">
            <span class="material-symbols-outlined">${g.icon}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold ${isUnlocked ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-surface-container-high text-outline'}">
            ${isUnlocked ? `Açıldı · ${g.hours} sa` : `Hedef · ${g.hours} sa`}
          </span>
        </div>
        <div>
          <h4 class="font-headline font-semibold text-base">${g.name}</h4>
          <p class="text-xs text-on-surface-variant mt-1">${g.desc}</p>
        </div>
        <span class="font-mono text-xs ${isUnlocked ? 'text-secondary' : 'text-outline'}">${isUnlocked ? 'Masanda Aktif' : `${g.hours} saatte açılır`}</span>
      </article>`;
  }).join('');

  const rewardsArr = Object.values(friendRewardsData);
  document.getElementById('friend-rewards-grid').innerHTML = rewardsArr.length > 0
    ? rewardsArr.map(fr => {
      const current = displayTotalSec / 3600;
      return `
        <article class="rounded-2xl bg-surface-container border border-outline-variant p-4 flex items-center justify-between gap-4">
          <div>
            <h4 class="font-headline font-semibold text-sm">${fr.title}</h4>
            <p class="text-xs text-on-surface-variant mt-0.5">${fr.author} ekledi · ${fr.note}</p>
          </div>
          <span class="font-mono text-xs ${current >= fr.targetHours ? 'text-tertiary' : 'text-secondary'} font-semibold shrink-0 tabular-nums">${current.toFixed(1)} / ${fr.targetHours} sa</span>
        </article>`;
    }).join('')
    : '<p class="text-xs text-outline">Henüz özel arkadaş ödülü eklenmedi.</p>';
}

// Sadece ekrandaki saniyeyi akıcı günceller (ağ trafiği harcamaz)
setInterval(() => {
  if (isStudying || getMembersArray(getActiveRoom()).some(m => m.active)) {
    render();
  }
}, 1000);

initSync();
switchTab(activeTab);
