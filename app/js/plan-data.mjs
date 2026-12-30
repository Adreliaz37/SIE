/* The calendar: one concept a night, in this order. `code` is the outline code each one hangs from; `codes` of a week are
   what its lunch questions are about; `aim` is the score to look for in that weekend's mock. */
export const CONCEPTS = [
  { id: 'common-stock', week: 1, code: '2.1.1', title: 'Common stock' },
  { id: 'preferred-stock', week: 1, code: '2.1.1', title: 'Preferred stock' },
  { id: 'rights-warrants', week: 1, code: '2.1.1', title: 'Rights y warrants' },
  { id: 'adr', week: 1, code: '2.1.1', title: 'ADRs' },
  { id: 'bond-yield', week: 2, code: '2.1.2', title: 'Bonos: precio y yield' },
  { id: 'corporate-bonds', week: 2, code: '2.1.2', title: 'Corporate bonds' },
  { id: 'municipal-bonds', week: 2, code: '2.1.2', title: 'Municipal bonds' },
  { id: 'treasuries', week: 2, code: '2.1.2', title: 'Treasuries' },
  { id: 'money-market', week: 2, code: '2.1.2', title: 'Money market' },
  { id: 'mutual-funds', week: 3, code: '2.1.4', title: 'Mutual funds' },
  { id: 'etf-uit', week: 3, code: '2.1.9', title: 'ETFs y UITs' },
  { id: 'variable-annuities', week: 3, code: '2.1.4', title: 'Variable annuities' },
  { id: 'options', week: 3, code: '2.1.3', title: 'Opciones' },
  { id: 'reit-dpp', week: 3, code: '2.1.7', title: 'REITs y DPPs' },
  { id: 'order-types', week: 4, code: '3.1', title: 'Tipos de órdenes' },
  { id: 'settlement', week: 4, code: '3.1', title: 'Settlement' },
  { id: 'margin', week: 4, code: '3.2.1', title: 'Margin' },
  { id: 'account-types', week: 4, code: '3.2.1', title: 'Tipos de cuenta' },
  { id: 'prohibited', week: 4, code: '3.3', title: 'Prohibited activities' },
  { id: 'primary-secondary', week: 5, code: '1.2', title: 'Primary y secondary market' },
  { id: 'offerings', week: 5, code: '1.4', title: 'Offerings' },
  { id: 'fed', week: 5, code: '1.3', title: 'La Fed' },
  { id: 'indicators', week: 5, code: '1.3', title: 'Indicadores económicos' },
  { id: 'risk-types', week: 5, code: '2.2', title: 'Tipos de riesgo' },
];
export const START = '2026-12-29';
export const WEEKS = [
  { n: 1, from: '2026-12-29', to: '2027-01-03', title: 'Products I', what: 'Common y preferred stock, rights, warrants, ADRs', codes: ['2.1.1'], aim: null, aimText: 'Punto de partida' },
  { n: 2, from: '2027-01-04', to: '2027-01-10', title: 'Products II', what: 'Bonos: precio y yield, corporate, municipal, Treasuries, money market', codes: ['2.1.2'], aim: 0.75, aimText: '75' },
  { n: 3, from: '2027-01-11', to: '2027-01-17', title: 'Products III', what: 'Fondos, ETFs, UITs, annuities, opciones, REITs, DPPs', codes: ['2.1.3', '2.1.4', '2.1.6', '2.1.7', '2.1.9'], aim: 0.8, aimText: '80' },
  { n: 4, from: '2027-01-18', to: '2027-01-24', title: 'Trading y cuentas', what: 'Órdenes, settlement, margin, cuentas, prohibited activities', codes: ['3.1', '3.2.1', '3.3'], aim: 0.85, aimText: '85' },
  { n: 5, from: '2027-01-25', to: '2027-01-31', title: 'Capital Markets y mezcla', what: 'Primary y secondary market, offerings, Fed, indicadores, tipos de riesgo; mezcla de todo', codes: ['1.2', '1.3', '1.4', '2.2'], aim: 0.9, aimText: '90' },
  { n: 6, from: '2027-02-01', to: '2027-02-04', title: 'Cierre', what: 'Solo errores pendientes y un último examen', codes: [], aim: 0.9, aimText: '90' },
];
export const SHARE = { 1: 20, 2: 50, 3: 25, 4: 5 }; // study time by section, in percent

/* `from` and `goal` are the plan's dates; the goal can be changed. The manual is read inside the evening block. */
export const BOOKS = [
  { id: 'dummies', title: 'SIE Exam For Dummies', short: 'Dummies', by: 'Steven M. Rice', why: 'Terminarlo antes de que llegue Kaplan', from: '2026-12-28', goal: '2027-01-03', ref: true, chapters: [11, 16], note: 'Léelo rápido: títulos, negritas, tablas y resumen. Detente solo en lo que no te suene.' },
  { id: 'manual', title: 'Manual del SIE de Kaplan', short: 'Kaplan', by: 'Kaplan', why: 'Entender el porqué, por concepto', from: '2027-01-04', goal: '2027-01-24', nights: true, note: 'Se lee en los 30 minutos de tu bloque de casa. Si no alcanza, salta lo que ya dominas.' },
  { id: 'random-walk', title: 'A Random Walk Down Wall Street', by: 'Burton Malkiel', why: 'Entender acciones, bonos y fondos', from: '2027-01-04', goal: '2027-01-31', note: 'De 15 a 20 minutos al día, fuera de tus bloques. Si algo se atrasa, que sea este, nunca la práctica.' },
  { id: 'liars-poker', title: "Liar's Poker", by: 'Michael Lewis', why: 'Cómo se venden los bonos por dentro', from: '2027-02-06', goal: '2027-02-28' },
  { id: 'big-short', title: 'The Big Short', by: 'Michael Lewis', why: 'Hipotecas y derivados en 2008', from: '2027-03-01', goal: '2027-03-31' },
  { id: 'too-big', title: 'Too Big to Fail', by: 'Andrew Ross Sorkin', why: 'Bancos y gobierno en crisis', from: '2027-04-01', goal: '2027-04-30' },
  { id: 'genius', title: 'When Genius Failed', by: 'Roger Lowenstein', why: 'Apalancamiento y riesgo', from: '2027-05-01', goal: '2027-05-31' },
  { id: 'intelligent', title: 'The Intelligent Investor', by: 'Benjamin Graham', why: 'Cómo se valúa una inversión', from: '2027-06-01', goal: '2027-06-30' },
  { id: 'ascent', title: 'The Ascent of Money', by: 'Niall Ferguson', why: 'Historia del dinero y las finanzas', from: '2027-07-01', goal: '2027-07-31' },
];
export const ASK = ['¿Qué entendí esta semana que antes no entendía?', '¿Qué me costó y por qué?', '¿Qué hice esta semana por la persona que quiero ser?'];

/* Courses and events: written by hand, never counted as study. Times are Chicago's. */
export const COURSE = {
  id: 'curso-harris', name: 'Fundamentals of Municipal Finance', by: 'Harris, dirigido por Justin Marlowe', from: '2027-05-17', to: '2027-05-20', place: 'En vivo por Zoom',
  url: 'https://info.harris.uchicago.edu/fundamentals-municipal-finance/program-details',
  prices: [{ until: '2026-12-31', usd: 1500 }, { until: '2027-02-14', usd: 1700 }, { until: null, usd: 2000 }], private: 500,
};
export const EVENTS = [
  { id: 'ev-coffee', name: 'Coffee Connections, CFA Society Chicago', day: '2027-01-06', at: '', to: '', place: 'Chicago', cost: '', url: 'https://members.cfachicago.org/CFAC/CFAC/Events_List.aspx?DisplayAreaOptions=No' },
  { id: 'ev-hunstad', name: 'Michael Hunstad, Northern Trust Asset Management (CFA Society Chicago)', day: '2027-01-14', at: '11:30', to: '13:00', place: 'Union League Club, 65 W Jackson', cost: '$100 sin membresía', url: 'https://members.cfachicago.org/CFAC/CFAC/Events_List.aspx?DisplayAreaOptions=No' },
  { id: 'ev-minimuni', name: 'MiniMuni, GFOA', day: '2027-01-26', at: '11:30', to: '15:30', place: 'Virtual', cost: '$450 sin membresía', url: 'https://www.gfoa.org/events' },
  { id: 'ev-outlook', name: 'Market and Credit Rating Outlook, GFOA', day: '2027-02-10', at: '12:00', to: '', place: 'Virtual', cost: '', url: 'https://www.gfoa.org/events' },
  { id: 'ev-structure', name: 'Municipal Bond Market Structure Conference', day: '2027-03-25', at: '', to: '', place: 'The Langham', cost: '', url: '' },
];
export const SOURCES = [
  ['Harris School', 'https://harris.uchicago.edu/news-events/events'], ['Center for Municipal Finance', 'https://munifinance.uchicago.edu/'],
  ['CFA Society Chicago', 'https://members.cfachicago.org/CFAC/CFAC/Events_List.aspx?DisplayAreaOptions=No'], ['Chicago Fed', 'https://www.chicagofed.org/events/index'],
  ['GFOA', 'https://www.gfoa.org/events'], ['Chicago Municipal Analysts Society', 'https://www.nfma.org/chicago-municipal-analysts-society-'],
  ['BondMarket ITI', 'https://iti.bondmarket.org/events/'], ['ALPFA Chicago', 'https://www.eventbrite.com/o/8308945309'],
];
export const EVENT_STATES = [['interesa', 'Me interesa'], ['inscrito', 'Inscrito'], ['asisti', 'Asistí'], ['descartado', 'Descartado']];

export const FINRA_TEST = 'https://www.finra.org/registration-exams-ce/qualification-exams/securities-industry-essentials-exam/practice-test';
