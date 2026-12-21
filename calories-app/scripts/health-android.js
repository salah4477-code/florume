// بيتشغّل لوحده بعد "npx cap sync" (سكريبت capacitor:sync:after في package.json)
// بيجهّز مشروع أندرويد لـ Health Connect: أقل أندرويد 8 (minSdk 26)، إذن قراءة الخطوات والوزن بس،
// وشاشة سياسة الخصوصية اللي Health Connect بيطلبها. آمن لو اتشغّل أكتر من مرة.
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'android');
if (!fs.existsSync(A)) { console.log('[health] مفيش مجلد android، مفيش حاجة تتعمل'); process.exit(0); }

// 1) أقل نسخة أندرويد 26 (Health Connect مش بيشتغل على أقل من كده)
const vg = path.join(A, 'variables.gradle');
let v = fs.readFileSync(vg, 'utf8');
if (!/minSdkVersion\s*=\s*\d+/.test(v)) throw new Error('[health] minSdkVersion مش موجود في variables.gradle');
v = v.replace(/minSdkVersion\s*=\s*(\d+)/, (m, n) => (+n < 26 ? 'minSdkVersion = 26' : m));
fs.writeFileSync(vg, v);

// 2) المانيفست
const mf = path.join(A, 'app', 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('xmlns:tools=')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
if (!m.includes('HEALTH-CONNECT-ROOT')) {
  if (!m.includes('</manifest>')) throw new Error('[health] </manifest> مش موجود');
  // الإضافة بتعلن عن أذونات كتير؛ بنشيل كل اللي مش محتاجينه (Health Connect بيعرض كل إذن معلن)
  const drop = ['READ_EXERCISE', 'READ_DISTANCE', 'READ_ACTIVE_CALORIES_BURNED', 'READ_TOTAL_CALORIES_BURNED', 'READ_HEART_RATE', 'READ_EXERCISE_ROUTE',
    'READ_FLOORS_CLIMBED', 'READ_HEIGHT', 'READ_BODY_FAT', 'READ_LEAN_BODY_MASS', 'READ_NUTRITION'];
  m = m.replace('</manifest>', `    <!-- HEALTH-CONNECT-ROOT -->
    <queries>
        <package android:name="com.google.android.apps.healthdata" />
    </queries>
    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_WEIGHT" />
${drop.map(p => `    <uses-permission android:name="android.permission.health.${p}" tools:node="remove" />`).join('\n')}
</manifest>`);
}
if (!m.includes('HEALTH-CONNECT-APP')) {
  if (!m.includes('</application>')) throw new Error('[health] </application> مش موجود');
  m = m.replace('</application>', `    <!-- HEALTH-CONNECT-APP: شاشة سبب الإذن (لحد أندرويد 13) -->
        <activity
            android:name="com.fit_up.health.capacitor.PermissionsRationaleActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
            </intent-filter>
        </activity>
        <!-- أندرويد 14 وأحدث -->
        <activity-alias
            android:name="ViewPermissionUsageActivity"
            android:exported="true"
            android:targetActivity="com.fit_up.health.capacitor.PermissionsRationaleActivity"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>
    </application>`);
}
fs.writeFileSync(mf, m);

console.log('[health] جاهز: minSdk 26 + إذن الخطوات والوزن + شاشة الخصوصية');
