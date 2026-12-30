# วิธีสร้างไฟล์ `.apk` สำหรับติดตั้งบนจอแอนดรอยรถยนต์ (Vanguard Car Launcher)

โปรเจกต์นี้ถูกเตรียมค่าสำหรับสร้างไฟล์ `.apk` ไว้เรียบร้อยแล้ว โดยเลือกทำได้ 3 วิธีตามความสะดวก:

## วิธีที่ 1: สร้าง `.apk` อัตโนมัติบนคลาวด์ผ่าน GitHub Actions (แนะนำ — ไม่ต้องลง Android Studio)
1. กดซิงก์โปรเจกต์นี้ไปยัง GitHub Repository ของคุณ
2. เปิดแท็บ **Actions** บน GitHub แล้วเลือกเวิร์กโฟลว์ **Build Vanguard Android APK** (จะรันอัตโนมัติเมื่อ push หรือกด **Run workflow**)
3. รอประมาณ 2–3 นาที จากนั้นดาวน์โหลดไฟล์ **`Vanguard-Car-Launcher-debug.apk`** จากหัวข้อ **Artifacts**
4. นำไฟล์ `.apk` ใส่แฟลชไดรฟ์ไปติดตั้งบนจอแอนดรอยติดรถยนต์ แล้วเลือก Vanguard เป็น **Home Launcher เริ่มต้น**

## วิธีที่ 2: แปลงจากเว็บเป็น `.apk` ทันทีด้วย PWABuilder (เร็วที่สุด)
1. เปิดเว็บ [pwabuilder.com](https://www.pwabuilder.com)
2. วางลิงก์ Shared URL ของแอป Vanguard ที่เผยแพร่แล้ว
3. เลือก **Package for stores -> Android -> Generate Package**
4. ดาวน์โหลดไฟล์ `.zip` แตกไฟล์จะได้ `.apk` พร้อมติดตั้งทันที

## วิธีที่ 3: บิลด์เองบนเครื่องด้วย Android Studio / Capacitor
ต้องมี Node.js 20+, Java 21 และ Android SDK:

```bash
npm install --legacy-peer-deps
npm run build
npm install --no-save --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android
node scripts/patch-android-launcher.mjs
npx cap sync android
cd android && ./gradlew assembleDebug
```

ไฟล์ที่ได้จะอยู่ที่ `android/app/build/outputs/apk/debug/app-debug.apk`
