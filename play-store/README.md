# رفع سعراتي على Google Play

كل الحاجات الفنية جاهزة: التطبيق مبني على Capacitor 9 ونسخة أندرويد 37، والنصوص والصور والاستمارات في المجلد ده.
اللي فاضل خطوات محتاجة حسابك أنت. اعملها بالترتيب.

| الملف | فيه إيه |
|---|---|
| `listing-ar.md` | اسم التطبيق والوصف القصير والكامل والتصنيف |
| `graphics/` | الأيقونة، وصورة العرض، و7 صور شاشة |
| `data-safety.md` | إجابات «أمان البيانات» |
| `health-connect.md` | استمارة أذونات Health Connect (الخطوات والوزن) |
| `content-rating.md` | التقييم العمري والجمهور وباقي «App content» |

---

## 1) حط مفتاح التوقيع في GitHub (مرة واحدة)
عشان GitHub يبني ملف **AAB** موقّع (ده اللي بيترفع على Play، مش الـ APK).

1. افتح المستودع على GitHub ← **Settings ← Secrets and variables ← Actions ← New repository secret**.
2. اعمل سرّين:
   - الاسم `PLAY_KEYSTORE_B64`: والقيمة محتوى ملف `keystore-base64.txt` كله.
   - الاسم `PLAY_KEYSTORE_PASS`: والقيمة محتوى ملف `password.txt`.
3. من **Actions ← calories-apk ← Run workflow** شغّل البناء (أو استنى أي تعديل جاي).
4. في الـ Release الجديد هتلاقي ملفين: `soraaty.apk` (للتجربة) و**`soraaty-play.aab`** (لـ Google Play).

> ⚠️ **احتفظ بملف `soraaty-upload.jks` وكلمة السر في مكانين آمنين** (درايف + فلاشة مثلاً).
> لو ضاعوا، جوجل يقدر يغيّر مفتاح الرفع بس بطلب للدعم وبياخد أيام.
> متحطهمش في المستودع أبداً (المستودع عام).

بصمة المفتاح (SHA-256)، للمراجعة بس:
`F0:50:CF:FE:46:49:39:67:60:47:02:D8:E1:84:75:7E:4F:CC:39:CD:A6:15:0D:27:85:F7:AB:31:5F:F8:3E:DF`

## 2) رابط عام لسياسة الخصوصية
جوجل بيطلب رابط على النت. أسهل طريقة GitHub Pages (مجاني):
1. **Settings ← Pages**.
2. Source: **Deploy from a branch** ← Branch: `claude/nifty-wozniak-epjcf5` ← Folder: `/ (root)` ← **Save**.
3. بعد دقيقتين الرابط هيبقى:
   `https://salah4477-code.github.io/florume/calories/privacy.html`
   (وكمان التطبيق نفسه هيشتغل كموقع على `.../florume/calories/`).

## 3) حساب مطوّر Google Play
1. من `play.google.com/console` اعمل حساب **Personal**. الرسوم **25 دولار مرة واحدة**.
2. هيطلب تأكيد هويتك (بطاقة) ورقم موبايل. ده بياخد من يوم لكام يوم.

## 4) اعمل التطبيق
**Create app**:
- App name: من `listing-ar.md`
- Default language: **Arabic – ar**
- App or game: **App** — Free or paid: **Free**

## 5) املا «App content»
من `data-safety.md` و`health-connect.md` و`content-rating.md`، وحط رابط الخصوصية من خطوة 2.

## 6) صفحة المتجر
من `listing-ar.md` والصور اللي في `graphics/`.

## 7) الاختبار المغلق (إجباري للحسابات الشخصية الجديدة)
جوجل بيطلب إن الحسابات الشخصية الجديدة تعمل **اختبار مغلق مع 12 شخص على الأقل لمدة 14 يوم متواصلين** قبل ما تقدر تنشر للكل.
1. **Testing ← Closed testing ← Create track**.
2. ارفع `soraaty-play.aab`. أول مرة هيسألك عن **Play App Signing**: وافق (الافتراضي)، والمفتاح بتاعنا هيبقى «Upload key».
3. ضيف إيميلات 12 شخص (صحابك وعيلتك)، وابعتلهم رابط الاشتراك. لازم يفضلوا مسطّبينه 14 يوم.
4. بعد الـ 14 يوم: **Apply for production** وجاوب على أسئلة الاختبار.

## 8) النشر
بعد الموافقة: **Production ← Create new release** ← ارفع آخر `soraaty-play.aab` ← **Review and roll out**.
المراجعة بتاخد من كام ساعة لكام يوم (أطول شوية أول مرة وبسبب Health Connect).

---

## حاجات مهمة
- **رقم النسخة بيزيد لوحده** مع كل بناء (رقم البناء في GitHub)، فأي AAB جديد ينفع يترفع على طول.
- **نسخة Play ونسخة الـ APK متوقّعين بمفتاحين مختلفين.** يعني مش هتقدر تسطّب نسخة Play فوق الـ APK اللي عندك. قبل ما تسطّب من Play:
  اعمل نسخة احتياطية من «أنا ← صدّر نسخة احتياطية (ملف)»، امسح النسخة القديمة، سطّب من Play، واسترجع الملف.
- قبل أي AAB جديد شغّل الاختبارات: `cd calories-tests && npm install && npx playwright install chromium && npm test`.
