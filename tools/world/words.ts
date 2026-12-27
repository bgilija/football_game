import type { Tongue } from './countries.ts';

/**
 * Invented additions to city names, at least 25 for each group of languages. `before` tells
 * whether the word stands in front of the city. Underscores stand for spaces.
 */
interface ClubWords {
  readonly before: boolean;
  readonly words: string;
}

export const CLUB_WORDS: Readonly<Record<Tongue, ClubWords>> = {
  english: {
    before: false,
    words: `Lanterns Foundry Harbourmen Kestrels Millers_Gate Ironbridge Beacons Thistlemen Larks
    Towermen Quarrymen Drovers Weavers_Green Lockkeepers Stags_Head Bellringers Tidewater Copperhill Ravensgate Oakmen
    Signalmen Highfielders Northgate Anchors Heronsmoor Wheelwrights Coopers_Yard Moorhens`,
  },
  spanish: {
    before: true,
    words: `Halcones_de Molinos_de Faro_de Cóndores_de Olivos_de Relámpago_de Bravíos_de Herreros_de
    Marea_de Encinas_de Linces_de Campanas_de Alfareros_de Tormenta_de Garzas_de Puentes_de Mineros_de Trigales_de
    Albatros_de Peregrinos_de Fragua_de Cumbres_de Girasoles_de Toros_Bravos_de Vientos_de Arrieros_de`,
  },
  portuguese: {
    before: true,
    words: `Gaviões_de Faróis_de Moinhos_de Caravelas_de Relâmpago_de Oliveiras_de Ferreiros_de
    Garças_de Marés_de Pescadores_de Tempestade_de Sinos_de Lobos_de Azulejos_de Pontes_de Raízes_de Falcões_de
    Vendaval_de Salinas_de Castanheiros_de Bravos_de Albatrozes_de Lampiões_de Pedreiros_de Trovão_de Ventos_de`,
  },
  french: {
    before: false,
    words: `Hirondelles Forgerons Lanternes Vagues_Bleues Moulins Faucons Tisserands Vieux_Pont Tonnerre
    Hérons Beffroi Mariniers Tempête Charpentiers Corsaires Aubépine Lynx Tilleuls Alouettes Vaillants Remparts
    Carillon Mistral Ardoises Grands_Chênes Phare Renards`,
  },
  german: {
    before: false,
    words: `Falken Schmiede Laternen Mühlentor Adlerhorst Sturmglocke Eichen Hafenwacht Blitzer Reiher
    Brückenkopf Wölfe Steinmetze Kranich Turmwacht Rotmilan Birkenhain Bergleute_West Donner Schwanenteich Flößer
    Windmühle Luchse Kiebitze Fährmann Glockenspiel Nordlicht`,
  },
  italian: {
    before: false,
    words: `Falchi Lanterna Fornaci Lupi_Grigi Tramontana Mulini Torrione Querce Aironi Fulmine
    Campanile Scalpellini Maestrale Cinghiali Ponte_Vecchio_Sud Girasoli Corsari Fabbri Libeccio Istrici Vigneti
    Gabbiani Rocca Bufera Tessitori Aquiloni Ginestre`,
  },
  dutch: {
    before: false,
    words: `Valken Molenaars Lantaarn Reigers Stormvogels_Oost Bruggenbouw Eiken Donderslag Vuurtoren
    Schippers Kieviten Smederij Noordwind Klokken Zwanen Dijkwacht Vossen Ankers Wilgen Pijlers Bliksem Kraanvogels
    Turfstekers Zeearend Hazen Watermolen`,
  },
  southSlavic: {
    before: true,
    words: `Vihor Grom Soko Plamen Talas Vuk Jelen Kovač Svitac Dabar Munja Oluja Hrast Bedem Kula
    Ždral Košava Iskrica Orkan Splavar Most Vidra Javor Gavran Ris Klisura Mlinar`,
  },
  westSlavic: {
    before: false,
    words: `Jestřáb Bouře Lampa Kovárna Dub Volavka Most Rys Mlýn Hrom Vlna Jeřáb Zvon Ještěd_Stará
    Vydra Javor Havran Tesař Plamen_Nový Vichr Kormoran Latarnia Kuźnia Żuraw Grzmot Dębina Wichura`,
  },
  eastSlavic: {
    before: true,
    words: `Burevestnik_Severa Vikhr Grom Yastreb Mayak_Novy Kuznets Volna_Yug Zhuravl Dubrava Rys
    Vyuga Kolokol Molniya_Vostok Splav Bobr Plamya Veter Zubr Khoross Mostovik Sokolnik Klyon Ledokhod Ozero Iskra_Nova
    Purga Tsaplya`,
  },
  turkic: {
    before: false,
    words: `Doğan Fener_Kulesi Yıldırımlar Değirmen Turna Meşe Dalga Demirciler Poyraz Kartal_Yuvası
    Köprübaşı Şimşek Karaca Vaşak Lodos Çınar Balıkçıl Fırtınalar Ocak_Ateşi Kervan Martı Ardıç Kule Çapa Sancak_Rüzgar
    Nehir`,
  },
  nordic: {
    before: false,
    words: `Falkene Fyrtårn Tordenvær Smeden Mølle Tranen Nordlys Bølgen Eik Lanternen Gaupa Hejre
    Klokken Vindkast Fiskeørn Broen Ulvene Ankeret Svanen Bjerka Isbryter Lynild Skogvakt Ravnene Havørn Strømmen`,
  },
  hungarian: {
    before: false,
    words: `Sólymok Vihar Lámpás Malom Kovácsok Tölgy Gém Harang Villám Daru Hiúz Őrtorony Hullám
    Vidrák Szélvész Révészek Farkasok Szikra Holló Juhar Pásztorok Tűzhely Hídfő Csillagtúra Gólyák Bástya`,
  },
  romanian: {
    before: false,
    words: `Șoimii Furtuna Felinarul Moara Fierarii Stejarii Bârza Clopotul Fulgerul Cocorii Râșii
    Turnul Valul Vidrele Viforul Podarii Lupii Scânteia_Nouă Corbii Arțarul Păstorii Vatra Zimbrii Lebăda Plutașii
    Bastionul`,
  },
  greek: {
    before: false,
    words: `Gerakia Faros_Neos Kataigida Mylos Sideras Velanidia Erodios Kampana Keravnos Pelargos
    Lykoi Pyrgos_Vorras Kyma Meltemi Gefyra Spitha Koraki Sfendamos Voskoi Estia Delfinia Anemos Kastro_Neo Glaros
    Tryfilli Akrotiri`,
  },
  baltic: {
    before: false,
    words: `Vanagai Audra Žibintas Malūnas Kalviai Ąžuolas Garnys Varpas_Naujas Žaibas Gervė Lūšys Bokštas
    Banga Ūdros Vējš Tilts Vilki Dzirkstele Krauklis Kļava Gani Pavards Stārķis Bāka Torm Majakas`,
  },
  albanian: {
    before: false,
    words: `Skifterët Stuhia Feneri Mulliri Farkëtarët Dushku Çafka Kambana Vetëtima Lejleku Rrëqebulli
    Kulla Vala Lundërza Era Ura Ujqërit Shkëndija_Re Korbi Panja Barinjtë Vatra Pulëbardha Rrufeja Dallgët`,
  },
  arabic: {
    before: true,
    words: `Suqur Asifat Fanar Tahunat Haddadin Sindiyan Balashun Ajras Barq Karaki Washaq Burj Mawj
    Rih Jisr Dhiab Sharara Ghurab Ruat Mawqid Nawras Qawafil Nakhil Rimal Wahat Shihab`,
  },
  persian: {
    before: false,
    words: `Shahin Toofan Fanoos Asiab Ahangaran Baloot Lakposht Zang Azarakhsh Dorna Siahgoosh Borj Mowj
    Nasim_Now Pol Gorgan_Rah Jaraghe Kalagh Afra Chupan Ojagh Karvan Sarv Khizab Setareh_Rah`,
  },
  africanEnglish: {
    before: false,
    words: `Thunderbirds Baobabs Lanterns Fish_Eagles River_Horses Drummers Flamingos Millers
    Copperbirds Rainmakers Weaver_Birds Bridge_Boys Savannah_Kites Ironwoods Night_Trains Buffalo_Kings Harbour_Lights
    Honey_Badgers Sunbirds Red_Dunes Canoe_Men Storm_Riders Blue_Cranes Anvils Acacia_Boys Marabous`,
  },
  africanFrench: {
    before: true,
    words: `Baobab Éperviers_de Tonnerre_de Tambours_de Pirogue_de Flamants_de Forge_de Lanterne_de
    Harmattan_de Panthères_de Hérons_de Pluie_de Savane_de Orage_de Tisserins_de Rônier_de Aigrettes_de
    Buffles_de Fleuve_de Caravane_de Étincelle_de Marabouts_de Antilopes_de Vent_de Cauris_de Martin-Pêcheur_de`,
  },
  japanese: {
    before: false,
    words: `Hayate Tsuru Arashi Kaminari Toride Suisha Nami Hotaru Kashiwa_Gumi Ooruri Tanchō Kazaguruma
    Shiokaze Hibana Inazuma Yamaneko Hashira Tomoshibi Kogarashi Murasame Akatsuki Kawasemi Yatagarasu Momiji Taiko
    Asagiri`,
  },
  korean: {
    before: false,
    words: `Songgolmae Pokpung Deungdae Mullebanga Daejangjang Chamnamu Duruhmi Beongae Cheondung Padowa
    Neukdae Seongbyeok Dari Bulkkot Kkamagwi Danpung Baram Salkwaengi Jong Haedoji Saebyeok Gangmul Barammuri Yeonkkot
    Hwangsae`,
  },
  chinese: {
    before: false,
    words: `Leiting Fengbao Dengta Shuiche Tiejiang Xiangshu Baihe Zhongsheng Shandian Langhua Cangying
    Shili Chengqiang Dafeng Hongqiao Huoxing Wuya Fengye Muyang Chaoyang_Gu Haiou Shamo Qingsong Lianhua Longzhou`,
  },
  southEastAsian: {
    before: false,
    words: `Garuda_Muda Lentera Guntur Kincir Pandai_Besi Bangau Petir Ombak Elang_Laut Jembatan
    Gerhana Percikan Gagak Beringin Angin_Timur Rajawali_Baru Perahu Kunang Menara Badai Karang Melati Banteng_Jaya
    Senja Bambu`,
  },
  southAsian: {
    before: false,
    words: `Toofan Deepak Bijli Chakki Lohar Bargad Bagula Ghanti Garaj Sarus Bagheera Burj Lehar Hawa
    Setu Chingari Kauwa Chinar Charwaha Chulha Baaz Nauka Kamal Meghdoot Mashaal`,
  },
  caucasian: {
    before: false,
    words: `Mimino Karishkhali Parani Tsiskvili Mchedeli Mukha Yanchi Zari Elva Tsero Potskhveri Koshki
    Talgha Niavi Khidi Naperwkali Qorani Nekerchkhali Mtsqemsi Kera Artsiv_Nor Potorik Laptern Jraghats Kamurj`,
  },
  pacific: {
    before: false,
    words: `Frigatebirds Outriggers Reefmen Trade_Winds Coral_Kings Breadfruits Conch_Callers Lagoon_Boys
    Volcanoes Tidebreakers Mangroves Sea_Drums Starfishers Palm_Crabs Cyclones_East Night_Sailors Flying_Foxes
    Pandanus Whirlpools Lanterns Driftwood Kingfishers Canoes Hibiscus Sandbars`,
  },
};

/** Given names and surnames for each group of languages. */
export const PEOPLE: Readonly<Record<Tongue, { readonly first: string; readonly last: string }>> = {
  english: {
    first: `Jack Harry Tom Oliver George Charlie Alfie Ben Sam Luke Ryan Jamie Callum Owen Josh Adam Connor Dylan Lewis Kieran Aaron Toby`,
    last: `Walker Harding Fletcher Marsh Holloway Pickering Barrow Thorne Ashby Colman Draper Garside Hobbs Kirby Langley Mercer Nash Oakes Pratt Radley Sutcliffe Tilley Underhill Vickers Whitlock Yates Bramwell Crowther Denby Eastwick Farrow Gorman Hatch Ingham`,
  },
  spanish: {
    first: `Álvaro Diego Pablo Hugo Mateo Javier Sergio Adrián Iván Rubén Marcos Raúl Óscar Joaquín Emilio Tomás Gonzalo Nicolás Lucas Martín Andrés Felipe`,
    last: `Carranza Escudero Barroso Quintana Olmedo Salcedo Villalba Montero Arroyo Cordero Pizarro Ledesma Bustos Cabrera Domínguez Estrada Figueroa Galván Herrero Ibarra Lozano Maldonado Naranjo Ocampo Peralta Quiroga Rosales Saavedra Tejada Urrutia Valverde Zamora Benítez Cáceres`,
  },
  portuguese: {
    first: `João Tiago Rui Miguel Diogo Gonçalo André Pedro Nuno Afonso Duarte Rafael Vasco Caio Thiago Bruno Leandro Igor Renan Davi Otávio Matheus`,
    last: `Teixeira Azevedo Barros Cardoso Coelho Dantas Esteves Faria Guedes Henriques Junqueira Lacerda Macedo Nogueira Oliveira Paiva Queirós Rezende Salgado Tavares Vasconcelos Xavier Abrantes Bastos Couto Delgado Evangelista Freitas Gouveia Holanda Leitão Meireles Novais Pinheiro`,
  },
  french: {
    first: `Louis Hugo Jules Lucas Théo Nathan Enzo Léo Maxime Antoine Clément Romain Bastien Quentin Mathis Adrien Florian Yanis Gaël Corentin Valentin Loïc`,
    last: `Marchand Besson Carpentier Delorme Estève Fournier Garnier Hamel Jacquet Lambert Maréchal Noël Olivier Perrot Renault Sabatier Tessier Vallet Aubry Barbier Collet Dufour Fabre Giraud Hubert Joubert Lacroix Mallet Navarre Poulain Roussel Simonet Thibault Verdier`,
  },
  german: {
    first: `Lukas Jonas Felix Leon Paul Maximilian Tim Niklas Moritz Jan Philipp Tobias Florian Simon David Fabian Erik Julian Matthias Benedikt Anton Lennart`,
    last: `Albrecht Bergmann Conrad Dietrich Eberhardt Falkner Gerlach Hartmann Jäger Kaufmann Lindner Merkle Neubauer Ostermann Pfeiffer Reinhardt Schuster Thalmann Ulrich Vogel Winkler Ziegler Brandt Engel Fuchs Graf Hoffmann Keller Lorenz Maurer Riedel Steiner Weiss Zimmermann`,
  },
  italian: {
    first: `Marco Luca Matteo Andrea Davide Simone Alessio Riccardo Filippo Giacomo Nicola Stefano Tommaso Edoardo Pietro Emanuele Dario Samuele Fabio Leonardo Mattia Enrico`,
    last: `Barbieri Caruso Donati Esposito Ferrara Gallo Lombardo Marini Neri Orlando Pellegrino Ricci Sartori Testa Valentini Bellini Conti Damiani Fabbri Grasso Leone Martinelli Negri Palmieri Rinaldi Santoro Trevisan Villa Zanetti Benedetti Colombo Farina Guerra Longo`,
  },
  dutch: {
    first: `Daan Sem Lars Bram Thijs Jesse Ruben Joris Sven Niels Koen Stijn Floris Tijn Jelle Wouter Gijs Maarten Teun Rens Bas Pim`,
    last: `Bakker Visser Smit Meijer Mulder Bos Vos Peters Hendriks Dekker Brouwer Dijkstra Kok Jacobs Vermeer Schouten Willems Hoekstra Koster Verhoeven Prins Postma Huisman Maas Kuipers Verbeek Molenaar Veenstra Timmer Groot Gerritsen Wolters Sanders Boerma`,
  },
  southSlavic: {
    first: `Marko Nikola Stefan Luka Miloš Aleksandar Filip Nemanja Vuk Lazar Dušan Petar Uroš Ivan Bojan Goran Dragan Igor Vladimir Matija Jovan Ognjen`,
    last: `Petrović Nikolić Ilić Kostić Lukić Simić Pavić Savić Tomić Vasić Babić Zorić Perić Rakić Lazić Vukić Božić Cvijić Stanić Mitrić Grubić Šarić Đurić Žunić Čolić Ćosić Radić Novaković Kolarić Marinković Bogdanović Stojković Živković Jakšić`,
  },
  westSlavic: {
    first: `Jakub Tomáš Lukáš Ondřej Vojtěch Adam Filip Martin Michal Marek Piotr Paweł Kamil Mateusz Bartosz Krzysztof Wojciech Karol Dominik Patrik Radek Szymon`,
    last: `Dvořák Novotný Procházka Kučera Veselý Horák Pokorný Hájek Jelínek Růžička Beneš Fiala Sedlák Zeman Kolář Krejčí Kowalski Wiśniewski Wójcik Kamiński Zieliński Szymański Woźniak Dąbrowski Kozłowski Jankowski Mazur Krawczyk Piotrowski Grabowski Pawlak Michalak Baran Duda`,
  },
  eastSlavic: {
    first: `Ivan Dmitri Sergei Alexei Mikhail Nikita Artem Maxim Andriy Oleksandr Bohdan Taras Pavel Roman Kirill Yegor Denis Vitaliy Stepan Ilya Matvey Danylo`,
    last: `Ivanov Smirnov Kuznetsov Popov Sokolov Lebedev Kozlov Novikov Morozov Volkov Solovyov Vasiliev Zaitsev Pavlov Bondarenko Kovalenko Tkachenko Kravchenko Oliynyk Shevchuk Polishchuk Marchenko Savchenko Rudenko Moroz Lysenko Melnyk Hrytsenko Belyaev Tarasov Fedorov Gusev Vlasov Orlov`,
  },
  turkic: {
    first: `Mehmet Emre Burak Can Yusuf Kerem Ozan Serkan Volkan Hakan Murat Onur Umut Barış Deniz Efe Timur Aslan Ruslan Elnur Nurlan Azamat`,
    last: `Yılmaz Kaya Demir Şahin Çelik Yıldız Öztürk Aydın Özdemir Arslan Doğan Kılıç Aslan Çetin Kara Koç Kurt Özkan Şimşek Polat Aliyev Mammadov Huseynov Karimov Rakhimov Abdullayev Iskakov Nurmagambetov Bekov Tashkentov Yusupov Ergashev Saparov Orazov`,
  },
  nordic: {
    first: `Lars Erik Magnus Anders Mikkel Jonas Emil Oskar Viktor Henrik Kasper Sander Mathias Axel Nils Rasmus Elias Joakim Einar Gunnar Aron Juho`,
    last: `Hansen Johansen Olsen Larsen Andersen Pedersen Nilsen Kristiansen Jensen Karlsen Lindberg Bergström Sandberg Nyström Holm Dahl Berg Lund Solberg Haugen Strand Moen Eklund Sjöberg Vik Bakke Hedlund Virtanen Korhonen Nieminen Lehtinen Jónsson Sigurðsson Gunnarsson`,
  },
  hungarian: {
    first: `Bence Máté Levente Ádám Dávid Balázs Gergő Dániel Zoltán Tamás Péter Attila Csaba Gábor Márton Botond Kristóf Norbert Roland Zsolt`,
    last: `Nagy Kovács Tóth Szabó Horváth Varga Kiss Molnár Németh Farkas Balogh Papp Takács Juhász Lakatos Mészáros Simon Oláh Rácz Fekete Szilágyi Török Fehér Gál Kerekes Bodnár Hegedűs Pintér Sipos Vörös`,
  },
  romanian: {
    first: `Andrei Alexandru Mihai Ionuț Florin Răzvan Vlad Cristian Bogdan Ștefan Gabriel Adrian Radu Cătălin Marius Denis Sorin Tudor Dragoș Octavian`,
    last: `Popescu Ionescu Dumitru Stan Stoica Gheorghe Matei Ciobanu Rusu Moldovan Munteanu Serban Lazăr Nistor Constantin Marin Tudor Dobre Barbu Nedelcu Ene Oprea Vasile Cojocaru Toma Neagu Voicu Sandu Dragomir Preda`,
  },
  greek: {
    first: `Giorgos Dimitris Kostas Nikos Yannis Christos Vasilis Panagiotis Thanasis Stelios Petros Andreas Spyros Michalis Lefteris Alexis Manolis Tasos Pavlos Ilias`,
    last: `Papadopoulos Vlachos Angelopoulos Nikolaidis Georgiou Dimitriou Ioannou Karagiannis Makris Oikonomou Pappas Raptis Sotiriou Theodorou Alexiou Christou Economou Fotiadis Galanis Kalogeropoulos Lamprou Mavridis Pavlidis Sideris Tsakiris Vasiliou Xenakis Zervas Antoniou Michailidis`,
  },
  baltic: {
    first: `Lukas Jonas Tomas Mantas Rokas Artūrs Jānis Kristaps Edgars Rihards Karl Martin Siim Rasmus Taavi Kaspars Domantas Paulius Andris Marko`,
    last: `Kazlauskas Petrauskas Jankauskas Stankevičius Butkus Žukauskas Paulauskas Urbonas Navickas Bērziņš Kalniņš Ozoliņš Liepiņš Krūmiņš Balodis Eglītis Zariņš Tamm Saar Sepp Mägi Kask Kukk Rebane Ilves Pärn Koppel Vītols Grigas Mickus`,
  },
  albanian: {
    first: `Arben Ardit Blerim Dritan Erion Fatos Gent Ilir Klajdi Luan Besnik Endri Altin Kledi Sokol Redon Florian Armando Eldor Marsel`,
    last: `Hoxha Shehu Prifti Dervishi Gjoka Leka Marku Kola Balla Basha Çela Dema Elezi Frashëri Gashi Hysa Kurti Lika Meta Ndreu Pasha Rama Sula Toska Xhafa Zeka Bardhi Cani Duka Koci`,
  },
  arabic: {
    first: `Omar Karim Youssef Khaled Hassan Tarek Amr Bilal Sami Nabil Walid Hamza Anas Ilyas Zakaria Faisal Saad Rami Ziad Majed Adel Nasser`,
    last: `Haddad Mansour Khalil Saleh Farouk Nasr Hamdan Amin Bakri Qasim Shaheen Darwish Awad Sabry Fathi Ramzy Benali Cherkaoui El_Idrissi Tazi Bouazza Hamidi Alharbi Alqahtani Alotaibi Aldosari Hijazi Khoury Najjar Sayegh Trabelsi Gharbi Jaziri Mekki`,
  },
  persian: {
    first: `Amir Reza Mehdi Ali Hossein Saeed Milad Arash Farhad Omid Behnam Kaveh Navid Pouya Siavash Shahin Farrukh Rustam Daler Jamshid`,
    last: `Ahmadi Hosseini Karimi Rahimi Moradi Jafari Rezaei Sadeghi Mohammadi Ebrahimi Heidari Ghasemi Bagheri Akbari Yousefi Norouzi Shirazi Tehrani Kermani Ansari Mousavi Zamani Nazari Azizov Rahmonov Saidov Boboev Nazarov Sharifi Taheri`,
  },
  africanEnglish: {
    first: `Emeka Chidi Tunde Kwame Kofi Yaw Sipho Thabo Mandla Kagiso Brian Moses Joseph Samuel Peter David Tendai Farai Chanda Juma Hassan Abel`,
    last: `Okafor Adeyemi Balogun Eze Nwosu Obi Mensah Ofori Owusu Asante Appiah Dlamini Nkosi Khumalo Mokoena Ndlovu Zulu Mwangi Otieno Kamau Wanjala Kato Mukasa Banda Phiri Mwale Chirwa Moyo Sibanda Tembo Bekele Tadesse Haile Mushi`,
  },
  africanFrench: {
    first: `Moussa Ibrahim Mamadou Cheikh Ousmane Abdoulaye Seydou Bakary Serge Yannick Désiré Christian Patrick Fabrice Hervé Jean Alain Rodrigue Issa Alassane`,
    last: `Diallo Traoré Koné Coulibaly Ouattara Keita Camara Sow Ndiaye Fall Diop Sarr Cissé Bamba Kouassi Yao Konan Mbemba Ilunga Kabongo Mutombo Tshibangu Nguema Ondo Mboumba Ngassa Fotso Kamga Sawadogo Ouédraogo Rakoto Randria Uwimana Habimana`,
  },
  japanese: {
    first: `Haruto Yuto Sota Riku Kaito Ren Daiki Shota Takumi Kenta Ryo Naoki Hiroto Yuki Kazuki Tsubasa Makoto Satoshi Kosuke Hayato`,
    last: `Sato Suzuki Takahashi Tanaka Watanabe Ito Yamamoto Nakamura Kobayashi Kato Yoshida Yamada Sasaki Yamaguchi Matsumoto Inoue Kimura Hayashi Shimizu Saito Mori Abe Ikeda Hashimoto Ishikawa Ogawa Goto Okada Hasegawa Murakami`,
  },
  korean: {
    first: `Min-jun Seo-jun Ji-ho Do-yun Joon-woo Hyun-woo Ji-hoon Sung-min Dong-hyun Jae-won Tae-yang Woo-jin Seung-ho Kyung-min Sang-woo Jin-ho Young-jae Ki-hun`,
    last: `Kim Lee Park Choi Jung Kang Cho Yoon Jang Lim Han Oh Seo Shin Kwon Hwang Ahn Song Ryu Hong Jeon Ko Moon Yang Bae Baek Heo Nam Noh Ha`,
  },
  chinese: {
    first: `Wei Jun Hao Lei Tao Peng Bin Chao Kai Yong Ming Qiang Feng Rui Xiang Bo Cheng Zhen Long Yi`,
    last: `Wang Li Zhang Liu Chen Yang Zhao Huang Zhou Wu Xu Sun Hu Zhu Gao Lin He Guo Ma Luo Liang Song Zheng Xie Han Tang Feng Yu Dong Xiao`,
  },
  southEastAsian: {
    first: `Adi Budi Rizky Agus Dimas Bayu Eka Somchai Anan Kittisak Prasit Nattapong Minh Tuan Hung Duc Quang Amirul Hafiz Farid Jose Ramon`,
    last: `Santoso Wijaya Saputra Hidayat Nugroho Setiawan Kurniawan Pratama Chaiyasit Srisuk Boonmee Wongsa Saetang Rattana Nguyen Tran Pham Hoang Phan Vu Dang Bui Rahman Ismail Yusof Abdullah Reyes Bautista Villanueva Sok`,
  },
  southAsian: {
    first: `Arjun Rahul Vikram Sandeep Rohit Anil Sunil Kiran Manish Deepak Karan Imran Tariq Rafiq Shahid Naveen Ravi Suresh Pradeep Amit`,
    last: `Singh Sharma Das Roy Kumar Nair Menon Iyer Reddy Patel Gupta Verma Mishra Joshi Thapa Chowdhury Hossain Islam Sarkar Biswas Fernandes D’Souza Pillai Naik Barman Chetri Lama Mondal Akter Miah`,
  },
  caucasian: {
    first: `Giorgi Levan Irakli Davit Zurab Nika Tornike Sandro Lasha Vakhtang Armen Tigran Gevorg Hayk Aram Narek Vahan Artur Saba Luka`,
    last: `Beridze Kapanadze Gelashvili Maisuradze Giorgadze Lomidze Tsiklauri Kobakhidze Mchedlishvili Chikovani Tabidze Javakhishvili Gogoladze Sargsyan Grigoryan Harutyunyan Hakobyan Petrosyan Karapetyan Vardanyan Avetisyan Hovhannisyan Abrahamyan Danielyan Gasparyan Melikyan Nazaryan Stepanyan Dolidze Nozadze`,
  },
  pacific: {
    first: `Tavita Sione Manu Koroi Tomasi Josefa Ratu Epeli Pita Semisi Willie Moses Junior Henry Jean-Pierre Teva Moana Tamatoa`,
    last: `Vakatawa Naivalu Sefo Waqa Ravouvou Kaltak Tari Bule Molisa Iniga Leka Maelasi Totori Wasi Kumul Siaguru Tamate Gunemba Tetuanui Teriipaia Wadriako Kecine Nakamal Lini Baniuri Toata Seru Vuki Nabou Kepa`,
  },
};

export const split = (words: string): string[] =>
  words
    .trim()
    .split(/\s+/)
    .map((word) => word.replaceAll('_', ' '));
