// Skincare: type quiz, routines, concerns, ingredients, Ayurveda-style care. General cosmetic guidance.
(g => {
g.QUIZ = [
 { q: "An hour after washing with no products, your face feels…", a: [["Tight or flaky","dry"],["Shiny all over","oily"],["Shiny T-zone, dry or normal cheeks","combination"],["Comfortable","normal"]] },
 { q: "By afternoon your skin is…", a: [["Dry, rough","dry"],["Greasy","oily"],["Oily on nose and forehead only","combination"],["Much the same","normal"]] },
 { q: "Your pores look…", a: [["Barely visible","dry"],["Large across the face","oily"],["Large mainly on the nose","combination"],["Small and even","normal"]] },
 { q: "New products usually…", a: [["Sting, redden or itch","sensitive"],["Cause breakouts","oily"],["Feel fine","normal"],["Soak in and vanish","dry"]] },
 { q: "Sun, heat or fragrance…", a: [["Often makes skin burn or flush","sensitive"],["Makes it oilier","oily"],["Dries it out","dry"],["No big change","normal"]] },
];
const am = (cleanser, treat, moist, spf) => [["Cleanse", cleanser], ["Treat (optional)", treat], ["Moisturise", moist], ["Sunscreen (last, daily)", spf]];
const pm = (cleanser, treat, moist) => [["Cleanse (remove sunscreen)", cleanser], ["Treat", treat], ["Moisturise", moist]];
g.SKIN = {
 oily: { name: "Oily", look: "Shine all over, visible pores, breakout-prone.",
  am: am("Gel or foaming cleanser with mild salicylic acid if tolerated","Niacinamide 4–5% serum","Light oil-free gel","Gel or fluid SPF 30+ marked non-comedogenic"),
  pm: pm("Same gentle gel cleanser","Salicylic acid 2% 2–3 nights a week; adapalene 0.1% for acne (start twice a week)","Light gel moisturiser"),
  weekly: "Clay mask once a week. Blot, don't scrub.", skip: "Harsh alcohol toners, heavy coconut oil on the face." },
 dry: { name: "Dry", look: "Tight, flaky, dull.",
  am: am("Cream or milky cleanser (or just water)","Hyaluronic acid on damp skin","Cream with ceramides or glycerin","Cream SPF 30+"),
  pm: pm("Cream cleanser","Low-strength lactic acid once a week; retinol only if tolerated","Richer ceramide cream; petrolatum on flaky spots"),
  weekly: "Hydrating mask. Lukewarm, short showers.", skip: "Foaming sulphate washes, hot water, rough scrubs." },
 combination: { name: "Combination", look: "Oily T-zone, normal or dry cheeks.",
  am: am("Mild gel cleanser","Niacinamide serum","Gel-cream; a little extra on cheeks","Fluid SPF 30+"),
  pm: pm("Mild gel cleanser","Salicylic acid on T-zone 2 nights; retinol 1–2 nights","Gel-cream"),
  weekly: "Clay mask on T-zone only.", skip: "Treating the whole face as oily." },
 normal: { name: "Normal", look: "Balanced, few breakouts or dry patches.",
  am: am("Gentle cleanser","Vitamin C 10% (antioxidant)","Light lotion","SPF 30+ broad spectrum"),
  pm: pm("Gentle cleanser","Retinol 2–3 nights a week (from mid-20s, optional)","Lotion or cream"),
  weekly: "Gentle exfoliation once a week.", skip: "Adding steps you don't need." },
 sensitive: { name: "Sensitive", look: "Stings, reddens or itches easily.",
  am: am("Fragrance-free gentle cleanser","None until calm","Fragrance-free ceramide or panthenol cream","Mineral SPF 30+ (zinc oxide / titanium dioxide)"),
  pm: pm("Fragrance-free cleanser","Nothing new; add one active at a time later","Barrier cream"),
  weekly: "No scrubs or masks while irritated.", skip: "Fragrance, essential oils, lemon, scrubs, several actives." },
};
g.CONCERNS = [
 ["Acne","Benzoyl peroxide 2.5% (short contact), adapalene 0.1%, salicylic acid","Dermatologist for cysts, scars or no change in 8–12 weeks. No retinoids if pregnant or trying."],
 ["Dark spots / tan","Daily sunscreen, niacinamide, vitamin C, azelaic acid","Avoid unprescribed 'fairness' or steroid creams."],
 ["Melasma","Tinted sunscreen with iron oxides, azelaic acid","Needs a dermatologist; hydroquinone only on prescription."],
 ["Fine lines","Sunscreen, retinol, moisturiser","Introduce retinol slowly; not in pregnancy."],
 ["Dark circles","Sleep, sunscreen, gentle moisturiser","Genetic pigment and hollows respond little to creams."],
 ["Dandruff / flaky face","Ketoconazole or zinc pyrithione shampoo","Persistent redness or scaling: see a doctor."],
 ["Body acne / heat rash","Salicylic acid wash, loose cotton, shower after sweating","Spreading ring-shaped rash is often fungal: do not use steroid creams."],
];
// ingredient, what it does, how to use, India examples (not endorsements; check current formula)
g.PRODUCTS = [
 ["Gentle cleanser","Removes oil and sunscreen","AM and PM","Cetaphil Gentle Skin Cleanser · Simple Refreshing Face Wash"],
 ["Moisturiser","Supports the skin barrier","After actives","Cetaphil Moisturising Cream · Sebamed Clear Face Care Gel · CeraVe Moisturising Cream"],
 ["Sunscreen SPF 30+","Prevents tan, spots and ageing","Two finger-lengths for face and neck; reapply every 2 h outdoors","La Shield · Re'equil · Minimalist SPF 50"],
 ["Niacinamide 4–5%","Oil, marks, barrier","Daily","Minimalist · The Derma Co"],
 ["Vitamin C 10%","Antioxidant, dullness","Morning","Minimalist · Dot & Key"],
 ["Hyaluronic acid","Hydration","On damp skin","Minimalist · The Ordinary"],
 ["Salicylic acid 2%","Unclogs pores","2–3 nights a week","Minimalist · The Derma Co"],
 ["Azelaic acid 10%","Acne, redness, pigment","Once daily","Aziderm (ask a doctor) · The Ordinary"],
 ["Adapalene 0.1%","Acne","Pea-sized at night; not in pregnancy","Adaferin (pharmacist or doctor advice)"],
 ["Retinol 0.2–0.3%","Texture, fine lines","Night, twice a week first; not in pregnancy","Minimalist · The Derma Co"],
];
// name, evidence, how, caution
g.AYUR = [
 ["Aloe vera gel","limited","Soothing layer on clean skin","Patch test; raw leaf latex can irritate, use inner gel only."],
 ["Multani mitti (fuller's earth)","limited","Weekly mask with water or rose water for oily skin; rinse before it cracks","Drying; skip for dry or sensitive skin."],
 ["Sandalwood (chandan)","limited","Thin cooling paste, 10 minutes","Fragrant; can cause allergy. Adulteration is common."],
 ["Turmeric","limited","A pinch in curd or besan for 10 minutes","Stains; contact allergy possible. Never strong amounts."],
 ["Neem","limited","Diluted neem water rinse or neem-based wash","Undiluted neem oil can irritate."],
 ["Besan + curd ubtan","limited","Gentle weekly cleanse, no hard rubbing","Scrubbing inflames acne."],
 ["Honey","limited","5–10 minute mask","Skip if allergic to bee products."],
 ["Rose water","limited","Refreshing mist","Choose alcohol-free; it does not replace moisturiser."],
 ["Coconut oil","moderate","Body moisturiser for dry skin","Can clog facial pores on oily skin."],
 ["Kumkumadi oil","limited","2–3 drops at night on dry or normal skin","Saffron products are often adulterated; not for acne-prone skin."],
];
g.AYUR_DOSHA = [
 ["Vata (dry, cool)","Warm oil massage for the body, creamy gentle cleansing, extra moisture."],
 ["Pitta (warm, reactive)","Cooling care: aloe, rose water, strict sun protection, avoid strong scrubs."],
 ["Kapha (oily, thick)","Light products, clay mask weekly, regular exercise and cleansing after sweat."],
];
g.NEVER = ["Lemon or lime on skin (burns and dark patches in sunlight)","Baking soda, toothpaste or raw garlic on pimples","Unlabelled 'herbal' fairness creams (may hide steroids or mercury)","Replacing sunscreen with any home remedy"];
})(typeof globalThis !== "undefined" ? globalThis : this);
(g => {
// Weekly rhythm of actives: Mon..Sun
g.SKIN_WEEK = {
  oily: ["Salicylic acid","Niacinamide","Adapalene / retinol","Niacinamide","Salicylic acid","Clay mask","Rest: cleanse + moisturise"],
  dry: ["Ceramide cream","Hyaluronic acid","Gentle retinol","Ceramide cream","Lactic acid","Hydrating mask","Rest: rich moisturiser"],
  combination: ["Salicylic acid (T-zone)","Niacinamide","Retinol","Niacinamide","Salicylic acid (T-zone)","Clay mask (T-zone)","Rest"],
  normal: ["Retinol","Moisturise","Retinol","Moisturise","Retinol","Gentle exfoliation","Rest"],
  sensitive: ["Barrier cream","Barrier cream","Panthenol","Barrier cream","Panthenol","Barrier cream","Rest"],
};
// name, for, ingredients, steps, caution, colour
g.MASKS = [
 ["Multani mitti & rose water","Oily, combination","1 tbsp multani mitti|1–2 tbsp rose water","Mix to a smooth paste|Apply a thin layer, avoiding eyes|Rinse after 8–10 minutes, before it cracks|Moisturise","Skip on dry or sensitive skin.","#b98a5e"],
 ["Curd & honey","Dry, normal","1 tbsp fresh curd|1 tsp honey","Stir together|Apply for 10 minutes|Rinse with cool water|Moisturise","Patch test; skip with dairy or bee allergy.","#f1d9a4"],
 ["Aloe & cucumber cooler","Sensitive, sun-warmed skin","2 tbsp aloe gel|2 tbsp grated cucumber","Blend until smooth|Chill 10 minutes|Apply for 10–15 minutes|Rinse gently","Patch test first. Not for blistered burns.","#a9d18e"],
 ["Besan & curd ubtan","Normal, oily","1 tbsp besan|1 tbsp curd|a pinch of turmeric","Make a soft paste|Apply and leave 8 minutes|Wet your fingers and lift off without scrubbing|Rinse and moisturise","Do not rub over pimples.","#e4b84a"],
 ["Oat soothing mask","Sensitive, dry","1 tbsp ground oats|2 tbsp warm water","Soak 5 minutes|Apply the creamy paste|Rinse after 10 minutes","Stop if it stings.","#d9c6a0"],
];
g.SKIN_FOOD = [["Vitamin C","amla, guava, citrus, capsicum"],["Carotenoids","carrot, papaya, pumpkin, greens"],["Healthy fats","walnut, flax, fish, seeds"],["Protein","dal, paneer, curd, eggs"],["Water","steady sips through the day"]];
})(typeof globalThis !== "undefined" ? globalThis : this);
