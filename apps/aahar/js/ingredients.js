// Ingredient table: approximate values per 100 g (grains and pulses dry, produce and meats raw).
// key|name|kcal|protein|carbs|fat|fibre|unit|grams per unit|flags|art|colour|aisle
// flags: D dairy G gluten N nuts S soy E egg F fish M meat R grain L pulse O onion/garlic T root
//        P high-FODMAP U high-purine Z salty C added sugar H high-GI X honey Y raw sprout
(g => {
const RAW = `
atta|Whole wheat atta|340|12|64|2|11|cup|120|GRP|flat|#d9a45b|Grains
jowar|Jowar flour|349|10|72|2|10|cup|120|R|flat|#e3cf9f|Grains
bajra|Bajra flour|348|11|62|5|11|cup|120|R|flat|#a99a78|Grains
ragi|Ragi flour|320|7|66|2|11|cup|120|R|flat|#8a4f3d|Grains
makki|Maize flour|355|8|74|3|7|cup|120|RH|flat|#eeca4d|Grains
rice|Rice|356|8|78|1|1|cup|185|RH|grain|#fbf8ef|Grains
brownrice|Brown / red rice|350|8|73|3|4|cup|185|R|grain|#b98a63|Grains
poha|Poha|346|7|77|1|2|cup|70|RH|grain|#f3d877|Grains
rava|Rava (suji)|348|10|73|1|4|cup|165|GRPH|grain|#eed9a4|Grains
dalia|Broken wheat (dalia)|346|12|70|2|12|cup|140|GRP|grain|#cf9a55|Grains
oats|Rolled oats|380|13|64|7|10|cup|80|GR|porridge|#e8d8b8|Grains
quinoa|Quinoa|368|14|64|6|7|cup|170|R|grain|#e5d3ae|Grains
bread|Whole wheat bread|250|10|43|4|6|slice|35|GRPZ|toast|#b9793f|Grains
idlib|Idli-dosa batter|150|4|31|1|1|cup|240|RL|none|#f7f3e6|Grains
noodle|Whole wheat noodles|350|13|70|2|8|cup|90|GRP|noodle|#e2bd74|Grains
soba|Buckwheat noodles|336|14|70|2|5|cup|90|R|noodle|#a9957a|Grains
tortilla|Corn tortilla|220|6|45|3|6|piece|30|R|flat|#f0cf72|Grains
kuttu|Kuttu (buckwheat) flour|340|13|71|3|10|cup|120||flat|#9c8268|Grains
samak|Barnyard millet (sama)|307|6|65|2|10|cup|180||grain|#efe3bd|Grains
besan|Besan|387|22|58|7|11|cup|90|LP|flat|#e9b840|Pulses
moong|Moong dal|348|24|60|1|8|cup|200|L|liquid|#e8b62f|Pulses
toor|Toor dal|343|22|63|1|15|cup|200|LP|liquid|#e2951f|Pulses
masoor|Masoor dal|343|25|60|1|11|cup|200|LP|liquid|#d9662b|Pulses
urad|Urad dal|341|25|59|2|18|cup|200|L|liquid|#d8c9a3|Pulses
rajma|Rajma|333|24|60|1|25|cup|180|LPU|dot|#8d2f25|Pulses
chana|Kabuli chana|364|19|61|6|17|cup|180|LP|dot|#d8a95c|Pulses
kalachana|Kala chana|360|21|60|5|18|cup|180|LP|dot|#6b4226|Pulses
sprouts|Moong sprouts|62|6|11|0|2|cup|100|LY|sprout|#dfe8b0|Pulses
matki|Matki (moth) sprouts|110|8|19|1|5|cup|100|L|dot|#b98b56|Pulses
lobia|Lobia / black beans|336|24|60|1|11|cup|180|LPU|dot|#3f2a2a|Pulses
peas|Green peas|81|5|14|0|5|cup|145|LP|dot|#76a83c|Vegetables
roastchana|Roasted chana|369|22|58|6|17|cup|80|LP|dot|#d9b56a|Pulses
sattu|Sattu|380|22|58|6|16|tbsp|12|LP|porridge|#caa76b|Pulses
tofu|Tofu|90|10|2|5|1|cup|130|SL|cubes|#f7efd8|Protein
soya|Soya chunks|345|52|33|1|13|cup|45|SLU|chunk|#a8682f|Protein
tempeh|Tempeh|192|20|8|11|5|cup|160|SL|cubes|#d7a862|Protein
egg|Eggs|143|13|1|10|0|egg|50|E|egg|#ffc21f|Protein
eggwhite|Egg whites|52|11|1|0|0|white|33|E|omelette|#fdf6df|Protein
chicken|Chicken breast|120|23|0|3|0|piece|120|MU|meat|#c98042|Protein
mutton|Lean mutton|180|21|0|10|0|cup|140|MU|meat|#8a4228|Protein
fish|Fish (rohu / surmai)|100|19|0|2|0|piece|100|F|fish|#e3a35b|Protein
salmon|Salmon|200|20|0|13|0|fillet|120|F|fish|#ef8a68|Protein
tuna|Tuna|116|26|0|1|0|cup|150|FU|meat|#d9a99a|Protein
prawn|Prawns|85|20|0|1|0|cup|145|FU|prawn|#f08a63|Protein
milk|Toned milk|60|3.2|5|3|0|cup|250|DP|liquid|#fbf8f0|Dairy & alternatives
soymilk|Unsweetened soy milk|40|3.3|2|2|1|cup|250|SL|liquid|#f3ead2|Dairy & alternatives
almondmilk|Unsweetened almond milk|17|0.6|1|1.4|0|cup|250|N|liquid|#efe6d8|Dairy & alternatives
curd|Curd|60|3.1|4.7|3|0|cup|240|D|liquid|#fdfaf2|Dairy & alternatives
greek|Greek yoghurt|95|9|4|4.5|0|cup|230|D|liquid|#fffdf6|Dairy & alternatives
buttermilk|Buttermilk|30|2|3|1|0|cup|250|D|liquid|#f4f0e2|Dairy & alternatives
paneer|Paneer|280|18|3|22|0|cup|150|D|cubes|#fbf3df|Dairy & alternatives
feta|Feta|264|14|4|21|0|tbsp|10|DZ|cubes|#fffdf7|Dairy & alternatives
cheese|Cheese|350|23|2|28|0|slice|20|DZ|cubes|#f6c445|Dairy & alternatives
onion|Onion|40|1|9|0|2|medium|100|OTP|rings|#c98fb0|Vegetables
garlic|Garlic|149|6|33|0|2|clove|5|OTP|none|#f1e8d0|Vegetables
tomato|Tomato|18|1|4|0|1|medium|100||slice|#e2432f|Vegetables
cucumber|Cucumber|15|1|4|0|1|medium|150||slice|#b9dd8f|Vegetables
carrot|Carrot|41|1|10|0|3|medium|80|T|coin|#f08224|Vegetables
beet|Beetroot|43|2|10|0|3|medium|100|TP|coin|#9b1f4f|Vegetables
potato|Potato|77|2|17|0|2|medium|130|TH|chunk|#e9c46a|Vegetables
sweetpotato|Sweet potato|86|2|20|0|3|medium|120|T|coin|#e07b39|Vegetables
spinach|Spinach (palak)|23|3|4|0|2|cup|30||leaf|#2f7d32|Vegetables
greens|Seasonal greens (methi, sarson)|35|3|5|0|3|cup|40||leaf|#47883b|Vegetables
lettuce|Lettuce|15|1|3|0|1|cup|50||leaf|#8cc24a|Vegetables
herbs|Coriander and mint|30|3|5|0|3|tbsp|4||herb|#3c9a3f|Vegetables
capsicum|Capsicum|31|1|6|0|2|medium|120||strip|#3f9d46|Vegetables
beans|French beans|31|2|7|0|3|cup|100||stick|#5a9a3a|Vegetables
lauki|Lauki (bottle gourd)|15|1|3|0|1|cup|120||cubes|#cfe6ad|Vegetables
pumpkin|Pumpkin|26|1|7|0|1|cup|120||chunk|#f29a2e|Vegetables
brinjal|Brinjal|25|1|6|0|3|medium|100||chunk|#6b3d7a|Vegetables
okra|Bhindi|33|2|7|0|3|cup|100||coin|#6f9e34|Vegetables
cauli|Cauliflower|25|2|5|0|2|cup|100|P|floret|#f4eccb|Vegetables
broccoli|Broccoli|34|3|7|0|3|cup|90||floret|#3d8b3d|Vegetables
cabbage|Cabbage|25|1|6|0|3|cup|90||strip|#cfe3a6|Vegetables
mushroom|Mushroom|22|3|3|0|1|cup|70|PU|slice|#c9a785|Vegetables
corn|Sweet corn|86|3|19|1|3|cup|145|R|dot|#f8cf3a|Vegetables
zucchini|Zucchini|17|1|3|0|1|medium|180||coin|#8fbf5a|Vegetables
drumstick|Drumstick|37|2|9|0|3|cup|100||stick|#7fa650|Vegetables
avocado|Avocado|160|2|9|15|7|half|70||slice|#a9c94f|Vegetables
olive|Olives|145|1|4|15|3|tbsp|9|Z|dot|#3b3f22|Vegetables
kimchi|Kimchi|23|2|4|0|2|cup|100|OZ|strip|#d8462f|Vegetables
seaweed|Seaweed|35|6|5|0|3|tbsp|3|Z|herb|#22493a|Vegetables
lemon|Lemon juice|29|1|9|0|0|tbsp|15||wedge|#f4d232|Fruit
banana|Banana|89|1|23|0|3|medium|110||coin|#f9e18a|Fruit
apple|Apple|52|0|14|0|2|medium|160|P|slice|#d8434a|Fruit
guava|Guava|68|3|14|1|5|medium|100||slice|#c7db6a|Fruit
papaya|Papaya|43|0|11|0|2|cup|145||cubes|#f5843c|Fruit
mango|Mango|60|1|15|0|2|cup|165|P|cubes|#fbb624|Fruit
berries|Berries / jamun|50|1|12|0|3|cup|140||berry|#6b2a6e|Fruit
pomegranate|Pomegranate|83|2|19|1|4|cup|175||berry|#c21f45|Fruit
orange|Orange|47|1|12|0|2|medium|130||slice|#f79420|Fruit
amla|Amla|44|1|10|0|4|piece|30||slice|#b8d64b|Fruit
muskmelon|Muskmelon|34|1|8|0|1|cup|160||cubes|#f7b267|Fruit
dates|Dates|282|2|75|0|8|piece|8|CP|chunk|#6e3b1f|Fruit
coconut|Fresh coconut|354|3|15|33|9|tbsp|8||herb|#fbf7ee|Nuts & seeds
almond|Almonds|579|21|22|50|13|piece|1.2|N|nut|#b57745|Nuts & seeds
walnut|Walnuts|654|15|14|65|7|half|2.5|N|nut|#a9743f|Nuts & seeds
peanut|Peanuts|567|26|16|49|9|tbsp|9|NL|nut|#c98f52|Nuts & seeds
peanutbutter|Peanut butter|590|25|20|50|6|tbsp|16|NL|porridge|#b9813f|Nuts & seeds
cashew|Cashews|553|18|30|44|3|piece|1.5|NP|nut|#f0dcae|Nuts & seeds
pumpseed|Pumpkin seeds|559|30|11|49|6|tbsp|9||seed|#5f7d3a|Nuts & seeds
flax|Flax / chia seeds|520|18|30|40|28|tbsp|10||seed|#6b4a2b|Nuts & seeds
sesame|Sesame (til)|573|18|23|50|12|tbsp|9||seed|#f3e6c4|Nuts & seeds
makhana|Makhana|347|10|77|0|14|cup|16||puff|#f5ecd5|Nuts & seeds
oil|Cooking oil|884|0|0|100|0|tsp|5||none|#e8c34a|Pantry
olive_oil|Olive oil|884|0|0|100|0|tsp|5||none|#b8b03c|Pantry
ghee|Ghee|876|0|0|99|0|tsp|5|D|none|#f4c542|Pantry
jaggery|Jaggery|383|0|98|0|0|tsp|7|CH|none|#a5672a|Pantry
honey|Honey|304|0|82|0|0|tsp|7|CXP|none|#e9a21b|Pantry
salsa|Fresh salsa|30|1|6|0|2|tbsp|16|O|porridge|#c8352a|Pantry
hummus|Hummus|230|8|17|15|6|tbsp|15|LOP|porridge|#dcc187|Pantry
tahini|Tahini|595|17|21|54|9|tbsp|15||porridge|#d3b77e|Pantry
miso|Miso|198|13|26|6|5|tbsp|17|SZ|none|#c98d3e|Pantry
soysauce|Soy sauce|53|8|5|0|1|tsp|5|SGZ|none|#3b2314|Pantry
chutney|Mint-coriander chutney|60|2|7|3|3|tbsp|15||porridge|#4f9a35|Pantry
spice|Spices and salt|0|0|0|0|0|to taste|1||none|#b5562a|Pantry
tea|Tea / herbs|1|0|0|0|0|tsp|2||herb|#8a5a2b|Pantry
water|Water|0|0|0|0|0|cup|250||liquid|#dbeef2|Pantry
`;
g.ING = {};
RAW.trim().split("\n").forEach(r => {
  const [key, name, kcal, p, c, f, fib, unit, per, flags, art, color, aisle] = r.split("|");
  g.ING[key] = { key, name, kcal: +kcal, p: +p, c: +c, f: +f, fib: +fib, unit, per: +per, flags, art, color, aisle };
});
// Ingredient-level alternatives shown on every recipe.
g.SWAPS = {
  paneer: "tofu (vegan, lighter) · chicken breast · boiled chana", curd: "Greek yoghurt (more protein) · soy curd (vegan) · buttermilk",
  greek: "hung curd · soy yoghurt", milk: "soy milk (similar protein) · lactose-free milk", ghee: "cooking oil · olive oil",
  rice: "brown or red rice · dalia · quinoa · millet", atta: "jowar, bajra or ragi (gluten-free)", bread: "2 small rotis · gluten-free bread",
  potato: "sweet potato · pumpkin · cauliflower (lower carb)", egg: "paneer · tofu scramble · besan chilla", chicken: "fish · paneer · soya chunks",
  fish: "chicken · tofu", soya: "paneer · tofu · rajma", almond: "roasted chana (nut-free) · pumpkin seeds", peanut: "roasted chana · seeds",
  oats: "dalia · ragi · quinoa", rajma: "chana · lobia", spinach: "methi · amaranth leaves · broccoli", banana: "apple · guava · papaya",
  rava: "dalia · oats", poha: "red poha · oats", jaggery: "skip it · a few chopped dates", honey: "skip it · mashed fruit",
  noodle: "soba · rice noodles", salmon: "Indian mackerel (bangda) · rohu", avocado: "a spoon of hummus · few nuts",
};
})(typeof globalThis !== "undefined" ? globalThis : this);
