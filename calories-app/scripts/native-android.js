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

// 2) التذكيرات مش محتاجة إذن المنبّهات الدقيقة (Google Play بيطلب تبرير ليه)، فبنشيله.
//    الإضافة بتستخدم منبّه عادي لوحدها لو الإذن مش موجود، والتذكير ممكن يتأخر دقايق.
m = fs.readFileSync(mf, 'utf8');
if (!m.includes('NO-EXACT-ALARM')) {
  if (!m.includes('xmlns:tools=')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
  m = m.replace('</manifest>', `    <!-- NO-EXACT-ALARM -->
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />
</manifest>`);
  fs.writeFileSync(mf, m);
}

// 3) نسخة جوجل بلاي من غير تصغير الكود (R8)، عشان ميشيلش حاجة من الإضافات اللي بتتنادى بالاسم
const ag = path.join(A, 'app', 'build.gradle');
let g = fs.readFileSync(ag, 'utf8');
if (/minifyEnabled\s+true/.test(g)) { g = g.replace(/minifyEnabled\s+true/g, 'minifyEnabled false'); fs.writeFileSync(ag, g); }

console.log('[native] جاهز: ماسح الباركود + تذكيرات من غير منبّهات دقيقة + بناء بلاي من غير تصغير');
