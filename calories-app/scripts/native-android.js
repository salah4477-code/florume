// بيتشغّل بعد "npx cap sync" بعد health-android.js
// بيجهّز مشروع أندرويد لمسح الباركود (ML Kit من جوجل، مجاني ومن غير صلاحية كاميرا)
// والتذكيرات (أيقونتها في res/drawable/ic_stat_soraaty.xml). آمن لو اتشغّل أكتر من مرة.
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'android');
if (!fs.existsSync(A)) { console.log('[native] مفيش مجلد android، مفيش حاجة تتعمل'); process.exit(0); }

// 1) المانيفست: ماسح جوجل الجاهز بيتحمّل مع التطبيق
const mf = path.join(A, 'app', 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('BARCODE-UI')) {
  if (!m.includes('</application>')) throw new Error('[native] </application> مش موجود');
  m = m.replace('</application>', `    <!-- BARCODE-UI -->
        <meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode_ui" />
    </application>`);
  fs.writeFileSync(mf, m);
}

// 2) Data Binding (الإضافة بتطلبه في التطبيق نفسه)
const ag = path.join(A, 'app', 'build.gradle');
let g = fs.readFileSync(ag, 'utf8');
if (!g.includes('BARCODE-DATABINDING')) {
  if (!/\nandroid\s*\{/.test(g)) throw new Error('[native] android { مش موجود في app/build.gradle');
  g = g.replace(/\nandroid\s*\{/, m0 => m0 + '\n    // BARCODE-DATABINDING\n    buildFeatures { dataBinding true }');
  fs.writeFileSync(ag, g);
}
console.log('[native] جاهز: ماسح الباركود + Data Binding');
