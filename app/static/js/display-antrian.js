 const API = 'http://localhost:5000/api';

 // Jam & tanggal realtime
 function updateWaktu() {
     const now = new Date();
     document.getElementById('jam').textContent =
         now.toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
     document.getElementById('tgl-display').textContent =
         now.toLocaleDateString('id-ID', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
 }
 setInterval(updateWaktu, 1000);
 updateWaktu();

 // Load antrian hari ini
 async function loadAntrian() {
     try {
         const res = await fetch(`${API}/antrian/list`);
         const list = await res.json();
         renderSidebar(list);
     } catch(e) {}
 }

 function renderSidebar(list) {
     const container = document.getElementById('antrian-list');
     if (list.length === 0) {
         container.innerHTML = `
             <div class="empty-state">
                 <div class="icon">🍽️</div>
                 <p>Belum ada antrian</p>
             </div>`;
         return;
     }

     // Urutkan: menunggu & diproses dulu, lalu siap, lalu selesai
     const urutan = { 'menunggu': 0, 'diproses': 1, 'siap': 2, 'selesai': 3, 'dibatalkan': 4 };
     list.sort((a, b) => (urutan[a.status] || 0) - (urutan[b.status] || 0));

     container.innerHTML = list.map(a => {
         const waktu = a.created_at ? String(a.created_at).slice(11, 16) : '';
         const kelas = a.status === 'selesai' ? 'antrian-item selesai' :
                       a.status === 'siap' ? 'antrian-item dipanggil' : 'antrian-item';
         return `
             <div class="${kelas}">
                 <div class="antrian-nomor-kecil">${a.nomor_antrian}</div>
                 <div class="antrian-info">
                     <div class="nama">${a.nama}</div>
                     <div class="waktu">${waktu} · ${a.metode_bayar?.toUpperCase() || ''}</div>
                 </div>
                 <div class="status-dot dot-${a.status}"></div>
             </div>
         `;
     }).join('');
 }

 // Load nomor terakhir dipanggil
 async function loadTerakhir() {
     try {
         const res = await fetch(`${API}/antrian/terakhir-dipanggil`);
         const data = await res.json();
         if (data && data.nomor_antrian) {
             tampilkanNomor(data.nomor_antrian, data.nama_pembeli, false);
         }
     } catch(e) {}
 }

 function tampilkanNomor(nomor, nama, animasi = true) {
     document.getElementById('label-dipanggil').textContent = '✨ Silakan Ambil Pesanan';

     const el = document.getElementById('nomor-display');
     el.innerHTML = nomor;

     if (animasi) {
         el.classList.remove('animate');
         void el.offsetWidth;
         el.classList.add('animate');
     }

     document.getElementById('nama-display').textContent = nama;
     document.getElementById('silakan-text').textContent = 'Tunjukkan struk kepada kasir 🧾';
 }

 function bunyiNotif() {
     try {
         const ctx = new AudioContext();
         const nada = [880, 1100, 880, 1320];
         nada.forEach((freq, i) => {
             const osc = ctx.createOscillator();
             const gain = ctx.createGain();
             osc.connect(gain);
             gain.connect(ctx.destination);
             osc.frequency.value = freq;
             gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.12);
             gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.12 + 0.1);
             osc.start(ctx.currentTime + i * 0.12);
             osc.stop(ctx.currentTime + i * 0.12 + 0.15);
         });
     } catch(e) {}
 }

 // SSE realtime
 function initSSE() {
     const es = new EventSource(`${API}/antrian/display-stream`);

     es.onmessage = (e) => {
         const data = JSON.parse(e.data);

         if (data.type === 'connected') {
             document.getElementById('status-koneksi').textContent = 'Terhubung realtime';
         }

         if (data.type === 'panggil') {
             tampilkanNomor(data.nomor, data.nama, true);
             bunyiNotif();
             loadAntrian();
         }
     };

     es.onerror = () => {
         document.getElementById('status-koneksi').textContent = 'Reconnecting...';
     };
 }

 // Init
loadTerakhir();
 loadAntrian();
 initSSE();
 setInterval(loadAntrian, 15000);

 // Reset otomatis tiap tengah malam
 function jadwalReset() {
     const now = new Date();
     const tengahMalam = new Date();
     tengahMalam.setHours(24, 0, 0, 0);
     const selisih = tengahMalam - now;

     setTimeout(async () => {
         // Reset display
         document.getElementById('nomor-display').innerHTML = '<span class="nomor-placeholder">---</span>';
         document.getElementById('nama-display').textContent = '';
         document.getElementById('silakan-text').textContent = '';
         document.getElementById('label-dipanggil').textContent = '✨ Menunggu Panggilan...';
         document.getElementById('antrian-list').innerHTML = `
             <div class="empty-state">
                 <div class="icon">🍽️</div>
                 <p>Belum ada antrian</p>
             </div>`;

         // Hapus data lama di backend
         await fetch('http://localhost:5000/api/antrian/reset', { method: 'DELETE' });

         // Jadwalkan lagi untuk besok
         jadwalReset();
     }, selisih);
 }

 jadwalReset();
