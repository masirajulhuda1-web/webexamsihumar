// js/exam.js
const DURASI_MENIT = 90;
const KUNCI_STORAGE =
  typeof KUNCI_PENYIMPANAN !== "undefined" && KUNCI_PENYIMPANAN
    ? KUNCI_PENYIMPANAN
    : "cbt_ma_sihu_sesi_v1";

function muatSesi() {
  let tersimpan = null;
  try {
    tersimpan = JSON.parse(localStorage.getItem(KUNCI_STORAGE) || "null");
  } catch (e) {
    tersimpan = null;
  }

  if (tersimpan && tersimpan.waktuSelesai) {
    return tersimpan;
  }

  const sesiBaru = {
    nis: "-",
    nama: "Peserta Uji Coba",
    kelas: "-",
    namaPeserta: "Peserta Uji Coba",
    mapel: "-",
    durasiMenit: DURASI_MENIT,
    waktuSelesai: Date.now() + DURASI_MENIT * 60 * 1000,
    soalList: [],
    indeksAktif: 0,
    jawaban: {},
    pelanggaran: 0
  };

  localStorage.setItem(KUNCI_STORAGE, JSON.stringify(sesiBaru));
  return sesiBaru;
}

let sesi = muatSesi();
const daftarSoalAktif = Array.isArray(sesi.soalList) ? sesi.soalList : [];
let jumlahPelanggaran = Number(sesi.pelanggaran || 0);
const BATAS_PINDAH_TAB =
  Number.isInteger(Number(sesi.batasPelanggaran)) && Number(sesi.batasPelanggaran) >= 1
    ? Number(sesi.batasPelanggaran)
    : 3;
let sedangProsesKirim = false;

let ukuranAwal = {
  w: window.innerWidth,
  h: window.innerHeight
};
let waktuPelanggaranTerakhir = 0;

function simpanSesi() {
  sesi.pelanggaran = jumlahPelanggaran;
  sesi.soalList = daftarSoalAktif;
  localStorage.setItem(KUNCI_STORAGE, JSON.stringify(sesi));
}

async function kirimAutosaveKeServer() {
  if (sedangProsesKirim) return;
  if (typeof API_URL === "undefined" || !API_URL || API_URL.includes("TEMPEL_")) return;
  if (!sesi.nis || sesi.nis === "-") return;

  try {
    await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "autosave",
        nis: sesi.nis,
        token: sesi.token,
        nama: sesi.nama || sesi.namaPeserta,
        kelas: sesi.kelas || "-",
        mapel: sesi.mapel || "Umum",
        answers: sesi.jawaban || {},
        pelanggaran: jumlahPelanggaran
      })
    });
  } catch (e) {
    // Tetap aman di lokal jika jaringan sedang tersendat
  }
}

function tampilkanSoal() {
  document.getElementById("info-peserta").textContent =
    `Peserta: ${sesi.namaPeserta || sesi.nama || "-"} (${sesi.mapel || "-"})`;

  if (!daftarSoalAktif.length) {
    document.getElementById("nomor-soal-label").textContent = "Soal tidak ditemukan";
    document.getElementById("teks-pertanyaan").textContent =
      `Belum ada soal untuk mata pelajaran "${sesi.mapel || "-"}" di BankSoal atau nama mapel belum cocok. Silakan login ulang dari halaman utama.`;
    document.getElementById("daftar-opsi").innerHTML = "";
    document.getElementById("btn-prev").disabled = true;
    document.getElementById("btn-next").disabled = true;
    return;
  }

  if (sesi.indeksAktif < 0) sesi.indeksAktif = 0;
  if (sesi.indeksAktif >= daftarSoalAktif.length) {
    sesi.indeksAktif = daftarSoalAktif.length - 1;
  }

  const soal = daftarSoalAktif[sesi.indeksAktif] || daftarSoalAktif[0];
  document.getElementById("nomor-soal-label").textContent =
    `Soal ${sesi.indeksAktif + 1} dari ${daftarSoalAktif.length}`;
  document.getElementById("teks-pertanyaan").textContent = soal.pertanyaan;

  const wadahOpsi = document.getElementById("daftar-opsi");
  wadahOpsi.innerHTML = "";

  const urutanHuruf = ["A", "B", "C", "D", "E"];
  const entriesOpsi = urutanHuruf
    .filter((h) => soal.opsi && soal.opsi[h] !== undefined && String(soal.opsi[h]).trim() !== "")
    .map((h) => [h, soal.opsi[h]]);

  if (soal.jenis === 'ESSAY') {
    const t=document.createElement('textarea');t.rows=7;t.style.width='100%';t.value=sesi.jawaban[soal.id]||'';t.maxLength=10000;t.oninput=()=>{sesi.jawaban[soal.id]=t.value;simpanSesi();tampilkanGridNomor();};t.onchange=kirimAutosaveKeServer;wadahOpsi.append(t);
  } else if(soal.jenis==='MENJODOHKAN') {
    soal.kiri.forEach((k,i)=>{const l=document.createElement('label');l.className='item-opsi';l.textContent=k+' → ';const sel=document.createElement('select');sel.add(new Option('Pilih pasangan',''));soal.kanan.forEach(x=>sel.add(new Option(x,x)));sel.value=sesi.jawaban[soal.id]?.[i]||'';sel.onchange=()=>{const a=Array.isArray(sesi.jawaban[soal.id])?sesi.jawaban[soal.id]:soal.kiri.map(()=> '');a[i]=sel.value;sesi.jawaban[soal.id]=a;simpanSesi();tampilkanGridNomor();kirimAutosaveKeServer();};l.append(sel);wadahOpsi.append(l);});
  } else entriesOpsi.forEach(([huruf, teksOpsi]) => {
    const label = document.createElement("label");
    label.className = "item-opsi";
    if (sesi.jawaban[soal.id] === huruf) {
      label.classList.add("terpilih");
    }

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = `soal_${soal.id}`;
    radio.value = huruf;
    radio.checked = sesi.jawaban[soal.id] === huruf;

    radio.addEventListener("change", () => {
      sesi.jawaban[soal.id] = huruf;
      simpanSesi();
      tampilkanSoal();
      tampilkanGridNomor();
      document.getElementById("status-simpan").textContent =
        `Jawaban soal ${sesi.indeksAktif + 1} (${huruf}) tersimpan.`;
      kirimAutosaveKeServer();
    });

    const span = document.createElement("span");
    span.textContent = `${huruf}. ${teksOpsi}`;

    label.appendChild(radio);
    label.appendChild(span);
    wadahOpsi.appendChild(label);
  });

  document.getElementById("btn-prev").disabled = sesi.indeksAktif === 0;
  document.getElementById("btn-next").disabled = sesi.indeksAktif === daftarSoalAktif.length - 1;
}

function tampilkanGridNomor() {
  const grid = document.getElementById("grid-nomor");
  grid.innerHTML = "";

  if (!daftarSoalAktif.length) {
    grid.innerHTML = `<div style="font-size:0.85rem;color:#64748b;">Tidak ada nomor soal.</div>`;
    return;
  }

  daftarSoalAktif.forEach((soal, idx) => {
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.textContent = idx + 1;
    tombol.className = "kotak-nomor";

    if (idx === sesi.indeksAktif) {
      tombol.classList.add("aktif");
    }
    if (Array.isArray(sesi.jawaban[soal.id]) ? sesi.jawaban[soal.id].every(Boolean) : String(sesi.jawaban[soal.id]||'').trim()) {
      tombol.classList.add("terjawab");
    }

    tombol.addEventListener("click", () => {
      sesi.indeksAktif = idx;
      simpanSesi();
      tampilkanSoal();
      tampilkanGridNomor();
    });

    grid.appendChild(tombol);
  });
}

function perbaruiTimer() {
  const sisaMs = Math.max(0, sesi.waktuSelesai - Date.now());
  const totalDetik = Math.floor(sisaMs / 1000);
  const menit = String(Math.floor(totalDetik / 60)).padStart(2, "0");
  const detik = String(totalDetik % 60).padStart(2, "0");

  document.getElementById("timer-ujian").textContent = `${menit}:${detik}`;

  if (totalDetik <= 0) {
    clearInterval(intervalTimer);
    selesaikanUjian(true);
  }
}

function tampilkanKartuHasil({ otomatis, nilaiServer, detailBenar, pesanServer }) {
  const modal = document.getElementById("modal-hasil");
  const badge = document.getElementById("hasil-badge");
  const subjudul = document.getElementById("hasil-subjudul");
  const angkaEl = document.getElementById("hasil-nilai-angka");
  const detailEl = document.getElementById("hasil-detail-peserta");

  badge.textContent = otomatis ? "WAKTU HABIS / OTOMATIS SELESAI" : "UJIAN SELESAI";

  if (nilaiServer !== null && nilaiServer !== undefined) {
    angkaEl.textContent = nilaiServer;
    subjudul.textContent = detailBenar
      ? `Jawaban benar: ${detailBenar}`
      : "Jawaban Anda telah berhasil dinilai oleh sistem.";
  } else {
    angkaEl.textContent = "-";
    angkaEl.style.fontSize = "1.5rem";
    subjudul.textContent = pesanServer || "Jawaban terkirim, namun nilai belum dapat ditampilkan.";
  }

  const jumlahTerjawab = Object.keys(sesi.jawaban || {}).length;
  detailEl.innerHTML = `
    <div><strong>Nama Peserta:</strong> ${sesi.namaPeserta || sesi.nama || "-"}</div>
    <div><strong>NIS / Kelas:</strong> ${sesi.nis || "-"} / ${sesi.kelas || "-"}</div>
    <div><strong>Mata Pelajaran:</strong> ${sesi.mapel || "-"}</div>
    <div><strong>Soal Dijawab:</strong> ${jumlahTerjawab} dari ${daftarSoalAktif.length} soal</div>
    <div><strong>Pelanggaran Layar:</strong> ${jumlahPelanggaran}x</div>
  `;

  modal.classList.add("tampil");
}

async function selesaikanUjian(otomatis = false) {
  if (sedangProsesKirim) return;
  sedangProsesKirim = true;
  clearInterval(intervalTimer);
  simpanSesi();

  const btnSelesai = document.getElementById("btn-selesai");
  if (btnSelesai) {
    btnSelesai.disabled = true;
    btnSelesai.textContent = "Menghitung Nilai...";
  }

  let nilaiServer = null;
  let detailBenar = "";
  let pesanServer = "";
  let sukses = false;

  if (
    typeof API_URL !== "undefined" &&
    API_URL &&
    !API_URL.includes("TEMPEL_") &&
    sesi.nis &&
    sesi.nis !== "-"
  ) {
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "submit",
          nis: sesi.nis,
        token: sesi.token,
          nama: sesi.nama || sesi.namaPeserta,
          kelas: sesi.kelas || "-",
          mapel: sesi.mapel || "Umum",
          answers: sesi.jawaban || {},
          pelanggaran: jumlahPelanggaran
        })
      });

      const teksRespons = await res.text();
      const hasil = JSON.parse(teksRespons);

      if (hasil && hasil.status === "success") {
        sukses = true; nilaiServer = hasil.nilai ?? null; pesanServer = hasil.message;
        if (hasil.benar !== undefined && hasil.totalSoal !== undefined) {
          detailBenar = `${hasil.benar} dari ${hasil.totalSoal} soal`;
        }
      } else if (hasil && hasil.message) {
        pesanServer = hasil.message;
      }
    } catch (e) {
      pesanServer = "Gagal terhubung ke server nilai. Periksa koneksi internet Anda.";
    }
  } else {
    pesanServer = "Mode uji coba (NIS kosong) atau URL server belum dikonfigurasi.";
  }

  if (!sukses) { sedangProsesKirim=false; btnSelesai.disabled=false; btnSelesai.textContent="Coba kirim ulang"; alert(pesanServer); return; }
  localStorage.removeItem(KUNCI_STORAGE);
  tampilkanKartuHasil({ otomatis, nilaiServer, detailBenar, pesanServer });
}

function tampilkanPeringatan(pesan) {
  const banner = document.getElementById("banner-peringatan");
  if (banner) {
    banner.textContent = pesan;
    banner.classList.add("aktif");
  }
  const statusEl = document.getElementById("status-simpan");
  if (statusEl) {
    statusEl.textContent = pesan;
  }
}

function pulihkanStatusPelanggaran() {
  if (jumlahPelanggaran > 0) {
    const sisaKesempatan = Math.max(0, BATAS_PINDAH_TAB - jumlahPelanggaran);
    tampilkanPeringatan(
      `Peringatan tersimpan (${jumlahPelanggaran}/${BATAS_PINDAH_TAB}): ` +
      `Sisa kesempatan ${sisaKesempatan}x sebelum ujian otomatis dikumpulkan.`
    );
  }
}

function catatPelanggaran(alasan) {
  if (sedangProsesKirim) return;

  jumlahPelanggaran += 1;
  simpanSesi();
  kirimAutosaveKeServer();

  const sisaKesempatan = BATAS_PINDAH_TAB - jumlahPelanggaran;

  if (jumlahPelanggaran >= BATAS_PINDAH_TAB) {
    alert(
      `Batas pelanggaran (${BATAS_PINDAH_TAB}x) tercapai karena ${alasan}.\n` +
      `Ujian akan otomatis dikumpulkan sekarang.`
    );
    selesaikanUjian(true);
    return;
  }

  tampilkanPeringatan(
    `Peringatan (${jumlahPelanggaran}/${BATAS_PINDAH_TAB}): Terdeteksi ${alasan}. ` +
    `Sisa kesempatan: ${sisaKesempatan}x sebelum ujian otomatis dikumpulkan.`
  );
}

function catatPelanggaranAman(alasan) {
  if (sedangProsesKirim || !daftarSoalAktif.length) return;
  const sekarang = Date.now();
  if (sekarang - waktuPelanggaranTerakhir < 1200) return;
  waktuPelanggaranTerakhir = sekarang;
  catatPelanggaran(alasan);
}

document.getElementById("btn-prev").addEventListener("click", () => {
  if (sesi.indeksAktif > 0) {
    sesi.indeksAktif -= 1;
    simpanSesi();
    tampilkanSoal();
    tampilkanGridNomor();
  }
});

document.getElementById("btn-next").addEventListener("click", () => {
  if (sesi.indeksAktif < daftarSoalAktif.length - 1) {
    sesi.indeksAktif += 1;
    simpanSesi();
    tampilkanSoal();
    tampilkanGridNomor();
  }
});

document.getElementById("btn-selesai").addEventListener("click", () => {
  if (sedangProsesKirim) return;
  const jumlahTerjawab = Object.keys(sesi.jawaban || {}).length;
  const pesanKonfirmasi =
    `Anda telah menjawab ${jumlahTerjawab} dari ${daftarSoalAktif.length} soal.\n` +
    `Yakin ingin menyelesaikan dan mengumpulkan ujian sekarang?`;
  if (confirm(pesanKonfirmasi)) {
    selesaikanUjian(false);
  }
});

document.getElementById("btn-tutup-hasil").addEventListener("click", () => {
  window.location.href = "index.html";
});

["copy", "cut", "dragstart", "contextmenu"].forEach((namaEvent) => {
  document.addEventListener(namaEvent, (e) => {
    e.preventDefault();
  });
});

window.addEventListener("keydown", (e) => {
  const adalahPrintScreen = e.key === "PrintScreen" || e.code === "PrintScreen";
  const adalahSnipShortcut =
    (e.ctrlKey || e.metaKey) && e.shiftKey && ["s", "x"].includes(e.key.toLowerCase());

  if (adalahPrintScreen || adalahSnipShortcut) {
    e.preventDefault();
    document.body.classList.add("mode-tangkap-layar");
    setTimeout(() => {
      document.body.classList.remove("mode-tangkap-layar");
    }, 2500);
    catatPelanggaranAman("upaya tangkap layar (screenshot)");
  }
});

window.addEventListener("resize", () => {
  if (sedangProsesKirim || !daftarSoalAktif.length) return;
  const selisihLebar = Math.abs(window.innerWidth - ukuranAwal.w);
  const selisihTinggi = Math.abs(window.innerHeight - ukuranAwal.h);

  if (selisihLebar > 150 || selisihTinggi > 220) {
    ukuranAwal = { w: window.innerWidth, h: window.innerHeight };
    catatPelanggaranAman("perubahan ukuran layar / layar terbagi / layar mengambang");
  }
});

document.addEventListener("fullscreenchange", () => {
  if (sedangProsesKirim || !daftarSoalAktif.length) return;
  if (!document.fullscreenElement) {
    catatPelanggaranAman("keluar dari mode layar penuh (fullscreen)");
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    document.body.classList.add("tersembunyi");
  } else {
    document.body.classList.remove("tersembunyi");
    catatPelanggaranAman("keluar dari halaman ujian / pindah tab");
  }
});

window.addEventListener("blur", () => {
  if (sedangProsesKirim) return;
  document.body.classList.add("mode-tangkap-layar");
  catatPelanggaranAman("kehilangan fokus jendela ujian");
});

window.addEventListener("focus", () => {
  document.body.classList.remove("mode-tangkap-layar");
});

tampilkanSoal();
tampilkanGridNomor();
pulihkanStatusPelanggaran();
const intervalTimer = setInterval(perbaruiTimer, 1000);
perbaruiTimer();
