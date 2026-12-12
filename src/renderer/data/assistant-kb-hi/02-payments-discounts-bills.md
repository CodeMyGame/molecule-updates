---
module: पेमेंट, डिस्काउंट और बिल
route: /billing
---

## बिल पेमेंट (Cash, Card, UPI, या Split Payment) कैसे करें
id: payments-settle-bill

1. **Billing** में **Pay** (`Ctrl+P` या `Ctrl+Enter`) दबाएं, या किसी पार्सल कार्ड / टेबल पॉपअप पर **Pay** दबाएं।
2. *(वैकल्पिक)* अगर टिप चालू है तो **Staff Tip** (`None`, `20`, `50`, `100`, या `Custom`) चुनें।
3. *(वैकल्पिक)* **10 अंकों का Customer Phone** डालें (3+ अंक पर सुझाव दिखते हैं; 1–9 अंक डालने पर पेमेंट ब्लॉक रहेगा जब तक पूरे 10 अंक न हों)। ग्राहक के **Loyalty Coins** होने पर **Redeem as Discount** (**1 कॉइन = ₹1**, अधिकतम बिल राशि तक) इस्तेमाल करें।
4. **Payment Mode** चुनें:
   - **Cash:** पूरा कैश लें, या **Cash Calculator** खोलकर नोट बटन, `+50/+100/+500`, **Reset to Exact**, या **Hide** उपयोग करें और **Change to Return** देखें (कम राशि डालने पर **Short by** दिखेगा और पेमेंट बंद रहेगा)।
   - **Card:** चाहें तो **Card Last 4 Digits** डालकर **Charge Card** दबाएं।
   - **UPI / QR:** चाहें तो **UPI Reference / UTR Number** डालकर **Verify & Settle** दबाएं।
   - **Split:** **Cash**, **Card** (`Last 4`), और **UPI** (`UTR ref`) में **`+ Fill`** से राशि बांटें जब तक **`Fully Allocated ✓`** न दिखे।
5. तुरंत रसीद प्रिंट करने के लिए **Print bill after payment** टिक रखें (बिल प्रीव्यू बंद करते ही कार्ट साफ़ होता है)।

## ऑर्डर पर Discount कैसे दें या हटाएं
id: payments-discount

1. **Billing** कार्ट में नीचे **Discount** लाइन पर क्लिक करें (या `Ctrl+D` दबाएं)।
2. **Percentage** (`5%`, `10%`, `15%`, `20%` या `100%` तक कस्टम) या **Flat Amount** (सबटोटल तक) चुनें।
3. अनिवार्य **Reason (`*`)** चुनें (`Staff meal`, `Customer complaint`, `Manager override`, `Loyalty reward`, `Festival offer`, या `Other`) — बिना कारण चुने **Apply Discount** बटन बंद रहता है।
4. **Apply Discount** दबाएं (या हटाने के लिए **Remove** दबाएं)।

> **टिप:** मैनुअल डिस्काउंट देने पर ऑटोमैटिक ऑफ़र हट जाता है; मैनुअल डिस्काउंट हटाने पर योग्य ऑटो-ऑफ़र (`🎉`) फिर लागू हो जाता है।

## अपने आप लागू होने वाले Offers कैसे बनाएं
id: payments-auto-offers

1. **Settings → Sales & Billing → Offers & Discounts** में जाएं।
2. **Add Offer** (या **Create First Offer**) दबाएं।
3. **Offer Name**, **Discount Type** (`% Percentage` या `Flat Amount`), छूट का मान, **Min Order Amount**, और वैकल्पिक **Max Discount Cap** भरें।
4. **Active — apply this offer automatically** चालू रखकर सेव करें। कार्ट राशि **Min Order Amount** से कम होते ही ऑफ़र अपने आप हट जाता है।

## बिल Preview और Print / Reprint कैसे करें
id: payments-preview-print-bill

1. **चालू ऑर्डर पर:** **Billing** में ऊपर **Preview Bill** आइकन दबाएं (या `Ctrl+B`), बिल जांचें (एक जैसे आइटम, वैरिएशन और नोट वाली लाइनें जुड़कर एक साथ दिखती हैं; Raster मोड में Takeaway ऑर्डर पर `Parcel #N (Name)` और उपयोग किए गए **Loyalty Coins** दिखते हैं) और **Print Bill** दबाएं।
2. **पेमेंट के तुरंत बाद:** **Print bill after payment** टिक रखें, बिल प्रीव्यू अपने आप खुलेगा।
3. **पुराने पूरे ऑर्डर:** **Reports → Order History** में जाकर पुराने बिल और आइटम देखें।

> **टिप:** अगर **Dynamic UPI QR** चालू है और UPI ID खाली है, तो सिस्टम अपने आप `<restaurant-phone>@upi` इस्तेमाल करता है, या दोनों न होने पर चेतावनी दिखाता है।

## WhatsApp पर बिल भेजने की स्थिति (Feature Status)
id: payments-whatsapp-bill-status

1. **ऑटोमैटिक WhatsApp बिल भेजना** (WhatsApp QR स्कैन और चेकआउट पर **Send via WhatsApp** विकल्प) Molecule POS के इस वर्ज़न में **फ़िलहाल बंद (Disabled)** है।
2. आप चाहें तो `— None (use system dialog) —` चुनकर सिस्टम प्रिंट डायलॉग से PDF सेव करके मैनुअली शेयर कर सकते हैं, और **Settings → General → Refer & Earn → Share via WhatsApp** ब्राउज़र के ज़रिए सामान्य रूप से काम करता है।

## Tax / GST / VAT रेट कैसे सेट करें
id: payments-tax-config

1. **Settings → Sales & Billing → Tax Configuration** में जाएं।
2. **Default Tax Rate (%)** भरें (भारत के GST स्लैब `0% / 5% / 12% / 18% / 28%` 50/50 CGST + SGST में बंटते हैं; दूसरे देशों के VAT/IVA/TVA प्रीसेट चुने हुए देश के अनुसार आते हैं)।
3. अगर मेनू के दामों में टैक्स पहले से जुड़ा है तो **Tax Inclusive Pricing** चालू करें, वरना बंद रखें। टैक्स बदलाव हर क्षेत्र (Region) के अनुसार अलग सेव रहते हैं।

> **नोट:** डिस्काउंट को पहले आइटमों पर अनुपात में घटाया जाता है और **उसके बाद** टैक्स गणना होती है, और **Round Off** से कुल बिल नजदीकी पूरे रुपये में राउंड होता है। जब स्टोर का डिफ़ॉल्ट टैक्स (`> 0%`) सेट हो, तो `0%` या `5%` वाली डिश अपने आप डिफ़ॉल्ट टैक्स ले लेती हैं (जबकि `12%`/`18%` जैसी अलग दरें बनी रहती हैं)।
