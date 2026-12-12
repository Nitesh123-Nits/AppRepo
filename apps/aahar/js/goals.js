// Goal guides
(g => {
const o = (id, icon, name, energy, protein, how, eat, avoid, day, move) => ({ id, icon, name, energy, protein, how, eat, avoid, day, move });
g.GOALS = [
o("fatloss","🔥","Fat loss","About 15–20% below maintenance","1.4–1.8 g/kg","A moderate deficit, high protein and strength training keeps muscle while fat drops.","Dal, paneer, eggs, chicken, curd, sprouts, vegetables, fruit","Sugary drinks, fried snacks, liquid calories",
 "Besan chilla + curd | 1–2 roti, dal, salad | chana + buttermilk | paneer/chicken, vegetables","Strength 3×/week + 7–10k steps"),
o("weightloss","⚖️","Weight loss","300–500 kcal below maintenance","1.2–1.6 g/kg","Aim 0.25–0.75 kg a week. Crash diets lose muscle and rebound.","High-volume, high-fibre meals","Skipping meals then bingeing; 'slimming' powders",
 "Poha + sprouts | millet roti, rajma, salad | fruit | soup + khichdi","Walk daily + 2–3 strength days"),
o("weightgain","📈","Healthy weight gain","300–500 kcal above maintenance","1.4–1.8 g/kg","Add calorie-dense whole foods and eat more often.","Milk, banana, nuts, peanut butter, rice, ghee, paneer, eggs","Junk food as the main source of calories",
 "Banana shake | rice, dal, ghee, sabzi | dry fruits + curd | roti, paneer/chicken, milk at night","Strength training 3–4×/week"),
o("muscle","💪","Muscle gain","200–300 kcal above maintenance","1.6–2.0 g/kg","Spread protein over 3–5 meals and progressively lift more.","Eggs, chicken, fish, paneer, soy, curd, dal + grain","Relying on supplements; poor sleep",
 "Eggs/paneer paratha + milk | chicken/soy rice bowl | chana + curd | fish/paneer, roti","Progressive overload, 7–9 h sleep"),
o("recomp","🔁","Fat loss + muscle (recomposition)","At or slightly below maintenance","1.6–2.0 g/kg","Works best for beginners, returners and higher body fat. Track waist and strength, not only weight.","Protein at every meal","Very low calories",
 "Greek yoghurt/curd + nuts | dal, rice, chicken/tofu | sprouts | paneer/fish, salad","Strength 3–4×/week"),
o("fatgain","🧈","Gaining fat (when too lean)","300–500 kcal above maintenance","1.2–1.6 g/kg","If body fat is too low, raise energy with healthy fats. Gain some muscle with it rather than only fat.","Nuts, seeds, ghee, full-fat milk and curd, coconut, avocado, rice","Trans fats and sugar loading",
 "Milk + dry fruit | rice, dal, ghee | peanut chikki + banana | paratha, paneer","Light strength training"),
o("digestion","🌿","Better digestion","Maintenance","1.0–1.2 g/kg","Regular meal times, fibre with water, fermented foods, slow eating.","Curd, buttermilk, idli/dosa, papaya, oats, isabgol, jeera water","Late heavy dinners, excess fried food",
 "Idli-sambar | roti, sabzi, curd | papaya | khichdi","10-minute walk after meals"),
o("skin","✨","Glowing skin","Maintenance","1.0–1.4 g/kg","Food supports skin; sunscreen does more than any food.","Vitamin C (amla, guava), carotenoids (carrot, papaya), nuts, fish/flax, water","Excess sugar, smoking, alcohol",
 "Fruit + soaked almonds | roti, dal, colourful sabzi | amla/guava | fish/paneer, salad","Sleep and stress care"),
o("hair","💇","Healthy hair","Maintenance (avoid crash diets)","1.0–1.4 g/kg","Hair fall often follows low protein, low iron, illness or rapid weight loss.","Eggs, dal, paneer, greens, nuts, seeds","Biotin mega-doses without need",
 "Egg/besan chilla | rajma, rice, salad | seeds + fruit | paneer, roti","See a dermatologist for ongoing hair fall"),
o("immunity","🛡️","Immunity","Maintenance","1.0–1.2 g/kg","No food 'boosts' immunity overnight; adequacy, sleep and vaccines do the work.","Varied produce, curd, pulses, nuts, zinc foods","Kadha and supplement overdose",
 "Curd + fruit | dal, roti, greens | guava | vegetable khichdi","Exercise and 7+ h sleep"),
o("energy","⚡","Energy & focus","Maintenance","1.2 g/kg","Protein at breakfast, hydration, fewer sugar spikes; desk engineers: move every hour.","Oats, eggs, curd, nuts, fruit, water","Energy drinks, caffeine after 2 pm",
 "Eggs/upma + peanuts | roti, dal, salad | fruit + nuts | light dinner","Stand and stretch hourly"),
o("sleep","🌙","Better sleep","Maintenance","1.0–1.2 g/kg","Finish dinner 2–3 hours before bed.","Light dinner, curd or warm milk if tolerated","Caffeine late, alcohol, heavy spicy dinner",
 "Balanced breakfast | balanced lunch | fruit | khichdi or soup + protein","Morning daylight, fixed wake time"),
o("longevity","❤️","Long-term health","Maintenance","1.0–1.2 g/kg","Plants, pulses, nuts, whole grains, little ultra-processed food.","Mediterranean or balanced Indian plate","Tobacco, alcohol, excess salt and sugar",
 "Daliya + nuts | millet, dal, greens | fruit | vegetables + protein","150+ min activity a week + strength"),
];
})(typeof globalThis !== "undefined" ? globalThis : this);
