# Kamai

Business and income ideas for India: 151 ideas (alongside a job, full time, online), 34 of them with a full playbook, and 60 permanent career paths.

- **Home:** set the money you have and see what you can begin.
- **Idea page:** start-up budget, editable month calculator (profit, break-even, payback), steps, first customers, licences, mistakes, growth, matching schemes.
- **Playbooks:** stage-by-stage plan, price list, message script, buying sources and FAQ. Every idea also shows slow/normal/good months and a first-year cash chart.
- **Women and girls:** six life stages, a quick picker, group business (SHG) steps, safety advice, jobs and schemes (`tools/women.mjs`).
- **Government help:** central schemes by need (subsidy, loan, training, selling, stipend) and by person, 15 schemes in nine states, and ideas where a subsidy may apply.
- **Toolkit:** business plan maker, price, EMI, GST and leave-my-job calculators, 12 ready messages in English and Hindi.
- **Collections and months:** ten curated lists, and what sells in each month.
- **Match, Jobs, Saved:** seven-question matcher, careers by qualification, side-by-side comparison.
- **Guide:** starting right, side income while employed, loans and schemes, licences, free learning, scams.

Costs, profits and pay are planning estimates written for this app, not survey data. Schemes and licence rules were checked on 27 Dec 2026; update `tools/guide.mjs` (and `checked`) when they change.

## Files
```
tools/content/*.txt  ideas and jobs, one block each     tools/guide.mjs  licences, schemes, scams, guide
tools/extra.mjs      collections, months, learning links, templates   tools/content/playbooks.txt  deep plans
tools/build.mjs      validates and writes js/content.js  js/core.js      filters, matching, calculator (tested)
js/app.js            UI and router                       js/icons.js     line icons
```
Block keys: `m` modes/place/hours/setup weeks/risk/skills/who, `c` cost and income range, `d` what, `y` why, `b` budget, `u` unit|price|direct cost|quantity|fixed cost, `1` step, `f` first customers, `l` licences, `x` mistakes, `g` growth. In playbooks: `1` stage | plan, `p` prices, `s` script, `b` sources, `q` question | answer.

Font: Anek Latin, SIL Open Font License (`fonts/OFL.txt`).
