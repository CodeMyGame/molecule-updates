---
module: रिपोर्ट्स, बैकअप और लाइसेंस
route: /reports
---

## Reports देखना, तारीख फ़िल्टर और Excel / CSV डाउनलोड करना
id: reports-analytics-orders

1. बाईं तरफ से **Reports** खोलें (या ऊपर घंटी आइकन में **View Detailed Reports** दबाएं)।
2. **Today**, **Yesterday**, **This Week**, **This Month**, या **Custom** तारीख चुनें और प्रिंट करने के लिए ऊपर **Print** दबाएं।
3. **13 रिपोर्ट टैब्स** में से किसी पर भी जाएं और **Export to Excel (CSV)** डाउनलोड करें *(Cash Flow और Kitchen Prep टैब सिर्फ देखने/प्रिंट के लिए हैं)*।

## सभी 13 Report Tabs की जानकारी (Sales, Cash Flow, GST, Prep Time, Busy Hours, Void Audit)
id: reports-all-tabs-breakdown

1. **Order History:** **Last Updated** या **Order Placed** चुनें, Status/Type से फ़िल्टर करें, 12 कॉलम में से किसी से सॉर्ट करें, लाइन पर क्लिक करके मर्ज किए टेबल्स के हिसाब से आइटम देखें, **`Load Next +100 from DB`** से और पुराने ऑर्डर लोड करें, **Complete Order** या **Delete** करें *(नेट टोटल कॉइन घटाकर दिखता है)*।
2. **Sales Summary और Payments:** **Sales Summary** में पूरे ऑर्डर की बिक्री, कुल टैक्स, कैंसल ऑर्डर व कॉइन छूट दिखती है; **Payments** में `Cash`, `Card`, `UPI`, और `Tips` का हिसाब दिखता है।
3. **Item-wise और Category-wise:** **Item-wise** में कैटेगरी फ़िल्टर व टॉप 10 चार्ट है; **Category-wise** में हर कैटेगरी की बिक्री व टैक्स दिखता है *(कस्टम आइटम इसमें शामिल नहीं होते)*।
4. **Cash Flow और GST Report:** **Cash Flow** में `Opening Cash`, `Cash Sales`, `Expected Cash` (`Opening + Cash Sales`), `Closing Cash`, और `Difference` दिखता है। **GST Report** में हर टैक्स स्लैब (50/50 CGST+SGST या क्षेत्रीय VAT) का विवरण मिलता है।
5. **Staff, Inventory और Table-wise:** **Staff** में सक्रिय स्टाफ की बिक्री, **Inventory** में सामग्री खपत खर्च, और **Table-wise** में हर डाइन-इन टेबल की बिक्री दिखती है।
6. **Kitchen Prep, Busy Hours और Cancelled Items (`void_audit`):** **Kitchen Prep** औसत KOT तैयारी समय (`ready_at - printed_at`) दिखाता है; **Busy Hours** घंटे/दिन/महीने/साल की भीड़ दिखाता है; **Cancelled Items & Orders** में कारण पिल और सर्च से कैंसल आइटम जांच सकते हैं।

## आज की लाइव बिक्री, अपडेट और कम स्टॉक (Daily Heads-Up घंटी)
id: header-daily-heads-up

1. ऊपर दाईं तरफ **Bell (घंटी)** आइकन पर क्लिक करें।
2. **Yesterday** और **Today (Live)** टैब में कुल बिक्री, ऑर्डर, औसत बिल, पेमेंट हिसाब और टॉप डिश देखें।
3. **Alerts & Actions** में सॉफ्टवेयर अपडेट और **Low Stock** अलर्ट दिखते हैं — क्लिक करके सीधे **Inventory** या अपडेट में जा सकते हैं।

## Order History से अधूरे ऑर्डर पूरे करना या पुराने ऑर्डर Delete करना
id: reports-complete-delete-orders

1. **Reports → Order History** में **Order Status** (`Completed`, `Active`, `Cancelled`, `Hold`, या `Merged`) से फ़िल्टर करें।
2. किसी भी लाइन पर क्लिक करके आइटम, ऐड-ऑन, नोट्स और कैंसलेशन/स्प्लिट/मर्ज बैनर देखें।
3. **अधूरा ऑर्डर पूरा करें:** `Active` या `Hold` ऑर्डर पर **Complete Order** दबाएं, **Cash / Card / UPI** चुनें और कन्फ़र्म करें।
4. **ऑर्डर Delete करें:** डिलीट आइकन (या कई ऑर्डर चुनकर **Delete N selected**) दबाएं और **Delete Order Password** (डिफ़ॉल्ट `zblack`) डालें।

## डेटा Backup, Restore और Owner Mobile App (Cloud Sync) कैसे चलाएं
id: settings-backup-cloud

1. **बैकअप और रिस्टोर (`Settings → System → Backup & Restore`):**
   - **Backup Store Data** से लोकल बैकअप लें, या **Auto Backup** चालू करें (हर 24 घंटे में `<userData>/backups/auto-backup-latest.db` और क्लाउड बैकअप अपने आप होता है; डेटाबेस हर 30 दिन में अपने आप `VACUUM` होकर तेज़ रहता है)।
   - **डेटाबेस व लॉग फ़ाइल पथ:** `molecule.db` और दैनिक लॉग (`logs/pos-YYYY-MM-DD.log`, 14 दिन का एरर लॉग) Windows पर `%APPDATA%\Molecule\` और macOS पर `~/Library/Application Support/Molecule/` में रहते हैं।
   - **Backup to Cloud Now** से Supabase क्लाउड बैकअप लें या **Restore from Backup** से फ़ाइल वापस डालकर रीस्टार्ट करें।
2. **Owner Mobile App (`Settings → System → Mobile App`):**
   - **Owner Email Address** और **Password** (कम से कम 6 अक्षर) डालकर **Connect Mobile App** दबाएं।
   - फोन पर `https://molecule-e2e95.web.app` खोलें या QR स्कैन करें (Safari **Add to Home Screen** या Chrome **Install App** से इंस्टॉल करें)। यह हर **15 मिनट** और हर ऑर्डर/दिन बदलाव के **15 सेकंड** बाद अपने आप सिंक होता है (ग्राहकों के पर्सनल नंबर बाहर नहीं जाते)।

## 2 साल से पुराने ऑर्डर Archive करना या पूरा डेटा Reset (Erase) करना
id: settings-archive-erase-data

1. **Settings → System → Backup & Restore** में जाएं।
2. **Archive & Delete:** `730` दिन (2 साल) से पुराने पूरे ऑर्डर पहले JSON फ़ाइल में सेव होते हैं, फिर कन्फ़र्म करने पर डेटाबेस से हटकर डेटाबेस साफ़ (`VACUUM`) हो जाता है।
3. **Erase All Data (`Reset & Restart`):** पूरा स्टोर डेटा रीसेट करने के लिए है — इससे पहले **Backup Store Data** ज़रूर लें।

## License Key Activate / Renew और Clock Rollback सुरक्षा
id: license-activate-renew

1. **स्टेटस देखें:** **Settings → System → License** में प्लान, स्टेटस और एक्सपायरी तारीख देखें।
2. **एक्टिवेट / रिन्यू:** `/activate` स्क्रीन पर 15 अक्षरों की Key (`XXXXX-XXXXX-XXXXX`) डालकर **Activate** दबाएं *(सिंगल-यूज़ वेरिफिकेशन के लिए एक बार इंटरनेट ज़रूरी है; सिस्टम की तारीख पीछे करने पर भी ऑनलाइन तारीख व फॉरवर्ड-रैचेट सुरक्षा के कारण एक्सपायरी बायपास नहीं होती)*।
3. **ऑर्डर डाउनलोड:** एक्सपायर होने पर भी `/activate` और **Settings → License** में **Download All Orders (Excel)** उपलब्ध रहता है।

## License Expiring Soon / Grace Period चेतावनी पट्टी आने पर क्या करें
id: license-expiry-banner

1. एक्सपायरी से **10 दिन पहले पीली पट्टी** (**Expiring Soon**) और एक्सपायरी के बाद **1 दिन के ग्रेस पीरियड में लाल पट्टी** ऊपर दिखती है (`X` से अस्थायी बंद कर सकते हैं)।
2. **Settings → System → License** में बचे दिन देखें और 1 दिन का ग्रेस खत्म होने से पहले वेंडर से नई Key लें (बाद में POS `/activate` पर लॉक हो जाता है)।

## सॉफ्टवेयर Update, Rollback, What's New और Quick Tour कैसे करें
id: system-update-tour-whatsnew

1. **Update व Rollback:** **Automatic Updates** चालू होने पर स्टार्टअप पर अपडेट जांच अपने आप होती है (नीचे दाईं तरफ अपडेट कार्ड व **Settings → System → System Update** में **Check for Updates / Download / Restart & Update**; डाउनलोड किया अपडेट ऐप बंद करने पर अपने आप भी इंस्टॉल हो जाता है)। पिछले 3 पुराने वर्ज़न में से किसी पर जाने के लिए **Rollback to Previous Version** चुनें *(Rollback करने पर Automatic Updates अपने आप रुक जाते हैं)*।
2. **What's New:** ऊपर हेडर में **Rocket** आइकन दबाकर नए बदलाव देखें।
3. **Quick Tour और स्क्रीन साइज़:** ऊपर हेडर में **Sparkles (`Quick Tour`)** आइकन दबाएं (नए इंस्टॉल पर पहली बार अपने आप चलता है)। न्यूनतम स्क्रीन साइज़ `1024×768` है।
