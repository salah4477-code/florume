// بيتشغّل بعد "npx cap sync" بعد native-android.js
// ويدجت «سعراتي» على الشاشة الرئيسية: حلقة الباقي من سعرات النهارده، أشرطة البروتين والكارب والدهون والمية، ونصيحة الوجبة الجاية.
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

// 2) الويدجت نفسه: حلقة مرسومة (Canvas) فيها الباقي، وأشرطة الماكروز والمية، والنصيحة.
//    عريض (4×2): الحلقة + الأشرطة + النصيحة. صغير (2×2): الحلقة بس.
w(path.join(JD, 'SoraatyWidget.java'), `package ${PKG};

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.SweepGradient;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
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

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    private static String n(int v) { return String.format(Locale.US, "%,d", v); }
    private static int pct(int a, int b) { return b > 0 ? Math.max(0, Math.min(100, a * 100 / b)) : 0; }

    // حلقة التقدّم: مسار غامق، وقوس بتدرّج التطبيق (أو أحمر لو عدّى الهدف)
    static Bitmap ring(Context c, float frac, boolean over, int dp) {
        float d = c.getResources().getDisplayMetrics().density;
        int s = Math.max(1, (int) (dp * d));
        Bitmap b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        float sw = 10 * d, in = sw / 2 + d;
        RectF r = new RectF(in, in, s - in, s - in);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(sw);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(0xFF22343B);
        cv.drawArc(r, 0, 360, false, p);
        if (frac > 0.005f) {
            if (over) p.setColor(0xFFF07878);
            else {
                SweepGradient g = new SweepGradient(s / 2f, s / 2f, new int[]{0xFF2BB3B0, 0xFF35C99A, 0xFF8FE3C6, 0xFF2BB3B0}, new float[]{0f, 0.55f, 0.97f, 1f});
                Matrix mx = new Matrix();
                mx.setRotate(-90, s / 2f, s / 2f);
                g.setLocalMatrix(mx);
                p.setShader(g);
            }
            cv.drawArc(r, -90, 360 * Math.min(1f, frac), false, p);
        }
        return b;
    }

    static void draw(Context c, AppWidgetManager m, int id) {
        Bundle op = m.getAppWidgetOptions(id);
        int wd = op == null ? 0 : op.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
        boolean small = wd > 0 && wd < 200;
        RemoteViews v = new RemoteViews(c.getPackageName(), small ? R.layout.soraaty_widget_small : R.layout.soraaty_widget);
        String s = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("data", "");
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        int ringDp = small ? 112 : (wd > 0 && wd < 300 ? 86 : 104);
        v.setTextViewTextSize(R.id.w_big, TypedValue.COMPLEX_UNIT_SP, ringDp >= 104 ? 26 : 21);
        try {
            JSONObject o = new JSONObject(s);
            if (!today.equals(o.optString("d"))) throw new Exception("old");
            int left = o.optInt("left"), t = o.optInt("T"), eat = o.optInt("in");
            boolean over = left < 0;
            v.setImageViewBitmap(R.id.w_ring, ring(c, t > 0 ? (float) eat / t : 0, over, ringDp));
            v.setTextViewText(R.id.w_big, n(Math.abs(left)));
            v.setTextViewText(R.id.w_lbl, over ? "زيادة" : "فاضل");
            v.setTextViewText(R.id.w_of, "من " + n(t));
            v.setTextColor(R.id.w_big, over ? 0xFFF07878 : 0xFFFFFFFF);
            if (!small) {
                v.setTextViewText(R.id.w_day, o.optString("dn"));
                int p = o.optInt("p"), pg = o.optInt("P"), cb = o.optInt("c"), cg = o.optInt("C"), f = o.optInt("f"), fg = o.optInt("F"), wa = o.optInt("water"), wg = o.optInt("wg");
                v.setTextViewText(R.id.w_pv, p + " / " + pg);
                v.setProgressBar(R.id.w_pb, 100, pct(p, pg), false);
                v.setTextViewText(R.id.w_cv, cb + " / " + cg);
                v.setProgressBar(R.id.w_cb, 100, pct(cb, cg), false);
                v.setTextViewText(R.id.w_fv, f + " / " + fg);
                v.setProgressBar(R.id.w_fb, 100, pct(f, fg), false);
                v.setTextViewText(R.id.w_wv, wa + " / " + wg);
                v.setProgressBar(R.id.w_wb, 100, pct(wa, wg), false);
                String tip = o.optString("tip");
                v.setTextViewText(R.id.w_tip, tip);
                v.setViewVisibility(R.id.w_tipbox, tip.isEmpty() ? View.GONE : View.VISIBLE);
            }
        } catch (Exception e) {
            v.setImageViewBitmap(R.id.w_ring, ring(c, 0, false, ringDp));
            v.setTextViewText(R.id.w_big, "—");
            v.setTextViewText(R.id.w_lbl, "افتح سعراتي");
            v.setTextViewText(R.id.w_of, "");
            v.setTextColor(R.id.w_big, 0xFFFFFFFF);
            if (!small) {
                v.setTextViewText(R.id.w_day, "يوم جديد");
                for (int b : new int[]{R.id.w_pb, R.id.w_cb, R.id.w_fb, R.id.w_wb}) v.setProgressBar(b, 100, 0, false);
                for (int b : new int[]{R.id.w_pv, R.id.w_cv, R.id.w_fv, R.id.w_wv}) v.setTextViewText(b, "—");
                v.setViewVisibility(R.id.w_tipbox, View.GONE);
            }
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

// 3) الشكل: خلفية بتدرّج غامق ولمعة خفيفة بلون التطبيق، وأشرطة رفيعة بألوان الماكروز
const RES = path.join(MAIN, 'res');
w(path.join(RES, 'drawable', 'soraaty_widget_bg.xml'), `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <gradient android:angle="315" android:startColor="#0D171C" android:endColor="#18292F" />
            <corners android:radius="26dp" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <gradient android:type="radial" android:centerX="0.92" android:centerY="0.05" android:gradientRadius="70%p"
                android:startColor="#3335C99A" android:endColor="#0035C99A" />
            <corners android:radius="26dp" />
        </shape>
    </item>
    <item>
        <shape android:shape="rectangle">
            <stroke android:width="1dp" android:color="#2A3D44" />
            <corners android:radius="26dp" />
        </shape>
    </item>
</layer-list>
`);
w(path.join(RES, 'drawable', 'soraaty_widget_tip.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1A35C99A" />
    <stroke android:width="1dp" android:color="#3335C99A" />
    <corners android:radius="14dp" />
</shape>
`);
for (const [k, col] of [['p', '#6DABF5'], ['c', '#F2B66D'], ['f', '#B69AF5'], ['w', '#5FC8E8']])
  w(path.join(RES, 'drawable', `soraaty_bar_${k}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@android:id/background">
        <shape><corners android:radius="3dp" /><solid android:color="#22343B" /></shape>
    </item>
    <item android:id="@android:id/progress">
        <clip><shape><corners android:radius="3dp" /><solid android:color="${col}" /></shape></clip>
    </item>
</layer-list>
`);
const bar = (k, label, col) => `
        <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="4dp" android:gravity="center_vertical">
            <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="${label}" android:textColor="${col}" android:textSize="10.5sp" android:fontFamily="sans-serif-medium" />
            <TextView android:id="@+id/w_${k}v" android:layout_width="0dp" android:layout_weight="1" android:layout_height="wrap_content" android:gravity="end" android:textColor="#C9D6DA" android:textSize="10.5sp" android:textDirection="ltr" android:maxLines="1" android:text="—" />
        </LinearLayout>
        <ProgressBar android:id="@+id/w_${k}b" style="@android:style/Widget.ProgressBar.Horizontal" android:layout_width="match_parent" android:layout_height="4dp" android:layout_marginTop="2dp" android:max="100" android:progress="0" android:progressDrawable="@drawable/soraaty_bar_${k[0]}" />`;
const ringBox = (dp, big) => `
    <FrameLayout android:layout_width="wrap_content" android:layout_height="wrap_content" android:minWidth="${dp}dp" android:minHeight="${dp}dp">
        <ImageView android:id="@+id/w_ring" android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_gravity="center" android:contentDescription="التقدّم" />
        <LinearLayout android:layout_width="match_parent" android:layout_height="match_parent" android:layout_gravity="center" android:orientation="vertical" android:gravity="center">
            <TextView android:id="@+id/w_big" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="—" android:textColor="#FFFFFF" android:textSize="${big}sp" android:fontFamily="sans-serif-condensed" android:textStyle="bold" android:includeFontPadding="false" />
            <TextView android:id="@+id/w_lbl" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="فاضل" android:textColor="#C9D6DA" android:textSize="10sp" android:maxLines="1" />
            <TextView android:id="@+id/w_of" android:layout_width="wrap_content" android:layout_height="wrap_content" android:textColor="#7F9399" android:textSize="9sp" android:maxLines="1" android:textDirection="rtl" />
        </LinearLayout>
    </FrameLayout>`;
w(path.join(RES, 'layout', 'soraaty_widget.xml'), `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent"
    android:orientation="vertical" android:gravity="center_vertical" android:paddingStart="14dp" android:paddingEnd="14dp" android:paddingTop="10dp" android:paddingBottom="10dp"
    android:layoutDirection="rtl" android:background="@drawable/soraaty_widget_bg">
    <LinearLayout android:layout_width="match_parent" android:layout_height="0dp" android:layout_weight="1" android:orientation="horizontal" android:gravity="center_vertical">${ringBox(86, 26)}
        <LinearLayout android:layout_width="0dp" android:layout_weight="1" android:layout_height="wrap_content" android:orientation="vertical" android:layout_marginStart="12dp">
            <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:gravity="center_vertical">
                <ImageView android:layout_width="14dp" android:layout_height="14dp" android:src="@mipmap/ic_launcher_round" android:contentDescription="سعراتي" />
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_marginStart="5dp" android:text="سعراتي" android:textColor="#35C99A" android:textSize="12.5sp" android:fontFamily="sans-serif-medium" android:textStyle="bold" />
                <TextView android:id="@+id/w_day" android:layout_width="0dp" android:layout_weight="1" android:layout_height="wrap_content" android:gravity="end" android:textColor="#8DA0A6" android:textSize="10sp" android:maxLines="1" android:ellipsize="end" />
            </LinearLayout>${bar('p', 'بروتين', '#6DABF5')}${bar('c', 'كارب', '#F2B66D')}${bar('f', 'دهون', '#B69AF5')}${bar('w', 'مية', '#5FC8E8')}
        </LinearLayout>
    </LinearLayout>
    <LinearLayout android:id="@+id/w_tipbox" android:layout_width="match_parent" android:layout_height="wrap_content" android:layout_marginTop="7dp"
        android:background="@drawable/soraaty_widget_tip" android:paddingStart="10dp" android:paddingEnd="10dp" android:paddingTop="5dp" android:paddingBottom="5dp" android:orientation="horizontal" android:gravity="center_vertical">
        <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="✦" android:textColor="#35C99A" android:textSize="11sp" />
        <TextView android:id="@+id/w_tip" android:layout_width="0dp" android:layout_weight="1" android:layout_height="wrap_content" android:layout_marginStart="6dp" android:textColor="#BDEBDC" android:textSize="11sp" android:maxLines="1" android:ellipsize="end" />
    </LinearLayout>
</LinearLayout>
`);
w(path.join(RES, 'layout', 'soraaty_widget_small.xml'), `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent"
    android:orientation="vertical" android:gravity="center" android:padding="10dp"
    android:layoutDirection="rtl" android:background="@drawable/soraaty_widget_bg">${ringBox(116, 28)}
    <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_marginTop="4dp" android:text="سعراتي" android:textColor="#35C99A" android:textSize="12sp" android:fontFamily="sans-serif-medium" android:textStyle="bold" />
</LinearLayout>
`);
w(path.join(RES, 'xml', 'soraaty_widget_info.xml'), `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="140dp" android:minHeight="140dp" android:targetCellWidth="4" android:targetCellHeight="2"
    android:minResizeWidth="110dp" android:minResizeHeight="110dp" android:resizeMode="horizontal|vertical"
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
