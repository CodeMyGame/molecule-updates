---
module: प्रिंटर और सेटिंग्स
route: /settings?section=printer
---

## Bill और KOT थर्मल प्रिंटर और Multi-Station प्रिंटिंग कैसे सेट करें
id: settings-printer-setup

1. **Settings → Devices & Network → Printer Setup** खोलें (नया प्रिंटर न दिखे तो **Refresh / Scan** दबाएं)।
2. **Devices & Routing** टैब में:
   - **Bill Printer** (`Online`, `Offline`, या `System Dialog` बैज दिखता है) चुनें और **Test Print** करें। **Auto Print Bill on Payment** और **Center Bill on Print** (चौड़े रोल पर बिल बीच में रखने के लिए) सेट करें।
   - **KOT Printer** चुनें और **Test Print** करें।
   - *(वैकल्पिक)* **Multi-Station KOT Printing** चालू करके **Main Kitchen**, **Tandoor / Grill**, **Bar & Beverages**, और **Dessert & Bakery** के लिए अलग प्रिंटर चुनें (बिना चुने स्टेशन डिफ़ॉल्ट KOT प्रिंटर पर जाते हैं)।
3. **Paper & Typography** में **Paper Width** (`58 mm` से `112 mm`), **Print Mode** (`Raster ESC/POS` या `HTML Spooler`), फ़ॉन्ट साइज़, और **KOT Order Sequence Counter** (**Daily** हर सुबह `#1` से शुरू होता है; **Total** लगातार चलता है) सेट करें।

## प्रिंटर ऑफलाइन, Cash Drawer, पेपर कट या Receipt Fields लॉक होने पर समाधान
id: printer-troubleshooting-fallback

1. **प्रिंटर ऑफलाइन या चयनित नहीं:** प्रिंटर ऑफलाइन होने या `— None (use system dialog) —` चुनने पर बिल प्रिंटिंग पहले KOT प्रिंटर जांचती है और फिर **OS System Print Dialog** खोल देती है (जहाँ से PDF भी सेव कर सकते हैं)। **KOT प्रिंट** सिर्फ स्टेशन/KOT प्रिंटर जांचकर OS डायलॉग पर जाता है।
2. **KOT फिर भी किचन में जाएगा:** अगर KOT प्रिंटर ऑफलाइन हो, तब भी **Print KOT** दबाने पर टिकट **Kitchen Display (`/kitchen`)** पर पहुँच जाता है।
3. **Cash Drawer और Paper Auto-Cut:** प्रिंटिंग OS प्रिंटर ड्राइवर (`@page { margin: 0 }`) के ज़रिए होती है — इसलिए **Auto-cut**, **Cash Drawer Kick**, और मार्जिन की सेटिंग्स अपने **Windows/macOS Printer Preferences** में चालू करें।
4. **Receipt Fields टैब लॉक (`HTML (Locked)`):** रसीद फ़ील्ड बदलने और लोगो प्रिंट करने के लिए **Raster ESC/POS** मोड ज़रूरी है — **Switch to Raster Engine** दबाकर बदलें *(बड़ा फ़ॉन्ट चुनने पर लाइन चौड़ाई के अनुसार शब्द अपने आप नीचे मुड़ जाते हैं)*।

## रसीद (Receipt) का डिज़ाइन और Dynamic UPI QR कोड कैसे सेट करें
id: settings-receipt-upi-qr

1. **Settings → Devices & Network → Printer Setup** खोलें।
2. **Receipt & UPI QR टैब:** **Bill Item Style** और **KOT Item Style** (`Item Name ... Qty`, `Qty x Item Name`, `Qty  Item Name`, `S.No. Item ... Qty`) चुनें। **Dynamic UPI Payment QR** चालू करके **Merchant UPI ID / VPA** *(खाली होने पर `<restaurant-phone>@upi` चलता है)*, **Payee Business Name**, व **QR Pattern** चुनें।
3. **Receipt Fields टैब (Raster ESC/POS ज़रूरी):** **Bill** (20 फ़ील्ड) या **KOT** (7 फ़ील्ड) चुनें, लाइनों को खींचकर क्रम बदलें, आंख आइकन से छिपाएं/दिखाएं, नाम बदलें, या **Reset** दबाएं *(Logo हमेशा ऊपर रहता है और Name/Items/Grand Total छिपाए नहीं जा सकते)*। दाईं तरफ **Live Thermal Simulator** में प्रीव्यू देखें।

## रेस्टोरेंट प्रोफ़ाइल, देश, भाषा, करेंसी और Theme (Dark Mode / Win7 स्पीड)
id: settings-profile-region-theme

1. **Restaurant Profile (`Settings → General → Restaurant Profile`):** नाम, पता, फोन, Tax ID (`GSTIN`), Food License (`FSSAI`), और **Upload Logo** (PNG/JPG/SVG ≤ 5 MB) या **Delete** करके **Save Profile** दबाएं *(बिना सेव किए बदलने पर चेतावनी आएगी)*।
2. **Appearance (`Settings → General → Appearance`):** **Light**, **Dark**, या **Pitch Black (OLED)** चुनें (ऊपर हेडर आइकन से भी बदल सकते हैं)। Windows 7 PC पर तेज़ स्पीड के लिए **Animations & Transitions** को **Reduced / Instant** पर सेट करें।
3. **Region & Language (`Settings → General → Region & language`):** **8 देशों** (India `₹`, Bangladesh `৳`, Spain/France `€`, Gulf `﷼`, China/Japan `¥`, US `$`) और भाषाओं (हिंदी सहित 9 भारतीय भाषाएं) में से चुनें — इससे करेंसी चिह्न व टैक्स प्रीसेट बदलते हैं (सेव किए गए दाम नहीं बदलते)।

## Bill Prefix, Cancellation पासवर्ड और Delete पासवर्ड (डिफ़ॉल्ट: zblack)
id: settings-billing-security

1. **Settings → Sales & Billing → Billing Settings** में जाएं।
2. **Bill Number Prefix** (`ORD-`), **KOT Number Prefix** (`KOT-`), **Default Order Type**, **Enable Tips**, **Round Off**, **Show Prices on Menu**, **Show Active Orders in Header**, और **Cash Tender Calculator** सेट करें।
3. **पासवर्ड सुरक्षा (डिफ़ॉल्ट `zblack`):** कस्टम पासवर्ड न सेट होने पर डिफ़ॉल्ट मास्टर पासवर्ड **`zblack`** होता है। **Cancellation Password Check** चालू/बंद करें या **Change Password** (कम से कम 4 अक्षर) से **Delete Order Password** बदलें — यही पासवर्ड ऑर्डर कैंसल और Reports से ऑर्डर डिलीट दोनों के लिए काम आता है।

## Refer & Earn (दूसरे रेस्टोरेंट को जोड़कर 3 महीने मुफ़्त पाएं)
id: settings-refer-and-earn

1. **Settings → General → Refer & Earn** में जाएं।
2. **Copy Message** या **Share via WhatsApp** से किसी दूसरे रेस्टोरेंट, कैफ़े, बेकरी या क्लाउड किचन मालिक को संदेश भेजें।
3. जब वे सब्सक्रिप्शन लेते समय आपके रेस्टोरेंट का नाम बताएंगे, तो आपके लाइसेंस में **3 महीने मुफ़्त** जोड़ दिए जाएंगे (कोई सीमा नहीं)।
