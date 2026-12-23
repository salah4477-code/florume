// بيتشغّل بعد "npx cap sync" بعد native-android.js
// ويدجت «سعراتي» على الشاشة الرئيسية: الباقي من سعرات النهارده، البروتين والمية، ونصيحة الوجبة الجاية.
// التطبيق بيبعت الملخص (WidgetBridge.update) كل ما حاجة تتغير، والويدجت بيقراه من غير نت ومن غير أي إذن.
// بعد نص الليل الويدجت بيقول «افتح سعراتي» لحد ما التطبيق يتفتح ويبعت يوم جديد. آمن لو اتشغّل أكتر من مرة.
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'android');
if (!fs.existsSync(A)) { console.log('[widget] مفيش مجلد android، مفيش حاجة تتعمل'); process.exit(0); }
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'capacitor.config.json'), 'utf8'));
const PKG = cfg.appId, MAIN = path.join(A, 'app', 'src', 'main'), JD = path.join(MAIN, 'java', ...PKG.split('.'));
const w = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

// 1) الإضافة اللي الصفحة بتكلمها: بتحفظ الملخص وتحدّث الويدجت
w(path.join(JD, 'WidgetBridge.java'), `package ${PKG};

import android.content.Context;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridge extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data", "");
        Context ctx = getContext();
        ctx.getSharedPreferences(SoraatyWidget.PREFS, Context.MODE_PRIVATE).edit().putString("data", data).apply();
        SoraatyWidget.refreshAll(ctx);
        call.resolve();
    }
}
`);

// 2) الويدجت نفسه
w(path.join(JD, 'SoraatyWidget.java'), `package ${PKG};

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class SoraatyWidget extends AppWidgetProvider {
    public static final String PREFS = "soraaty_widget";

    public static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, SoraatyWidget.class));
        for (int id : ids) draw(c, m, id);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }

    private static String n(int v) { return String.format(Locale.US, "%,d", v); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.soraaty_widget);
        String s = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "");
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        try {
            JSONObject o = new JSONObject(s);
            if (!today.equals(o.optString("d"))) throw new Exception("old");
            int left = o.optInt("left"), t = o.optInt("T"), p = o.optInt("p"), pg = o.optInt("P"), wa = o.optInt("water"), wg = o.optInt("wg");
            v.setTextViewText(R.id.w_big, n(Math.abs(left)));
            v.setTextViewText(R.id.w_lbl, left >= 0 ? "سعر فاضل من " + n(t) : "سعر زيادة عن هدفك");
            v.setTextViewText(R.id.w_sub, "بروتين " + p + " من " + pg + " جم · مية " + wa + " من " + wg);
            v.setTextViewText(R.id.w_tip, o.optString("tip"));
            v.setProgressBar(R.id.w_bar, 100, t > 0 ? Math.max(0, Math.min(100, (t - left) * 100 / t)) : 0, false);
        } catch (Exception e) {
            v.setTextViewText(R.id.w_big, "—");
            v.setTextViewText(R.id.w_lbl, "افتح سعراتي");
            v.setTextViewText(R.id.w_sub, "عشان أحسبلك النهارده");
            v.setTextViewText(R.id.w_tip, "");
            v.setProgressBar(R.id.w_bar, 100, 0, false);
        }
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (i != null) {
            PendingIntent pi = PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(R.id.w_root, pi);
        }
        m.updateAppWidget(id, v);
    }
}
`);

// 3) الشكل: نفس ألوان التطبيق الغامقة، من اليمين للشمال
const RES = path.join(MAIN, 'res');
w(path.join(RES, 'drawable', 'soraaty_widget_bg.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#101C22" />
    <corners android:radius="22dp" />
    <stroke android:width="1dp" android:color="#23343C" />
</shape>
`);
w(path.join(RES, 'layout', 'soraaty_widget.xml'), `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent"
    android:orientation="vertical" android:padding="14dp" android:layoutDirection="rtl"
    android:background="@drawable/soraaty_widget_bg">
    <TextView android:id="@+id/w_title" android:layout_width="match_parent" android:layout_height="wrap_content"
        android:text="سعراتي" android:textColor="#35C99A" android:textSize="13sp" android:textStyle="bold" android:gravity="start" />
    <TextView android:id="@+id/w_big" android:layout_width="match_parent" android:layout_height="wrap_content"
        android:text="—" android:textColor="#FFFFFF" android:textSize="30sp" android:textStyle="bold" android:gravity="start" />
    <TextView android:id="@+id/w_lbl" android:layout_width="match_parent" android:layout_height="wrap_content"
        android:text="افتح سعراتي" android:textColor="#9FB3BD" android:textSize="12sp" android:gravity="start" />
    <ProgressBar android:id="@+id/w_bar" style="@android:style/Widget.ProgressBar.Horizontal"
        android:layout_width="match_parent" android:layout_height="6dp" android:layout_marginTop="6dp"
        android:max="100" android:progress="0" android:progressTint="#35C99A" android:progressBackgroundTint="#23343C" />
    <TextView android:id="@+id/w_sub" android:layout_width="match_parent" android:layout_height="wrap_content"
        android:layout_marginTop="6dp" android:textColor="#CFE0E6" android:textSize="12sp" android:gravity="start" />
    <TextView android:id="@+id/w_tip" android:layout_width="match_parent" android:layout_height="wrap_content"
        android:layout_marginTop="4dp" android:textColor="#8FE3C6" android:textSize="12sp" android:gravity="start"
        android:maxLines="2" android:ellipsize="end" />
</LinearLayout>
`);
w(path.join(RES, 'xml', 'soraaty_widget_info.xml'), `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="180dp" android:minHeight="110dp" android:targetCellWidth="3" android:targetCellHeight="2"
    android:minResizeWidth="150dp" android:minResizeHeight="100dp" android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000" android:initialLayout="@layout/soraaty_widget"
    android:previewLayout="@layout/soraaty_widget" android:widgetCategory="home_screen"
    android:description="@string/soraaty_widget_desc" />
`);
w(path.join(RES, 'values', 'soraaty_widget.xml'), `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="soraaty_widget_desc">الباقي من سعراتك النهارده ونصيحة الوجبة الجاية</string>
</resources>
`);

// 4) المانيفست
const mf = path.join(MAIN, 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes("SORAATY-WIDGET")) {
  if (!m.includes('</application>')) throw new Error('[widget] </application> مش موجود');
  m = m.replace('</application>', `    <!-- SORAATY-WIDGET -->
        <receiver android:name=".SoraatyWidget" android:exported="false" android:label="سعراتي">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/soraaty_widget_info" />
        </receiver>
    </application>`);
  fs.writeFileSync(mf, m);
}

// 5) تسجيل الإضافة في MainActivity (لازم قبل super.onCreate)
const ma = path.join(JD, 'MainActivity.java');
if (!fs.existsSync(ma)) throw new Error('[widget] MainActivity.java مش موجود في ' + JD);
let a = fs.readFileSync(ma, 'utf8');
if (!a.includes('WidgetBridge')) {
  if (/extends BridgeActivity\s*\{\s*\}/.test(a)) {
    a = a.replace(/extends BridgeActivity\s*\{\s*\}/, `extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(WidgetBridge.class);
        super.onCreate(savedInstanceState);
    }
}`);
  } else if (/super\.onCreate\(/.test(a)) {
    a = a.replace(/super\.onCreate\(/, 'registerPlugin(WidgetBridge.class);\n        super.onCreate(');
  } else throw new Error('[widget] شكل MainActivity مش متوقع:\n' + a);
  fs.writeFileSync(ma, a);
}
console.log('[widget] جاهز: ويدجت الشاشة الرئيسية + WidgetBridge');
