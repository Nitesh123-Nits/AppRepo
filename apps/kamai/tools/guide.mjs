// Shared vocabulary and the Guide section. Facts checked on 26 Dec 2026; see `checked` and the official links.
export const SECTORS = { food: 'Food', retail: 'Shops and selling', freelance: 'Freelance services', creator: 'Content creation', teach: 'Teaching', tech: 'Tech and energy', beauty: 'Beauty', repair: 'Home and repair', craft: 'Craft and fashion', make: 'Manufacturing', farm: 'Farming', transport: 'Transport', events: 'Events and travel', care: 'Health and care', money: 'Property and finance' };
export const JOBSECTORS = { gov: 'Government', bank: 'Banking', defence: 'Defence and police', edu: 'Education', health: 'Health', it: 'IT and software', finance: 'Finance', office: 'Office and business', engg: 'Engineering', trade: 'Skilled trades', transport: 'Transport and aviation', hosp: 'Hospitality', creative: 'Design and media', agri: 'Agriculture' };
export const MODES = { side: 'Along with a job', full: 'Full-time business', online: 'Online income' };
export const PLACES = { home: 'From home', shop: 'Shop or unit', field: 'At customer sites', online: 'Online', farm: 'On a farm' };
export const SKILLS = { cooking: 'Cooking', selling: 'Selling', hands: 'Fixing and making', teaching: 'Teaching', creative: 'Design and art', computer: 'Computers', writing: 'Writing', physical: 'Physical work', people: 'Dealing with people', care: 'Caring for others', driving: 'Driving', farming: 'Farming', money: 'Accounts and money' };
export const WHO = { women: 'Women', homemaker: 'Homemakers', student: 'Students', retired: 'Retired people', village: 'Villages and small towns' };
export const QUALS = { b10: 'Below Class 10', 10: 'Class 10', 12: 'Class 12', iti: 'ITI', dip: 'Diploma', grad: 'Graduate', pg: 'Postgraduate' };
const L = (name, note, link) => ({ name, note, link });
export const LICENCES = {
  fssai: L('FSSAI registration', 'Needed by every food business, even from home. Since 1 April 2026, basic registration covers yearly turnover up to ₹1.5 crore. Some activities need a State or Central licence whatever the turnover.', 'https://foscos.fssai.gov.in'),
  gst: L('GST, once you cross the limit', 'Generally above ₹40 lakh yearly turnover for goods or ₹20 lakh for services. Lower limits apply in some states.', 'https://www.gst.gov.in'),
  gstany: L('GST for online or other-state sales', 'Selling goods to another state or through marketplaces usually needs GST from the first sale. Small sellers within one state may use an exemption route.', 'https://www.gst.gov.in'),
  shop: L('Shops and Establishments registration', 'State registration for a shop, office or staff. Often free or low cost online.', ''),
  trade: L('Municipal trade licence', 'From your municipality or panchayat, before opening.', ''),
  udyam: L('Udyam (MSME) registration', 'Free and paperless. Useful for loans, tenders and delayed-payment protection.', 'https://udyamregistration.gov.in'),
  vending: L('Street vending certificate', 'From your urban local body under the Street Vendors Act. It also helps with a PM SVANidhi loan.', 'https://pmsvanidhi.mohua.gov.in'),
  label: L('Pack label rules', 'Packed goods must show net quantity, price, maker, date and customer care under Legal Metrology rules. Food needs FSSAI details too.', ''),
  fire: L('Fire safety', 'Ask the fire department whether an NOC is needed for your size. Keep extinguishers in any case.', ''),
  vehicle: L('Commercial vehicle papers', 'Commercial permit, fitness, insurance and the right driving licence. Vehicle changes need RTO approval.', 'https://parivahan.gov.in'),
  drug: L('Drug licence', 'From the state drug department, with a registered pharmacist.', ''),
  cosmetic: L('Cosmetics manufacturing licence', 'Making soap, cream or make-up for sale needs a licence from the State Licensing Authority, or a licensed maker who produces for you.', ''),
  bis: L('BIS standards', 'Chargers, batteries, toys and many other goods must carry BIS registration or the ISI mark.', 'https://www.bis.gov.in'),
  contract: L('Written agreement', 'Price, scope, dates, payment stages and cancellation. One page is enough for small jobs.', ''),
  tax: L('Income tax', 'Declare this income. Many small businesses can use presumptive tax; see the Guide.', 'https://www.incometax.gov.in'),
  export: L('Foreign payments', 'Receive money through a bank or authorised payment service, keep the remittance advice, and ask a CA about GST on exports.', ''),
  ads: L('Paid promotion disclosure', 'Mark sponsored posts and affiliate links clearly. Consumer protection rules require it.', ''),
  police: L('Police verification', 'For staff, tenants or guests, as your local police require.', ''),
  labour: L('Labour rules', 'Wages, PF, ESI and safety rules apply as you hire. Check the limits with a consultant.', ''),
  electrical: L('Electrical licence', 'Wiring and connection work may need a licensed contractor or wireman. Rules are set by each state.', ''),
  clinic: L('Clinical establishment rules', 'State registration and bio-medical waste rules apply to health services.', ''),
  rera: L('RERA agent registration', 'Needed to deal in registered real estate projects. Apply on your state RERA site.', ''),
  irdai: L('IRDAI training and certificate', 'Training and an exam are required before you sell insurance.', 'https://irdai.gov.in'),
  amfi: L('NISM exam and AMFI number (ARN)', 'Pass NISM Series V-A, then register with AMFI.', 'https://www.amfiindia.com'),
  tourism: L('State tourism registration', 'Most states register homestays and some give benefits.', ''),
  pollution: L('Pollution board consent', 'Check the category with your State Pollution Control Board before buying machines.', ''),
  water: L('Groundwater permission', 'Commercial use of a borewell may need permission from the state or central ground water authority.', ''),
  animal: L('Animal health papers', 'Vaccination, insurance and local body permission for larger farms.', ''),
  fertiliser: L('Fertiliser rules', 'Selling packed compost as fertiliser can need approval from the agriculture department.', ''),
  drone: L('Drone rules', 'Register the drone and get a remote pilot certificate for commercial work.', 'https://digitalsky.dgca.gov.in'),
  pest: L('Pest control licence', 'Commercial pest control needs a state licence and a trained person under the insecticide rules.', ''),
  iec: L('Import Export Code', 'One code from DGFT, needed for export.', 'https://www.dgft.gov.in'),
};
export const SCHEMES = [
  { id: 'mudra', name: 'PM Mudra loan', get: 'Loan without collateral, up to ₹20 lakh', who: 'Small non-farm businesses in making, trading or services, and allied farm work.', detail: ['Shishu: up to ₹50,000', 'Kishor: ₹50,000 to ₹5 lakh', 'Tarun: ₹5 lakh to ₹10 lakh', 'Tarun Plus: ₹10 lakh to ₹20 lakh, only after you repay a Tarun loan'], status: 'Open', link: 'https://www.jansamarth.in' },
  { id: 'svanidhi', name: 'PM SVANidhi', get: '₹15,000, then ₹25,000, then ₹50,000', who: 'Street vendors with a vending certificate or a recommendation letter.', detail: ['Each new loan opens after you repay the last one', 'Interest subsidy for paying on time', 'UPI-linked RuPay credit card after the second loan'], status: 'Open until 31 March 2030', link: 'https://pmsvanidhi.mohua.gov.in' },
  { id: 'vishwakarma', name: 'PM Vishwakarma', get: 'Up to ₹3 lakh at 5% interest, plus toolkit', who: 'Artisans in 18 traditional trades, such as carpenter, tailor, potter, barber, mason and goldsmith.', detail: ['₹1 lakh first, then ₹2 lakh', 'Toolkit voucher up to ₹15,000', 'Training with a daily stipend'], status: 'Check first: it runs to 2027-28, but the target of 30 lakh registrations has been met, so ask a Common Service Centre whether new names are being taken', link: 'https://pmvishwakarma.gov.in' },
  { id: 'standup', name: 'Stand-Up India', get: 'Bank loan above ₹10 lakh, up to ₹1 crore', who: 'Women, SC and ST entrepreneurs starting a new unit.', detail: ['Covers up to 85% of project cost', 'Credit guarantee cover for the bank'], status: 'Continued in Nov 2026, until 31 March 2031', link: 'https://www.standupmitra.in' },
  { id: 'cgtmse', name: 'Credit guarantee (CGTMSE)', get: 'Bank loan without collateral, up to ₹10 crore', who: 'Udyam-registered micro and small enterprises borrowing from a bank or NBFC in the scheme.', detail: ['The guarantee protects the bank, so you still repay the full loan', 'It covers 75% to 90% of the amount in default, depending on the borrower', 'Ask the bank in writing to use CGTMSE when it demands property papers'], status: 'Open', link: 'https://www.cgtmse.in' },
  { id: 'nlm', name: 'National Livestock Mission', get: '50% capital subsidy, up to ₹50 lakh', who: 'Larger breeding farms for goats, sheep, poultry and pigs, and fodder units. The limit depends on the project type.', detail: ['Poultry projects up to ₹25 lakh; goat and sheep ₹10 lakh to ₹50 lakh', 'Paid in two instalments through SIDBI', 'Not meant for a ten-goat start'], status: 'Check first with your district animal husbandry office', link: 'https://nlm.udyamimitra.in' },
  { id: 'aif', name: 'Agriculture Infrastructure Fund', get: '3% interest support on loans up to ₹2 crore', who: 'Farmers, groups and agri-businesses building storage, sorting, processing or similar units.', detail: ['Interest support for up to seven years', 'Credit guarantee for loans up to ₹2 crore'], status: 'Districts were still taking cases in 2026; confirm the last date with your bank', link: 'https://agriinfra.dac.gov.in' },
  { id: 'pmegp', name: 'PMEGP', get: 'Subsidy of 15% to 35% of project cost', who: 'New units, age 18 or above. Projects up to ₹50 lakh in manufacturing or ₹20 lakh in services.', detail: ['You bring 5% to 10%, the bank lends the rest', 'Higher subsidy in rural areas and for special categories'], status: 'Check first: the approved period ended in March 2026, and reports differ on whether new forms are open', link: 'https://pmegp.msme.gov.in' },
  { id: 'pmfme', name: 'PMFME (food processing)', get: '35% subsidy, up to ₹10 lakh', who: 'Micro food processing units.', detail: ['Do not plan your money around it until a new phase is announced'], status: 'Term ended 30 Sept 2026; a new phase was still awaited at the last check', link: 'https://pmfme.mofpi.gov.in' },
];
export const STEPS = [
  { t: 'Test before you invest', p: ['Talk to 20 possible customers. Ask what they buy now, what they pay and what annoys them.', 'Sell to ten people at full price with the smallest possible set-up. Friends praising it does not count. Payment does.'] },
  { t: 'Fix your money limits', p: ['Decide the most you can lose without hurting your family. Do not cross it.', 'Keep six months of home expenses separate before you leave a job.', 'Avoid gold loans, personal loans or loan apps for an untested idea.', 'Since 1 April 2026, banks may not ask micro and small enterprises for collateral on loans up to ₹20 lakh. Quote this if a branch asks.'] },
  { t: 'Choose a simple structure', p: ['Most people should begin as a sole proprietor: your PAN, a current account and Udyam registration.', 'Consider an LLP or private limited company when you have partners, investors or big contracts.', 'Put partner shares, duties and exit terms in writing on day one.'] },
  { t: 'Do the basic registrations', p: ['Udyam registration is free on the government site. Ignore look-alike sites that charge.', 'Get the licences listed on the idea page before you open, not after.', 'Open a separate bank account and UPI ID for the business.'] },
  { t: 'Price it properly', p: ['Price = material + your time + rent and power + wastage + profit.', 'Use the calculator on each idea page. Reduce sales by 30% and see if you still survive.', 'Take an advance on custom work. Avoid udhaar in the first year.', 'With Udyam registration, a business buyer must pay you within 45 days at most, or within 15 days if nothing was agreed in writing.'] },
  { t: 'Get the first 50 customers', p: ['Start with people within 2 km and groups you already belong to.', 'Create a free Google Business Profile and a WhatsApp catalogue.', 'Ask every happy customer for one review and one name.'] },
  { t: 'Watch three numbers every week', p: ['Money in the bank, money others owe you, and profit per item.', 'Keep all bills. They save tax and arguments.', 'Set a stop date: "If I do not reach ₹X by this month, I will change or close."'] },
  { t: 'Understand tax early', p: ['GST registration is generally needed above ₹40 lakh turnover for goods or ₹20 lakh for services. Selling goods to other states or on marketplaces usually needs it earlier.', 'Presumptive tax (section 58 of the Income-tax Act, 2025, earlier 44AD and 44ADA) lets many small businesses declare 6% or 8% of turnover as profit, up to ₹2 crore (₹3 crore if cash is 5% or less).', 'Listed professionals can declare 50% of receipts, up to ₹50 lakh (₹75 lakh with 5% or less cash). Ask a CA which one fits you.'] },
];
export const SIDE = [
  { t: 'Read your appointment letter', p: ['Look for "outside employment", "conflict of interest" and "intellectual property". Many private companies need written permission.', 'Government employees need prior permission for most outside work and generally cannot run a business.'] },
  { t: 'Keep a clean wall', p: ['No office laptop, office hours, company data or company clients for your own work.', 'Choose work that does not compete with your employer.'] },
  { t: 'Show the income', p: ['Declare it in your return. A second salary with PF is easily visible to employers.', 'Keep a separate account and pay advance tax if your extra tax for the year is ₹10,000 or more.'] },
  { t: 'Protect your health', p: ['Start with 8 to 10 hours a week and one fixed day off.', 'Pick ideas with flexible timing. Avoid those that need you at noon every day.'] },
  { t: 'Leave the job only when', p: ['the side income has crossed 60-70% of your salary for six months in a row,', 'you have six months of expenses saved and your own health insurance, and', 'your family has agreed.'] },
];
export const SCAMS = [
  { t: 'Telegram and WhatsApp "task" jobs', p: 'Like videos, rate hotels, earn small money, then deposit more to "unlock" bigger tasks. The money never comes back.' },
  { t: 'Pay first to get work', p: 'Registration fee, ID fee, training kit or data-entry deposit. Real employers pay you; you do not pay them.' },
  { t: 'Renting out your bank account or SIM', p: 'Criminals use it to move stolen money. You can be arrested and your account frozen.' },
  { t: 'Join and add members', p: 'If income comes mainly from adding people and not from selling to real customers, it is a pyramid scheme, which is illegal.' },
  { t: 'Guaranteed trading profit', p: 'Tips groups, fake trading apps and "2% daily". Future and option trading is not a side income: SEBI studies found about nine in ten individual traders lost money.' },
  { t: 'Online money games', p: 'Real-money games are banned under the 2025 online gaming law. Promoting them can also bring punishment.' },
  { t: 'Machine with buy-back promise', p: 'A seller offers a machine and promises to buy everything you make. After payment, your goods are "rejected".' },
  { t: 'Fake franchise and dealership', p: 'Look-alike websites of dairy, petrol, tower or food brands ask for a fee. Find the number on the company\'s own site and visit the office.' },
];
export const GLOSSARY = [['Break-even', 'The number of sales at which you neither lose nor earn.'], ['Fixed cost', 'What you pay even with no sales: rent, salary, internet.'], ['Margin', 'What is left from one sale after its direct cost.'], ['Working capital', 'Cash that runs daily work until customers pay.'], ['Collateral', 'Property or gold a lender keeps as security.'], ['Payback', 'Months until your profit returns the money you put in.']];
export const checked = '27 Dec 2026';
