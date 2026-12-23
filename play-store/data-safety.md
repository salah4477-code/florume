# إجابات «أمان البيانات» (Data safety)

في Play Console ← **Policy ← App content ← Data safety**. الإجابات دي مطابقة للي التطبيق بيعمله فعلاً.

## Data collection and security
| السؤال | الإجابة |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | (مش هيظهر لو اخترت No) |
| Do you provide a way for users to request that their data is deleted? | (مش هيظهر لو اخترت No) |

### ليه «No»؟
تعريف جوجل لـ «جمع البيانات» هو إن البيانات **تتبعت من الجهاز** للمطوّر أو لطرف تالت.
- كل بيانات سعراتي (الأكل، الوزن، النشاط، الخطوات والوزن والنوم والنبض والأكسجين والتمارين من Health Connect، قياسات الجسم، صور التقدّم، تمارين الحديد) **بتفضل على الموبايل** ومبتتبعتش لأي سيرفر.
- مفيش حساب ولا إعلانات ولا أدوات تحليلات (Analytics).
- **الباركود:** لما المستخدم يمسح منتج مش محفوظ، رقم الباركود بس بيتبعت لـ Open Food Facts عشان يجيب بيانات المنتج. رقم الباركود مش بيانات شخصية ومش مربوط بالمستخدم. لو عايز تبقى أحرص، تقدر تختار:
  - Yes ← App activity ← **Other actions** ← Collected، Not shared، **Processed ephemerally**، Optional، الغرض: **App functionality**.
- **النسخة الاحتياطية والتصدير:** المستخدم هو اللي بيختار يحفظ الملف أو يبعته، والتطبيق مبيبعتش حاجة لوحده.

## تصوير الأكل (Gemini) ⚠️ ده بيغيّر الإجابة
من نسخة v12، المستخدم يقدر يصوّر أكله والصورة **بتتبعت لـ Google Gemini** (بمفتاح المستخدم نفسه). عشان كده الإجابة الصح:
| السؤال | الإجابة |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** (HTTPS) |
| Do you provide a way for users to request that their data is deleted? | **No** (التطبيق مبيحفظش الصور، والمستخدم بيمسح كل حاجة من «أنا ← امسح كل حاجة») |

وبعدين في قايمة أنواع البيانات اختار:
- **Photos and videos ← Photos**:
  - Collected: **Yes** — Shared: **Yes** (مع Google Gemini عشان تحليل الصورة)
  - **Processed ephemerally**: Yes (متتحفظش)
  - Required or optional: **Optional** (المستخدم بيختار يصوّر)
  - Purpose: **App functionality**

لو مش عايز تجاوب كده، شيل ميزة التصوير من نسخة Play قبل الرفع، وساعتها الإجابة ترجع «No» زي ما فوق.

## المساعد الذكي (Gemini) ⚠️ من v13
لما المستخدم يسأل المساعد، ملخص أرقامه لآخر 28 يوم **بيتبعت لـ Google Gemini** بمفتاحه. ونفس الكلام لزرار «اعملي خطة باقي اليوم» (من v14): أصناف أكل النهارده وامبارح والباقي من الهدف. الإجابات اللي تحت بتغطّيهم الاتنين. ضيف في قايمة أنواع البيانات:
- **Health and fitness ← Health info** و**Fitness info**:
  - Collected: **Yes** — Shared: **Yes** (مع Google Gemini عشان التحليل)
  - **Processed ephemerally**: Yes
  - Required or optional: **Optional**
  - Purpose: **App functionality**
- **Personal info ← Other info** (السن والطول والنوع): نفس الإجابات.

## Health Connect
التطبيق بيقرا **الخطوات والوزن والنوم والنبض ونبض الراحة والسعرات النشطة والأكسجين ونسبة الدهون والتمارين** بس، ولما المستخدم يدوس الزرار بس، ومبيكتبش حاجة. دي «بيانات صحية» بس **مبتخرجش من الموبايل**، فمش «Collected» بتعريف جوجل. هتجاوب على أسئلتها في استمارة Health Connect (شوف `health-connect.md`).
