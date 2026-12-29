# Jav-Scraper — Universal Video Player & Thai Subtitle Assistant (v3.6.0)

สคริปต์ Tampermonkey / Violentmonkey รุ่นปรับปรุงต่อยอดจาก `MissAV-Jable-Comprehensive-Enhancement-Assistant` เพื่อรองรับ **Video Player ทุกชนิดบนทุกเว็บไซต์** และเพิ่มการค้นหา/กรอง/ดาวน์โหลด **คำบรรยายภาษาไทย (TH / ภาษาไทย)**

## สิ่งที่ปรับปรุงในเวอร์ชัน 3.6.0

### 1. รองรับ Video Player ทุกชนิดบนทุกเว็บไซต์ (Universal Player Support)
- ขยาย `@match` เป็น `*://*/*` พร้อมโหมด **Generic Site Safe Mode** (ไม่รันตัวบล็อกโฆษณาหรือ DOM script เฉพาะของ MissAV/Jable บนเว็บอื่น เพื่อป้องกันหน้าเว็บเพี้ยน)
- **รองรับ JW Player 8.x (รวมถึง JW Player 8.34.5 บน `ukdevilz.com`)**:
  - เชื่อมต่อ `jwplayer()` API โดยตรง (`getContainer`, `getQualityLevels`, `setCurrentQuality`, `getPlaylistItem`, `on('fullscreen' | 'resize' | 'playlistItem')`)
  - วางชั้นคำบรรยาย (`.custom-subtitle`) และปุ่มควบคุมบน `.jw-wrapper` / `.jwplayer` ทำให้คำบรรยายยังแสดงผลได้แม้เปิดโหมด Fullscreen
  - รองรับ Auto Max Quality และแถบความคืบหน้า `.jw-slider-time`
- **รองรับผู้เล่นยอดนิยมทุกตัว**: Video.js (`.video-js`), Plyr (`.plyr`), Artplayer, DPlayer, Fluid Player, Shaka Player, Vidstack (`media-player`), Flowplayer, Clappr, YouTube/Vimeo และ HTML5 `<video>` ทั่วไป
- **Shadow DOM & Dynamic Loader**: ค้นหา `<video>` ภายใน Shadow DOM, same-origin `<iframe>` และใช้ `MutationObserver` จับผู้เล่นที่โหลดทีหลังแบบ SPA/AJAX
- **ดึงรหัสวิดีโออัตโนมัติ + ช่องกรอกคำค้นหาเอง**: ดึงรหัสจาก URL, `document.title`, `<h1>`, `og:title` และ `jwplayer().getPlaylistItem().title` พร้อมช่องกรอกคำค้นหาเองในแผงคำบรรยาย

### 2. รองรับคำบรรยายภาษาไทย (TH / ภาษาไทย) เต็มรูปแบบ
- **ตัวเลือกภาษาคำบรรยาย (`ALL / ไทย (TH) / 中文 / English / 日本語 / 한국어`)** ทั้งในแผงหลักและแถบกรองในหน้าต่างเลือกคำบรรยาย พร้อมป้าย `TH` สีเขียวและจัดเรียงซับไทยขึ้นด้านบนอัตโนมัติ
- **เพิ่มแหล่งคำบรรยายที่รองรับภาษาไทย**:
  - **OpenSubtitles (`OpenSub`)**: ค้นหาตรงด้วย `sublanguageid-tha` เมื่อเลือกภาษาไทย
  - **SubtitleCat (`字幕猫`)**: ตรวจจับและสร้างลิงก์คำบรรยายแปลภาษาไทย (`-th.srt`) อัตโนมัติ
  - **Xunlei (`迅雷`)**: ขยายคำค้นหาด้วย `thai` / `泰语` เมื่อเลือกภาษาไทย
  - **AVSub / SubHD / JavSub**: รองรับการตรวจจับแท็กภาษาไทย (`th`, `tha`, `thai`, `ไทย`, `ภาษาไทย`, `泰语`)
- **รองรับการถอดรหัสภาษาไทย Windows-874 / TIS-620 และ UTF-8**: ป้องกันอาการภาษาไทยเป็นภาษาต่างดาวเมื่อโหลดหรือดาวน์โหลดไฟล์ `.srt` เก่า และบันทึกไฟล์ดาวน์โหลดเป็น UTF-8 (มี BOM) พร้อมแท็ก `.th` อัตโนมัติ

## การตรวจสอบและทดสอบอัตโนมัติ

```bash
node --check "MissAV & Jable & 123AV 综合增强助手.js"
node scripts/check-i18n.mjs --strict
node tests/test-universal-jwplayer-th.mjs
```

## วิธีสร้างและ Push ขึ้น GitHub Repo (`Jav-Scraper`)

```bash
unzip Jav-Scraper.zip
cd Jav-Scraper
git init -b main
git add .
git commit -m "feat: universal video player (JW Player 8.34.5) and Thai (TH) subtitle support"
gh repo create Jav-Scraper --public --source=. --remote=origin --push
```
