import type { Language } from './index.ts';

/** A question with its four answers, the right one first. */
export type QuizWords = readonly [
  question: string,
  right: string,
  wrong1: string,
  wrong2: string,
  wrong3: string,
];

/** Words of the quiz. Both languages ask the same things in the same order. */
const QUIZ: readonly Readonly<Record<Language, QuizWords>>[] = [
  // Football.
  {
    en: ['How many players of one team start a match?', '11', '10', '12', '9'],
    sr: ['Koliko igrača jednog tima počinje utakmicu?', '11', '10', '12', '9'],
  },
  {
    en: ['How far is the penalty spot from the goal?', '11 m', '9 m', '12 m', '16 m'],
    sr: ['Koliko je bela tačka udaljena od gola?', '11 m', '9 m', '12 m', '16 m'],
  },
  {
    en: ['How wide is a goal?', '7.32 m', '6.50 m', '8 m', '7 m'],
    sr: ['Koliko je gol širok?', '7,32 m', '6,50 m', '8 m', '7 m'],
  },
  {
    en: ['How high is the crossbar?', '2.44 m', '2 m', '2.60 m', '3 m'],
    sr: ['Na kojoj visini je prečka?', '2,44 m', '2 m', '2,60 m', '3 m'],
  },
  {
    en: ['What follows a second yellow card?', 'A red card', 'A penalty', 'A warning', 'Nothing'],
    sr: ['Šta sledi posle drugog žutog kartona?', 'Crveni karton', 'Penal', 'Opomena', 'Ništa'],
  },
  {
    en: [
      'Where can you not be offside?',
      'From a throw-in',
      'From a cross',
      'From a through ball',
      'From a header',
    ],
    sr: [
      'Kada ne može biti ofsajda?',
      'Iz auta',
      'Iz centaršuta',
      'Iz duboke lopte',
      'Iz dodavanja glavom',
    ],
  },
  {
    en: ['How long is half-time at most?', '15 minutes', '10 minutes', '20 minutes', '25 minutes'],
    sr: [
      'Koliko najduže traje odmor na poluvremenu?',
      '15 minuta',
      '10 minuta',
      '20 minuta',
      '25 minuta',
    ],
  },
  {
    en: ['How many goals are a hat-trick?', '3', '2', '4', '5'],
    sr: ['Koliko golova čini het-trik?', '3', '2', '4', '5'],
  },
  {
    en: ['How far must a wall stand from a free kick?', '9.15 m', '5 m', '11 m', '7.50 m'],
    sr: ['Koliko živi zid mora biti daleko od lopte?', '9,15 m', '5 m', '11 m', '7,50 m'],
  },
  {
    en: [
      'Who may use his hands on the pitch?',
      'The goalkeeper',
      'The captain',
      'The sweeper',
      'Nobody',
    ],
    sr: ['Ko na terenu sme da igra rukom?', 'Golman', 'Kapiten', 'Libero', 'Niko'],
  },
  {
    en: [
      'How long is extra time in total?',
      '30 minutes',
      '20 minutes',
      '15 minutes',
      '45 minutes',
    ],
    sr: ['Koliko ukupno traju produžeci?', '30 minuta', '20 minuta', '15 minuta', '45 minuta'],
  },
  {
    en: ['How many penalties does each team take first in a shoot-out?', '5', '3', '6', '11'],
    sr: ['Koliko penala svaki tim prvo izvodi u raspucavanju?', '5', '3', '6', '11'],
  },
  {
    en: [
      'What is a clean sheet?',
      'No goal conceded',
      'No card in a match',
      'A new kit',
      'A win away',
    ],
    sr: [
      'Šta znači „sačuvao je mrežu“?',
      'Nije primio gol',
      'Nije dobio karton',
      'Ima nov dres',
      'Pobedio je u gostima',
    ],
  },
  {
    en: [
      'The ball leaves over the side line. What now?',
      'A throw-in',
      'A corner',
      'A goal kick',
      'A free kick',
    ],
    sr: [
      'Lopta izađe preko bočne linije. Šta sledi?',
      'Aut',
      'Korner',
      'Udarac od gola',
      'Slobodan udarac',
    ],
  },
  {
    en: [
      'Who shows the offside with a flag?',
      'The assistant referee',
      'The coach',
      'The captain',
      'The ball boy',
    ],
    sr: ['Ko zastavicom pokazuje ofsajd?', 'Pomoćni sudija', 'Trener', 'Kapiten', 'Skupljač lopti'],
  },
  {
    en: ['How many players does a futsal team have on the court?', '5', '6', '7', '4'],
    sr: ['Koliko igrača futsal tim ima na terenu?', '5', '6', '7', '4'],
  },
  // Other sports.
  {
    en: ['How many players of a basketball team are on the court?', '5', '6', '7', '4'],
    sr: ['Koliko košarkaša jednog tima je na terenu?', '5', '6', '7', '4'],
  },
  {
    en: ['How high is a basketball hoop?', '3.05 m', '2.80 m', '3.50 m', '2.60 m'],
    sr: ['Na kojoj visini je koš?', '3,05 m', '2,80 m', '3,50 m', '2,60 m'],
  },
  {
    en: ['How long is a marathon?', '42.195 km', '40 km', '21 km', '50 km'],
    sr: ['Koliko je dug maraton?', '42,195 km', '40 km', '21 km', '50 km'],
  },
  {
    en: ['How many pins stand at the end of a bowling lane?', '10', '9', '12', '8'],
    sr: ['Koliko čunjeva stoji na kraju staze za kuglanje?', '10', '9', '12', '8'],
  },
  {
    en: ['What comes after 40 in a tennis game?', 'The game is won', '50', '60', '45'],
    sr: ['Šta u tenisu dolazi posle 40?', 'Dobijen gem', '50', '60', '45'],
  },
  {
    en: ['How many players does a volleyball team have on the court?', '6', '5', '7', '8'],
    sr: ['Koliko odbojkaša jednog tima je na terenu?', '6', '5', '7', '8'],
  },
  {
    en: [
      'Which swimming stroke is done on the back?',
      'Backstroke',
      'Butterfly',
      'Crawl',
      'Breaststroke',
    ],
    sr: ['Koji stil se pliva na leđima?', 'Leđni', 'Delfin', 'Kraul', 'Prsni'],
  },
  {
    en: ['In which sport is a shuttlecock used?', 'Badminton', 'Squash', 'Tennis', 'Golf'],
    sr: ['U kom sportu se koristi loptica sa perjem?', 'Badminton', 'Skvoš', 'Tenis', 'Golf'],
  },
  // The world.
  {
    en: ['What is the capital of France?', 'Paris', 'Lyon', 'Marseille', 'Nice'],
    sr: ['Koji je glavni grad Francuske?', 'Pariz', 'Lion', 'Marsej', 'Nica'],
  },
  {
    en: ['What is the capital of Australia?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'],
    sr: ['Koji je glavni grad Australije?', 'Kanbera', 'Sidnej', 'Melburn', 'Pert'],
  },
  {
    en: ['What is the largest ocean?', 'The Pacific', 'The Atlantic', 'The Indian', 'The Arctic'],
    sr: ['Koji je najveći okean?', 'Tihi', 'Atlantski', 'Indijski', 'Severni ledeni'],
  },
  {
    en: ['On which continent is Egypt?', 'Africa', 'Asia', 'Europe', 'South America'],
    sr: ['Na kom kontinentu je Egipat?', 'U Africi', 'U Aziji', 'U Evropi', 'U Južnoj Americi'],
  },
  {
    en: [
      'Which river flows through Belgrade and Vienna?',
      'The Danube',
      'The Rhine',
      'The Seine',
      'The Elbe',
    ],
    sr: ['Koja reka teče kroz Beograd i Beč?', 'Dunav', 'Rajna', 'Sena', 'Laba'],
  },
  {
    en: [
      'What is the highest mountain on Earth?',
      'Mount Everest',
      'K2',
      'Mont Blanc',
      'Kilimanjaro',
    ],
    sr: ['Koja je najviša planina na Zemlji?', 'Mont Everest', 'K2', 'Mon Blan', 'Kilimandžaro'],
  },
  {
    en: ['Which country looks like a boot on the map?', 'Italy', 'Greece', 'Portugal', 'Norway'],
    sr: ['Koja država na mapi liči na čizmu?', 'Italija', 'Grčka', 'Portugal', 'Norveška'],
  },
  {
    en: ['What is the capital of Brazil?', 'Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador'],
    sr: ['Koji je glavni grad Brazila?', 'Brazilija', 'Rio de Žaneiro', 'Sao Paulo', 'Salvador'],
  },
  {
    en: ['In which country are the pyramids of Giza?', 'Egypt', 'Mexico', 'Peru', 'Iraq'],
    sr: ['U kojoj državi su piramide u Gizi?', 'U Egiptu', 'U Meksiku', 'U Peruu', 'U Iraku'],
  },
  {
    en: ['Which language is spoken in Brazil?', 'Portuguese', 'Spanish', 'Brazilian', 'French'],
    sr: ['Koji jezik se govori u Brazilu?', 'Portugalski', 'Španski', 'Brazilski', 'Francuski'],
  },
  {
    en: ['What is the largest country by area?', 'Russia', 'Canada', 'China', 'Brazil'],
    sr: ['Koja je država najveća po površini?', 'Rusija', 'Kanada', 'Kina', 'Brazil'],
  },
  {
    en: ['How many colours does the flag of Japan have?', '2', '1', '3', '4'],
    sr: ['Koliko boja ima zastava Japana?', '2', '1', '3', '4'],
  },
  // Nature.
  {
    en: [
      'What is the fastest land animal?',
      'The cheetah',
      'The lion',
      'The horse',
      'The antelope',
    ],
    sr: ['Koja je životinja najbrža na kopnu?', 'Gepard', 'Lav', 'Konj', 'Antilopa'],
  },
  {
    en: ['How many legs does a spider have?', '8', '6', '10', '12'],
    sr: ['Koliko nogu ima pauk?', '8', '6', '10', '12'],
  },
  {
    en: [
      'What is the largest animal?',
      'The blue whale',
      'The elephant',
      'The giraffe',
      'The whale shark',
    ],
    sr: ['Koja je životinja najveća?', 'Plavi kit', 'Slon', 'Žirafa', 'Kit ajkula'],
  },
  {
    en: ['Which bird cannot fly?', 'The penguin', 'The swan', 'The owl', 'The stork'],
    sr: ['Koja ptica ne može da leti?', 'Pingvin', 'Labud', 'Sova', 'Roda'],
  },
  {
    en: ['How many hearts does an octopus have?', '3', '1', '2', '8'],
    sr: ['Koliko srca ima hobotnica?', '3', '1', '2', '8'],
  },
  {
    en: ['What do bees make?', 'Honey', 'Milk', 'Silk', 'Jam'],
    sr: ['Šta prave pčele?', 'Med', 'Mleko', 'Svilu', 'Džem'],
  },
  {
    en: ['What do pandas eat most?', 'Bamboo', 'Fish', 'Honey', 'Bananas'],
    sr: ['Šta pande najviše jedu?', 'Bambus', 'Ribu', 'Med', 'Banane'],
  },
  {
    en: ['Which tree has acorns?', 'The oak', 'The birch', 'The pine', 'The willow'],
    sr: ['Na kom drvetu raste žir?', 'Na hrastu', 'Na brezi', 'Na boru', 'Na vrbi'],
  },
  {
    en: ['Which mammal can really fly?', 'The bat', 'The squirrel', 'The lemur', 'The hedgehog'],
    sr: ['Koji sisar zaista ume da leti?', 'Slepi miš', 'Veverica', 'Lemur', 'Jež'],
  },
  {
    en: ['What is a young horse called?', 'A foal', 'A calf', 'A cub', 'A lamb'],
    sr: ['Kako se zove mladunče konja?', 'Ždrebe', 'Tele', 'Kuče', 'Jagnje'],
  },
  // Science.
  {
    en: ['Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Mars', 'Earth'],
    sr: ['Koja planeta je najbliža Suncu?', 'Merkur', 'Venera', 'Mars', 'Zemlja'],
  },
  {
    en: ['Which planet is the largest?', 'Jupiter', 'Saturn', 'Neptune', 'Earth'],
    sr: ['Koja planeta je najveća?', 'Jupiter', 'Saturn', 'Neptun', 'Zemlja'],
  },
  {
    en: ['At how many degrees Celsius does water freeze?', '0', '10', '-10', '32'],
    sr: ['Na koliko stepeni Celzijusa se voda ledi?', '0', '10', '-10', '32'],
  },
  {
    en: ['What is the chemical formula of water?', 'H2O', 'CO2', 'O2', 'NaCl'],
    sr: ['Koja je hemijska formula vode?', 'H2O', 'CO2', 'O2', 'NaCl'],
  },
  {
    en: ['How many bones does an adult have?', '206', '150', '320', '98'],
    sr: ['Koliko kostiju ima odrastao čovek?', '206', '150', '320', '98'],
  },
  {
    en: ['How many minutes are in a day?', '1440', '1200', '2400', '3600'],
    sr: ['Koliko minuta ima dan?', '1440', '1200', '2400', '3600'],
  },
  {
    en: ['What does a thermometer measure?', 'Temperature', 'Pressure', 'Weight', 'Speed'],
    sr: ['Šta meri termometar?', 'Temperaturu', 'Pritisak', 'Težinu', 'Brzinu'],
  },
  {
    en: ['Which gas do we need to breathe?', 'Oxygen', 'Helium', 'Hydrogen', 'Carbon dioxide'],
    sr: ['Koji gas nam treba za disanje?', 'Kiseonik', 'Helijum', 'Vodonik', 'Ugljen-dioksid'],
  },
  {
    en: ['How long does the Earth take around the Sun?', 'A year', 'A day', 'A month', 'A week'],
    sr: ['Za koliko Zemlja obiđe Sunce?', 'Za godinu', 'Za dan', 'Za mesec', 'Za nedelju'],
  },
  {
    en: ['How many sides does a hexagon have?', '6', '5', '7', '8'],
    sr: ['Koliko stranica ima šestougao?', '6', '5', '7', '8'],
  },
  {
    en: ['How much is 12 x 12?', '144', '124', '142', '164'],
    sr: ['Koliko je 12 x 12?', '144', '124', '142', '164'],
  },
  {
    en: ['How much is a quarter of 200?', '50', '25', '40', '75'],
    sr: ['Koliko je četvrtina od 200?', '50', '25', '40', '75'],
  },
  // Music, art and everyday things.
  {
    en: ['How many strings does a usual guitar have?', '6', '4', '5', '8'],
    sr: ['Koliko žica ima obična gitara?', '6', '4', '5', '8'],
  },
  {
    en: ['How many keys does a piano have?', '88', '64', '100', '76'],
    sr: ['Koliko dirki ima klavir?', '88', '64', '100', '76'],
  },
  {
    en: ['Which colour do blue and yellow make?', 'Green', 'Orange', 'Purple', 'Brown'],
    sr: ['Koju boju daju plava i žuta?', 'Zelenu', 'Narandžastu', 'Ljubičastu', 'Braon'],
  },
  {
    en: ['Which colour do red and white make?', 'Pink', 'Orange', 'Purple', 'Grey'],
    sr: ['Koju boju daju crvena i bela?', 'Roze', 'Narandžastu', 'Ljubičastu', 'Sivu'],
  },
  {
    en: [
      'Who painted the Mona Lisa?',
      'Leonardo da Vinci',
      'Michelangelo',
      'Rembrandt',
      'Van Gogh',
    ],
    sr: ['Ko je naslikao Mona Lizu?', 'Leonardo da Vinči', 'Mikelanđelo', 'Rembrant', 'Van Gog'],
  },
  {
    en: [
      'Which instrument has pedals and keys?',
      'The piano',
      'The violin',
      'The flute',
      'The trumpet',
    ],
    sr: ['Koji instrument ima pedale i dirke?', 'Klavir', 'Violina', 'Flauta', 'Truba'],
  },
  {
    en: ['How many squares does a chess board have?', '64', '49', '81', '100'],
    sr: ['Koliko polja ima šahovska tabla?', '64', '49', '81', '100'],
  },
  {
    en: [
      'Which chess piece moves in the shape of an L?',
      'The knight',
      'The bishop',
      'The rook',
      'The queen',
    ],
    sr: ['Koja šahovska figura se kreće u obliku slova L?', 'Skakač', 'Lovac', 'Top', 'Dama'],
  },
  {
    en: ['What is the main part of guacamole?', 'Avocado', 'Cucumber', 'Peas', 'Spinach'],
    sr: ['Šta je glavni sastojak gvakamolea?', 'Avokado', 'Krastavac', 'Grašak', 'Spanać'],
  },
  {
    en: ['From what is flour for bread usually made?', 'Wheat', 'Potatoes', 'Apples', 'Carrots'],
    sr: [
      'Od čega se obično pravi brašno za hleb?',
      'Od pšenice',
      'Od krompira',
      'Od jabuka',
      'Od šargarepe',
    ],
  },
  {
    en: ['How many years are in a century?', '100', '10', '50', '1000'],
    sr: ['Koliko godina ima vek?', '100', '10', '50', '1000'],
  },
  {
    en: ['Which month has 28 days in most years?', 'February', 'April', 'June', 'November'],
    sr: ['Koji mesec većinom ima 28 dana?', 'Februar', 'April', 'Jun', 'Novembar'],
  },
  {
    en: ['In which year did people first land on the Moon?', '1969', '1959', '1979', '1989'],
    sr: ['Koje godine su ljudi prvi put sleteli na Mesec?', '1969.', '1959.', '1979.', '1989.'],
  },
  {
    en: ['What does a seismograph record?', 'Earthquakes', 'Rain', 'Wind', 'Heartbeats'],
    sr: ['Šta beleži seizmograf?', 'Zemljotrese', 'Kišu', 'Vetar', 'Otkucaje srca'],
  },
];

export const quizWords = (language: Language, question: number): QuizWords => {
  const words = QUIZ[question]?.[language];
  if (!words) throw new Error(`no question ${question}`);
  return words;
};

export const QUIZ_LENGTH = QUIZ.length;
