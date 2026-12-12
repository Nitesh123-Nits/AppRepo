// Meal bank and food table. kcal/protein are approximate home-cooked values per listed portion.
(g => {
// slot|name|portion|kcal|protein|type(0 vegan,1 veg,2 egg,3 nonveg)|cuisine(i India, w World, a any)|allergens(d dairy,g gluten,n nuts,s soy,f fish)|flags(j jain-ok,h high-GI,s salty,p high-purine)
const M = `
b|Besan chilla with vegetables|2 chillas|280|13|0|i||
b|Moong dal chilla with mint chutney|2 chillas|260|14|0|i||j
b|Vegetable poha with peanuts|1 plate|300|8|0|i|n|
b|Idli with sambar|3 idli + 1 bowl|290|10|0|i||
b|Vegetable upma with peanuts|1 bowl|300|8|0|i|gn|
b|Oats with milk, banana and nuts|1 bowl|350|13|1|a|dgn|j
b|Soy milk oats with fruit and seeds|1 bowl|330|13|0|a|sg|j
b|Paneer paratha with curd|1 paratha|380|16|1|i|dg|j
b|Ragi porridge with milk and dates|1 bowl|300|9|1|i|d|j
b|Egg bhurji with 2 roti|2 eggs|380|18|2|i|g|
b|Masala omelette with whole-grain toast|2 eggs|340|18|2|a|g|
b|Greek yoghurt, berries and walnuts|1 bowl|300|18|1|w|dn|j
b|Tofu scramble with toast|150 g tofu|320|20|0|w|sg|
l|Roti, dal, sabzi and salad|2 roti + 1 bowl dal|450|18|0|i|g|
l|Rajma, rice and salad|1 cup rice + 1 bowl|480|17|0|i||p
l|Chole with millet roti and salad|2 roti + 1 bowl|480|18|0|i||
l|Sambar, rice, poriyal and curd|1 cup rice|470|15|1|i|d|
l|Curd rice with vegetables|1 bowl|380|11|1|i|d|h
l|Moong dal khichdi with curd|1.5 bowls|420|16|1|i|d|j
l|Paneer sabzi, 2 roti and salad|100 g paneer|520|25|1|i|dg|j
l|Chicken curry, rice and salad|120 g chicken|520|35|3|i||p
l|Fish curry, rice and vegetables|120 g fish|480|30|3|i|f|p
l|Egg curry with 2 roti|2 eggs|450|21|2|i|g|
l|Lentil soup, salad and whole-grain bread|1 bowl + 2 slices|420|20|0|w|g|
l|Bean and brown rice burrito bowl|1 bowl|500|18|0|w||
l|Chickpea Greek salad with feta|1 large bowl|430|18|1|w|d|j
l|Grilled chicken grain bowl|120 g chicken|500|38|3|w||
l|Tofu vegetable stir-fry with rice|150 g tofu|480|22|0|w|s|
s|Roasted chana and buttermilk|30 g + 1 glass|180|9|1|i|d|j
s|Sprouts chaat|1 bowl|160|11|0|i||
s|Fruit with a handful of nuts|1 fruit + 20 g|220|5|0|a|n|j
s|Curd with seeds and fruit|150 g curd|180|8|1|a|d|j
s|Roasted makhana|30 g|120|3|0|i||j
s|Boiled eggs|2 eggs|150|13|2|a||
s|Banana peanut milkshake|1 glass|380|14|1|a|dn|j
s|Hummus with vegetable sticks|1/3 cup|180|7|0|w||j
s|Peanut butter on whole-grain toast|1 slice|220|9|0|w|gn|j
d|Vegetable dalia|1.5 bowls|350|12|0|i|g|
d|Paneer bhurji, 1 roti and salad|100 g paneer|420|23|1|i|dg|j
d|Dal, 1 roti and lauki sabzi|1 bowl + 1 roti|330|14|0|i|g|j
d|Vegetable khichdi with curd|1.5 bowls|400|14|1|i|d|
d|Soya chunk curry with 2 roti|40 g dry soya|430|28|0|i|sg|
d|Dosa with sambar and chutney|2 dosa|380|11|0|i||
d|Grilled fish with sauteed vegetables|150 g fish|330|32|3|a|f|p
d|Chicken stew with vegetables and roti|120 g chicken + 1 roti|400|33|3|i|g|
d|Vegetable bean soup with toast|1 large bowl|340|14|0|w|g|
d|Tofu and vegetable noodle soup|1 large bowl|360|18|0|w|sg|s
d|Baked potato with beans and salad|1 potato|380|14|0|w||h
d|Quinoa with roasted vegetables and chickpeas|1 bowl|420|15|0|w||j
`.trim().split("\n").map(r => { const [slot, name, portion, kcal, protein, type, cuisine, al = "", fl = ""] = r.split("|");
  return { slot, name, portion, kcal: +kcal, protein: +protein, type: +type, cuisine, al, fl }; });
// name|portion|kcal|protein
const F = `
Roti (wheat)|1 medium|100|3
Jowar / bajra roti|1 medium|110|3
Cooked rice|1 cup (150 g)|195|4
Brown rice, cooked|1 cup|215|5
Oats, dry|40 g|150|5
Poha, cooked|1 plate|250|5
Idli|2 pieces|120|4
Plain dosa|1|170|4
Plain paratha|1|200|4
Bread, whole wheat|2 slices|150|7
Dal, cooked|1 bowl (150 ml)|120|7
Rajma / chana, cooked|1 bowl|210|11
Sprouts, moong|1 cup|100|8
Soya chunks, dry|30 g|100|15
Paneer|100 g|280|18
Tofu|100 g|90|10
Curd (toned milk)|150 g|90|5
Greek yoghurt|150 g|140|14
Toned milk|250 ml|150|8
Buttermilk|1 glass|45|3
Cheese slice|1|70|4
Egg, whole|1|75|6
Egg white|1|17|4
Chicken breast, cooked|100 g|165|31
Fish (rohu), cooked|100 g|130|20
Mutton, cooked|100 g|260|25
Prawns, cooked|100 g|100|23
Almonds|10 pieces|70|3
Walnuts|4 halves|55|1
Peanuts, roasted|30 g|175|8
Peanut butter|1 tbsp|95|4
Flax / chia seeds|1 tbsp|55|2
Ghee|1 tsp|45|0
Cooking oil|1 tsp|45|0
Banana|1 medium|105|1
Apple|1 medium|95|0
Guava|1|40|2
Papaya|1 cup|60|1
Mango|1 cup|100|1
Dates|2|130|1
Potato, boiled|1 medium|130|3
Sweet potato|1 medium|110|2
Mixed vegetable sabzi|1 bowl|120|3
Green salad|1 plate|40|2
Sugar|1 tsp|16|0
Tea with milk and sugar|1 cup|80|2
Cold drink|330 ml|140|0
Samosa|1|260|4
Gulab jamun|1|150|2
Pizza slice|1|270|11
Burger (veg)|1|350|10
Whey protein|1 scoop|120|24
`.trim().split("\n").map(r => { const [name, portion, kcal, protein] = r.split("|"); return { name, portion, kcal: +kcal, protein: +protein }; });
g.MEALS = M; g.FOODS = F;
})(typeof globalThis !== "undefined" ? globalThis : this);
