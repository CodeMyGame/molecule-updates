---
module: दिन शुरू/बंद, शिफ्ट और स्टाफ
route: /staff
---

## दिन शुरू (Open Day) या बंद (Close Day) और कैश मिलान कैसे करें
id: day-session-open-close

1. **ज़रूरी नियम:** **Billing** में कोई भी नया ऑर्डर बनाने से पहले **Day Session Open** होना ज़रूरी है।
2. **तुरंत बटन (बिना कैश डाले):** साइडबार के नीचे **Open Day** या **Close Day** बटन से तुरंत `0` कैश के साथ दिन शुरू/बंद कर सकते हैं (इसमें Day-End Summary विंडो नहीं खुलती)।
3. **पूरा कैश गल्ला मिलान (सुझाया गया):**
   - **Settings → System → Day Session** खोलें।
   - **दिन शुरू करने के लिए:** **Opening Cash Amount** और नोट डालकर **Open Register** दबाएं।
   - **दिन बंद करने के लिए:** गल्ले का **Closing Cash Amount** डालें (**Expected**, **Actual**, और **Difference** दिखेगा), फिर **Close Register** दबाएं — इसके बाद पूरी **Day-End Summary** (कुल बिक्री, ऑर्डर, Cash/Card/UPI हिसाब, कॉइन छूट, कैश मिलान, टॉप 5 आइटम, टैक्स और डिस्काउंट) खुल जाएगी।

## Login, डिफ़ॉल्ट Admin PIN (1234), Shift समाप्त करना और Logout
id: auth-login-shift-logout

1. **डिफ़ॉल्ट PIN और लॉगिन (`/login`):** नए इंस्टॉल पर डिफ़ॉल्ट **Admin PIN `1234`** होता है (लॉगिन के बाद **Staff** से बदल लें)। कीपैड या कीबोर्ड से 4–6 अंकों का **PIN** डालें और **Sign In** (`Enter`) दबाएं। **5 बार गलत PIN** डालने पर **30 सेकंड का लॉकआउट** लग जाता है (मैनेजर PIN जांच पर भी लागू)।
2. **लॉकआउट सुरक्षा (Auto-Heal):** अगर कभी गलती से सभी स्टाफ बंद या डिलीट हो जाएं, तो ऐप रीस्टार्ट होने पर अपने आप `1234` PIN वाला Admin अकाउंट वापस चालू हो जाता है।
3. **शिफ्ट खत्म और लॉगआउट:** साइडबार में सबसे नीचे **Logout** आइकन दबाएं, आज की **Shift Summary** (**Orders handled** और **Revenue**) देखकर **Logout** कन्फ़र्म करें।

## स्टाफ जोड़ना, Attendance (हाज़िरी) और Role Permissions सेट करना
id: staff-rbac-attendance

1. बाईं तरफ से **Staff** खोलें।
2. **स्टाफ जोड़ें / एडिट / हटाएं:** **Staff List** पर **Add Staff** दबाएं और **Name (`*`)**, **Phone**, **Email**, 4–6 अंकों का **PIN (`*`)**, **Hourly Rate**, व **Role** भरें। एडिट (`✏️`) में **New PIN** खाली छोड़ने पर पुराना PIN बना रहता है। *(सिस्टम लॉक न हो, इसलिए आखिरी सक्रिय Admin के लिए **Delete** बटन छिपा रहता है।)*
3. **Attendance:** **Attendance** टैब में तारीख चुनें (ऊपर दाईं तरफ **Present** व पूरे हो चुके शिफ्ट के **Total Hours** दिखते हैं; चालू शिफ्ट **Active** दिखता है) और **Manual Clock In/Out** से **Clock In / Clock Out** करें *(सिर्फ **Active** स्टाफ ही यहाँ दिखते हैं)*।
4. **Roles & Permissions:** **Roles & Permissions** टैब में Role चुनकर **7 ग्रुप्स के 21 अधिकार** (**Billing**, **Menu**, **Inventory**, **Staff**, **Reports**, **Settings**, **Customers**) सेट करें और **Save Permissions** दबाएं।
