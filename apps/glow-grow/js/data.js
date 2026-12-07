// Glow & Grow content: the single source of truth for the app AND the PDF playbook (tools/build_pdf.mjs).
// Change a routine or product here and both stay in step.
// [[ref-id]] inside HTML becomes a numbered, clickable citation (see GG.refs).
// Prices are approximate INR street prices (Dec 2026) and change often: always check before buying.
window.GG = (() => {
  const ev = (lvl, txt) => `<span class="ev ev-${lvl}">${txt || { strong: "Strong evidence", moderate: "Moderate evidence", limited: "Limited evidence", none: "No good evidence", cosmetic: "Cosmetic only" }[lvl]}</span>`;

  const meta = {
    app: "Glow & Grow",
    full: "Glow & Grow – Personal Care Companion",
    title: "THE PERSONAL HAIR, BEARD & SKIN CARE PLAYBOOK",
    subtitle: "A Science-Based Daily Routine for Healthier Hair, Fuller Beard & Glowing Skin",
    version: "1.0",
    updated: "December 2026",
    disclaimer: "This guide is educational and does not diagnose or treat any condition. It is not a substitute for a consultation with a qualified dermatologist or doctor. Medicines named here (minoxidil, finasteride, ketoconazole, retinoids) should be started only after a dermatologist has examined you. Product prices are approximate and change often.",
  };

  // ---------- Daily checklist ----------
  // slot: morning | day | evening | night. area: hair | beard | skin | life.
  // days: weekdays it is due (0 = Sunday). fromWeek / untilWeek: routine week (week 1 = the week you start).
  // flag: only shown when that setting is on (dermatologist-guided treatments). optional: not counted in completion %.
  const slots = [
    { id: "morning", name: "Morning", time: "≈ 10 min", when: "Before office" },
    { id: "day", name: "Daytime", time: "on the go", when: "At work" },
    { id: "evening", name: "Evening", time: "≈ 10–40 min", when: "After office" },
    { id: "night", name: "Night", time: "≈ 6 min", when: "Before bed" },
  ];

  const tasks = [
    // Morning
    { id: "m-cleanse", slot: "morning", area: "skin", mins: 1, title: "Wash face & beard with gentle cleanser", how: "Lukewarm water, a coin-sized amount of cleanser, 30–60 s of gentle massage including the beard. Pat dry; don't rub." },
    { id: "m-vitc", slot: "morning", area: "skin", mins: 1, title: "Vitamin C serum (3–4 drops)", how: "On dry skin, face and neck. Weeks 1–2: Mon/Wed/Fri only to check tolerance; from week 3: daily. Mild tingling is normal; burning or redness means pause.", days: [1, 3, 5], untilWeek: 2 },
    { id: "m-vitc2", slot: "morning", area: "skin", mins: 1, title: "Vitamin C serum (3–4 drops)", how: "On dry skin, face and neck. Wait about a minute before moisturiser.", fromWeek: 3 },
    { id: "m-moist", slot: "morning", area: "skin", mins: 1, title: "Moisturiser on face, neck & beard skin", how: "A pea-to-almond amount. Push it to the skin under the beard with your fingertips, against the grain." },
    { id: "m-spf", slot: "morning", area: "skin", mins: 1, title: "Sunscreen SPF 50 PA++++ (two-finger rule)", how: "Two finger-lengths for face + neck, ears included. Apply as the last step, about 15 minutes before you step out. Every day, including cloudy days and days at the desk." },
    { id: "m-beard", slot: "morning", area: "beard", mins: 2, title: "Beard: 2–3 drops oil, then brush into shape", how: "Warm the oil in your palms, work it to the skin, then brush cheek hair downward and slightly toward the patchy areas. Cosmetic: softens hair and skin, does not add follicles." },
    { id: "m-hair", slot: "morning", area: "hair", mins: 1, title: "Hair: detangle with wide-tooth comb", how: "Start at the ends, work upward. No tight caps or tight styles. 1–2 pumps of serum on the lengths only if frizzy." },
    { id: "m-minox", slot: "morning", area: "hair", mins: 2, flag: "minox", title: "Minoxidil (AM dose) on a dry scalp", how: "Only as prescribed by your dermatologist. Dry scalp, part the hair, apply to the thinning area, wash hands, let it dry fully (≈ 30 min) before a cap or helmet." },
    { id: "m-bminox", slot: "morning", area: "beard", mins: 1, flag: "beardMinox", title: "Facial minoxidil (as your dermatologist advised)", how: "Off-label. Thin layer on the patchy cheek areas only, wash hands, keep away from eyes and pets. Skip if the skin is irritated." },
    { id: "m-fuel", slot: "morning", area: "life", mins: 0, title: "Water + protein at breakfast", how: "A glass of water on waking. Breakfast with 15–20 g protein: 2 eggs, paneer bhurji, besan chilla, sprouts, or curd with nuts." },
    // Day
    { id: "d-water", slot: "day", area: "life", mins: 0, title: "2.5–3 L water through the day", how: "Keep a 1 L bottle at your desk and finish it twice. More in summer or after exercise; pale-yellow urine is a good sign." },
    { id: "d-protein", slot: "day", area: "life", mins: 0, title: "Protein in lunch & dinner", how: "A palm of dal/rajma/chana, paneer, tofu, eggs, chicken or fish in each main meal, plus a vegetable." },
    { id: "d-spf", slot: "day", area: "skin", mins: 1, optional: true, title: "Reapply sunscreen if outdoors", how: "Before a lunch walk, commute or field visit, and every 2 hours while outdoors. A sunscreen stick or spray over the top is fine. Indoors away from windows: not needed." },
    { id: "d-move", slot: "day", area: "life", mins: 0, optional: true, title: "Stand up & walk 5 min every hour", how: "Helps circulation, posture, energy and stress. Pair it with refilling your water bottle." },
    // Evening
    { id: "e-exercise", slot: "evening", area: "life", mins: 30, title: "30 min exercise or brisk walk", how: "Any movement you will keep doing: walk, gym, cycling, yoga, badminton. Strength training 2–3×/week helps body composition." },
    { id: "e-oil", slot: "evening", area: "hair", mins: 3, days: [0], title: "Pre-wash: coconut oil on hair lengths (30–60 min)", how: "1–2 tsp, warmed, on the lengths and ends; only a little on the scalp. Wash out with shampoo. Reduces protein loss and roughness; does not regrow hair. Skip scalp oiling if you have dandruff." },
    { id: "e-wash", slot: "evening", area: "hair", mins: 6, days: [0, 1, 3, 5], title: "Shampoo the scalp, conditioner on the lengths", how: "Shampoo massaged into the scalp with fingertips (not nails), lather runs through the lengths. Rinse. Conditioner from mid-length to ends for 2–3 min, rinse with cool-to-lukewarm water. Blot with a cotton T-shirt or microfibre towel." },
    { id: "e-keto", slot: "evening", area: "hair", mins: 5, flag: "keto", days: [1, 5], title: "Ketoconazole shampoo: leave on 3–5 min", how: "Use it as the shampoo on these days only if your dermatologist confirmed dandruff or seborrhoeic dermatitis. Keep it out of the eyes. Conditioner afterwards on the lengths." },
    { id: "e-mask", slot: "evening", area: "hair", mins: 5, days: [3], optional: true, title: "Hair mask instead of conditioner (5 min)", how: "On the lengths after shampoo, 5 minutes, rinse well. For dry, rough hair; cosmetic." },
    { id: "e-minox", slot: "evening", area: "hair", mins: 2, flag: "minox", title: "Minoxidil (PM dose), at least 2 h before bed", how: "After the hair wash if it's a wash day (scalp must be dry). Applying it early lets it dry before your head touches the pillow, so less transfers to your face and bedding." },
    { id: "e-trim", slot: "evening", area: "beard", mins: 10, days: [6], title: "Trim & shape beard", how: "Same guard length everywhere first, then tidy the neckline (one-two fingers above the Adam's apple) and keep the cheek line natural or slightly lower. Don't thin the cheeks to 'match' patches." },
    { id: "e-shed", slot: "evening", area: "hair", mins: 2, days: [6], optional: true, title: "Weekly shedding check", how: "Before a wash day, comb dry hair for 60 s over a pillowcase or white towel and count the hairs. Log it in Progress. A trend over weeks matters, not one number." },
    // Night
    { id: "n-cleanse", slot: "night", area: "skin", mins: 1, title: "Cleanse: 60 seconds to remove sunscreen & pollution", how: "Massage the cleanser for a full minute so sunscreen comes off; include the beard. Pat dry." },
    { id: "n-niacin", slot: "night", area: "skin", mins: 1, fromWeek: 3, title: "Niacinamide serum (3–4 drops)", how: "On dry skin. Evens tone, supports the barrier and controls oil. From week 5 it alternates with retinol (retinol Tue/Thu/Sat)." },
    { id: "n-retinol", slot: "night", area: "skin", mins: 1, fromWeek: 5, days: [2, 4, 6], title: "Retinol, pea-size (sandwich if sensitive)", how: "Pea-size for the whole face, away from eyes, nostrils and lips. If it stings: moisturiser first, retinol, moisturiser again. Skip a night if skin is red or flaky. Increase to every other night only after a month without irritation." },
    { id: "n-moist", slot: "night", area: "skin", mins: 1, title: "Moisturiser on face & beard skin", how: "Slightly more than in the morning. On dry days a second thin layer is fine." },
    { id: "n-bminox", slot: "night", area: "beard", mins: 1, flag: "beardMinox", title: "Facial minoxidil (PM, if advised twice daily)", how: "Only if your dermatologist advised twice daily. Apply at least 1–2 h before bed; wash hands." },
    { id: "n-sleep", slot: "night", area: "life", mins: 0, title: "Screens off 30 min before bed; 7–8 h sleep", how: "Fixed sleep and wake time, cool dark room, no work chat in bed. Sleep is when skin repairs and stress hormones settle." },
  ];

  // Weekly calendar summary (also used in the PDF). 0 = Sunday.
  const week = [
    { d: 1, name: "Mon", items: ["Hair wash + conditioner", "Ketoconazole (if prescribed)", "Night: niacinamide"] },
    { d: 2, name: "Tue", items: ["No hair wash", "Night: retinol (from week 5)"] },
    { d: 3, name: "Wed", items: ["Hair wash + mask (optional)", "Night: niacinamide"] },
    { d: 4, name: "Thu", items: ["No hair wash", "Night: retinol (from week 5)"] },
    { d: 5, name: "Fri", items: ["Hair wash + conditioner", "Ketoconazole (if prescribed)", "Night: niacinamide"] },
    { d: 6, name: "Sat", items: ["Beard trim & shape", "Shedding check", "Night: retinol (from week 5)"] },
    { d: 0, name: "Sun", items: ["Coconut oil pre-wash → hair wash", "Monthly photos (first Sunday)", "Night: niacinamide"] },
  ];

  const phases = [
    { from: 1, to: 2, name: "Weeks 1–2 · Foundation", text: "Cleanser, moisturiser, sunscreen every day. Vitamin C on Mon/Wed/Fri. Hair washing rhythm and gentle handling. Take baseline photos." },
    { from: 3, to: 4, name: "Weeks 3–4 · First actives", text: "Vitamin C daily. Niacinamide every night. Watch for stinging, tightness or flaking before adding more." },
    { from: 5, to: 12, name: "Weeks 5–12 · Full routine", text: "Retinol on Tue/Thu/Sat (niacinamide on the other nights). Keep everything else the same and let it work." },
    { from: 13, to: 999, name: "Month 4 onwards · Maintain & review", text: "Review your monthly photos and scores. Discuss hair and beard response with your dermatologist at 6 months." },
  ];

  // ---------- Products ----------
  // type: cosmetic (improves look/feel) | treatment (addresses the cause; medical supervision).
  const amz = q => "https://www.amazon.in/s?k=" + encodeURIComponent(q);
  const products = [
    // Skin
    { id: "p-cleanser", area: "skin", cat: "Face cleanser", type: "cosmetic", name: "Cetaphil Gentle Skin Cleanser", ingredients: "Glycerin, niacinamide, panthenol; soap-free, fragrance-free", does: "Removes sweat, sunscreen and pollution without stripping the barrier. Also gentle enough for washing the beard.", how: "AM and PM, 30–60 s, lukewarm water.", freq: "Twice daily", who: "Normal, dry or sensitive skin", price: "₹400–1,000 (125–250 ml)", budget: "Simple Kind to Skin Refreshing Facial Wash (≈ ₹300–350)", premium: "CeraVe Hydrating Cleanser (≈ ₹1,000–1,600)", link: amz("Cetaphil Gentle Skin Cleanser") },
    { id: "p-vitc", area: "skin", cat: "Antioxidant serum (AM)", type: "cosmetic", name: "Minimalist 10% Vitamin C Face Serum", ingredients: "Ethyl ascorbic acid 10%, acetyl glucosamine", does: "Antioxidant protection under sunscreen; gradually brightens dullness and evens tone. Stable derivative, gentler than pure L-ascorbic acid.", how: "3–4 drops on dry skin before moisturiser. Store away from heat and sunlight; replace if it turns dark orange.", freq: "Mornings (3×/week for 2 weeks, then daily)", who: "Most skin types; first serum for beginners", price: "≈ ₹550–700 (30 ml)", budget: "Same product is the budget pick", premium: "La Roche-Posay Pure Vitamin C10 Serum (≈ ₹3,000+)", link: amz("Minimalist 10% Vitamin C serum") },
    { id: "p-moist", area: "skin", cat: "Moisturiser", type: "cosmetic", name: "Re'equil Ceramide & Hyaluronic Acid Moisturiser", ingredients: "Ceramides, hyaluronic acid, glycerin; fragrance-free", does: "Hydrates and repairs the skin barrier so actives are tolerated; light enough for Indian humidity.", how: "Pea-to-almond amount, AM and PM, including the skin under the beard.", freq: "Twice daily", who: "Normal, combination or dry skin", price: "≈ ₹500–650 (50 g)", budget: "Cetaphil Moisturising Lotion (≈ ₹350–450 for small sizes)", premium: "CeraVe Moisturising Cream (≈ ₹1,000–1,600)", link: amz("Re'equil Ceramide Hyaluronic Acid Moisturiser") },
    { id: "p-spf", area: "skin", cat: "Sunscreen SPF 50 PA++++", type: "cosmetic", name: "Re'equil Ultra Matte Dry Touch Sunscreen Gel SPF 50 PA++++", ingredients: "Broad-spectrum UV filters, matte gel base", does: "Prevents tanning, sun spots and UV ageing: the single most effective 'glow' product. Matte finish suits a beard and humid weather.", how: "Two finger-lengths for face + neck + ears, last step of the morning, ~15 min before going out. Reapply every 2 h outdoors.", freq: "Every morning; reapply outdoors", who: "Normal to oily skin", price: "≈ ₹600–850 (50 g)", budget: "Minimalist SPF 50 PA++++ Sunscreen (≈ ₹400–500)", premium: "La Roche-Posay Anthelios UVMune 400 Invisible Fluid SPF 50+ (≈ ₹2,000+)", link: amz("Re'equil Ultra Matte Dry Touch Sunscreen SPF 50") },
    { id: "p-niacin", area: "skin", cat: "Treatment serum (PM)", type: "cosmetic", name: "Minimalist 5% Niacinamide Serum", ingredients: "Niacinamide 5%", does: "Evens tone, softens post-acne marks and tanning, supports the barrier, reduces oiliness.", how: "3–4 drops at night before moisturiser (non-retinol nights from week 5).", freq: "Nightly from week 3", who: "All skin types; choose 10% + zinc only for very oily skin", price: "≈ ₹500–600 (30 ml)", budget: "Same product", premium: "The Ordinary Niacinamide 10% + Zinc 1% (≈ ₹600–800)", link: amz("Minimalist Niacinamide serum") },
    { id: "p-retinol", area: "skin", cat: "Retinoid (PM)", type: "cosmetic", name: "Minimalist Retinol 0.3% + Q10", ingredients: "Retinol 0.3%, coenzyme Q10", does: "Speeds cell turnover: smoother texture, fewer clogged pores, gradual brightness. Makes skin more sun-sensitive, so sunscreen is non-negotiable.", how: "Pea-size for the whole face, 3 nights/week from week 5. Sandwich between moisturiser if it stings.", freq: "Tue/Thu/Sat nights", who: "Adults with texture, dullness or clogged pores. Not on sunburnt, broken or eczema-prone skin; not to be used during pregnancy.", price: "≈ ₹600–700 (30 ml)", budget: "Same product", premium: "The Ordinary Granactive Retinoid 2% Emulsion (≈ ₹900–1,100)", link: amz("Minimalist Retinol 0.3% Q10") },
    { id: "p-arbutin", area: "skin", cat: "Optional: uneven tone", type: "cosmetic", name: "Minimalist 2% Alpha Arbutin Serum", ingredients: "Alpha arbutin 2%, hyaluronic acid", does: "Optional add-on after week 8 if tanning or patchy tone persists despite daily sunscreen. Fades excess pigment; does not change your natural skin colour.", how: "2–3 drops AM (under sunscreen) or on niacinamide nights. Introduce alone for 2 weeks.", freq: "Optional, once daily", who: "Uneven tone, stubborn tan lines, marks", price: "≈ ₹500–600 (30 ml)", budget: "Skip it: sunscreen + niacinamide already cover most of this", premium: "Minimalist Azelaic Acid 10% as an alternative (≈ ₹500–600)", link: amz("Minimalist Alpha Arbutin 2%") },
    // Hair
    { id: "p-shampoo", area: "hair", cat: "Gentle shampoo", type: "cosmetic", name: "Sebamed Everyday Shampoo", ingredients: "Mild surfactants, pH 5.5", does: "Cleans scalp oil, sweat and pollution without over-drying already dry, rough lengths.", how: "Scalp only, fingertip massage 1 min, rinse. Let the lather clean the lengths.", freq: "3–4×/week (Mon/Wed/Fri/Sun)", who: "Normal scalp with dry lengths", price: "≈ ₹450–650 (200 ml)", budget: "Dove Intense Repair Shampoo (≈ ₹200–350)", premium: "Bioderma Node Fluide Shampoo (≈ ₹1,200–1,600)", link: amz("Sebamed Everyday Shampoo") },
    { id: "p-keto", area: "hair", cat: "Medicated shampoo (when indicated)", type: "treatment", name: "Ketoconazole 2% shampoo (e.g. Nizral, Ketomac)", ingredients: "Ketoconazole 2% (antifungal)", does: "Treats dandruff and seborrhoeic dermatitis, which inflame the scalp and can worsen shedding. Small studies suggest a modest benefit in pattern hair loss as an add-on.", how: "Lather on the scalp, leave 3–5 min, rinse. Use instead of your regular shampoo on Mon/Fri.", freq: "2×/week while flaking; then as advised", who: "Only if you have flaking/itch confirmed by a dermatologist. Not needed for a normal scalp.", price: "≈ ₹250–450 (50–100 ml)", budget: "Pharmacy generic ketoconazole 2%", premium: "Scalpe Plus (ketoconazole + zinc pyrithione, ≈ ₹350–450)", link: amz("Ketoconazole 2% shampoo") },
    { id: "p-antifall", area: "hair", cat: "'Anti-hair-fall' shampoo", type: "cosmetic", name: "Not recommended as a treatment", ingredients: "Usually proteins, peptides, onion/caffeine extracts", does: "Shampoo stays on the scalp for a minute, so it can reduce breakage (hair that snaps) but cannot meaningfully change follicle shedding or density. If you like one, treat it as your gentle shampoo, not as therapy.", how: "As a regular shampoo.", freq: "—", who: "Optional", price: "₹200–900", budget: "Your gentle shampoo already does the job", premium: "—", link: "" },
    { id: "p-cond", area: "hair", cat: "Conditioner (dry, rough hair)", type: "cosmetic", name: "L'Oréal Paris Total Repair 5 Conditioner", ingredients: "Conditioning agents, ceramide-like lipids, silicones", does: "Smooths the cuticle: less friction, tangling and breakage; softer, shinier hair.", how: "Mid-length to ends after every wash, 2–3 min, rinse.", freq: "Every wash", who: "Dry, rough or frizzy hair", price: "≈ ₹250–400 (180 ml)", budget: "Dove Intense Repair Conditioner (≈ ₹200–300)", premium: "Bioderma / salon-grade bond-repair conditioners (₹1,000+)", link: amz("L'Oreal Total Repair 5 Conditioner") },
    { id: "p-serum", area: "hair", cat: "Hair serum (leave-in)", type: "cosmetic", name: "Livon Serum", ingredients: "Silicones (cyclopentasiloxane, dimethiconol), vitamin E", does: "Coats lengths to cut frizz and add shine; protects against friction and heat. Purely cosmetic.", how: "1–2 pumps on damp or dry lengths, never on the scalp.", freq: "As needed", who: "Frizzy, rough lengths", price: "≈ ₹150–300 (100 ml)", budget: "Same product", premium: "L'Oréal Paris Extraordinary Oil Serum (≈ ₹500–700)", link: amz("Livon hair serum") },
    { id: "p-oil", area: "hair", cat: "Hair oil (pre-wash)", type: "cosmetic", name: "Parachute 100% Pure Coconut Oil", ingredients: "Coconut oil (lauric acid triglyceride)", does: "Penetrates the hair shaft and reduces protein loss during washing and combing [[coconut]]. Improves roughness. Does not regrow hair.", how: "1–2 tsp on lengths 30–60 min before Sunday's wash. Not overnight on the scalp if you get dandruff.", freq: "Weekly (Sunday)", who: "Dry, rough hair", price: "≈ ₹100–250", budget: "Same product", premium: "Any cold-pressed virgin coconut oil (≈ ₹300–500)", link: amz("Parachute coconut oil") },
    { id: "p-mask", area: "hair", cat: "Hair mask (optional)", type: "cosmetic", name: "L'Oréal Paris Total Repair 5 Repairing Mask", ingredients: "Rich conditioning agents, lipids", does: "Deeper conditioning once a week for dry, rough hair.", how: "Wednesday instead of conditioner, 5 min on lengths, rinse.", freq: "Weekly, optional", who: "Very dry or rough hair", price: "≈ ₹350–650 (200 ml)", budget: "Leave your conditioner on for 5 minutes", premium: "Salon bond-repair masks (₹1,200+)", link: amz("L'Oreal Total Repair 5 hair mask") },
    { id: "p-minox", area: "hair", cat: "Scalp treatment (medical)", type: "treatment", name: "Minoxidil 5% topical (e.g. Mintop 5% / Mintop Forte Foam, Tugain 5%)", ingredients: "Minoxidil 5% (solution or foam)", does: "The best-studied topical treatment for male pattern hair loss: lengthens the growth phase and enlarges thinned follicles [[aad-mphl]]. Works only while used.", how: "Only after a dermatologist confirms the diagnosis and dose: typically 1 ml solution (or half a capful of foam) to a dry scalp twice daily. Foam suits people irritated by the solution.", freq: "Daily, long-term, as prescribed", who: "Men with pattern thinning, after medical evaluation", price: "≈ ₹600–1,000 (60 ml, ~1 month)", budget: "Pharmacy generic minoxidil 5%", premium: "Foam formulations (≈ ₹900–1,400)", link: amz("Minoxidil 5% topical solution") },
    // Beard
    { id: "p-beardoil", area: "beard", cat: "Beard oil", type: "cosmetic", name: "Cold-pressed jojoba oil (plain, any reputable brand)", ingredients: "Jojoba oil (sebum-like wax ester)", does: "Softens beard hair and the skin underneath, reduces itch and flaking, makes hair lie flatter so coverage looks fuller. Branded 'beard growth oils' are carrier oils plus fragrance: no proven effect on density.", how: "2–3 drops after the moisturiser, worked to the skin, then brush.", freq: "Every morning", who: "Anyone with a beard; fragrance-free if your skin is sensitive", price: "≈ ₹300–500 (50–100 ml)", budget: "A few drops of your coconut oil (heavier)", premium: "Any fragrance-light beard oil you enjoy", link: amz("cold pressed jojoba oil") },
    { id: "p-brush", area: "beard", cat: "Beard brush & trimmer", type: "cosmetic", name: "Boar-bristle beard brush + trimmer with 0.5 mm steps", ingredients: "—", does: "Brushing trains cheek hair to cover patches; a trimmer with fine length steps lets you keep an even length and fade the edges.", how: "Brush daily; trim Saturday.", freq: "Daily / weekly", who: "Everyone growing a beard", price: "Brush ≈ ₹300–700; trimmer ≈ ₹1,200–3,500", budget: "Wide-tooth comb + basic trimmer", premium: "Trimmer with 0.2 mm precision and a detail head", link: amz("boar bristle beard brush") },
    { id: "p-bminox", area: "beard", cat: "Facial minoxidil (off-label)", type: "treatment", name: "Minoxidil (strength chosen by your dermatologist)", ingredients: "Minoxidil (trials used 3% lotion)", does: "One randomised placebo-controlled trial in men found more facial hairs after 16 weeks with 3% minoxidil twice daily [[beard2016]]. Off-label use: not approved for the face.", how: "Only if a dermatologist recommends it after examining you. Thin layer on patches, wash hands, keep away from eyes and pets.", freq: "As advised (once or twice daily)", who: "Adults with patchy cheeks who accept the risks and long-term commitment", price: "Same as scalp minoxidil", budget: "—", premium: "—", link: "" },
  ];

  // ---------- Evidence table ----------
  const evidence = [
    { t: "Topical minoxidil", for: "Pattern hair loss", lvl: "strong", note: "Approved (FDA) for male pattern hair loss; results in 6–12 months; stops working after you stop [[aad-mphl]][[bad-pil]]" },
    { t: "Oral finasteride", for: "Pattern hair loss", lvl: "strong", note: "Prescription only; blocks DHT; needs medical supervision for side effects [[harvard-hl]][[patient]]" },
    { t: "Microneedling + minoxidil (clinic)", for: "Pattern hair loss", lvl: "moderate", note: "Several trials (many from India) show better hair counts than minoxidil alone; protocols vary [[dhurat]][[kumar]][[mn-meta]]" },
    { t: "PRP injections", for: "Pattern hair loss", lvl: "moderate", note: "Helpful for some as an add-on; needs repeat sessions; protocols not standardised [[aad-mphl]][[prp]]" },
    { t: "Low-level laser devices", for: "Pattern hair loss", lvl: "moderate", note: "FDA-cleared devices exist; modest effect; cost and consistency are the barriers" },
    { t: "Ketoconazole 2% shampoo", for: "Dandruff / seb. dermatitis", lvl: "strong", note: "Established antifungal for scalp flaking; for hair loss itself only small studies (limited)" },
    { t: "Rosemary oil", for: "Pattern hair loss", lvl: "limited", note: "One 6-month trial vs 2% minoxidil (the weaker strength); small, not blinded well; irritation possible [[panahi]]" },
    { t: "Coconut oil", for: "Dry, rough hair", lvl: "cosmetic", note: "Reduces protein loss and breakage; not a regrowth treatment [[coconut]]" },
    { t: "Hair growth serums (redensyl, capixyl, procapil, peptides)", for: "Pattern hair loss", lvl: "limited", note: "Mostly manufacturer-funded or in-vitro data; not a substitute for minoxidil" },
    { t: "Biotin supplements", for: "Hair loss (no deficiency)", lvl: "none", note: "Deficiency is rare; extra biotin can falsify thyroid and heart lab tests [[fda-biotin]]" },
    { t: "Onion juice, aloe, egg, 'DHT-blocker' shampoos", for: "Hair loss", lvl: "none", note: "Weak or no clinical evidence; onion juice can irritate the scalp" },
    { t: "Topical minoxidil on beard (off-label)", for: "Patchy beard", lvl: "moderate", note: "Randomised trials: 3% twice daily increased facial hair at 12–16 weeks; small studies, short follow-up [[beard2016]][[beard2026]]" },
    { t: "Beard 'growth' oils", for: "Patchy beard", lvl: "none", note: "No trials showing new follicles; cosmetic softening only" },
    { t: "Derma rolling the beard at home", for: "Patchy beard", lvl: "limited", note: "Little direct evidence; infection, scarring and acne-flare risk without supervision" },
    { t: "Daily broad-spectrum sunscreen", for: "Tan, dullness, pigment, ageing", lvl: "strong", note: "Prevents UV darkening and photo-ageing; most people under-apply [[aad-sun]][[aad-sunfaq]]" },
    { t: "Retinoids", for: "Texture, clogged pores, photo-ageing", lvl: "strong", note: "Prescription tretinoin/adapalene have the most data; OTC retinol is gentler and slower" },
    { t: "Niacinamide, vitamin C, azelaic acid, alpha arbutin", for: "Uneven tone, dullness", lvl: "moderate", note: "Good supporting trials; they help only on top of daily sunscreen" },
    { t: "Skin 'fairness'/bleaching creams, steroid creams", for: "Complexion", lvl: "none", note: "Unsafe: steroid combinations cause thinning, acne, redness and rebound darkening. Avoid." },
  ];

  // ---------- Long-form guide (app library pages + PDF chapters) ----------
  const guide = {
    hair: {
      title: "Hair Care & Density Recovery", short: "Hair", color: "green",
      intro: "Your story — denser hair before, heavy shedding after moving to a city, now visibly less hair with dry, rough lengths — fits several possible causes, and more than one can happen together. This chapter helps you tell them apart, protect the hair you have, and know when treatment needs a dermatologist. It does not diagnose you.",
      sections: [
        { id: "h-shed-vs-thin", title: "Shedding vs. thinning: two different problems", html: `
<p><b>Shedding</b> means more hairs falling out from the root (each with a small white bulb). Losing about 50–100 hairs a day is normal; much more than that for weeks is excessive shedding, called <b>telogen effluvium</b> [[aad-shed]].</p>
<p><b>Thinning</b> means each hair grows back finer and shorter, and the scalp shows more — usually at the temples, front or crown. This is typical of <b>male pattern hair loss</b> (androgenetic alopecia), which develops slowly over years [[patient]].</p>
<table><tr><th></th><th>Shedding (telogen effluvium)</th><th>Pattern thinning</th></tr>
<tr><td>Onset</td><td>Sudden, 2–4 months after a trigger</td><td>Gradual, over years</td></tr>
<tr><td>Where</td><td>Diffuse, whole scalp</td><td>Temples, front, crown</td></tr>
<tr><td>Hair on the floor</td><td>Clearly more (clumps in the shower)</td><td>Not dramatically more</td></tr>
<tr><td>New hairs</td><td>Normal thickness</td><td>Finer, shorter, lighter</td></tr>
<tr><td>Course</td><td>Usually settles in 6–9 months once the trigger passes [[aad-shed]]</td><td>Progresses without treatment</td></tr></table>
<p>Many men have both: a move, a new job, poor sleep or diet changes trigger shedding that <i>unmasks</i> early pattern thinning. That's why the plan below covers both.</p>` },
        { id: "h-causes", title: "Possible causes (don't assume it's the water)", html: `
<ul>
<li><b>Male pattern hair loss</b> — genetic sensitivity of scalp follicles to DHT. By far the commonest cause in men; can start in the 20s [[aad-mphl]][[harvard-hl]].</li>
<li><b>Telogen effluvium</b> — shedding 2–4 months after stress, illness or fever (including dengue, typhoid, COVID), crash dieting, major life changes, or some medicines [[harvard-te]][[cc-te]].</li>
<li><b>Nutrition</b> — low iron stores (ferritin), low protein or calories, vitamin D or B12 deficiency (common in vegetarians), rarely zinc [[nhs-hairloss]].</li>
<li><b>Thyroid problems</b> — both under- and over-active thyroid cause diffuse shedding, often with tiredness, weight or temperature changes.</li>
<li><b>Scalp conditions</b> — dandruff/seborrhoeic dermatitis, psoriasis, fungal infection (tinea capitis), folliculitis. Itching, scaling, redness or pain point here.</li>
<li><b>Alopecia areata</b> — sudden smooth round patches (scalp or beard). Autoimmune; needs a dermatologist.</li>
<li><b>Hair damage</b> — hard water, chlorine, heat and rough towelling make hair <i>dry, rough and breakable</i>. Broken hairs (no bulb) make hair look thinner but don't kill follicles.</li>
<li><b>Environment</b> — hard water and pollution are linked to dryness and scalp irritation; good evidence that they cause permanent hair loss is lacking. Treat them as aggravators, not the main suspect.</li>
<li><b>Other</b> — smoking, heavy alcohol, some medicines (e.g. isotretinoin, anabolic steroids, some antidepressants), anaemia, chronic illness.</li></ul>` },
        { id: "h-checklist", title: "Self-check: which pattern fits you?", html: `
<p>Tick what applies, then take this list to your dermatologist. It speeds up the visit; it is not a diagnosis.</p>
<table><tr><th>If you notice…</th><th>It points towards…</th></tr>
<tr><td>Receding temples, thinning crown, finer hairs, father/maternal relatives balding</td><td>Pattern hair loss</td></tr>
<tr><td>Sudden heavy shedding 2–4 months after illness, fever, stress, diet change or relocation</td><td>Telogen effluvium</td></tr>
<tr><td>Tiredness, breathlessness, pale skin, vegetarian diet, low appetite</td><td>Iron / B12 deficiency, anaemia</td></tr>
<tr><td>Weight change, feeling cold or hot, palpitations, constipation, dry skin</td><td>Thyroid problem</td></tr>
<tr><td>Itch, flakes, greasy scales, redness</td><td>Seborrhoeic dermatitis / dandruff</td></tr>
<tr><td>Round smooth bald patches (scalp or beard), sometimes nail pitting</td><td>Alopecia areata — see a dermatologist</td></tr>
<tr><td>Pain, burning, pus, scarring, shiny skin with no follicles</td><td>Infection or scarring alopecia — see a dermatologist promptly</td></tr>
<tr><td>Broken short hairs, rough dry lengths, no bulbs</td><td>Breakage from damage (cosmetic fix)</td></tr></table>` },
        { id: "h-when-doctor", title: "When to see a dermatologist", html: `
<div class="warn"><b>See a dermatologist (not a commercial hair clinic first) if:</b>
<ul><li>shedding is heavy or has lasted more than 3 months;</li><li>you see bald patches, or hair comes out in clumps;</li><li>your scalp itches, burns, hurts, is red, scaly or has pus;</li><li>there is scarring or shiny skin where hair used to be;</li><li>hair loss comes with weight change, tiredness, fever or other symptoms;</li><li>you are considering minoxidil, finasteride, microneedling or PRP;</li><li>it is affecting your mood or confidence.</li></ul></div>
<p>NHS guidance is to get a medical opinion on the cause before going to a commercial clinic [[nhs-hairloss]]. In India, a dermatologist (MD Dermatology / DVL) can examine your scalp with a dermoscope (trichoscopy) and order tests only if needed.</p>` },
        { id: "h-daily", title: "The daily routine", html: `
<ul>
<li><b>Handling:</b> detangle with a wide-tooth comb from the ends up; never comb hard when wet. Avoid tight caps, helmets worn for hours without a liner, and tight styles.</li>
<li><b>Scalp hygiene:</b> sweat, sebum and pollution build up, especially after a commute. Washing more often does <i>not</i> cause hair fall — the hairs that come out were already shed.</li>
<li><b>Protection:</b> heat tools on low or not at all; cap or scarf in harsh sun or on a bike; no bleaching or chemical straightening while you're trying to recover density.</li>
<li><b>Nutrition & hydration:</b> protein in every main meal, 2.5–3 L water (see Nutrition).</li></ul>` },
        { id: "h-weekly", title: "The weekly routine", html: `
<ul>
<li><b>Shampoo 3–4×/week</b> (Mon/Wed/Fri/Sun) for a normal scalp in a polluted, humid city; daily is fine if you sweat a lot. Massage the scalp with fingertips; the lather cleans the lengths.</li>
<li><b>Conditioner every wash</b>, mid-length to ends, 2–3 minutes. This is the main fix for dry, rough hair.</li>
<li><b>Coconut oil pre-wash on Sunday</b>, 30–60 min, mainly on lengths: lab studies show it reduces protein loss during washing [[coconut]]. Oiling does not regrow hair, and heavy scalp oiling can worsen dandruff.</li>
<li><b>Mask on Wednesday</b> (optional) instead of conditioner.</li>
<li><b>Scalp care:</b> ketoconazole 2% shampoo twice a week only if a dermatologist confirms flaking/seborrhoeic dermatitis.</li>
<li><b>Hard water:</b> if your tap water leaves white residue, a shower filter or a final rinse with filtered/RO water can reduce roughness. Helpful for feel; not a hair-loss cure.</li></ul>` },
        { id: "h-monthly", title: "Monthly monitoring", html: `
<ul>
<li><b>Photos (first Sunday):</b> same room, same light, dry unstyled hair, same distance. Shots: front hairline, top (parted in the middle), crown, both temples. The app keeps them on your phone only.</li>
<li><b>Shedding:</b> the weekly 60-second comb count, logged in the app. Watch the trend over 4–8 weeks.</li>
<li><b>Density self-score (1–10):</b> how much scalp shows under the bathroom light. Honest, not hopeful.</li>
<li><b>Review at 6 months</b> with your dermatologist; changes are too slow to judge month to month.</li></ul>` },
        { id: "h-minox", title: "Minoxidil: what to know", html: `
<p>${ev("strong")} Topical minoxidil is one of two medicines with strong evidence for male pattern hair loss [[aad-mphl]][[harvard-hl]].</p>
<ul>
<li><b>How it's used:</b> AAD guidance is twice a day, every day, on the scalp [[aad-mphl]]. 5% is more effective than 2% in men [[patient]]. Foam suits people whose scalp reacts to the solution (often the propylene glycol).</li>
<li><b>Timeline:</b> shedding may increase in the first weeks as old hairs make way [[bad-pil]]; visible results can take 6–12 months [[aad-mphl]]. Some men respond well, some barely at all.</li>
<li><b>It must be continued:</b> benefit lasts only as long as you use it; stopping usually loses the gained hair over a few months [[bad-pil]].</li>
<li><b>Side effects:</b> scalp itch, dryness, flaking or redness; unwanted hair on the forehead/face from transfer; rarely dizziness, palpitations, swelling of ankles or unusual headache — stop and see a doctor if these occur.</li>
<li><b>Pets:</b> minoxidil is highly toxic to cats (and harmful to dogs). Let it dry, wash hands, don't let pets lick your scalp, pillow or hands.</li>
<li><b>Not for self-medication:</b> confirm the diagnosis with a dermatologist first; shedding from a thyroid problem or iron deficiency needs that cause treated.</li></ul>` },
        { id: "h-fin", title: "Finasteride (medical supervision required)", html: `
<p>${ev("strong")} Finasteride tablets reduce DHT and slow or partly reverse pattern hair loss in many men; roughly 1 in 3 to 1 in 6 regrow enough to find it worthwhile [[patient]]. It is <b>prescription-only</b>; this guide does not recommend starting it on your own.</p>
<ul><li>Possible side effects include reduced libido, erectile or ejaculatory changes and mood changes; most resolve on stopping, but discuss persistent symptoms with your doctor.</li>
<li>It lowers PSA values (relevant for later prostate testing). Women who are or may become pregnant must not handle crushed or broken tablets.</li>
<li>Like minoxidil, benefit is lost when stopped [[patient]]. Topical finasteride exists; ask your dermatologist whether it suits you.</li></ul>` },
        { id: "h-mn", title: "Microneedling / derma rolling", html: `
<p>${ev("moderate")} In Indian trials, weekly clinic microneedling added to minoxidil gave better hair counts than minoxidil alone [[dhurat]][[kumar]]; a 2025 meta-analysis supports the combination, with protocols varying widely [[mn-meta]].</p>
<div class="warn"><b>Safety rules</b><ul>
<li><b>Get it done by, or exactly as instructed by, a dermatologist.</b> This guide does not recommend unsupervised or aggressive home microneedling: infection, scarring, folliculitis and spreading of skin infections are real risks.</li>
<li><b>Never apply minoxidil immediately after needling.</b> Micro-channels let much more drug into the bloodstream (dizziness, palpitations) and cause stinging and contact dermatitis. Clinics usually advise waiting at least 24 hours before restarting it.</li>
<li><b>Intervals:</b> studies used sessions once a week to once every two weeks [[dhurat]][[mn-depth]]. More often is not better; skin needs time to heal.</li>
<li><b>Sterility:</b> single-person device, disinfected with 70% isopropyl alcohol before and after, replaced when blunt; never on broken, inflamed or infected skin, active acne or psoriasis.</li></ul></div>` },
        { id: "h-other", title: "Ketoconazole, serums, rosemary & clinic treatments", html: `
<ul>
<li><b>Ketoconazole 2% shampoo</b> ${ev("strong", "Strong for dandruff")} — use when dandruff or seborrhoeic dermatitis is present; for hair loss itself the data are limited.</li>
<li><b>Hair growth serums</b> ${ev("limited")} — redensyl, capixyl, procapil, anagain and peptide blends have mostly lab or company-funded studies. Pleasant to use; don't let them replace a proven treatment.</li>
<li><b>Rosemary oil</b> ${ev("limited")} — the popular claim rests on one trial comparing it with 2% minoxidil over 6 months; neither group changed at 3 months, both improved at 6 [[panahi]]. 2% is the weaker strength, so it's not proof of "as good as minoxidil". If you try it, dilute it (a few drops in a carrier oil) and stop if the scalp gets irritated.</li>
<li><b>Onion juice, egg, aloe, curry leaves</b> ${ev("none")} — little or no clinical evidence; onion juice can irritate.</li>
<li><b>PRP</b> ${ev("moderate")} — your blood's platelet-rich plasma injected into the scalp; not permanent, maintenance sessions needed [[aad-mphl]]. Choose a dermatologist, not a salon.</li>
<li><b>Hair transplant</b> — permanent for areas that are already bald, done by a qualified surgeon; you still need medical therapy to protect non-transplanted hair.</li></ul>` },
      ],
    },
    beard: {
      title: "Beard Density & Patchy Cheeks", short: "Beard", color: "blue",
      intro: "Good growth on the chin with sparse cheeks is extremely common. It is usually genetics and timing, not a deficiency. Here is what can and can't change it.",
      sections: [
        { id: "b-why", title: "Why cheeks grow less than the chin", html: `
<ul><li><b>Follicle density is genetic.</b> Cheeks simply have fewer follicles in many men, especially in some families and ethnic groups; no product creates new follicles.</li>
<li><b>Androgen sensitivity.</b> Beard follicles respond to testosterone and DHT. The chin and moustache respond earlier and more strongly than the cheeks. Normal testosterone is the rule: patchy cheeks are rarely a sign of low hormones.</li>
<li><b>Maturation.</b> Facial hair keeps filling in through the 20s and often into the early 30s. Many men see cheeks thicken over several years.</li>
<li><b>When to get checked:</b> sudden round bald patches in a previously full beard suggest alopecia areata; generally sparse body hair with low energy and low libido can be discussed with a doctor.</li></ul>` },
        { id: "b-oils", title: "Can oils increase beard density?", html: `
<p>${ev("none")} No controlled trial shows beard oils, onion, castor, coconut or 'growth' blends add follicles or density. Oils soften hair and skin, reduce itch and help the beard lie flatter, which <i>looks</i> fuller. That is worth having, but it's cosmetic.</p>` },
        { id: "b-minox", title: "Minoxidil on the beard: evidence and risks", html: `
<p>${ev("moderate")} A randomised, double-blind trial in 48 men found 3% minoxidil lotion twice daily increased facial hair counts versus placebo at 16 weeks [[beard2016]][[drugs-beard]]; a 2026 trial in transgender men on testosterone found similar gains in density at 12 weeks [[beard2026]]. Trials are small and short.</p>
<div class="warn"><b>Facial minoxidil is off-label</b> (approved only for the scalp) and needs a dermatologist's assessment first.<ul>
<li><b>Irritation</b>: dryness, redness, flaking and itch are the commonest effects; foam is often gentler.</li>
<li><b>Unwanted hair</b> on the forehead, around the eyes or on the neck from spreading or transfer.</li>
<li><b>Systemic effects</b>: the face absorbs more than the scalp; dizziness, palpitations, headache or ankle swelling mean stop and see a doctor.</li>
<li><b>Shedding</b> in the first months can happen; new hairs start fine (vellus) and may or may not become thick.</li>
<li><b>Pets</b>: highly toxic to cats; don't let pets lick your face; wash hands; avoid face-to-pillow contact until dry.</li>
<li><b>Commitment</b>: months of twice-daily use; some gains can fade after stopping — long-term data are lacking.</li></ul></div>
<p>This guide does not promise beard growth. If a dermatologist recommends it, turn on “Facial minoxidil” in the app's settings to add it to your checklist.</p>` },
        { id: "b-mn", title: "Microneedling the beard", html: `
<p>${ev("limited")} Evidence comes mostly from scalp studies and small case series. On the face the risks — infection, acne flares, post-inflammatory dark marks (common in Indian skin), scarring — are real. Consider it only as a dermatologist-performed procedure; never combine with minoxidil the same day.</p>` },
        { id: "b-care", title: "Washing, moisturising and grooming", html: `
<ul>
<li><b>Wash</b> with your gentle face cleanser morning and night; no separate beard wash needed. Hot water and harsh soap dry the skin and cause beard dandruff.</li>
<li><b>Moisturise the skin under the beard</b> with your face moisturiser, then 2–3 drops of oil.</li>
<li><b>Beard dandruff/itch</b> that doesn't settle in two weeks is often seborrhoeic dermatitis; ask your dermatologist (ketoconazole is often used).</li>
<li><b>Grow it out 4–6 weeks</b> before judging; longer hair covers gaps that stubble shows.</li>
<li><b>Keep length even</b> with a guard first; trimming the full areas shorter to match patches only makes the whole beard thinner.</li>
<li><b>Brush cheek hair</b> downward and toward the patches daily.</li>
<li><b>Lower or soften the cheek line</b> rather than a sharp high line, which highlights sparseness.</li>
<li><b>Choose a style</b> that leans on your strengths: short boxed beard, goatee/anchor with stubble on the cheeks, or a 3–5 mm stubble where patches are least visible.</li>
<li><b>Fade the edges</b> (shorter at the top of the cheeks, fuller at the jaw) so gaps blend.</li></ul>` },
        { id: "b-routine", title: "Beard routine", html: `
<table><tr><th>Morning (≈ 3 min)</th><th>Night (≈ 2 min)</th></tr>
<tr><td>1. Cleanse face and beard (shared with skincare)<br>2. Moisturiser to the skin under the beard<br>3. 2–3 drops oil, brush into shape</td><td>1. Gentle cleanse (shared with skincare)<br>2. Moisturiser<br>3. Facial minoxidil only if a dermatologist prescribed it, ≥1–2 h before bed</td></tr></table>
<p><b>Weekly (Saturday):</b> trim with a guard, tidy neckline and cheek line, check for patches or irritation.</p>` },
        { id: "b-track", title: "3 · 6 · 12-month progress framework", html: `
<table><tr><th>Checkpoint</th><th>What to assess</th><th>Realistic expectation</th></tr>
<tr><td>Baseline</td><td>Photos: front, left cheek, right cheek, under-jaw; same light and length (after 2 weeks' growth)</td><td>—</td></tr>
<tr><td>3 months</td><td>Skin comfort, itch, coverage score (1–10), grooming style</td><td>Grooming and length already change how full it looks. Any treatment: too early to judge; check tolerance.</td></tr>
<tr><td>6 months</td><td>Cheek coverage and hair thickness scores vs baseline photos</td><td>If on dermatologist-guided minoxidil: first fair assessment. Natural maturation may show slowly.</td></tr>
<tr><td>12 months</td><td>Compare baseline vs month 12 side by side</td><td>Decide with your dermatologist whether to continue, stop or try another approach. Some men see real change; some see little.</td></tr></table>` },
      ],
    },
    skin: {
      title: "Skincare for Healthy, Glowing Skin", short: "Skin", color: "beige",
      intro: "Glow comes from a healthy barrier, even tone and protection from sun — not from bleaching. The routine is four steps in the morning and three at night, with actives introduced one at a time.",
      sections: [
        { id: "s-am", title: "Morning routine (≈ 4 min)", html: `
<table><tr><th>Step</th><th>Amount</th><th>Wait</th></tr>
<tr><td>1. Gentle cleanser</td><td>Coin-size, 30–60 s</td><td>Pat dry</td></tr>
<tr><td>2. Vitamin C serum</td><td>3–4 drops</td><td>≈ 1 min</td></tr>
<tr><td>3. Moisturiser</td><td>Pea-to-almond</td><td>1–2 min</td></tr>
<tr><td>4. Sunscreen SPF 50 PA++++</td><td>Two finger-lengths (≈ ¼ tsp) for face + neck</td><td>15 min before going out</td></tr></table>
<p><b>Sunscreen is the step that matters most.</b> Use broad-spectrum protection every day, even on cloudy days, and reapply about every two hours when outdoors [[aad-sunfaq]]. For the face, dermatologists suggest roughly a teaspoon — the length of your index and middle fingers [[aad-sun-tips]]. Most people apply a quarter to half of what's needed, so measure. A tinted sunscreen with iron oxides also protects against visible light, which helps prevent dark spots [[aad-sun]].</p>` },
        { id: "s-pm", title: "Night routine (≈ 3 min)", html: `
<table><tr><th>Step</th><th>When</th></tr>
<tr><td>1. Gentle cleanser (a full 60 s)</td><td>Every night</td></tr>
<tr><td>2a. Niacinamide</td><td>From week 3 (on non-retinol nights from week 5)</td></tr>
<tr><td>2b. Retinol, pea-size</td><td>From week 5: Tue / Thu / Sat</td></tr>
<tr><td>3. Moisturiser</td><td>Every night</td></tr>
<tr><td>4. Optional</td><td>After week 8 only: alpha arbutin or azelaic acid for persistent uneven tone</td></tr></table>` },
        { id: "s-ingredients", title: "Ingredients explained", html: `
<table><tr><th>Ingredient</th><th>What it does</th><th>Best for</th></tr>
<tr><td>Vitamin C</td><td>Antioxidant; boosts sunscreen's protection; brightens over weeks</td><td>Dullness, uneven tone</td></tr>
<tr><td>Niacinamide</td><td>Barrier support, oil control, evens tone, calms redness</td><td>Almost everyone</td></tr>
<tr><td>Hyaluronic acid</td><td>Holds water in the top layer; plump, hydrated feel</td><td>Dehydration</td></tr>
<tr><td>Retinoids</td><td>Faster cell turnover, unclogs pores, builds collagen</td><td>Texture, acne, ageing</td></tr>
<tr><td>Salicylic acid (BHA)</td><td>Oil-soluble exfoliant that clears pores</td><td>Blackheads, oily/acne-prone</td></tr>
<tr><td>Glycolic acid (AHA)</td><td>Surface exfoliant for smoothness and glow</td><td>Rough, dull skin (not with retinol)</td></tr>
<tr><td>Ceramides</td><td>Rebuild the barrier's lipid 'mortar'</td><td>Dry, sensitive, irritated skin</td></tr>
<tr><td>Alpha arbutin</td><td>Slows excess pigment production</td><td>Tan, dark marks</td></tr>
<tr><td>Azelaic acid</td><td>Evens tone, anti-inflammatory, anti-acne</td><td>Marks, redness, acne</td></tr></table>` },
        { id: "s-combos", title: "Combining actives safely", html: `
<table><tr><th>Combination</th><th>Verdict</th></tr>
<tr><td>Vitamin C (AM) + sunscreen</td><td>✅ Ideal partners</td></tr>
<tr><td>Niacinamide + anything here</td><td>✅ Fine (modern formulas don't 'cancel' vitamin C)</td></tr>
<tr><td>Hyaluronic acid / ceramides + anything</td><td>✅ Fine</td></tr>
<tr><td>Retinol + niacinamide / moisturiser</td><td>✅ Good — calms retinol irritation</td></tr>
<tr><td>Retinol + AHA/BHA the same night</td><td>⚠️ Avoid — alternate nights</td></tr>
<tr><td>Retinol + vitamin C</td><td>⚠️ Separate: vitamin C in the morning, retinol at night</td></tr>
<tr><td>Retinol + benzoyl peroxide</td><td>⚠️ Only with a dermatologist's plan</td></tr>
<tr><td>Several acids/exfoliants together</td><td>❌ Barrier damage</td></tr></table>
<ul><li><b>Introduce one new active every 2 weeks</b>, so you know what caused a reaction.</li>
<li><b>Patch test</b> new products on the jawline for 2–3 nights.</li>
<li><b>Barrier damage signs</b>: stinging with plain moisturiser, tightness, redness, flaking, sudden breakouts. Fix: stop all actives, use cleanser + moisturiser + sunscreen only for 1–2 weeks, then restart slowly.</li></ul>` },
        { id: "s-tone", title: "Even tone without bleaching", html: `
<div class="warn"><b>Avoid</b> 'fairness' creams, skin bleaching, mercury-containing products, and any cream mixing a steroid with hydroquinone/tretinoin bought over the counter. Steroid misuse on the face causes thinning, redness, acne, stretch marks and rebound darkening, and is a common problem in India.</div>
<p>Healthy tone means less tanning, fewer dark marks and an even surface — your natural colour, at its best. Daily sunscreen does most of the work; niacinamide and vitamin C help; alpha arbutin or azelaic acid are optional after two months. Tan fades on its own once you stop topping it up.</p>` },
      ],
    },
    nutrition: {
      title: "Nutrition & Lifestyle", short: "Nutrition", color: "green",
      intro: "Hair follicles are among the fastest-dividing cells in the body, so they notice when protein, calories or iron run short. Food first; supplements only for a proven gap.",
      sections: [
        { id: "n-nutrients", title: "Key nutrients and Indian food sources", html: `
<table><tr><th>Nutrient</th><th>Why it matters</th><th>Affordable sources</th></tr>
<tr><td>Protein</td><td>Hair is keratin, a protein. Aim ≈ 0.8–1.0 g/kg body weight daily (more if you strength-train)</td><td>Eggs, paneer, dal, rajma, chana, soy chunks/tofu, milk, curd, chicken, fish</td></tr>
<tr><td>Iron</td><td>Low iron stores (ferritin) are linked with shedding</td><td>Rajma, chana, green leafy vegetables, jaggery, dates, eggs, meat; pair with lemon/amla; keep tea/coffee an hour away from meals</td></tr>
<tr><td>Zinc</td><td>Hair and skin repair; excess causes copper deficiency</td><td>Pumpkin seeds, chana, cashews, eggs, whole grains</td></tr>
<tr><td>Vitamin D</td><td>Deficiency is very common in Indian cities</td><td>Morning sun on arms (10–20 min), eggs, fortified milk, fatty fish</td></tr>
<tr><td>Vitamin B12</td><td>Low in vegetarians; causes tiredness and anaemia</td><td>Milk, curd, paneer, eggs, fish, meat</td></tr>
<tr><td>Omega-3</td><td>Skin barrier and inflammation</td><td>Walnuts, flaxseed (alsi), chia, mustard oil, fish (rohu, mackerel)</td></tr>
<tr><td>Biotin</td><td>Deficiency is rare; supplements don't help people who aren't deficient</td><td>Eggs, peanuts, almonds, sweet potato</td></tr>
<tr><td>Vitamin C</td><td>Collagen; improves iron absorption</td><td>Amla, guava, oranges, lemon, tomato, capsicum</td></tr>
<tr><td>Calories & water</td><td>Crash dieting triggers shedding 2–3 months later</td><td>Regular meals; 2.5–3 L water</td></tr></table>` },
        { id: "n-day", title: "A sample office-day plate", html: `
<ul><li><b>Breakfast:</b> 2 eggs or paneer bhurji / besan chilla + fruit (guava or orange).</li>
<li><b>Mid-morning:</b> handful of roasted chana or peanuts.</li>
<li><b>Lunch:</b> dal or rajma, sabzi, salad with lemon, roti/rice, curd.</li>
<li><b>Evening:</b> sprouts chaat, or buttermilk + a few walnuts and pumpkin seeds.</li>
<li><b>Dinner:</b> paneer/tofu/chicken/fish curry, green vegetable, roti.</li></ul>` },
        { id: "n-supps", title: "Supplements and tests", html: `
<p>Take supplements for a <b>confirmed deficiency or a clear dietary gap</b>, not blindly. Hair "gummies" usually contain high-dose biotin, which can produce falsely high or low results in thyroid and heart (troponin) blood tests [[fda-biotin]]. Tell your doctor about any supplement before tests.</p>
<p>If hair loss is significant, ask your doctor whether these are appropriate:</p>
<ul><li>CBC (complete blood count)</li><li>Serum ferritin / iron studies</li><li>TSH (thyroid)</li><li>Vitamin B12</li><li>25-OH vitamin D</li><li>Others only if your doctor suspects something specific (e.g. zinc, HbA1c).</li></ul>` },
        { id: "n-life", title: "Sleep, stress, exercise and habits", html: `
<ul><li><b>Sleep 7–8 h</b> at a regular time. Short sleep raises stress hormones and makes skin look dull.</li>
<li><b>Stress</b> is a well-known shedding trigger [[aad-shed]]. Ten minutes a day helps: walking without the phone, breathing (4-second in, 6-second out), journaling, sport, time with friends.</li>
<li><b>Exercise</b> 150 minutes a week plus strength training 2–3 times.</li>
<li><b>Smoking</b> accelerates skin ageing and is associated with worse hair loss. <b>Alcohol</b> dehydrates and disturbs sleep; keep it occasional.</li>
<li><b>Hair hygiene</b>: wash pillowcases weekly, clean combs, don't share towels or helmets.</li>
<li><b>Water & environment</b>: hard water roughens hair (conditioner, a filter or a final filtered rinse help); pollution sits on skin and scalp, so cleanse at night.</li></ul>` },
      ],
    },
    safety: {
      title: "Medical & Safety Guide", short: "Safety", color: "red",
      intro: "The rules this whole system follows, and the warning signs that mean you should see a doctor rather than change a product.",
      sections: [
        { id: "x-red", title: "Warning signs: see a doctor or dermatologist", html: `
<div class="warn"><ul>
<li>Sudden patchy hair loss (scalp, beard or eyebrows), or hair coming out in clumps</li>
<li>Scalp redness, pain, burning, pus, crusting or swollen glands</li>
<li>Scarring or shiny skin where hair used to grow</li>
<li>Shedding heavier than usual for more than 3 months, or rapidly worsening thinning</li>
<li>Hair loss with weight change, fatigue, fever, palpitations or other new symptoms</li>
<li>Dizziness, chest pain, palpitations, ankle swelling or fainting while using minoxidil — stop it and seek medical care</li>
<li>Skin: a burning rash, blistering, swelling of lips or eyes after a product (stop and seek care), or a mole that changes</li></ul></div>` },
        { id: "x-rules", title: "The rules this playbook follows", html: `
<ol><li>It does not diagnose you.</li><li>It does not promise hair regrowth or beard growth — not all hair loss is reversible.</li><li>It does not recommend prescription medicines without medical supervision, or any oral medicine for self-use.</li><li>It explains side effects and contraindications for each treatment.</li><li>It avoids unnecessary supplements.</li><li>It avoids unverified home remedies and exaggerated product claims.</li><li>It prefers evidence over influencer recommendations.</li><li>It separates cosmetic improvement from medical treatment.</li><li>It recommends a dermatologist for significant, persistent or rapidly worsening hair loss.</li></ol>` },
        { id: "x-cos-med", title: "Cosmetic care vs. medical treatment", html: `
<table><tr><th>Cosmetic care can achieve</th><th>Needs medical treatment</th></tr>
<tr><td>Softer, shinier, less frizzy hair; less breakage; healthier scalp feel</td><td>Slowing or partly reversing pattern hair loss (minoxidil, finasteride, procedures)</td></tr>
<tr><td>Fuller-looking beard through length, brushing and shaping</td><td>Adding facial hair density (off-label minoxidil, under supervision)</td></tr>
<tr><td>Hydrated, smoother, brighter skin; less tanning</td><td>Acne that scars, melasma, eczema, psoriasis, alopecia areata</td></tr>
<tr><td>Fewer triggers of shedding (sleep, diet, gentle handling)</td><td>Thyroid disease, anaemia, deficiencies, scalp infection</td></tr></table>` },
        { id: "x-expect", title: "Realistic timeline", html: `
<table><tr><th>When</th><th>What happens</th></tr>
<tr><td>Weeks 1–4</td><td>Building the habit; checking how skin tolerates each step. Skin feels more comfortable; hair feels softer after conditioning.</td></tr>
<tr><td>Months 1–3</td><td>Skin hydration and texture improve; tan starts fading with daily sunscreen. Shedding trend becomes clear. If on minoxidil, a temporary increase in shedding can happen.</td></tr>
<tr><td>Months 3–6</td><td>First fair look at treatment response for hair and beard. Telogen effluvium from a past trigger often settles by 6–9 months [[aad-shed]].</td></tr>
<tr><td>Months 6–12</td><td>Long-term hair and beard changes become measurable in photos; review with your dermatologist and decide what to continue.</td></tr></table>
<p>Hair that has been lost to long-standing pattern balding may not return; the realistic goal is to stop further loss and regain what is still recoverable.</p>` },
        { id: "x-privacy", title: "Your data and photos", html: `<p>Everything you enter in Glow & Grow — checklist history, products, progress scores and photographs — stays on this device (browser storage / IndexedDB). There is no account, no server and no analytics. Use Settings → Export backup to keep a copy; the backup file contains your photos, so store it privately.</p>` },
      ],
    },
  };

  // ---------- References ----------
  const refs = [
    { id: "aad-mphl", t: "American Academy of Dermatology — Male pattern hair loss: can it be treated?", u: "https://www.aad.org/public/diseases/hair-loss/treatment/male-pattern-hair-loss-treatment" },
    { id: "aad-shed", t: "American Academy of Dermatology — Do you have hair loss or hair shedding?", u: "https://aad.org/hair-shedding" },
    { id: "aad-sun", t: "American Academy of Dermatology — How to apply sunscreen", u: "https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen" },
    { id: "aad-sun-tips", t: "American Academy of Dermatology — Sunscreen tips (face amount)", u: "https://www.aad.org/sun-protection/how-to-apply-sunscreen" },
    { id: "aad-sunfaq", t: "American Academy of Dermatology — Sunscreen FAQs", u: "https://www.aad.org/media/stats-sunscreen" },
    { id: "nhs-hairloss", t: "NHS — Hair loss", u: "https://www.nhs.uk/conditions/hair-loss/" },
    { id: "bad-pil", t: "British Association of Dermatologists — Patient leaflet: male pattern hair loss (2024)", u: "https://www.skinhealthinfo.org.uk/wp-content/uploads/2018/11/Hair-loss-male-pattern-PIL-June-2024.pdf" },
    { id: "patient", t: "Patient.info — Male pattern baldness (peer reviewed)", u: "https://patient.info/mens-health/male-pattern-baldness" },
    { id: "harvard-hl", t: "Harvard Health — Treating hair loss in men: what works?", u: "https://www.health.harvard.edu/mens-health/treating-hair-loss-in-men-what-works" },
    { id: "harvard-te", t: "Harvard Health — Telogen effluvium", u: "https://www.health.harvard.edu/a-to-z/telogen-effluvium-a-to-z" },
    { id: "cc-te", t: "Cleveland Clinic — Telogen effluvium", u: "https://my.clevelandclinic.org/health/diseases/24486-telogen-effluvium" },
    { id: "dhurat", t: "Dhurat R et al. Randomized evaluator-blinded study of microneedling in androgenetic alopecia. Int J Trichology 2013 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/23960389/" },
    { id: "kumar", t: "Kumar MK et al. Minoxidil plus microneedling vs minoxidil alone in AGA: randomized controlled study (PMC)", u: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6371730" },
    { id: "mn-depth", t: "Microneedling in androgenetic alopecia: comparing two needle depths. J Cosmet Dermatol 2021 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/32897622/" },
    { id: "mn-meta", t: "Combined microneedling with minoxidil vs minoxidil alone: systematic review & meta-analysis. Arch Dermatol Res 2025", u: "https://link.springer.com/article/10.1007/s00403-025-04032-1" },
    { id: "prp", t: "PRP and microneedling as adjuvants to minoxidil in AGA. J Cosmet Dermatol 2019 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/30693667/" },
    { id: "panahi", t: "Panahi Y et al. Rosemary oil vs minoxidil 2% for androgenetic alopecia. Skinmed 2015 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/25842469/" },
    { id: "coconut", t: "Rele AS, Mohile RB. Mineral, sunflower and coconut oil on prevention of hair damage. J Cosmet Sci 2003 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/12715094/" },
    { id: "beard2016", t: "ClinicalTrials.gov NCT02275832 — 3% minoxidil lotion for beard enhancement (RCT, 48 men)", u: "https://clinicaltrials.gov/study/NCT02275832" },
    { id: "drugs-beard", t: "Drugs.com — Does minoxidil work for beards? (summary of the 16-week trial)", u: "https://drugs.com/medical-answers/minoxidil-work-beards-3573583" },
    { id: "beard2026", t: "Topical 3% minoxidil for facial hair: randomized double-blind placebo-controlled trial. J Dermatolog Treat 2026 (PubMed)", u: "https://pubmed.ncbi.nlm.nih.gov/41778417/" },
    { id: "fda-biotin", t: "U.S. FDA — Biotin interference with lab tests", u: "https://www.fda.gov/medical-devices/in-vitro-diagnostics/biotin-interference-troponin-lab-tests-assays-subject-biotin-interference" },
  ];

  const progressMetrics = [
    { id: "hairDensity", name: "Hair density", area: "hair", hint: "How full does the top look under the bathroom light? 1 = lots of scalp, 10 = full" },
    { id: "hairShedding", name: "Shedding control", area: "hair", hint: "10 = very little hair on comb/pillow/drain, 1 = clumps" },
    { id: "beardCheek", name: "Beard cheek coverage", area: "beard", hint: "1 = bare cheeks, 10 = even coverage" },
    { id: "beardThick", name: "Beard thickness", area: "beard", hint: "Thickness of individual hairs and overall fullness" },
    { id: "skinGlow", name: "Skin glow & hydration", area: "skin", hint: "Comfort after washing, plumpness, natural radiance" },
    { id: "skinTexture", name: "Skin texture", area: "skin", hint: "Smoothness, pores, bumps, evenness of tone" },
  ];
  const photoSlots = [
    { id: "front", name: "Hairline (front)" }, { id: "top", name: "Top, centre part" }, { id: "crown", name: "Crown" },
    { id: "beardL", name: "Left cheek" }, { id: "beardR", name: "Right cheek" }, { id: "face", name: "Face (skin)" },
  ];

  return { meta, slots, tasks, week, phases, products, evidence, guide, refs, progressMetrics, photoSlots, ev };
})();
