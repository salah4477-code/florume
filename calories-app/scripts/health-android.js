// بيتشغّل لوحده بعد "npx cap sync" (سكريبت capacitor:sync:after في package.json)
// بيجهّز مشروع أندرويد لـ Health Connect (إضافة @capgo/capacitor-health):
// أقل أندرويد 8 (minSdk 26)، وأذونات قراءة بس: الخطوات والوزن والنوم والنبض ونبض الراحة والسعرات النشطة والأكسجين ونسبة الدهون والتمارين (للمزامنة مع الساعة، زي Mi Fitness). الإضافة بتعلن عن أذونات كتير
// (قراءة وكتابة لكل حاجة)، وHealth Connect بيعرض كل إذن معلن، فبنشيل كل اللي مش محتاجينه.
// شاشة سياسة الخصوصية جوه الإضافة نفسها، ورابطها في res/values/health.xml. آمن لو اتشغّل أكتر من مرة.
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'android');
if (!fs.existsSync(A)) { console.log('[health] مفيش مجلد android، مفيش حاجة تتعمل'); process.exit(0); }

// 1) أقل نسخة أندرويد 26 (Health Connect مش بيشتغل على أقل من كده)
const vg = path.join(A, 'variables.gradle');
let v = fs.readFileSync(vg, 'utf8');
if (!/minSdkVersion\s*=\s*\d+/.test(v)) throw new Error('[health] minSdkVersion مش موجود في variables.gradle');
v = v.replace(/minSdkVersion\s*=\s*(\d+)/, (m, n) => (+n < 26 ? 'minSdkVersion = 26' : m));
fs.writeFileSync(vg, v);

// 2) المانيفست: الخطوات والوزن (قراءة بس)، وشيل الباقي
const DROP = ["READ_BASAL_BODY_TEMPERATURE", "READ_BASAL_METABOLIC_RATE", "READ_BLOOD_GLUCOSE", "READ_BLOOD_PRESSURE", "READ_BODY_TEMPERATURE", "READ_DISTANCE", "READ_FLOORS_CLIMBED", "READ_HEART_RATE_VARIABILITY", "READ_HEIGHT", "READ_HYDRATION", "READ_MINDFULNESS", "READ_NUTRITION", "READ_RESPIRATORY_RATE", "READ_TOTAL_CALORIES_BURNED", "READ_VO2_MAX", "WRITE_ACTIVE_CALORIES_BURNED", "WRITE_BASAL_BODY_TEMPERATURE", "WRITE_BASAL_METABOLIC_RATE", "WRITE_BLOOD_GLUCOSE", "WRITE_BLOOD_PRESSURE", "WRITE_BODY_FAT", "WRITE_BODY_TEMPERATURE", "WRITE_DISTANCE", "WRITE_FLOORS_CLIMBED", "WRITE_HEART_RATE", "WRITE_HEART_RATE_VARIABILITY", "WRITE_HEIGHT", "WRITE_HYDRATION", "WRITE_MINDFULNESS", "WRITE_NUTRITION", "WRITE_OXYGEN_SATURATION", "WRITE_RESPIRATORY_RATE", "WRITE_RESTING_HEART_RATE", "WRITE_SLEEP", "WRITE_STEPS", "WRITE_TOTAL_CALORIES_BURNED", "WRITE_VO2_MAX", "WRITE_WEIGHT"];
const mf = path.join(A, 'app', 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('xmlns:tools=')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
if (!m.includes('HEALTH-CONNECT-ROOT')) {
  if (!m.includes('</manifest>')) throw new Error('[health] </manifest> مش موجود');
  m = m.replace('</manifest>', `    <!-- HEALTH-CONNECT-ROOT -->
    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_WEIGHT" />
    <uses-permission android:name="android.permission.health.READ_SLEEP" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE" />
    <uses-permission android:name="android.permission.health.READ_RESTING_HEART_RATE" />
    <uses-permission android:name="android.permission.health.READ_ACTIVE_CALORIES_BURNED" />
    <uses-permission android:name="android.permission.health.READ_OXYGEN_SATURATION" />
    <uses-permission android:name="android.permission.health.READ_BODY_FAT" />
    <uses-permission android:name="android.permission.health.READ_EXERCISE" />
${DROP.map(p => `    <uses-permission android:name="android.permission.health.${p}" tools:node="remove" />`).join('\n')}
</manifest>`);
}
fs.writeFileSync(mf, m);
console.log('[health] جاهز: minSdk 26 + 9 أذونات قراءة بس');
