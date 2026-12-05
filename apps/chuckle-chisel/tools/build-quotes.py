#!/usr/bin/env python3
"""Build data/quotes.json for Chuckle & Chisel from the Quotable dataset (MIT, github.com/quotable-io/data).

  python3 tools/build-quotes.py path/to/quotable/quotes.json > data/quotes.json

Output rows: [text, author, school, "mood mood", motivational(0/1)] — same shape as the built-in QUOTES.
"""
import json, re, sys

SCHOOL = {
  'Stoic': ['Marcus Aurelius', 'Seneca', 'Epictetus', 'Zeno', 'Cato'],
  'Indian': ['Mahatma Gandhi', 'Swami Vivekananda', 'Rabindranath Tagore', 'A. P. J. Abdul Kalam', 'Chanakya', 'Bhagavad Gita',
             'Jiddu Krishnamurti', 'Sri Aurobindo', 'Paramahansa Yogananda', 'Ramana Maharshi', 'Osho', 'Kabir', 'Indira Gandhi', 'Jawaharlal Nehru'],
  'Eastern': ['Buddha', 'Gautama Buddha', 'Lao Tzu', 'Laozi', 'Confucius', 'Rumi', 'Sun Tzu', 'Zhuangzi', 'Thich Nhat Hanh', 'Dalai Lama',
              'Bruce Lee', 'Miyamoto Musashi', 'Shunryu Suzuki', 'Chuang Tzu', 'Mencius', 'Khalil Gibran', 'Hafez', 'Omar Khayyam'],
  'Greek': ['Socrates', 'Plato', 'Aristotle', 'Heraclitus', 'Epicurus', 'Pythagoras', 'Diogenes', 'Democritus', 'Sophocles', 'Euripides',
            'Aeschylus', 'Homer', 'Pericles', 'Thucydides', 'Plutarch', 'Archimedes', 'Aesop', 'Hippocrates'],
  'Science': ['Albert Einstein', 'Isaac Newton', 'Richard Feynman', 'Marie Curie', 'Carl Sagan', 'Charles Darwin', 'Nikola Tesla', 'Galileo Galilei',
              'Stephen Hawking', 'Niels Bohr', 'Louis Pasteur', 'Max Planck', 'Neil deGrasse Tyson', 'Isaac Asimov', 'Arthur C. Clarke', 'Francis Bacon'],
  'Builders': ['Steve Jobs', 'Henry Ford', 'Thomas Edison', 'Bill Gates', 'Walt Disney', 'Andrew Carnegie', 'Warren Buffett', 'Elon Musk',
               'Benjamin Franklin', 'Jeff Bezos', 'Peter Drucker', 'Dale Carnegie', 'Napoleon Hill', 'Zig Ziglar', 'Jim Rohn', 'Tony Robbins',
               'Vince Lombardi', 'Michael Jordan', 'Muhammad Ali', 'Babe Ruth', 'Wayne Gretzky', 'John Wooden', 'Ray Kroc', 'Richard Branson'],
}
AUTHOR_SCHOOL = {a.lower(): s for s, names in SCHOOL.items() for a in names}
MOODS = {
  'calm': r'\b(peace|calm|happi|content|mind|patien|silence|quiet|still|breath|gratitude|simple|serenity|present moment|smile)',
  'courage': r'\b(courage|fear|brave|risk|dare|bold|fail|afraid|danger|adventure|strength|hero)',
  'focus': r'\b(time|focus|goal|today|now|moment|attention|priorit|purpose|concentrat|aim|clarity)',
  'discipline': r'\b(discipline|habit|work|effort|practice|persist|persever|patience|hard|consisten|routine|labor|diligen|endur)',
  'grief': r'\b(loss|pain|sorrow|death|die|heal|suffer|grief|tears|wound|lonel|broken|despair)',
  'wonder': r'\b(universe|imagination|wonder|curio|nature|myster|science|stars|beauty|discover|learn|knowledge)',
  'craft': r'\b(create|creat|art|build|design|quality|excellen|craft|skill|master|invent|innovat|technology|idea)',
}
MOTIVATIONAL_TAGS = {'Inspirational', 'Success', 'Motivational', 'Self Help', 'Change', 'Character', 'Courage', 'Work', 'Sports', 'Competition', 'Power Quotes', 'Self'}

def main(path):
    src = json.load(open(path))
    out, seen = [], set()
    for q in src:
        text = re.sub(r'\s+', ' ', q['content']).strip()
        key = re.sub(r'\W', '', text.lower())
        if key in seen or len(text) > 260:
            continue
        seen.add(key)
        author = q['author'].strip()
        tags = set(q.get('tags', []))
        school = AUTHOR_SCHOOL.get(author.lower(), 'Modern')
        if 'Technology' in tags or 'Science' in tags:
            school = 'Science' if school == 'Modern' else school
        if 'Business' in tags and school == 'Modern':
            school = 'Builders'
        low = text.lower()
        moods = [m for m, rx in MOODS.items() if re.search(rx, low)]
        if 'Wisdom' in tags and not moods:
            moods = ['calm']
        motiv = 1 if (tags & MOTIVATIONAL_TAGS or any(m in moods for m in ('courage', 'discipline'))) else 0
        out.append([text, author, school, ' '.join(moods), motiv])
    json.dump(out, sys.stdout, ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    main(sys.argv[1])
