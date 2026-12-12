// name|slots|cuisines|ingredients(grams per serving)|style|method
// slots: e early morning, b breakfast, l lunch, s snack, d dinner, n bedtime
(g => { (g.RAW_RECIPES ||= []).push(...`
Besan vegetable chilla|b|north punjabi rajasthani|besan:55,onion:30,tomato:30,herbs:5,oil:5,chutney:30,curd:100,spice:2|flat|Whisk besan with water, spices and chopped vegetables to a pouring batter;Spread thin on a hot tawa and drizzle oil around the edge;Cook both sides until golden;Serve with chutney and curd
Moong dal chilla with paneer|b|north punjabi|moong:50,paneer:40,herbs:5,oil:5,chutney:30,spice:2|flat|Soak moong dal 3 hours and grind with ginger and chilli;Spread on a hot tawa with a little oil;Fill with crumbled paneer and fold;Serve with mint chutney
Vegetable poha with peanuts|b|marathi gujarati|poha:55,peas:30,onion:30,peanut:15,herbs:5,lemon:10,oil:5,spice:2|bowl|Rinse poha and let it soften;Temper mustard, curry leaves and peanuts in oil;Add onion, peas and turmeric, then fold in poha;Finish with lemon and coriander
Idli with vegetable sambar|b|tamil kerala karnataka andhra|idlib:150,toor:30,drumstick:30,pumpkin:40,tomato:40,oil:3,chutney:30,spice:3|thali|Steam batter in idli moulds for 10-12 minutes;Pressure-cook dal and simmer with vegetables, tamarind and sambar powder;Temper with mustard and curry leaves;Serve hot with chutney
Ragi dosa with chutney|b|karnataka tamil|ragi:45,urad:15,oil:5,chutney:40,curd:80,spice:2|flat|Mix ragi flour into ground urad batter and rest 6 hours;Spread thin on a hot tawa;Crisp with a few drops of oil;Serve with chutney and curd
Pesarattu with ginger chutney|b|andhra|moong:60,onion:30,herbs:5,oil:5,chutney:40,spice:2|flat|Soak whole moong overnight and grind with ginger;Spread like a dosa and top with onion;Cook crisp;Serve with chutney
Vegetable rava upma|b|tamil karnataka andhra|rava:50,carrot:30,peas:30,beans:30,onion:20,cashew:8,oil:7,spice:2|bowl|Dry-roast rava until fragrant;Temper mustard and curry leaves, saute vegetables;Add water and stream in rava while stirring;Cover 3 minutes and fluff
Puttu with kadala curry|b|kerala|brownrice:50,coconut:16,kalachana:40,onion:30,tomato:30,oil:5,spice:3|thali|Layer moist rice flour and coconut in a puttu maker and steam;Cook soaked black chickpeas until soft;Simmer with roasted coconut spices;Serve together
Appam with vegetable stew|b|kerala|idlib:150,potato:50,carrot:40,beans:40,peas:30,coconut:24,oil:3,spice:2|thali|Swirl batter in an appam pan and cover until lacy;Simmer vegetables with ginger and whole spices;Finish with coconut milk;Serve warm
Akki-ragi roti with vegetables|b|karnataka|ragi:30,jowar:20,carrot:30,onion:30,herbs:8,oil:5,curd:100,spice:2|flat|Knead flours with grated vegetables and hot water;Pat thin on a tawa;Cook both sides with a little oil;Serve with curd
Aloo-paneer stuffed paratha|b|punjabi north|atta:60,paneer:40,potato:50,ghee:5,curd:120,spice:3|flat|Knead a soft dough and rest it;Stuff with spiced paneer and potato;Roll gently and cook with ghee;Serve with curd
Methi thepla with curd|b|gujarati|atta:50,besan:10,greens:40,curd:120,oil:6,spice:3|flat|Knead flours with chopped methi, curd and spices;Roll thin rounds;Cook on a tawa with a little oil;Serve with curd
Missi roti with curd|b|punjabi rajasthani north|atta:35,besan:30,onion:25,herbs:5,ghee:5,curd:150,spice:2|flat|Knead atta and besan with onion and ajwain;Roll slightly thick;Cook on a hot tawa;Brush with ghee and serve with curd
Kanda poha with sprouts|b|marathi|poha:45,matki:60,onion:40,peanut:10,lemon:10,oil:5,spice:2|bowl|Rinse poha;Saute onion with mustard and curry leaves;Add steamed sprouts and poha;Finish with lemon
Thalipeeth with curd|b|marathi|jowar:25,bajra:20,besan:15,onion:30,herbs:8,oil:6,curd:120,spice:2|flat|Knead the multigrain flours with onion and coriander;Pat onto a greased tawa and poke holes;Cook covered until crisp;Serve with curd
Bajra khichdi with curd|b l|rajasthani|bajra:40,moong:25,ghee:5,curd:150,spice:2|bowl|Soak bajra overnight;Pressure-cook with moong dal and spices;Finish with ghee;Serve with curd
Sattu paratha with chutney|b|east|atta:50,sattu:36,onion:20,herbs:5,oil:5,chutney:30,curd:100,spice:3|flat|Mix sattu with onion, ajwain and lemon;Stuff into dough balls and roll;Cook on a tawa;Serve with chutney and curd
Chirer pulao with vegetables|b|bengali|poha:55,peas:40,cauli:40,carrot:30,peanut:10,oil:7,spice:2|bowl|Rinse flattened rice;Saute diced vegetables with cumin;Add poha and a pinch of sugar-free spice mix;Cover briefly and serve
Black rice and fruit porridge|b|ne|brownrice:40,milk:200,banana:60,sesame:6|bowl|Soak black or red rice overnight;Simmer in milk until creamy;Top with banana and toasted sesame;Serve warm
Vegetable dalia upma|b d|north|dalia:55,peas:40,carrot:40,beans:30,tomato:40,ghee:5,spice:2|bowl|Roast dalia in ghee;Add vegetables and spices;Pressure-cook with water for two whistles;Fluff and serve
Masala oats with vegetables|b s|north|oats:45,peas:30,carrot:30,onion:30,tomato:40,oil:5,spice:2|bowl|Saute cumin and vegetables;Add oats and water;Simmer 4 minutes;Adjust salt and pepper
Banana nut overnight oats|b|american european|oats:45,milk:150,greek:80,banana:70,almond:10,flax:8|bowl|Combine oats, milk and yoghurt in a jar;Refrigerate overnight;Top with banana, almonds and seeds
Soy milk berry oats|b|american|oats:50,soymilk:220,berries:80,pumpseed:12,flax:8|bowl|Cook oats in soy milk for 4 minutes;Rest a minute to thicken;Top with berries and seeds
Ragi porridge with dates|b n|karnataka tamil|ragi:35,milk:200,dates:16,almond:8|bowl|Whisk ragi into cold water;Cook stirring until glossy;Add milk and chopped dates;Top with almonds
Almond milk chia bowl|b s|american|flax:25,almondmilk:220,mango:80,coconut:10,pumpseed:8|bowl|Stir chia into almond milk;Rest at least 2 hours;Top with fruit, coconut and seeds
Greek yoghurt berry parfait|b s|medit american|greek:200,berries:90,walnut:12,oats:20|bowl|Layer yoghurt and berries in a glass;Add toasted oats and walnuts;Serve chilled
Egg bhurji with roti|b|north punjabi|egg:100,onion:40,tomato:50,atta:50,oil:7,herbs:5,spice:2|plate|Saute onion and tomato with spices;Pour in beaten eggs and scramble softly;Finish with coriander;Serve with hot rotis
Masala omelette and toast|b|north american|egg:100,onion:30,tomato:30,bread:70,oil:5,herbs:5,spice:2|plate|Beat eggs with vegetables and seasoning;Cook on a greased pan until set;Fold over;Serve with toasted bread
Egg dosa with sambar|b|tamil kerala|idlib:150,egg:50,toor:20,tomato:40,oil:5,spice:2|flat|Spread dosa batter on a tawa;Crack an egg on top and spread;Season and flip briefly;Serve with sambar
Spinach mushroom egg-white omelette|b|american european|eggwhite:165,egg:50,spinach:40,mushroom:50,olive_oil:7,spice:1|plate|Saute mushroom and spinach;Pour over whisked eggs;Cook gently until set and fold
Poached eggs on avocado toast|b|european american|egg:100,bread:70,avocado:50,tomato:60,lemon:5,spice:1|plate|Toast the bread;Mash avocado with lemon and spread;Poach eggs until whites set;Place on top with tomato
Huevos rancheros|b|mexican|egg:100,tortilla:60,lobia:30,salsa:60,avocado:35,oil:5,spice:2|plate|Warm tortillas;Cook beans with cumin;Fry eggs softly;Stack and top with salsa and avocado
Tofu vegetable scramble|b|american chinese|tofu:150,capsicum:50,spinach:30,tomato:40,bread:35,olive_oil:5,spice:2|plate|Crumble tofu into a hot pan with turmeric;Add vegetables and season;Cook until edges brown;Serve with toast
Paneer spinach bhurji bowl|b|north|paneer:100,spinach:50,capsicum:40,tomato:40,ghee:5,spice:2|bowl|Saute cumin and vegetables in ghee;Add crumbled paneer;Toss 2 minutes without drying it out
Coconut egg muffins|b s|american|egg:150,capsicum:40,spinach:30,coconut:16,oil:5,spice:2|plate|Whisk eggs with chopped vegetables and coconut;Pour into a muffin tray;Bake at 180 C for 18 minutes
Paneer herb omelette-style rolls|b|north|paneer:90,besan:15,capsicum:40,herbs:10,ghee:7,chutney:20,spice:2|plate|Mash paneer with a little besan and herbs;Shape into flat cakes;Pan-fry in ghee;Serve with chutney
Vegetable rice congee with egg|b|chinese|rice:40,egg:50,carrot:30,mushroom:30,herbs:5,oil:3,spice:1|soup|Simmer rice with plenty of water until silky;Add vegetables;Top with a sliced boiled egg and ginger
Soy milk and vegetable bun-style toast|b|chinese|soymilk:250,bread:70,cabbage:50,carrot:30,mushroom:30,oil:5,spice:2|plate|Stir-fry finely sliced vegetables;Pile onto toasted bread;Serve with warm soy milk
Japanese miso rice breakfast|b|japanese|rice:50,miso:12,tofu:80,seaweed:3,spinach:30|thali|Cook rice;Simmer tofu and seaweed in water and whisk in miso off the heat;Serve with blanched spinach
Grilled fish breakfast set|b|japanese|fish:100,rice:45,miso:10,seaweed:3,cucumber:60,oil:3|thali|Salt the fish lightly and grill;Serve with rice and miso soup;Add sliced cucumber
Korean vegetable juk|b|korean|rice:45,carrot:30,zucchini:40,mushroom:30,sesame:6,oil:3|soup|Saute rice in sesame oil;Add water and simmer, stirring;Fold in diced vegetables;Top with sesame
Korean egg rice roll|b|korean|rice:45,egg:100,carrot:30,spinach:30,seaweed:3,oil:5|plate|Season warm rice;Layer a thin omelette, vegetables and rice on seaweed;Roll tightly and slice
Thai rice porridge|b|thai|rice:40,tofu:100,herbs:10,mushroom:40,oil:4,spice:2|soup|Simmer cooked rice in light stock;Add tofu and mushroom;Finish with ginger and coriander
Ful medames with bread|b|mideast african|lobia:55,tomato:60,onion:20,lemon:10,olive_oil:7,bread:70,spice:2|bowl|Simmer cooked beans with cumin and garlic;Mash lightly;Top with tomato, lemon and olive oil;Scoop with bread
Shakshuka|b d|mideast medit|egg:100,tomato:200,capsicum:60,onion:40,olive_oil:7,bread:35,spice:3|bowl|Cook onion, pepper and tomato into a thick sauce;Make wells and crack in eggs;Cover until just set
Labneh eggs and cucumber plate|b|mideast|egg:100,greek:100,cucumber:80,olive_oil:5,bread:35,herbs:6|plate|Boil the eggs;Spread strained yoghurt with olive oil;Add cucumber, herbs and warm bread
British porridge with apple|b|european|oats:45,milk:220,apple:80,walnut:10,flax:6|bowl|Simmer oats in milk;Grate in half the apple;Top with the rest and walnuts
Millet porridge with groundnut|b|african|bajra:40,milk:150,peanutbutter:16,banana:60|bowl|Cook millet flour with water until thick;Stir in milk and groundnut paste;Top with banana
Plantain-style sweet potato and eggs|b|african|sweetpotato:150,egg:100,tomato:50,onion:20,oil:5,spice:2|plate|Boil and slice sweet potato;Scramble eggs with tomato and onion;Plate together
Sweet potato peanut bowl|b s|african|sweetpotato:180,peanutbutter:16,greek:100,pumpseed:8|bowl|Roast sweet potato until soft;Split and fill with yoghurt;Drizzle peanut butter and seeds
Beans on corn tortilla|b|mexican|tortilla:60,lobia:45,tomato:50,avocado:40,salsa:30,spice:2|plate|Warm the tortillas;Mash beans with cumin;Spread and top with tomato, salsa and avocado
Kuttu chilla with curd|b d|north|kuttu:50,paneer:40,herbs:8,ghee:5,curd:120,spice:2|flat|Whisk kuttu flour with water and rock salt;Spread on a tawa with ghee;Top with paneer and herbs;Serve with curd
Jain moong chilla|b|gujarati rajasthani|moong:55,capsicum:40,herbs:10,oil:5,curd:100,spice:2|flat|Soak and grind moong dal;Add capsicum and coriander;Cook thin on a tawa;Serve with curd
Cabbage muthia|b s|gujarati|atta:25,besan:25,cabbage:70,curd:40,sesame:6,oil:5,spice:3|plate|Knead flours with cabbage, curd and spices;Steam as logs for 15 minutes;Slice and temper with sesame
`.trim().split("\n")); })(typeof globalThis !== "undefined" ? globalThis : this);
