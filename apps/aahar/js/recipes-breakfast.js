// name|slots|cuisines|ingredients(grams per serving)|style|method
// slots: e early morning, b breakfast, l lunch, s snack, d dinner, n bedtime
(g => { (g.RAW_RECIPES ||= []).push(...`
Besan vegetable chilla|b|north punjabi rajasthani|besan:55,onion:30,tomato:30,herbs:5,oil:5,chutney:30,curd:100,spice:2|flat
Moong dal chilla with paneer|b|north punjabi|moong:50,paneer:40,herbs:5,oil:5,chutney:30,spice:2|flat
Vegetable poha with peanuts|b|marathi gujarati|poha:55,peas:30,onion:30,peanut:15,herbs:5,lemon:10,oil:5,spice:2|bowl
Idli with vegetable sambar|b|tamil kerala karnataka andhra|idlib:150,toor:30,drumstick:30,pumpkin:40,tomato:40,oil:3,chutney:30,spice:3|thali
Ragi dosa with chutney|b|karnataka tamil|ragi:45,urad:15,oil:5,chutney:40,curd:80,spice:2|flat
Pesarattu with ginger chutney|b|andhra|moong:60,onion:30,herbs:5,oil:5,chutney:40,spice:2|flat
Vegetable rava upma|b|tamil karnataka andhra|rava:50,carrot:30,peas:30,beans:30,onion:20,cashew:8,oil:7,spice:2|bowl
Puttu with kadala curry|b|kerala|brownrice:50,coconut:16,kalachana:40,onion:30,tomato:30,oil:5,spice:3|thali
Appam with vegetable stew|b|kerala|idlib:150,potato:50,carrot:40,beans:40,peas:30,coconut:24,oil:3,spice:2|thali
Akki-ragi roti with vegetables|b|karnataka|ragi:30,jowar:20,carrot:30,onion:30,herbs:8,oil:5,curd:100,spice:2|flat
Aloo-paneer stuffed paratha|b|punjabi north|atta:60,paneer:40,potato:50,ghee:5,curd:120,spice:3|flat
Methi thepla with curd|b|gujarati|atta:50,besan:10,greens:40,curd:120,oil:6,spice:3|flat
Missi roti with curd|b|punjabi rajasthani north|atta:35,besan:30,onion:25,herbs:5,ghee:5,curd:150,spice:2|flat
Kanda poha with sprouts|b|marathi|poha:45,matki:60,onion:40,peanut:10,lemon:10,oil:5,spice:2|bowl
Thalipeeth with curd|b|marathi|jowar:25,bajra:20,besan:15,onion:30,herbs:8,oil:6,curd:120,spice:2|flat
Bajra khichdi with curd|b l|rajasthani|bajra:40,moong:25,ghee:5,curd:150,spice:2|bowl
Sattu paratha with chutney|b|east|atta:50,sattu:36,onion:20,herbs:5,oil:5,chutney:30,curd:100,spice:3|flat
Chirer pulao with vegetables|b|bengali|poha:55,peas:40,cauli:40,carrot:30,peanut:10,oil:7,spice:2|bowl
Black rice and fruit porridge|b|ne|brownrice:40,milk:200,banana:60,sesame:6|bowl
Vegetable dalia upma|b d|north|dalia:55,peas:40,carrot:40,beans:30,tomato:40,ghee:5,spice:2|bowl
Masala oats with vegetables|b s|north|oats:45,peas:30,carrot:30,onion:30,tomato:40,oil:5,spice:2|bowl
Banana nut overnight oats|b|american european|oats:45,milk:150,greek:80,banana:70,almond:10,flax:8|bowl
Soy milk berry oats|b|american|oats:50,soymilk:220,berries:80,pumpseed:12,flax:8|bowl
Ragi porridge with dates|b n|karnataka tamil|ragi:35,milk:200,dates:16,almond:8|bowl
Almond milk chia bowl|b s|american|flax:25,almondmilk:220,mango:80,coconut:10,pumpseed:8|bowl
Greek yoghurt berry parfait|b s|medit american|greek:200,berries:90,walnut:12,oats:20|bowl
Egg bhurji with roti|b|north punjabi|egg:100,onion:40,tomato:50,atta:50,oil:7,herbs:5,spice:2|plate
Masala omelette and toast|b|north american|egg:100,onion:30,tomato:30,bread:70,oil:5,herbs:5,spice:2|plate
Egg dosa with sambar|b|tamil kerala|idlib:150,egg:50,toor:20,tomato:40,oil:5,spice:2|flat
Spinach mushroom egg-white omelette|b|american european|eggwhite:165,egg:50,spinach:40,mushroom:50,olive_oil:7,spice:1|plate
Poached eggs on avocado toast|b|european american|egg:100,bread:70,avocado:50,tomato:60,lemon:5,spice:1|plate
Huevos rancheros|b|mexican|egg:100,tortilla:60,lobia:30,salsa:60,avocado:35,oil:5,spice:2|plate
Tofu vegetable scramble|b|american chinese|tofu:150,capsicum:50,spinach:30,tomato:40,bread:35,olive_oil:5,spice:2|plate
Paneer spinach bhurji bowl|b|north|paneer:100,spinach:50,capsicum:40,tomato:40,ghee:5,spice:2|bowl
Coconut egg muffins|b s|american|egg:150,capsicum:40,spinach:30,coconut:16,oil:5,spice:2|plate
Paneer herb omelette-style rolls|b|north|paneer:90,besan:15,capsicum:40,herbs:10,ghee:7,chutney:20,spice:2|plate
Vegetable rice congee with egg|b|chinese|rice:40,egg:50,carrot:30,mushroom:30,herbs:5,oil:3,spice:1|soup
Soy milk and vegetable bun-style toast|b|chinese|soymilk:250,bread:70,cabbage:50,carrot:30,mushroom:30,oil:5,spice:2|plate
Japanese miso rice breakfast|b|japanese|rice:50,miso:12,tofu:80,seaweed:3,spinach:30|thali
Grilled fish breakfast set|b|japanese|fish:100,rice:45,miso:10,seaweed:3,cucumber:60,oil:3|thali
Korean vegetable juk|b|korean|rice:45,carrot:30,zucchini:40,mushroom:30,sesame:6,oil:3|soup
Korean egg rice roll|b|korean|rice:45,egg:100,carrot:30,spinach:30,seaweed:3,oil:5|plate
Thai rice porridge|b|thai|rice:40,tofu:100,herbs:10,mushroom:40,oil:4,spice:2|soup
Ful medames with bread|b|mideast african|lobia:55,tomato:60,onion:20,lemon:10,olive_oil:7,bread:70,spice:2|bowl
Shakshuka|b d|mideast medit|egg:100,tomato:200,capsicum:60,onion:40,olive_oil:7,bread:35,spice:3|bowl
Labneh eggs and cucumber plate|b|mideast|egg:100,greek:100,cucumber:80,olive_oil:5,bread:35,herbs:6|plate
British porridge with apple|b|european|oats:45,milk:220,apple:80,walnut:10,flax:6|bowl
Millet porridge with groundnut|b|african|bajra:40,milk:150,peanutbutter:16,banana:60|bowl
Plantain-style sweet potato and eggs|b|african|sweetpotato:150,egg:100,tomato:50,onion:20,oil:5,spice:2|plate
Sweet potato peanut bowl|b s|african|sweetpotato:180,peanutbutter:16,greek:100,pumpseed:8|bowl
Beans on corn tortilla|b|mexican|tortilla:60,lobia:45,tomato:50,avocado:40,salsa:30,spice:2|plate
Kuttu chilla with curd|b d|north|kuttu:50,paneer:40,herbs:8,ghee:5,curd:120,spice:2|flat
Jain moong chilla|b|gujarati rajasthani|moong:55,capsicum:40,herbs:10,oil:5,curd:100,spice:2|flat
Cabbage muthia|b s|gujarati|atta:25,besan:25,cabbage:70,curd:40,sesame:6,oil:5,spice:3|plate
`.trim().split("\n")); })(typeof globalThis !== "undefined" ? globalThis : this);
