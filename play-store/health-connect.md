# استمارة Health Connect (Health apps declaration)

جوجل بيراجع أي تطبيق بيطلب أذونات Health Connect. في Play Console ← **Policy ← App content ← Health apps** (أو **Health Connect permissions**)، اختار الأذونات واكتب السبب.

## الأذونات اللي التطبيق بيطلبها
| الإذن | النوع |
|---|---|
| `android.permission.health.READ_STEPS` | قراءة بس |
| `android.permission.health.READ_WEIGHT` | قراءة بس |
| `android.permission.health.READ_SLEEP` | قراءة بس (من v13) |
| `android.permission.health.READ_HEART_RATE` | قراءة بس (من v13.1) |
| `android.permission.health.READ_RESTING_HEART_RATE` | قراءة بس (من v13.1) |
| `android.permission.health.READ_ACTIVE_CALORIES_BURNED` | قراءة بس (من v13.1) |
| `android.permission.health.READ_OXYGEN_SATURATION` | قراءة بس (من v13.1) |
| `android.permission.health.READ_BODY_FAT` | قراءة بس (من v13.1) |
| `android.permission.health.READ_EXERCISE` | قراءة بس (من v13.1) |

مفيش أي إذن كتابة، ومفيش أذونات تانية (اتشالت كلها من المانيفست واتأكدت منها في الـ APK).

## نوع التطبيق
**Fitness / Weight management** (متابعة السعرات والوزن).

## سبب استخدام كل إذن (انسخه)
**READ_STEPS**
```
سعراتي بيحسب السعرات اللي المستخدم حرقها في اليوم عشان يحدد هدفه اليومي من الأكل. لما المستخدم يدوس «هات خطوات اليوم من Health Connect» التطبيق بيقرا مجموع خطوات اليوم المفتوح بس، ويحوّلها لسعرات محروقة في نشاط «خطوات اليوم كله». القراءة بتحصل بطلب المستخدم بس، والرقم بيتحفظ على الموبايل ومبيتبعتش لأي حد.
Soraaty calculates the calories a user burns each day to set their daily food target. When the user taps "Get today's steps from Health Connect", the app reads the total step count for the selected day only and converts it into burned calories. Reading happens only on user request; the value stays on the device and is never transmitted.
```

**READ_WEIGHT**
```
التطبيق بيتابع وزن المستخدم كل 14 يوم عشان يحسب ميعاد وصوله لهدفه ويعدّل حرقه اليومي. لما المستخدم يدوس «هات وزنك من Health Connect» التطبيق بيقرا آخر وزن متسجل (من ميزان ذكي مثلاً) في آخر 30 يوم، ويحطه في خانة الوزن والمستخدم هو اللي بيحفظه. الوزن بيفضل على الموبايل ومبيتبعتش لأي حد.
The app tracks the user's weight to estimate when they will reach their goal and to update their daily energy needs. When the user taps "Get my weight from Health Connect", the app reads the most recent weight recorded in the last 30 days (e.g. from a smart scale) and fills it into the weight field; the user confirms saving it. The value stays on the device and is never transmitted.
```

**READ_SLEEP**
```
النوم بيأثر على الجوع والحرق والأداء في التمرين. لما المستخدم يدوس «هات نومي من Health Connect» التطبيق بيقرا جلسات النوم لليلة اللي قبل اليوم المفتوح بس (المدة ومراحل النوم لو موجودة) ويسجّلها في كارت «النوم والراحة» عشان يوري للمستخدم متوسط نومه وينبّهه لو أقل من 7 ساعات. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
Sleep affects hunger, energy expenditure and training performance. When the user taps "Get my sleep from Health Connect", the app reads only the sleep sessions of the night before the selected day (duration and sleep stages if available) and records them in the "Sleep & recovery" card to show the user's average sleep and warn when it is under 7 hours. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_HEART_RATE**
```
لما المستخدم يدوس «زامن مع الساعة» التطبيق بيقرا متوسط وأقل وأعلى نبض لليوم المفتوح بس ويعرضه في كارت «الساعة والصحة» عشان المستخدم يتابع مجهوده وتعافيه. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
When the user taps "Sync with watch", the app reads the average, minimum and maximum heart rate for the selected day only and shows it in the "Watch & health" card so the user can follow their effort and recovery. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_RESTING_HEART_RATE**
```
نبض الراحة مؤشر للياقة والإرهاق. بيتقرا لليوم المفتوح لما المستخدم يدوس «زامن مع الساعة» بس، والتطبيق بيقارنه بمتوسط آخر 14 يوم وينبّه لو أعلى من المعتاد عشان المستخدم يخفف التمرين. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
Resting heart rate indicates fitness and fatigue. It is read for the selected day only when the user taps "Sync with watch"; the app compares it with the user's 14-day average and suggests a lighter workout when it is elevated. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_ACTIVE_CALORIES_BURNED**
```
بيتقرا مجموع السعرات النشطة اللي الساعة حسبتها لليوم المفتوح ويتعرض جنب حرق النشاط اللي التطبيق حاسبه للمقارنة بس، ومبيدخلش في حساب الهدف عشان الحرق ميتحسبش مرتين. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
The total active calories recorded by the user's watch for the selected day is shown next to the app's own activity estimate for comparison only; it is not added to the food target, to avoid double counting. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_OXYGEN_SATURATION**
```
بيتقرا متوسط وأقل قراية أكسجين لليوم المفتوح لما المستخدم يدوس «زامن مع الساعة» ويتعرض في كارت «الساعة والصحة»، مع تنبيه ينصح بمراجعة دكتور لو نزل تحت 90%. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
The average and lowest blood oxygen readings for the selected day are read when the user taps "Sync with watch" and shown in the "Watch & health" card, with a note to consult a doctor if it falls below 90%. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_BODY_FAT**
```
لو المستخدم عنده ميزان ذكي، آخر نسبة دهون في آخر 30 يوم بتتقرا لما يدوس «زامن مع الساعة» وتتسجل في «قياسات جسمك» عشان يتابع الكتلة الصافية وهل بيخس دهون ولا عضل. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
If the user has a smart scale, the latest body fat percentage from the last 30 days is read when they tap "Sync with watch" and saved in "Body measurements" to track lean mass and whether weight loss comes from fat or muscle. Reading happens only on user request; the data stays on the device and is never transmitted.
```

**READ_EXERCISE**
```
التمارين اللي الساعة سجّلتها لليوم المفتوح (النوع والمدة) بتتقرا لما المستخدم يدوس «زامن مع الساعة» وتتسجل في نشاط اليوم عشان حرقها يتحسب في هدف الأكل، من غير تكرار للتمارين المتسجلة جوه التطبيق. القراءة بطلب المستخدم بس، والبيانات بتفضل على الموبايل ومبتتبعتش لأي حد.
Workouts recorded by the user's watch for the selected day (type and duration) are read when the user taps "Sync with watch" and added to the day's activity so their calories count toward the food target, without duplicating workouts already logged in the app. Reading happens only on user request; the data stays on the device and is never transmitted.
```

## سياسة الخصوصية
- جوه التطبيق: «أنا ← الإعدادات ← سياسة الخصوصية»، وكمان شاشة Health Connect بتفتحها لما المستخدم يدوس «سياسة الخصوصية».
- رابط عام (مطلوب في الاستمارة): شوف خطوة GitHub Pages في `README.md`.

## فيديو (ممكن يطلبوه)
جوجل أحياناً بيطلب فيديو قصير بيوضح استخدام الإذن. صوّر شاشة الموبايل وانت بتدوس «هات خطوات اليوم» وبعدين «هات وزنك»، وارفعه على YouTube كـ Unlisted.
