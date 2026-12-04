// English / Hindi labels. Each entry is [English, हिन्दी].

const D = {
  appName: ['Kirana Khata', 'किराना खाता'],
  // navigation & titles
  navSale: ['Sale', 'बिक्री'], navStockIn: ['Stock In', 'माल आया'], navStock: ['Stock', 'स्टॉक'], navUdhaar: ['Udhaar', 'उधार'], navMore: ['More', 'और'],
  quickSale: ['Quick Sale', 'बिक्री'], stockIn: ['Stock In', 'माल आया (खरीद)'], inventory: ['Inventory', 'स्टॉक'], stockCount: ['Stock Count', 'स्टॉक गिनती'],
  udhaar: ['Udhaar', 'उधार'], products: ['Products', 'सामान'], reports: ['Reports', 'रिपोर्ट'], returns: ['Returns', 'वापसी'],
  suppliers: ['Suppliers', 'सप्लायर'], bills: ['Bills', 'बिल'], backup: ['Backup', 'बैकअप'], settings: ['Settings', 'सेटिंग'],
  reportsSub: ['Sales, profit, top items', 'बिक्री, मुनाफ़ा'], productsSub: ['Add, edit, import', 'जोड़ें, बदलें'], billsSub: ['Share, print, undo', 'शेयर, प्रिंट'],
  returnsSub: ['Customer & supplier', 'ग्राहक व सप्लायर'], suppliersSub: ['Dues & payments', 'बकाया व भुगतान'], stockCountSub: ['Count the shelf', 'माल गिनें'],
  backupSub: ['Save your data', 'डेटा सुरक्षित करें'], settingsSub: ['Shop, PIN, language', 'दुकान, पिन, भाषा'],
  // common
  ok: ['OK', 'ठीक'], yes: ['Yes', 'हाँ'], cancel: ['Cancel', 'रद्द'], save: ['Save', 'सेव करें'], close: ['Close', 'बंद'], next: ['Next', 'आगे'],
  remove: ['Remove', 'हटाएँ'], edit: ['Edit', 'बदलें'], clear: ['Clear', 'साफ़'], apply: ['Apply', 'लागू करें'], reset: ['Reset', 'रीसेट'],
  all: ['All', 'सभी'], optional: ['Optional', 'ज़रूरी नहीं'], loading: ['Loading…', 'लोड हो रहा है…'], saved: ['Saved', 'सेव हो गया'],
  name: ['Name', 'नाम'], phone: ['Phone', 'फ़ोन'], address: ['Address', 'पता'], notes: ['Notes', 'नोट'], note: ['Note', 'नोट'], date: ['Date', 'तारीख'],
  from: ['From', 'से'], to: ['To', 'तक'], total: ['Total', 'कुल'], subtotal: ['Subtotal', 'उप-योग'], amount: ['Amount', 'रकम'], quantity: ['Quantity', 'मात्रा'],
  items: ['items', 'आइटम'], item: ['item', 'आइटम'], openingEntry: ['Opening balance', 'पुराना बकाया'], history: ['History', 'इतिहास'], max: ['Max', 'अधिकतम'], per: ['per', 'प्रति'], was: ['was', 'पहले'],
  backspace: ['Backspace', 'मिटाएँ'], less: ['Less', 'कम'], more: ['More', 'और'],
  language: ['Language', 'भाषा'], theme: ['Theme', 'थीम'], light: ['Light', 'हल्का'], dark: ['Dark', 'गहरा'], system: ['Phone setting', 'फ़ोन जैसा'],
  never: ['Never', 'कभी नहीं'], areYouSure: ['Are you sure?', 'पक्का?'], cannotUndo: ['This cannot be undone.', 'यह वापस नहीं होगा।'],
  // sale
  searchPlaceholder: ['Search item / आइटम खोजें', 'आइटम खोजें / Search'], scan: ['Scan barcode', 'बारकोड स्कैन'], noMatch: ['No item found', 'कोई आइटम नहीं मिला'],
  addProduct: ['Add product', 'सामान जोड़ें'], stock: ['Stock', 'स्टॉक'], negative: ['Negative', 'माइनस'], out: ['Out', 'ख़त्म'],
  frequent: ['Frequent items', 'ज़्यादा बिकने वाले'], cart: ['Bill', 'बिल'], clearCart: ['Clear bill', 'बिल साफ़ करें'], clearCartQ: ['Clear this bill?', 'यह बिल साफ़ करें?'],
  cash: ['Cash', 'नकद'], discount: ['Discount', 'छूट'], billDiscount: ['Discount on bill', 'पूरे बिल पर छूट'], lineDiscount: ['Discount on this item', 'इस आइटम पर छूट'],
  roundOff: ['Round off', 'राउंड ऑफ'], discountTooBig: ['Discount is more than the amount', 'छूट रकम से ज़्यादा है'],
  pricePer: ['Price per', 'दाम प्रति'], changeQty: ['Change quantity', 'मात्रा बदलें'], changePrice: ['Change price', 'दाम बदलें'],
  buyPrice: ['Buy price', 'ख़रीद दाम'], belowCost: ['Selling below cost', 'लागत से कम में बिक रहा है'], onlyInStock: ['Only in stock:', 'स्टॉक में सिर्फ़:'],
  moreThanStock: ['More than stock — will go negative', 'स्टॉक से ज़्यादा — माइनस होगा'], noProductsYet: ['No products yet. Add your first item.', 'अभी कोई सामान नहीं। पहला आइटम जोड़ें।'],
  unknownBarcode: ['Barcode not found', 'बारकोड नहीं मिला'], addAsNewProduct: ['Add it as a new product?', 'नए सामान के रूप में जोड़ें?'],
  todaySales: ['Today sales', 'आज की बिक्री'], todayProfit: ['Today profit', 'आज का मुनाफ़ा'], lowStock: ['Low stock', 'कम स्टॉक'],
  demoBanner: ['You are using demo data.', 'आप डेमो डेटा देख रहे हैं।'], clearDemo: ['Clear demo', 'डेमो हटाएँ'],
  backupDue: ['Backup is due (weekly).', 'बैकअप लेने का समय (हर हफ़्ते)।'], backupNow: ['Backup now', 'अभी बैकअप लें'],
  lastBill: ['Last bill', 'पिछला बिल'], undo: ['Undo', 'वापस लें'], undoQ: ['Undo this bill?', 'यह बिल वापस लें?'],
  undoText: ['Stock comes back and the bill is marked cancelled. History is kept.', 'स्टॉक वापस आएगा और बिल रद्द माना जाएगा। रिकॉर्ड रहेगा।'],
  saleUndone: ['Bill undone', 'बिल वापस लिया'], billNo: ['Bill', 'बिल'], customer: ['Customer', 'ग्राहक'], image: ['Image', 'फ़ोटो'], print: ['Print', 'प्रिंट'],
  newBill: ['New bill', 'नया बिल'], soldBeyondStock: ['Sold more than stock', 'स्टॉक से ज़्यादा बिका'], cashReceived: ['Cash received', 'मिला नकद'],
  returnChange: ['Return', 'वापस दें'], thankYou: ['Thank you! Visit again 🙏', 'धन्यवाद! फिर पधारें 🙏'], imageSaved: ['Bill image saved', 'बिल फ़ोटो सेव हुई'],
  scanNotSupported: ['Camera scan not supported here. Type the barcode:', 'यहाँ कैमरा स्कैन नहीं चलता। बारकोड लिखें:'], pointCamera: ['Point the camera at the barcode', 'कैमरा बारकोड पर रखें'],
  typeBarcode: ['Type the barcode', 'बारकोड लिखें'], typeCode: ['Type code', 'कोड लिखें'], cameraBlocked: ['Camera blocked. Allow camera or type the code.', 'कैमरा बंद है। अनुमति दें या कोड लिखें।'],
  // stock in
  supplier: ['Supplier', 'सप्लायर'], chooseSupplier: ['Choose supplier', 'सप्लायर चुनें'], addSupplier: ['Add supplier', 'सप्लायर जोड़ें'], invoiceNo: ['Invoice no.', 'बिल नंबर'],
  addItem: ['Add item', 'आइटम जोड़ें'], noItemsYet: ['No items added yet', 'अभी कोई आइटम नहीं'], billTotal: ['Bill total', 'बिल कुल'], amountPaidNow: ['Amount paid now ₹', 'अभी दिया ₹'],
  due: ['Due', 'बकाया'], savePurchase: ['Save purchase', 'खरीद सेव करें'], chooseSupplierFirst: ['Choose a supplier first', 'पहले सप्लायर चुनें'],
  purchaseSaved: ['Purchase saved', 'खरीद सेव हुई'], recentPurchases: ['Recent purchases', 'हाल की खरीद'], chooseProduct: ['Choose item', 'आइटम चुनें'],
  lastBuyPrice: ['Last buy price', 'पिछला ख़रीद दाम'], salePrice: ['Sale price', 'बिक्री दाम'], lineTotalOptional: ['Line total ₹ (optional)', 'कुल रकम ₹ (ज़रूरी नहीं)'],
  lineTotalHint: ['Type the invoice total to work out the price per unit', 'बिल की कुल रकम लिखें, दाम अपने आप निकलेगा'], expiryOptional: ['Expiry (optional)', 'एक्सपायरी'],
  batchOptional: ['Batch (optional)', 'बैच'], suggested: ['Suggested', 'सुझाव'], markup: ['markup', 'मार्जिन'], qtyPositive: ['Quantity must be more than 0', 'मात्रा 0 से ज़्यादा हो'],
  priceInvalid: ['Enter a valid price', 'सही दाम लिखें'], salePriceBelowCost: ['Warning: sale price is below buy price', 'ध्यान दें: बिक्री दाम ख़रीद से कम है'],
  newSalePrice: ['New sale price', 'नया बिक्री दाम'], exp: ['Exp', 'एक्स.'], paidMoreThanTotal: ['Paid is more than total', 'दिया कुल से ज़्यादा है'],
  noSuppliers: ['No suppliers yet', 'कोई सप्लायर नहीं'], openingDue: ['Already owe them ₹ (optional)', 'पहले का बकाया ₹'],
  // inventory
  outOfStock: ['Out of stock', 'ख़त्म'], negativeStock: ['Negative', 'माइनस'], expiring7: ['Expiring 7 days', '7 दिन में एक्सपायर'],
  expiring30: ['Expiring 30 days', '30 दिन में एक्सपायर'], deadStock: ['Not selling (30d)', 'नहीं बिक रहा (30 दिन)'], inactive: ['Inactive', 'बंद'],
  valueAtCost: ['Value at cost', 'लागत मूल्य'], valueAtSale: ['Value at sale', 'बिक्री मूल्य'], margin: ['Margin', 'मार्जिन'], atCost: ['at cost', 'लागत पर'],
  nothingHere: ['Nothing here', 'यहाँ कुछ नहीं'], count: ['Count', 'गिनती'], status_negative: ['Negative', 'माइनस'], status_out: ['Out', 'ख़त्म'], status_low: ['Low', 'कम'],
  expired: ['Expired', 'एक्सपायर'], inStock: ['In stock', 'स्टॉक में'], buy: ['Buy', 'ख़रीद'], adjust: ['Adjust stock', 'स्टॉक बदलें'], adjustStock: ['Adjust stock', 'स्टॉक बदलें'],
  batches: ['Batches (FIFO)', 'बैच (पहले आया, पहले गया)'], noBatches: ['No stock batches', 'कोई बैच नहीं'], priceHistory: ['Price history', 'दाम इतिहास'],
  stockLedger: ['Stock ledger', 'स्टॉक खाता'], showingLatest: ['Showing latest', 'नवीनतम'], batch: ['Batch', 'बैच'],
  owedExplain: ['Sold before stock arrived; cost will be fixed by next purchase:', 'स्टॉक से पहले बिका; अगली ख़रीद से लागत ठीक होगी:'],
  reasonRequired: ['Reason (required)', 'कारण (ज़रूरी)'], chooseReason: ['Choose a reason', 'कारण चुनें'], reduce: ['Reduce', 'घटाएँ'], increase: ['Increase', 'बढ़ाएँ'],
  reason_DAMAGE: ['Damaged', 'ख़राब/टूटा'], reason_EXPIRED: ['Expired', 'एक्सपायर'], reason_COUNT_CORRECTION: ['Count correction', 'गिनती सुधार'], reason_PERSONAL_USE: ['Personal use', 'घर में इस्तेमाल'],
  stockAdjusted: ['Stock updated', 'स्टॉक अपडेट हुआ'],
  mv_PURCHASE: ['Purchase', 'ख़रीद'], mv_SALE: ['Sale', 'बिक्री'], mv_RETURN: ['Return', 'वापसी'], mv_DAMAGE: ['Damage', 'ख़राब'], mv_WASTAGE: ['Expired / wastage', 'एक्सपायर/बर्बाद'], mv_MANUAL_ADJUSTMENT: ['Adjustment', 'सुधार'],
  // count
  countHelp: ['Type what you physically count. Leave blank to skip an item.', 'जितना माल गिना, वह लिखें। जो नहीं गिना उसे खाली छोड़ें।'],
  counted: ['counted', 'गिना'], differences: ['differences', 'अंतर'], difference: ['difference', 'अंतर'], reviewAndApply: ['Review & apply', 'देखें और लागू करें'], applyCountQ: ['Apply these corrections?', 'ये सुधार लागू करें?'],
  itemsAdjusted: ['items corrected', 'आइटम सुधरे'], systemStock: ['System', 'सिस्टम'],
  // products
  editProduct: ['Edit product', 'सामान बदलें'], nameEnglish: ['Name (English)', 'नाम (अंग्रेज़ी)'], nameHindi: ['Name (Hindi)', 'नाम (हिन्दी)'],
  searchWords: ['Other names for search', 'खोज के लिए दूसरे नाम'], searchWordsHint: ['e.g. chini shakkar — helps find items fast', 'जैसे chini shakkar — जल्दी खोजने के लिए'],
  category: ['Category', 'श्रेणी'], soldAs: ['Sold by', 'कैसे बिकता है'], priceUnit: ['Price is', 'दाम है'], ut_weight: ['Weight', 'वज़न'], ut_volume: ['Liquid', 'तरल'], ut_piece: ['Piece', 'नग'],
  unitLocked: ['locked after stock moves', 'स्टॉक के बाद बदल नहीं सकते'], mrp: ['MRP', 'MRP'], gstPct: ['GST %', 'GST %'], lowStockAt: ['Low-stock alert at', 'कम स्टॉक चेतावनी'],
  openingStock: ['Opening stock', 'शुरुआती स्टॉक'], barcode: ['Barcode', 'बारकोड'], salePriceRequired: ['Sale price is required', 'बिक्री दाम ज़रूरी है'],
  checkNumbers: ['Check the numbers', 'नंबर जाँचें'], buyPriceForOpening: ['Buy price is needed for opening stock', 'शुरुआती स्टॉक के लिए ख़रीद दाम ज़रूरी'],
  deactivate: ['Deactivate (hide)', 'बंद करें (छिपाएँ)'], reactivate: ['Reactivate', 'फिर चालू करें'], deactivateQ: ['Deactivate this product?', 'यह सामान बंद करें?'],
  deactivateText: ['It will be hidden from sale. All history is kept.', 'बिक्री से छिप जाएगा। पूरा रिकॉर्ड रहेगा।'], productSaved: ['Product saved', 'सामान सेव हुआ'],
  importCsv: ['Import from CSV', 'CSV से जोड़ें'], importHelp: ['Columns: name, hindi_name, category, unit_type (weight/volume/piece), sell_unit, sale_price, mrp, buy_price, gst_pct, low_stock, barcode, keywords, opening_stock', 'कॉलम: name, hindi_name, category, unit_type, sell_unit, sale_price, mrp, buy_price, gst_pct, low_stock, barcode, keywords, opening_stock'],
  chooseCsv: ['Choose CSV file', 'CSV फ़ाइल चुनें'], downloadTemplate: ['Download template', 'नमूना फ़ाइल'], importPreview: ['Import preview', 'जाँच'],
  readyToImport: ['products ready to import', 'सामान जोड़ने को तैयार'], rowsWithErrors: ['rows have errors (skipped)', 'पंक्तियों में गलती (छोड़ी गईं)'], row: ['Row', 'पंक्ति'],
  import: ['Import', 'जोड़ें'], imported: ['imported', 'जोड़े गए'], skippedExisting: ['already existed', 'पहले से थे'],
  // udhaar
  addCustomer: ['Add customer', 'ग्राहक जोड़ें'], searchCustomer: ['Search customer', 'ग्राहक खोजें'], chooseCustomer: ['Udhaar for which customer?', 'किस ग्राहक का उधार?'],
  noCustomers: ['No customers yet', 'कोई ग्राहक नहीं'], openingBalance: ['Old udhaar ₹ (optional)', 'पुराना उधार ₹'], openingBalanceHint: ['Amount they already owe', 'जो पहले से बकाया है'],
  phoneHint: ['For WhatsApp reminders', 'WhatsApp याद दिलाने के लिए'], nameRequired: ['Name is required', 'नाम ज़रूरी है'], phoneInvalid: ['Enter a 10-digit mobile number', '10 अंकों का मोबाइल नंबर लिखें'],
  amountInvalid: ['Enter a valid amount', 'सही रकम लिखें'], receivePayment: ['Receive payment', 'पैसे मिले'], paidBy: ['paid by', 'कैसे दिया'], paymentSaved: ['Payment saved', 'भुगतान सेव हुआ'],
  outstanding: ['Outstanding', 'बकाया'], remind: ['Remind', 'याद दिलाएँ'], noEntries: ['No entries', 'कोई एंट्री नहीं'], bal: ['Bal', 'बाकी'],
  creditSale: ['Udhaar sale', 'उधार बिक्री'], paymentReceived: ['Payment received', 'भुगतान मिला'], returnCredit: ['Return credit', 'वापसी क्रेडिट'],
  totalOutstanding: ['Total udhaar outstanding', 'कुल बकाया उधार'], customersOwe: ['customers owe you', 'ग्राहकों पर बकाया'],
  sortDue: ['Most due', 'ज़्यादा बकाया'], sortRecent: ['Recent', 'हाल के'], sortName: ['Name', 'नाम'], customers: ['customers', 'ग्राहक'],
  // returns
  customerReturn: ['Customer return', 'ग्राहक ने लौटाया'], returnToSupplier: ['Return to supplier', 'सप्लायर को लौटाया'], whatIsReturned: ['Which item?', 'कौन सा आइटम?'],
  refundAmount: ['Refund amount', 'वापसी रकम'], refund: ['Refund', 'वापसी'], cashRefund: ['Cash refund', 'नकद वापस'], upiRefund: ['UPI refund', 'UPI से वापस'],
  creditToUdhaar: ['Adjust in udhaar', 'उधार में घटाएँ'], creditFromSupplier: ['Credit from supplier ₹', 'सप्लायर से क्रेडिट ₹'], returnSaved: ['Return saved', 'वापसी सेव हुई'],
  recentReturns: ['Recent returns', 'हाल की वापसी'], noReturns: ['No returns yet', 'कोई वापसी नहीं'], fromCustomer: ['From customer', 'ग्राहक से'], toSupplier: ['To supplier', 'सप्लायर को'],
  // suppliers
  payable: ['You owe', 'आपको देना है'], totalPayable: ['Total you owe suppliers', 'सप्लायरों का कुल बकाया'], paySupplier: ['Pay', 'भुगतान'], recordPayment: ['Record payment', 'भुगतान दर्ज करें'],
  purchase: ['Purchase', 'ख़रीद'], paid: ['Paid', 'दिया'],
  // bills
  noBills: ['No bills yet', 'कोई बिल नहीं'], voided: ['Undone', 'रद्द'], billVoided: ['This bill was undone.', 'यह बिल रद्द किया गया।'], showProfit: ['Show profit', 'मुनाफ़ा दिखाएँ'],
  // reports
  today: ['Today', 'आज'], yesterday: ['Yesterday', 'कल'], thisWeek: ['This week', 'इस हफ़्ते'], thisMonth: ['This month', 'इस महीने'], custom: ['Custom', 'तारीख चुनें'],
  sales: ['Sales', 'बिक्री'], grossProfit: ['Gross profit', 'कुल मुनाफ़ा'], profit: ['Profit', 'मुनाफ़ा'], salesAndProfit: ['Sales & profit', 'बिक्री और मुनाफ़ा'],
  grossSales: ['Gross sales', 'कुल बिक्री'], discounts: ['Discounts', 'छूट'], customerReturns: ['Customer returns', 'ग्राहक वापसी'], netSales: ['Net sales', 'शुद्ध बिक्री'],
  costOfGoods: ['Cost of goods', 'माल की लागत'], avgBill: ['Average bill', 'औसत बिल'], dailyTrend: ['Daily trend', 'रोज़ का हाल'], moneyIn: ['Money received', 'आया पैसा'],
  cashSales: ['Cash sales', 'नकद बिक्री'], upiSales: ['UPI sales', 'UPI बिक्री'], udhaarGiven: ['Udhaar given', 'उधार दिया'], udhaarCollectedCash: ['Udhaar collected (cash)', 'उधार वसूली (नकद)'],
  udhaarCollectedUpi: ['Udhaar collected (UPI)', 'उधार वसूली (UPI)'], cashInHand: ['Total cash in', 'कुल नकद आया'], upiReceived: ['Total UPI in', 'कुल UPI आया'],
  topSelling: ['Top selling', 'सबसे ज़्यादा बिके'], mostProfitable: ['Most profitable', 'सबसे ज़्यादा मुनाफ़ा'], slowMovers: ['Slow movers', 'धीमे बिकने वाले'], sold: ['Sold', 'बिका'],
  purchasesBySupplier: ['Purchases by supplier', 'सप्लायर अनुसार ख़रीद'], lossAndReturns: ['Loss & returns', 'नुकसान और वापसी'], damageLoss: ['Damage loss', 'टूट-फूट नुकसान'],
  expiryWastageLoss: ['Expiry / wastage loss', 'एक्सपायरी नुकसान'], returnedToSupplier: ['Returned to supplier', 'सप्लायर को लौटाया'], stockValueNow: ['Stock value now', 'अभी स्टॉक मूल्य'],
  atSalePrice: ['At sale price', 'बिक्री दाम पर'], potentialProfit: ['Potential profit', 'संभावित मुनाफ़ा'],
  // backup
  lastBackup: ['Last backup', 'पिछला बैकअप'], backupAdvice: ['Save the backup file to Google Drive or send it to yourself on WhatsApp. If this phone is lost, the file brings everything back.', 'बैकअप फ़ाइल Google Drive में रखें या WhatsApp पर ख़ुद को भेजें। फ़ोन खोने पर इसी से सब वापस आएगा।'],
  restoreBackup: ['Restore from backup', 'बैकअप से वापस लाएँ'], backupShared: ['Backup shared', 'बैकअप शेयर हुआ'], backupDownloaded: ['Backup saved to Downloads', 'बैकअप Downloads में सेव हुआ'],
  restoreQ: ['Replace all data with this backup?', 'सारा डेटा इस बैकअप से बदलें?'], backupFrom: ['Backup from', 'बैकअप तारीख'], restoreWarning: ['Everything currently on this phone will be replaced.', 'इस फ़ोन का अभी का सारा डेटा बदल जाएगा।'],
  restore: ['Restore', 'वापस लाएँ'], restored: ['Data restored', 'डेटा वापस आया'], notABackup: ['This file is not a valid backup', 'यह सही बैकअप फ़ाइल नहीं है'],
  exportCsv: ['Export (Excel / CSV)', 'एक्सपोर्ट (Excel / CSV)'], exportSales: ['Export sales', 'बिक्री एक्सपोर्ट'], exportPurchases: ['Export purchases', 'ख़रीद एक्सपोर्ट'],
  exportInventory: ['Export inventory', 'स्टॉक एक्सपोर्ट'], export: ['Export', 'एक्सपोर्ट'], demoAndReset: ['Demo & reset', 'डेमो और रीसेट'],
  clearDemoQ: ['Clear demo data?', 'डेमो डेटा हटाएँ?'], clearDemoText: ['All demo products, bills and customers will be removed so you can start your own shop.', 'सारे डेमो सामान, बिल और ग्राहक हटेंगे ताकि आप अपनी दुकान शुरू कर सकें।'],
  demoCleared: ['Demo data cleared', 'डेमो डेटा हटाया'], loadDemo: ['Load demo data', 'डेमो डेटा लोड करें'], loadDemoQ: ['Replace your data with demo data?', 'अपना डेटा डेमो से बदलें?'],
  loadDemoText: ['Your current data will be erased. Take a backup first.', 'आपका अभी का डेटा मिट जाएगा। पहले बैकअप लें।'], loadingDemo: ['Loading demo shop…', 'डेमो दुकान लोड हो रही है…'],
  resetAll: ['Erase all shop data', 'दुकान का सारा डेटा मिटाएँ'], resetQ: ['Erase all data?', 'सारा डेटा मिटाएँ?'], resetText: ['Products, bills, stock, udhaar and suppliers will be deleted from this phone.', 'सामान, बिल, स्टॉक, उधार और सप्लायर इस फ़ोन से मिट जाएँगे।'],
  dataErased: ['All data erased', 'सारा डेटा मिटाया'],
  // settings
  shopDetails: ['Shop details (printed on bills)', 'दुकान की जानकारी (बिल पर)'], shopName: ['Shop name', 'दुकान का नाम'], upiId: ['UPI ID', 'UPI ID'],
  upiHint: ['Shown on bills and udhaar reminders', 'बिल और उधार संदेश में दिखेगा'], defaultMarkup: ['Default markup %', 'सामान्य मार्जिन %'],
  defaultMarkupHint: ['Used to suggest a sale price when an item has no price history', 'नए सामान के बिक्री दाम सुझाने के लिए'], markupInvalid: ['Markup must be 0–200', 'मार्जिन 0–200 हो'],
  appearance: ['Language & look', 'भाषा और रूप'], security: ['PIN lock', 'पिन लॉक'], pinHelp: ['Protects Reports, Settings and profit figures from customers and staff.', 'रिपोर्ट, सेटिंग और मुनाफ़ा दूसरों से छिपाता है।'],
  setPin: ['Set 4-digit PIN', '4 अंकों का पिन लगाएँ'], removePin: ['Remove PIN', 'पिन हटाएँ'], pinSet: ['PIN set', 'पिन लग गया'], pinRemoved: ['PIN removed', 'पिन हटा'],
  pinMismatch: ['PINs did not match', 'पिन मेल नहीं खाए'], enterPin: ['Enter PIN', 'पिन डालें'], wrongPin: ['Wrong PIN, try again', 'गलत पिन, फिर कोशिश करें'],
  newPin: ['New PIN', 'नया पिन'], confirmPin: ['Enter PIN again', 'पिन फिर डालें'],
  // PDF invoice
  invoice: ['Invoice', 'बिल'], itemCol: ['Item', 'सामान'], rate: ['Rate', 'दर'], billTo: ['Bill to', 'ग्राहक'], invoiceDetails: ['Invoice details', 'बिल विवरण'],
  walkInCustomer: ['Walk-in customer', 'काउंटर ग्राहक'], paymentMode: ['Payment', 'भुगतान'], page: ['Page', 'पेज'],
  computerGenerated: ['Computer-generated invoice · Kirana Khata', 'कंप्यूटर से बना बिल · किराना खाता'], cancelledStamp: ['Cancelled', 'रद्द'],
  gstIncluded: ['GST included in prices', 'दाम में GST शामिल'], gstRate: ['GST rate', 'GST दर'], taxableValue: ['Taxable value', 'कर योग्य मूल्य'],
  addedToUdhaar: ['Added to udhaar account', 'उधार खाते में जोड़ा'], sharePdf: ['Share PDF', 'PDF भेजें'], downloadPdf: ['Save PDF', 'PDF सेव करें'],
  makingPdf: ['Making PDF…', 'PDF बन रहा है…'], pdfDownloaded: ['PDF saved to Downloads', 'PDF Downloads में सेव हुआ'],
  selectBillsForPdf: ['Select bills → one PDF', 'बिल चुनें → एक PDF'], selectBills: ['Select bills', 'बिल चुनें'], allShown: ['All', 'सभी'],
  billsSelected: ['bills selected', 'बिल चुने'], largePdfNote: ['Large PDF — may take a few seconds', 'बड़ी PDF — कुछ सेकंड लगेंगे'],
  gstinOptional: ['GSTIN (optional)', 'GSTIN (ज़रूरी नहीं)'], gstinHint: ['Printed on PDF invoices', 'PDF बिल पर छपेगा'], gstinInvalid: ['GSTIN should be 15 characters', 'GSTIN 15 अक्षर का होना चाहिए'],
  // customer statement
  statement: ['Statement', 'हिसाब'], customerStatement: ['Customer statement', 'ग्राहक का हिसाब'], shareStatement: ['Share statement', 'हिसाब भेजें'],
  period: ['Period', 'अवधि'], beginning: ['Beginning', 'शुरू से'], generatedOn: ['Generated', 'बनाया'], last3Months: ['Last 3 months', 'पिछले 3 महीने'], allTime: ['All time', 'शुरू से अब तक'],
  totalPurchases: ['Total purchases', 'कुल ख़रीद'], totalPaid: ['Total paid', 'कुल भुगतान'], pendingAmount: ['Pending', 'बकाया'],
  paidAtCounter: ['Paid at counter', 'काउंटर पर दिया'], udhaarAdded: ['Udhaar added', 'उधार जुड़ा'], paymentsReceived: ['Payments received', 'मिले भुगतान'],
  advanceWithShop: ['Advance with shop', 'दुकान पर जमा'], detailsCol: ['Details', 'विवरण'], pendingCol: ['Pending', 'बकाया'],
  noActivityInPeriod: ['No purchases or payments in this period', 'इस अवधि में कोई ख़रीद या भुगतान नहीं'], productsBought: ['Products bought', 'ख़रीदा गया सामान'],
  billSingular: ['bill', 'बिल'], billsPlural: ['bills', 'बिल'], computerGeneratedStatement: ['Computer-generated statement · Kirana Khata', 'कंप्यूटर से बना हिसाब · किराना खाता'], payViaUpi: ['Pay via UPI', 'UPI से भुगतान करें'], removeCustomer: ['Remove customer', 'ग्राहक हटाएँ'],
  // shop details & customer on bill
  shopDetailsTitle: ['Your shop details', 'आपकी दुकान की जानकारी'], shopDetailsIntro: ['Printed on every bill, PDF invoice and customer statement. You can change it later in Settings.', 'हर बिल, PDF और ग्राहक हिसाब पर छपेगा। बाद में सेटिंग में बदल सकते हैं।'],
  shopNameRequired: ['Shop name is required', 'दुकान का नाम ज़रूरी है'], addressPlaceholder: ['Shop no., market, area, city', 'दुकान नं., बाज़ार, इलाका, शहर'], later: ['Later', 'बाद में'], add: ['Add', 'जोड़ें'],
  addShopNameBanner: ['Add your shop name — it prints on every bill.', 'दुकान का नाम जोड़ें — हर बिल पर छपेगा।'], addShopNameForBills: ['Add shop name for bills', 'बिल के लिए दुकान का नाम जोड़ें'],
  addCustomerToBill: ['Add customer to this bill', 'इस बिल में ग्राहक जोड़ें'], customerAdded: ['Customer added to bill', 'बिल में ग्राहक जोड़ा'],
  // customer prices
  specialPrice: ['Special price', 'ख़ास दाम'], specialPrices: ['Special prices', 'ख़ास दाम'], customerPrice: ['Customer price', 'ग्राहक दाम'],
  normal: ['normal', 'सामान्य'], normalPrice: ['Normal price', 'सामान्य दाम'], priceChanged: ['Price changed', 'दाम बदला'],
  pricesAppliedFor: ['Special prices applied for', 'ख़ास दाम लगे:'], normalPricesRestored: ['Normal prices restored', 'सामान्य दाम वापस'],
  checkTotalTapAgain: ['check the total and tap Udhaar again', 'कुल देखें और फिर उधार दबाएँ'],
  rememberPriceQ: ['Remember this price for', 'यह दाम याद रखें:'], rememberPriceText: ['Next time this customer is on the bill, this price is used automatically.', 'अगली बार इस ग्राहक के बिल में यही दाम अपने आप लगेगा।'],
  rememberPrice: ['Remember', 'याद रखें'], onlyThisBill: ['Only this bill', 'सिर्फ़ इस बिल में'], specialPriceSaved: ['Special price saved', 'ख़ास दाम सेव हुआ'],
  addSpecialPrice: ['Add special price', 'ख़ास दाम जोड़ें'], noSpecialPrices: ['No special prices. This customer pays normal prices.', 'कोई ख़ास दाम नहीं। यह ग्राहक सामान्य दाम देता है।'],
  specialPricesHelp: ['Used automatically when this customer is added to a bill. Old bills keep the price they were sold at.', 'बिल में यह ग्राहक जोड़ते ही अपने आप लगेगा। पुराने बिल के दाम नहीं बदलते।'],
  useNormalPrice: ['Use normal price', 'सामान्य दाम लगाएँ'],
  // packing units
  dozen: ['Dozen', 'दर्जन'], packingUnits: ['Packing (bag, carton, tin…)', 'पैकिंग (बोरी, कार्टन, टिन…)'],
  packingHintPiece: ['Dozen is always available. Add cartons, boxes or packs with how many pieces each holds.', 'दर्जन हमेशा मिलता है। कार्टन/डिब्बा जोड़ें और बताएँ कितने नग आते हैं।'],
  packingHintLoose: ['Add bags (e.g. 50 kg) or tins (e.g. 15 L) to buy and sell by the bag or tin.', 'बोरी (जैसे 50 किलो) या टिन (जैसे 15 लीटर) जोड़ें, फिर बोरी/टिन में ख़रीदें-बेचें।'],
  addPack: ['Add packing', 'पैकिंग जोड़ें'], editPack: ['Edit packing', 'पैकिंग बदलें'], packType: ['Type', 'प्रकार'], packName: ['Name', 'नाम'],
  packNameHint: ['Shown on bills, e.g. "Bag", "Carton 48"', 'बिल पर दिखेगा, जैसे "बोरी", "कार्टन 48"'], piecesInPack: ['Pieces in one pack', 'एक पैक में कितने नग'],
  contents: ['Contents', 'मात्रा'], weightVaries: ['Weight differs per bag (weigh when buying/selling)', 'हर बोरी का वज़न अलग (ख़रीद/बिक्री पर तौलें)'],
  weightVariesShort: ['weight varies', 'वज़न अलग-अलग'], packSalePrice: ['Price for whole pack', 'पूरे पैक का दाम'],
  packSalePriceHint: ['Optional, e.g. carton rate ₹450. Blank = pieces × unit price.', 'ज़रूरी नहीं, जैसे कार्टन रेट ₹450। खाली = नग × दाम।'], packRate: ['pack rate', 'पैक रेट'],
  boughtIn: ['Bought in', 'किसमें आया'], numberOf: ['Number of', 'कितने'], nominal: ['Nominal', 'लिखा'], each: ['each', 'हर एक'],
  eachBagWeight: ['Weight of each bag', 'हर बोरी का वज़न'], eachBagWeightHint: ['Type each bag\'s real weight, e.g. 51, 52, 50.5 — or leave blank to use the nominal weight.', 'हर बोरी का असली वज़न लिखें, जैसे 51, 52, 50.5 — या खाली छोड़ें।'],
  weighed: ['weighed', 'तौला'], costWorksOut: ['Cost works out to', 'लागत आई'], actualWeight: ['actual weight', 'असली वज़न'], weighNext: ['weigh next', 'आगे तौलें'],
  // backups & scanner
  phoneFolder: ['Phone folder', 'फ़ोन फ़ोल्डर'], downloaded: ['Downloaded', 'डाउनलोड'], notSaved: ['Not saved', 'सेव नहीं हुआ'], failed: ['failed', 'नहीं हुआ'],
  signInNeeded: ['sign in again', 'फिर साइन इन करें'], savedInFolder: ['Saved in', 'यहाँ सेव होता है:'],
  savedToDownloads: ['Saved to your Downloads folder. Connect Google Drive for safer, automatic backups.', 'Downloads फ़ोल्डर में सेव होता है। सुरक्षित ऑटो बैकअप के लिए Google Drive जोड़ें।'],
  savedToDriveAndDownloads: ['Saved to Google Drive and your Downloads folder', 'Google Drive और Downloads में सेव होता है'],
  automaticBackup: ['Automatic backup', 'ऑटो बैकअप'], off: ['Off', 'बंद'], daily: ['Daily', 'रोज़'], weekly: ['Weekly', 'हर हफ़्ते'],
  autoOnText: ['Runs by itself when you open the app and a backup is due.', 'ऐप खोलने पर बैकअप का समय हो तो अपने आप होता है।'],
  autoOffText: ['Automatic backup is off. Remember to tap Backup now.', 'ऑटो बैकअप बंद है। "अभी बैकअप लें" दबाना याद रखें।'],
  autoNeedsDrive: ['In the web version, automatic backup needs Google Drive (or use the Android app, which saves to a phone folder).', 'वेब वर्ज़न में ऑटो बैकअप के लिए Google Drive चाहिए (या Android ऐप, जो फ़ोन फ़ोल्डर में सेव करता है)।'],
  keepAutoBackups: ['Keep the last automatic backups', 'पिछले कितने ऑटो बैकअप रखें'],
  driveInAppText: ['Backups are saved in the phone folder. Tap below and choose "Drive" to put the latest one in Google Drive. Automatic Drive backup in the Android app is coming next.', 'बैकअप फ़ोन फ़ोल्डर में सेव होते हैं। नीचे दबाएँ और "Drive" चुनें। Android ऐप में ऑटो Drive बैकअप जल्द आएगा।'],
  saveLatestToDrive: ['Save latest backup to Google Drive', 'ताज़ा बैकअप Google Drive में सेव करें'], connected: ['Connected', 'जुड़ा है'],
  driveFolderText: ['Backups go to the "Kirana Khata Backups" folder in your Drive. The app can see only that folder.', 'बैकअप आपकी Drive के "Kirana Khata Backups" फ़ोल्डर में जाते हैं। ऐप सिर्फ़ वही फ़ोल्डर देख सकता है।'],
  connectDriveText: ['Keep a copy of every backup in your own Google Drive, so data is safe even if this phone is lost.', 'हर बैकअप की कॉपी अपनी Google Drive में रखें, ताकि फ़ोन खोने पर भी डेटा सुरक्षित रहे।'],
  connectDrive: ['Connect Google Drive', 'Google Drive जोड़ें'], disconnect: ['Disconnect', 'हटाएँ'], disconnectDriveQ: ['Disconnect Google Drive?', 'Google Drive हटाएँ?'],
  disconnectDriveText: ['Backups already in Drive stay there. New backups will not go to Drive.', 'Drive में रखे बैकअप वहीं रहेंगे। नए बैकअप Drive में नहीं जाएँगे।'], driveConnectedToast: ['Google Drive connected', 'Google Drive जुड़ गया'],
  backupHistory: ['Backup history', 'बैकअप इतिहास'], noBackupsYet: ['No backups yet', 'अभी कोई बैकअप नहीं'], auto: ['Auto', 'ऑटो'], manual: ['Manual', 'ख़ुद'],
  backupSaved: ['Backup saved', 'बैकअप सेव हुआ'], backupFailed: ['Backup could not be saved', 'बैकअप सेव नहीं हुआ'], autoBackupSaved: ['Automatic backup saved', 'ऑटो बैकअप सेव हुआ'],
  fileName: ['File', 'फ़ाइल'], size: ['Size', 'आकार'], contains: ['Contains', 'इसमें'], savedTo: ['Saved to', 'कहाँ सेव'],
  restoreThisBackup: ['Restore this backup', 'यह बैकअप वापस लाएँ'], shareFile: ['Share / save file', 'फ़ाइल भेजें / सेव करें'],
  restoreFromFile: ['Restore from a file', 'फ़ाइल से वापस लाएँ'], restoreFromFileHint: ['Use this on a new phone or after reinstalling: pick a backup from Documents/KiranaKhata/Backups, Downloads or Google Drive.', 'नए फ़ोन या दोबारा इंस्टॉल के बाद: Documents/KiranaKhata/Backups, Downloads या Google Drive से बैकअप चुनें।'],
  scannerDownloading: ['Getting the barcode scanner ready (one time)…', 'बारकोड स्कैनर तैयार हो रहा है (एक बार)…'],
  scannerDownloadSlow: ['Scanner download is taking long. Check internet and try again.', 'स्कैनर डाउनलोड में देर हो रही है। इंटरनेट देखें।'], scannerDownloadFailed: ['Could not get the scanner. Using the camera view.', 'स्कैनर नहीं मिला। कैमरा व्यू से स्कैन करें।'],
  // price sanity
  priceLooksOffQ: ['Is this price right?', 'क्या यह दाम सही है?'], higher: ['higher', 'ज़्यादा'], lower: ['lower', 'कम'],
  priceLooksOffText: ['Check the decimal point and whether the price is per pack or per piece.', 'दशमलव (.) और दाम पैक का है या एक नग का — जाँच लें।'],
  yesSave: ['Yes, save', 'हाँ, सेव करें'], fixPrice: ['Fix price', 'दाम ठीक करें'],
  // onboarding & app
  welcome: ['Welcome to Kirana Khata', 'किराना खाता में स्वागत है'], welcomeText: ['Billing, stock and udhaar for your shop. Works without internet. Your data stays on this phone.', 'आपकी दुकान का बिल, स्टॉक और उधार। बिना इंटरनेट चलता है। डेटा इसी फ़ोन में रहता है।'],
  tryDemo: ['Try with demo shop (30 items)', 'डेमो दुकान से देखें (30 सामान)'], startFresh: ['Start my shop (empty)', 'अपनी दुकान शुरू करें (खाली)'],
  updateReady: ['Update ready', 'नया अपडेट'], updateReadyText: ['A new version is ready.', 'नया वर्ज़न तैयार है।'], reload: ['Reload', 'फिर खोलें'],
  offlineNote: ['Works offline · data stays on this phone', 'बिना इंटरनेट · डेटा इसी फ़ोन में'],
};

let lang = 'en';
const missing = new Set();

export function setLang(l) {
  lang = l === 'hi' ? 'hi' : 'en';
  document.documentElement.lang = lang;
}

export const getLang = () => lang;

export function t(key) {
  const e = D[key];
  if (!e) {
    if (!missing.has(key)) { missing.add(key); console.warn('Missing label:', key); }
    return key;
  }
  return lang === 'hi' ? e[1] : e[0];
}

export const labelKeys = () => Object.keys(D);
