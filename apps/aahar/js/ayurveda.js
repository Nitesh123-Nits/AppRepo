// Ayurveda library: daily routine, seasons, remedies by complaint, medicines with cautions, constitution quiz.
// Traditional guidance, labelled as such. No tablet doses on purpose: those belong to the label or a registered practitioner.
(g => {
// time|name|sanskrit|how|caution
g.DINCHARYA = `
5:30–6:30|Wake early|Brahma muhurta|Rise around sunrise, after 7–9 hours of sleep. Avoid the phone for the first 20 minutes.|Do not cut sleep to wake early.
6:00|Warm water|Ushapana|A glass of plain warm water.|Follow your doctor's fluid limit for kidney or heart disease.
6:10|Clear the bowels|Mala visarjana|Give yourself unhurried time; do not strain.|
6:20|Teeth and tongue|Dantadhavana, jihva nirlekhana|Brush with fluoride toothpaste, then scrape the tongue gently.|Herbal powders that are gritty can wear enamel.
6:30|Oil pulling (optional)|Gandusha|Swish a spoon of sesame or coconut oil for a few minutes and spit into a bin.|Never swallow. It does not replace brushing.
6:40|Oil massage|Abhyanga|Warm sesame or coconut oil on scalp, body and soles for 10 minutes before bathing, 2–3 times a week.|Skip during fever, indigestion or over a rash. Watch for slippery floors.
6:55|Movement and yoga|Vyayama|30–45 minutes of walking, strength work or surya namaskar, to a comfortable effort.|Start gently with heart disease, high BP or pregnancy.
7:40|Bath|Snana|Lukewarm water for the body; cooler water for the head.|
7:55|Breathing and quiet|Pranayama, dhyana|10 minutes of slow breathing or anulom-vilom.|Avoid forceful breathing in pregnancy, epilepsy or heart disease.
8:30|Breakfast|Pratarasha|Warm, freshly cooked and not too heavy.|
12:30–1:30|Main meal|Madhyahna bhojana|Make lunch the fullest meal. Eat seated, without screens, to about three-quarters full.|
4:30|Light snack|Alpahara|Fruit, roasted chana or buttermilk.|
6:30–7:30|Evening walk|Sandhya charya|A relaxed walk and daylight; wind down work.|
7:30–8:00|Light dinner|Ratri bhojana|Finish 2–3 hours before bed. Take 100 slow steps afterwards.|Diabetes medicines may need a set meal time.
9:45|Screens off, foot massage|Padabhyanga|Dim lights; rub a little warm oil on the soles.|Wear socks so you do not slip.
10:30|Sleep|Nidra|Same time every night, in a cool dark room.|Snoring with daytime sleepiness needs a check-up.
`.trim().split("\n").map(r => { const [time, name, sk, how, care] = r.split("|"); return { time, name, sk, how, care }; });

g.DESK = ["Stand and move for 2 minutes every hour","Look 20 feet away for 20 seconds every 20 minutes","Keep water at the desk; sip through the day","Eat lunch away from the keyboard","No caffeine after 2 pm if sleep suffers","On late nights, eat dinner on time and keep the later snack small"];

// id|name|from (month-day)|months|feel|eat|avoid|routine
g.RITU = `
shishir|Shishir (late winter)|115|mid-Jan to mid-Mar|Cold and dry; appetite is good.|Warm meals, wheat, til, jaggery in moderation, ghee, soups|Cold, dry and very light food|Oil massage, morning sun, warm clothing
vasant|Vasant (spring)|315|mid-Mar to mid-May|Warming weather; colds and allergies are common.|Barley, old grains, bitter greens, neem leaves in cooking, warm water|Heavy sweets, excess curd, day sleep|More exercise; lighter dinners
grishma|Grishma (summer)|515|mid-May to mid-Jul|Heat and fluid loss.|Water, chaas, melons, cucumber, coconut water, light grains|Very spicy, salty, fried food; alcohol|Avoid midday sun; a short nap is acceptable
varsha|Varsha (monsoon)|715|mid-Jul to mid-Sep|Weak digestion and water-borne infections.|Freshly cooked warm food, soups, ginger, boiled water|Raw salads from outside, stale food, street water and chutneys|Keep feet dry; prevent mosquito breeding
sharad|Sharad (autumn)|915|mid-Sep to mid-Nov|Warm days after rain.|Rice, moong, amla, pomegranate, bitter vegetables|Excess sour, fried and fermented food|Protect from strong sun; stay active
hemant|Hemant (early winter)|1115|mid-Nov to mid-Jan|Cool weather; strong appetite.|Hearty meals, ragi, bajra, til, groundnut, amla, warm milk|Skipping meals, cold drinks|Regular exercise, oil massage, sunlight
`.trim().split("\n").map(r => { const [id, name, from, months, feel, eat, avoid, routine] = r.split("|"); return { id, name, from: +from, months, feel, eat, avoid, routine }; });
g.season = date => { const md = (date.getMonth() + 1) * 100 + date.getDate(); return [...g.RITU].reverse().find(r => md >= r.from) || g.RITU[g.RITU.length - 1]; };

g.AHARA = [
 ["Eat when truly hungry","Let the previous meal digest before the next."],
 ["Warm and freshly cooked","Prefer it to reheated or stale food."],
 ["Sit, slow down, chew","No screens; stop before you feel full."],
 ["Six tastes","Sweet, sour, salty, pungent, bitter and astringent across the day."],
 ["Lunch is the main meal","Keep dinner light and early."],
 ["Sip, do not flood","Small sips with meals rather than large glasses."],
 ["Never heat honey","Traditional texts advise against it."],
 ["Traditional food pairing (viruddha ahara)","Texts advise against fish with milk, or sour fruit with milk. Evidence is limited."],
];

// id|name|form|traditionally used for|evidence|how it is usually taken|do not use if / cautions|unsafe-for condition ids
g.HERBS = `
triphala|Triphala|Churna or tablet|Constipation, digestion|limited|At bedtime with warm water|Loose stools, pregnancy. Can affect absorption of other medicines.|pregnancy
isabgol|Isabgol (psyllium)|Husk|Constipation, loose stools, cholesterol|moderate|Stirred into a full glass of water, then more water|Bowel blockage or trouble swallowing. Keep 2 hours apart from medicines.|
chyawanprash|Chyawanprash|Herbal jam|General nourishment in winter|limited|A spoon with milk or on its own|Contains a lot of sugar: caution in diabetes.|diabetes,type1
sitopaladi|Sitopaladi churna|Powder|Cough, cold|limited|Mixed with honey|Sugar-based: caution in diabetes. No honey under 1 year of age.|diabetes,type1
mulethi|Mulethi (liquorice)|Stick, powder|Sore throat, cough, acidity|limited|Chew a small piece or take as a short course|Raises blood pressure and lowers potassium. Avoid in high BP, heart or kidney disease, pregnancy, or with diuretics.|htn,heart,kidney,pregnancy
tulsi|Tulsi|Leaves, tea, drops|Colds, stress|limited|Leaves steeped in hot water|May lower blood sugar or slow clotting; avoid concentrated forms in pregnancy.|pregnancy
ginger|Ginger (adrak / saunth)|Fresh or dry|Nausea, indigestion, colds|moderate|Tea or with food|Large amounts can cause heartburn and interact with blood thinners.|
haldi|Haldi (turmeric)|Kitchen spice; capsules|Aches, skin, colds|limited|In food or warm milk|Concentrated curcumin capsules have been linked to liver injury and interact with blood thinners.|
ajwain|Ajwain|Seeds|Gas, bloating|limited|A pinch with warm water|Large amounts in pregnancy or ulcers.|
hingvashtak|Hingvashtak churna|Powder|Gas, poor appetite|limited|With the first bite of a meal|Contains salt: caution in high BP. Avoid in pregnancy and ulcers.|htn,pregnancy,kidney
avipattikar|Avipattikar churna|Powder|Acidity|limited|Before meals|Laxative and sugary: avoid with diarrhoea, pregnancy, kidney disease; caution in diabetes.|diabetes,pregnancy,kidney
bael|Bael|Pulp, powder|Loose stools|limited|Ripe or cooked pulp|Can constipate; watch sugar in sherbets.|
kutaj|Kutaj ghan vati|Tablet|Loose stools|limited|Short course under a practitioner|Not for children, pregnancy, or diarrhoea with fever or blood.|pregnancy
amla|Amla|Fruit, powder|Vitamin C, digestion, hair|limited|Fresh fruit or powder|Very sour; may worsen acidity in some.|
ashwagandha|Ashwagandha|Tablet, powder|Stress, sleep, strength|moderate|Short course under guidance|Rare liver injury. Not in pregnancy or breastfeeding, thyroid or autoimmune disease, liver disease, or before surgery. Can add to sedatives, BP and sugar medicines.|pregnancy,hypothyroid,fattyliver
brahmi|Brahmi (bacopa)|Tablet, syrup|Memory, calm|limited|With food|Stomach upset; may interact with thyroid and sedative medicines.|pregnancy,hypothyroid
shatavari|Shatavari|Powder, tablet|Women's health, lactation|limited|With milk|Allergy to asparagus; hormone-sensitive conditions. Ask first in pregnancy.|pregnancy
giloy|Giloy (guduchi)|Juice, tablet|Fevers, immunity|limited|Only under a practitioner|Linked to liver injury in Indian case series. Avoid with liver or autoimmune disease, pregnancy, diabetes medicines without advice.|fattyliver,pregnancy,diabetes
neem|Neem (neem ghan vati, "neem ki goli")|Tablet, leaf paste|Skin complaints|limited|Paste on skin; tablets only under guidance|Not in pregnancy, when trying to conceive, or for children. May lower blood sugar. Never give neem oil by mouth.|pregnancy,diabetes,fattyliver
manjistha|Manjistha|Powder, tablet|Skin tone, acne|limited|Under guidance|May colour urine red; ask first with blood thinners.|pregnancy
arjuna|Arjuna|Bark powder, tablet|Heart support|limited|Only with your cardiologist's knowledge|Never a replacement for heart or BP medicines; can add to their effect.|pregnancy
guggulu|Guggulu (yograj, kaishore)|Tablet|Joint pain, skin|limited|Under a practitioner|Stomach upset, rash; interacts with thyroid medicines and blood thinners. Some formulas contain metals.|pregnancy,hypothyroid,kidney
methi|Methi seeds|Soaked seeds|Blood sugar support|limited|Soaked overnight|Can add to diabetes medicines and cause low sugar; bloating. Avoid large amounts in pregnancy.|pregnancy
jamun|Jamun seed powder|Powder|Blood sugar support|limited|With water|Monitor sugar; never replace medicines.|pregnancy
honey|Honey|Food|Cough|moderate|A spoon at night for adults and children over 1|Never under 1 year. It is sugar.|
aloe|Aloe vera gel|Gel|Burns, dry skin|limited|On the skin|Patch test. Drinking aloe latex can cause cramps and harm.|
`.trim().split("\n").map(r => { const [id, name, form, use, ev, how, care, not] = r.split("|"); return { id, name, form, use, ev, how, care, not: not ? not.split(",") : [] }; });

// Remedies. home: "Name: how" items separated by ;   meds: HERBS ids   dishes: recipe ids
const R = (id, group, name, about, home, eat, avoid, routine, meds, dishes, doc) =>
  ({ id, group, name, about, home: home.split(";"), eat, avoid, routine, meds: meds ? meds.split(" ") : [], dishes: dishes ? dishes.split(" ") : [], doc });
g.REMEDIES = [
R("cold","Breathing","Common cold","Usually viral and clears in 7–10 days; remedies ease symptoms.","Steam: inhale plain steam carefully for a few minutes, never near children;Salt gargle: warm salt water 3–4 times a day;Tulsi-ginger tea: simmer 5 leaves and a slice of ginger;Haldi milk: a pinch in warm milk at night","Warm soups, khichdi, fruit, plenty of fluids","Smoking, very cold drinks if they bother you","Rest and sleep; wash hands often","tulsi ginger sitopaladi haldi","chicken-clear-soup vegetable-tomato-soup moong-dal-khichdi-with-curd turmeric-milk","Breathlessness, chest pain, high fever beyond 3 days, or symptoms beyond 10 days."),
R("drycough","Breathing","Dry cough","Irritated throat without phlegm.","Honey: a spoon at night (not under 1 year);Mulethi: chew a small piece (not with high BP or in pregnancy);Warm fluids: sip through the day;Salt gargle: twice a day","Soft warm food, soups","Smoke, dust, fried food that irritates","Humid air, head raised at night","honey mulethi sitopaladi","fennel-digestive-water vegetable-tomato-soup turmeric-milk","Cough beyond 2–3 weeks (test for TB), blood, weight loss, night sweats or breathlessness."),
R("wetcough","Breathing","Cough with phlegm","Mucus after a cold or chest infection.","Ginger-honey: a little ginger juice with honey;Tulsi-pepper tea: leaves with 2 crushed peppercorns;Steam: helps loosen mucus","Light warm food, warm water","Smoking, cold heavy food if it worsens","Keep moving gently; do not suppress a productive cough","ginger tulsi honey sitopaladi","chicken-clear-soup moong-dal-soup-with-vegetables warm-jeera-water","Green or bloody phlegm, fever, wheeze, breathlessness or cough beyond 2–3 weeks."),
R("throat","Breathing","Sore throat","Often viral.","Salt gargle: warm water with half a teaspoon of salt;Haldi gargle: add a pinch of turmeric;Mulethi tea: short use only;Honey in warm (not boiling) water","Soft, warm food","Smoking, shouting","Rest your voice","mulethi honey haldi","turmeric-milk vegetable-tomato-soup","Drooling or trouble breathing or swallowing (emergency), white patches with fever, or more than 5 days."),
R("fever","Fever","Fever (home support)","Fever is a sign, not a disease. Home care is rest and fluids while you watch for the cause.","Fluids: water, ORS, soups, coconut water;Lukewarm sponging: for comfort, never ice;Light clothing: do not wrap up tightly;Medicine: paracetamol only as the label or doctor says","Khichdi, curd rice, fruit, small frequent meals","Aspirin or ibuprofen if dengue is possible; oil massage; hard exercise","Note your temperature and symptoms","tulsi ginger","moong-dal-khichdi-with-curd moong-dal-soup-with-vegetables curd-rice-with-carrot-salad","103°F (39.4°C) or more, beyond 3 days, rash, bleeding, severe headache or stiff neck, confusion, breathlessness, very little urine. Infants, pregnancy and the elderly: see a doctor early. Get tested for dengue and malaria."),
R("indigestion","Digestion","Indigestion and gas","Bloating or heaviness after food.","Ajwain water: a pinch in warm water;Jeera water: simmer and sip;Ginger with a pinch of salt before meals;Walk: 10 minutes after eating","Smaller warm meals, buttermilk","Overeating, fried food, fizzy drinks","Eat at regular times","ajwain ginger hingvashtak","spiced-buttermilk warm-jeera-water moong-dal-khichdi-with-curd","Weight loss, persistent vomiting, black stool, or new indigestion after age 45."),
R("acidity","Digestion","Acidity and heartburn","Burning in the chest or upper stomach.","Saunf: chew after meals;Small cold milk or curd if it suits you;Raise the head of the bed;Leave 3 hours between dinner and sleep","Oats, banana, melon, curd rice","Spicy and fried food, late dinners, alcohol, smoking","Lose belly weight if overweight","avipattikar mulethi","curd-rice-with-carrot-salad muskmelon-bowl fennel-digestive-water","Trouble swallowing, vomiting blood, black stool, chest pain with sweating (emergency)."),
R("constipation","Digestion","Constipation","Hard or infrequent stools.","Isabgol: in a full glass of water at night;Soaked raisins or prunes in the morning;Warm water on waking;Triphala: short use at bedtime","Guava, papaya, pears, greens, whole grains","Refined flour, very low fibre meals","Daily walk; do not ignore the urge","isabgol triphala","fresh-papaya-bowl guava-with-chaat-masala vegetable-dalia-upma","Bleeding, severe pain, weight loss, or a new change in bowel habit."),
R("diarrhoea","Digestion","Loose motions","The priority is replacing fluid.","ORS: sip often, mixed exactly as the packet says;Curd rice or buttermilk;Banana and boiled rice;Bael pulp (ripe or cooked)","Small soft meals, ORS","Milk in quantity, fried and spicy food, outside food","Wash hands; rest","bael isabgol kutaj","curd-rice-with-carrot-salad moong-dal-khichdi-with-curd spiced-buttermilk","Blood, high fever, signs of dehydration, or beyond 2 days. Young children and elderly: early."),
R("nausea","Digestion","Nausea","Queasiness from food, travel or a stomach bug.","Ginger: small sips of ginger water;Lemon: smell or sip;Small dry snacks","Bland food in small amounts","Strong smells, greasy meals","Fresh air; sit upright","ginger","lemon-water fennel-digestive-water","Severe pain, repeated vomiting, head injury, or possible pregnancy: see a doctor."),
R("headache","Mind & sleep","Headache","Often tension, dehydration, screen strain or poor sleep.","Water first;Cold or warm compress;Gentle head and neck oil massage;Rest your eyes in a dim room","Regular meals","Skipped meals, excess caffeine","Posture breaks and fixed sleep hours","","lemon-water fresh-papaya-bowl","Sudden 'worst ever' headache, weakness, vision or speech change, fever with stiff neck, or after a head injury (emergency)."),
R("stress","Mind & sleep","Stress and worry","Body and mind both need a pause.","Slow breathing: out-breath longer than in-breath, 5 minutes;Walk outdoors;Foot or head massage at night;Write tomorrow's list and close it","Regular meals, less caffeine","Alcohol as a way to cope, late-night screens","Talk to someone you trust","ashwagandha brahmi tulsi","chamomile-tea dry-fruit-milk","Low mood or anxiety for weeks, panic, or thoughts of self-harm: get help now (Tele-MANAS 14416 in India)."),
R("sleep","Mind & sleep","Poor sleep","Regularity helps most.","Warm milk, if it suits you;Foot massage with warm oil;Screens off an hour before;Same wake time daily","Light early dinner","Caffeine after 2 pm, heavy dinner, alcohol","Morning sunlight and daytime movement","ashwagandha","turmeric-milk dry-fruit-milk chamomile-tea","Loud snoring with pauses, or insomnia for more than a month."),
R("acne","Skin & hair","Acne and pimples","Blocked, inflamed pores.","Gentle wash twice a day;Neem water rinse (diluted);Aloe gel as a light layer;Multani mitti mask once a week on oily skin","Fruit, vegetables, whole grains, water","Squeezing, heavy oils, sweets and sugary drinks","Clean pillow covers; sunscreen","neem manjistha aloe","guava-with-chaat-masala sprouts-chaat","Painful cysts, scars or no improvement in 8–12 weeks: dermatologist."),
R("dryskin","Skin & hair","Dry, itchy skin","Weak skin barrier, worse in winter.","Coconut oil on damp skin after bathing;Oat soak: ground oats in bath water;Aloe gel for comfort","Nuts, seeds, fluids","Hot showers, harsh soap","Cotton clothes; humid room","aloe","fruit-with-a-handful-of-nuts coconut-slivers-and-seeds","Widespread rash, oozing, ring-shaped patches or night itch in the family."),
R("tan","Skin & hair","Tan and dull skin","Sun is the main cause.","Sunscreen daily: the real remedy;Curd-besan ubtan, lifted off gently;Aloe or cucumber to cool","Vitamin C fruit, carrots, greens","Lemon on skin, scrubbing","Shade, cap, full sleeves","aloe amla haldi","amla-and-mint-drink orange-and-pumpkin-seeds","A dark patch that changes shape, bleeds or does not heal."),
R("dandruff","Skin & hair","Dandruff","Flaky scalp, often from a yeast.","Anti-dandruff shampoo (ketoconazole or zinc) works best;Neem water as a last rinse;Coconut oil briefly before washing if scalp is dry","Balanced meals","Leaving oil on overnight if it worsens flakes","Wash after sweating","neem","coconut-slivers-and-seeds","Thick red plaques, hair loss in patches or oozing."),
R("hairfall","Skin & hair","Hair fall","Often follows illness, stress, low iron, low protein or thyroid problems.","Gentle oil massage before washing;Wide-tooth comb on damp hair;Amla in food","Protein at every meal, greens, seeds","Crash dieting, tight hairstyles, high heat","Check iron, vitamin D and thyroid","amla ashwagandha","soaked-almonds-and-walnuts high-protein-paneer-moong-bowl","Sudden heavy loss, bald patches or a widening parting."),
R("ulcer","Digestion","Mouth ulcers","Small painful sores, usually healing in 1–2 weeks.","Salt-water rinse;Honey or a little coconut oil on the spot;Mulethi water rinse","Soft, cool food; curd","Very spicy, sour or sharp food; tobacco","Soft toothbrush","honey mulethi","small-bowl-of-curd-with-flax","An ulcer lasting over 2 weeks, very large or recurring often, especially with tobacco use."),
R("joints","Pain","Joint ache and stiffness","Common with age, weight and long sitting.","Warm compress;Gentle warm oil massage, not on a swollen hot joint;Daily range-of-motion exercise","Greens, nuts, pulses, fish","Excess weight, long inactivity","Strengthen thigh and hip muscles","haldi guggulu ginger","turmeric-milk fruit-with-a-handful-of-nuts","Red, hot, swollen joint, fever, injury, or morning stiffness over an hour."),
R("cramps","Pain","Period cramps","Cramping in the first days of a period.","Heat pack on the lower belly;Ginger tea;Ajwain water;Light walking and stretching","Iron-rich food, fluids","Excess caffeine","Sleep and gentle yoga","ginger ajwain shatavari","ragi-porridge-with-dates warm-jeera-water","Pain that stops daily life, very heavy bleeding, pain between periods, or a missed period."),
R("sugar","Long-term","Blood sugar support","Food, movement and prescribed medicine do the work; herbs are at most an extra.","Walk 10–15 minutes after meals;Vegetables first on the plate;Soaked methi seeds (tell your doctor)","Vegetables, dal, millets in measured portions","Sugar, juice, sweets","Check sugar as advised","methi jamun","methi-seed-water sprouts-chaat","Always under a doctor. Never stop medicines. Watch for low sugar: sweating, shaking, confusion."),
R("heartbp","Long-term","Blood pressure and heart support","Alongside medicines, never instead.","Less salt;Slow breathing daily;30 minutes of walking","Fruit, vegetables, pulses, unsalted nuts","Pickle, papad, tobacco, mulethi","Monitor BP at home","arjuna","kosambari sprouts-chaat","Chest pain, breathlessness, one-sided weakness or BP 180/110 or higher: emergency."),
R("piles","Digestion","Piles","Swollen veins, worsened by straining.","Warm sitz bath for 10–15 minutes;Isabgol and plenty of water;Do not sit long on the toilet","High-fibre meals, buttermilk","Straining, very spicy food if it burns","Stay active","isabgol triphala","spiced-buttermilk fresh-papaya-bowl","Any bleeding needs a doctor to confirm the cause."),
R("urine","Long-term","Burning while passing urine","May be dehydration or an infection that needs antibiotics.","Water: drink more through the day;Coriander seed water for comfort","Fluids, curd","Holding urine","See a doctor promptly for a urine test","","spiced-buttermilk muskmelon-bowl","Fever, back pain, blood, pregnancy, diabetes, any man with symptoms, or more than a day."),
];
g.AYU_SAFETY = [
 "These are for adults. Ask a paediatrician before giving any remedy or medicine to a child.",
 "Pregnant, breastfeeding, on regular medicines or with a long illness: ask your doctor first.",
 "Buy only licensed products (AYUSH licence number). Some Ayurvedic products have contained lead, mercury or arsenic.",
 "Do not take bhasma or rasa (metal-based) medicines without a qualified practitioner.",
 "Stop and see a doctor for yellow eyes, dark urine, rash or swelling.",
 "No home remedy replaces emergency care, antibiotics, insulin or heart medicines.",
];
g.PRAKRITI_Q = [
 ["Your body frame is…",["Thin, hard to gain","Medium, muscular","Broad, gains easily"]],
 ["Your skin is usually…",["Dry, rough","Warm, sensitive","Soft, oily"]],
 ["Your appetite is…",["Irregular","Strong; irritable if late","Steady; can skip"]],
 ["Your digestion tends to…",["Gas and constipation","Acidity, loose stools","Slow and heavy"]],
 ["Your sleep is…",["Light, broken","Moderate","Deep and long"]],
 ["In weather you dislike…",["Cold and wind","Heat","Damp and cold"]],
 ["Under stress you…",["Worry","Get angry","Withdraw"]],
 ["Your energy comes in…",["Bursts, then drops","Focused drive","Slow and lasting"]],
];
g.DOSHA = {
 vata: { name: "Vata", trait: "Light, dry, quick, changeable.", eat: "Warm, moist, cooked food; ghee, soups, khichdi, dates", avoid: "Cold, dry, raw food; skipping meals", routine: "Fixed timings, oil massage, early bed", move: "Yoga, walking, gentle strength work" },
 pitta: { name: "Pitta", trait: "Warm, sharp, intense.", eat: "Cooling food; cucumber, coconut, coriander, sweet fruit, curd in moderation", avoid: "Very spicy, sour, fried food; excess coffee", routine: "Breaks in work, shade at midday", move: "Swimming, cycling in cool hours" },
 kapha: { name: "Kapha", trait: "Heavy, steady, calm.", eat: "Light, warm, spiced food; millets, greens, pulses", avoid: "Sweets, fried food, heavy dairy, day sleep", routine: "Early rising, dry brushing or vigorous massage", move: "Brisk, sweaty exercise most days" },
};
g.prakriti = answers => { const n = [0, 0, 0]; answers.forEach(a => n[+a]++);
  return ["vata", "pitta", "kapha"].map((k, i) => ({ k, pct: Math.round(n[i] * 100 / (answers.length || 1)) })).sort((a, b) => b.pct - a.pct); };
})(typeof globalThis !== "undefined" ? globalThis : this);
