// Everything about the catalogue that isn't a topic: categories, link kinds, home-page phrases, live-search settings.
// "ask" is the Stack Exchange site used for live questions. "code" categories also search GitHub.
export const CATS = {
  learn: { name: 'Learn anything', about: 'Courses, school subjects, languages, books and how to study', ask: 'academia' },
  talk: { name: 'Communication', about: 'Speaking, listening, writing, negotiating', ask: 'interpersonal' },
  code: { name: 'Software development', about: 'From first program to distributed systems', ask: 'stackoverflow', code: true },
  ai: { name: 'AI and data', about: 'Using AI, building it, and working with data', ask: 'datascience', code: true },
  design: { name: 'Design', about: 'Graphics, interfaces, photo, video and 3D', ask: 'graphicdesign', code: true },
  create: { name: 'Music, writing and media', about: 'Instruments, stories, podcasts and channels', ask: 'music' },
  earn: { name: 'Earn and side hustles', about: 'Freelancing, selling, remote work, avoiding scams', ask: 'freelancing' },
  business: { name: 'Business', about: 'Start, register, fund, market and run one', ask: 'startups' },
  money: { name: 'Money', about: 'Budgeting, investing, tax, insurance', ask: 'money' },
  farm: { name: 'Farming', about: 'Crops, animals, gardens, prices and schemes', ask: 'gardening' },
  health: { name: 'Health', about: 'Exercise, food, sleep, mind and emergencies', ask: '' },
  career: { name: 'Career', about: 'Resumes, interviews, jobs, scholarships', ask: 'workplace' },
  home: { name: 'Home and making', about: 'Cook, repair, sew, build and maintain', ask: 'diy' },
  mind: { name: 'Mind and relationships', about: 'Focus, thinking, family and confidence', ask: 'psychology' },
  world: { name: 'World and science', about: 'Science, history, law, services and travel', ask: 'physics' },
  digital: { name: 'Digital life', about: 'Free software, spreadsheets, safety, basics', ask: 'superuser', code: true },
  culture: { name: 'Culture and play', about: 'Chess, films, art, sport and volunteering', ask: '' },
};
export const KINDS = { course: 'Course', video: 'Watch and listen', book: 'Book', guide: 'Guide', tool: 'Tool', practice: 'Practice', community: 'Community', assets: 'Free material', gov: 'Official service' };
// The home page sentence: "Learn to …"
export const HERO = [
  ['speak in public', 'public-speaking'], ['write Java', 'java-spring'], ['bake bread', 'baking'], ['keep bees', 'beekeeping'], ['design a poster', 'graphic-design'],
  ['read a stock report', 'investing'], ['fix a tap', 'home-repair'], ['play guitar', 'guitar-piano'], ['train a model', 'machine-learning'], ['sleep better', 'sleep'],
  ['sell online', 'selling-online'], ['grow mushrooms', 'hydroponics-mushroom'], ['draw', 'drawing'], ['negotiate', 'negotiation'], ['save a life', 'first-aid'],
  ['edit video', 'video-editing'], ['speak Japanese', 'languages'], ['find a job', 'job-search'], ['name the stars', 'astronomy'], ['file your taxes', 'taxes-india'],
  ['think clearly', 'critical-thinking'], ['start a business', 'start-business'], ['cook dal', 'cooking'], ['build an app', 'mobile-apps'], ['calm down', 'yoga-meditation'], ['do almost anything else', 'az'],
];
export const ASK = {
  'learn-how-to-learn': '', 'school-help': 'math', 'competitive-exams': '', english: 'ell', languages: 'linguistics', maths: 'math', 'free-books': 'literature', 'kids-learning': 'parenting', teaching: 'matheducators', 'general-knowledge': '',
  'clear-writing': 'writing', storytelling: 'writing', 'sign-language': 'linguistics', 'creative-writing': 'writing', blogging: 'writing', podcasting: 'sound', youtube: 'video', 'game-dev': 'gamedev', linux: 'unix', cybersecurity: 'security',
  'databases-sql': 'dba', 'system-design': 'softwareengineering', 'open-source': 'opensource', 'software-testing': 'sqa', 'devops-cloud': 'devops', 'ai-basics': 'ai', prompting: 'ai', 'free-ai-tools': 'ai', 'llm-engineering': 'ai', 'ai-safety-ethics': 'ai', statistics: 'stats',
  'ui-ux': 'ux', photography: 'photo', 'video-editing': 'video', 'animation-3d': 'blender', 'interior-architecture': 'diy', drawing: 'crafts', 'music-production': 'sound', 'product-management': 'pm', 'no-code': 'webapps', seo: 'webmasters', accounting: 'money', economics: 'economics',
  exercise: 'fitness', cooking: 'cooking', baking: 'cooking', 'electronics-arduino': 'electronics', 'sewing-crafts': 'crafts', woodworking: 'woodworking', 'vehicle-care': 'mechanics', parenting: 'parenting', philosophy: 'philosophy', relationships: 'interpersonal', productivity: '',
  confidence: '', astronomy: 'astronomy', history: 'history', 'geography-maps': 'gis', 'law-rights': 'law', 'government-services': '', environment: 'sustainability', travel: 'travel', chess: 'chess', 'films-documentaries': 'movies', sports: 'sports', 'dairy-poultry-fish': '', 'farm-schemes-prices': '',
};
// Words that find more in the open libraries than the topic's own name does.
export const LIVE = {
  'learn-how-to-learn': 'study skills', 'free-universities': 'open education', 'school-help': 'school science', 'competitive-exams': 'aptitude reasoning', english: 'English grammar', languages: 'language learning', 'free-books': 'classic literature', 'research-papers': 'research methods', 'kids-learning': 'children stories', teaching: 'teaching methods', 'general-knowledge': 'encyclopedia',
  'clear-writing': 'writing style', presentations: 'presentation', 'difficult-conversations': 'conflict resolution', conversation: 'conversation', 'start-programming': 'computer programming', 'java-spring': 'Java programming', python: 'Python programming', dsa: 'algorithms', 'databases-sql': 'SQL database', git: 'Git', 'devops-cloud': 'cloud computing', linux: 'Linux', 'mobile-apps': 'Android development', 'open-source': 'open source software', apis: 'web API', 'developer-tools': 'software development tools',
  'ai-basics': 'artificial intelligence', prompting: 'prompt engineering', 'free-ai-tools': 'generative AI', 'llm-engineering': 'large language model', 'ai-safety-ethics': 'AI ethics', 'ui-ux': 'user experience design', 'typography-colour': 'typography', 'free-assets': 'Creative Commons', 'animation-3d': 'Blender 3D', 'interior-architecture': 'interior design', 'music-theory': 'music theory', 'guitar-piano': 'guitar', blogging: 'blogging', youtube: 'video production',
  'side-hustle': 'small business', 'remote-jobs': 'remote work', 'selling-online': 'ecommerce', 'digital-products': 'self publishing', 'teach-online': 'tutoring', microtasks: 'crowdsourcing', 'avoid-scams': 'fraud', 'start-business': 'entrepreneurship', 'register-business-india': 'company law India', 'funding-schemes': 'microfinance', seo: 'search engine optimization', 'no-code': 'automation', 'insurance-banking': 'banking', 'taxes-india': 'income tax India',
  'farming-basics': 'agriculture', 'farm-schemes-prices': 'agricultural marketing', 'organic-farming': 'organic farming', 'kitchen-garden': 'vegetable gardening', 'hydroponics-mushroom': 'hydroponics', 'dairy-poultry-fish': 'animal husbandry', exercise: 'physical exercise', nutrition: 'nutrition', 'health-information': 'public health', 'womens-health': 'maternal health', 'yoga-meditation': 'yoga', 'quit-addiction': 'smoking cessation', 'first-aid': 'first aid',
  resume: 'resume writing', interviews: 'job interview', 'job-search': 'job hunting', 'government-jobs': 'civil service India', certificates: 'vocational education', 'scholarships-abroad': 'international students', 'home-repair': 'home repair', 'electronics-arduino': 'electronics', 'sewing-crafts': 'sewing', 'vehicle-care': 'automobile repair', productivity: 'time management', relationships: 'interpersonal relationship', confidence: 'self-esteem',
  science: 'science', astronomy: 'astronomy', 'geography-maps': 'geography', 'law-rights': 'consumer rights', 'government-services': 'e-governance India', environment: 'climate change', 'free-software': 'free software', 'excel-sheets': 'spreadsheet', typing: 'touch typing', 'online-safety': 'computer security', 'pdf-files': 'document management', 'digital-basics': 'computer literacy', chess: 'chess', 'films-documentaries': 'documentary film', 'art-museums': 'art history',
};
export const RELATED = [
  ['public-speaking', 'presentations', 'storytelling', 'confidence'], ['negotiation', 'sales', 'interviews'], ['conversation', 'relationships', 'listening'], ['difficult-conversations', 'leadership', 'relationships'],
  ['java-spring', 'system-design', 'databases-sql', 'dsa'], ['python', 'data-analysis', 'machine-learning'], ['web-development', 'ui-ux', 'developer-tools'], ['llm-engineering', 'machine-learning', 'prompting', 'python'], ['open-source', 'git', 'job-search'], ['cybersecurity', 'online-safety', 'linux'],
  ['graphic-design', 'typography-colour', 'free-assets', 'freelancing'], ['video-editing', 'youtube', 'free-assets'], ['creative-writing', 'storytelling', 'digital-products'], ['blogging', 'seo', 'clear-writing', 'affiliate-marketing'],
  ['side-hustle', 'freelancing', 'selling-online', 'teach-online', 'avoid-scams'], ['microtasks', 'avoid-scams', 'freelancing'], ['remote-jobs', 'job-search', 'avoid-scams'], ['selling-online', 'marketing', 'accounting'], ['start-business', 'funding-schemes', 'marketing', 'sales'], ['taxes-india', 'accounting', 'personal-finance'], ['investing', 'personal-finance', 'economics', 'avoid-scams'],
  ['farming-basics', 'farm-schemes-prices', 'funding-schemes'], ['kitchen-garden', 'organic-farming', 'cooking'], ['exercise', 'nutrition', 'sleep', 'sports'], ['mental-health', 'yoga-meditation', 'sleep', 'relationships'], ['womens-health', 'parenting', 'nutrition'], ['parenting', 'kids-learning', 'school-help'], ['resume', 'interviews', 'job-search', 'certificates'], ['competitive-exams', 'government-jobs', 'maths', 'general-knowledge'],
  ['english', 'conversation', 'clear-writing'], ['languages', 'travel'], ['learn-how-to-learn', 'productivity', 'critical-thinking'], ['philosophy', 'critical-thinking', 'psychology'], ['electronics-arduino', 'python', 'science'], ['law-rights', 'government-services', 'avoid-scams'], ['digital-basics', 'online-safety', 'typing'], ['excel-sheets', 'data-analysis', 'accounting'],
];
