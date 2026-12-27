/**
 * Cities in their own language, roughly from the largest down, for countries of which Natural
 * Earth knows too few or only the English names. An underscore stands for a space.
 */
const LISTS: Readonly<Record<string, string>> = {
  ENG: `London Birmingham Manchester Liverpool Leeds Sheffield Bristol Newcastle Leicester Nottingham Coventry
    Bradford Stoke Wolverhampton Plymouth Southampton Reading Derby Luton Portsmouth Preston Northampton Norwich
    Sunderland Milton_Keynes Bournemouth Swindon Huddersfield Middlesbrough Peterborough Blackpool Oxford Bolton
    Ipswich York Telford Gloucester Cambridge Blackburn Oldham Exeter Colchester Cheltenham Rotherham Rochdale Crawley
    Burnley Doncaster Barnsley Grimsby Hull Lincoln Chesterfield Carlisle Wigan Stockport Mansfield Shrewsbury Crewe
    Walsall Gillingham Maidstone Hartlepool Darlington Halifax Hastings Eastbourne Worthing Basingstoke Bedford
    Stevenage Watford Warrington Southport Scunthorpe Torquay Yeovil Hereford Worcester Kettering Bath Salisbury Dover
    Harrogate Lancaster Kendal Taunton Truro Scarborough Durham Stafford Tamworth Nuneaton`,
  SCO: `Glasgow Edinburgh Aberdeen Dundee Paisley Kilmarnock Inverness Perth Motherwell Falkirk Livingston Hamilton Ayr
    Dunfermline Kirkcaldy Greenock Stirling Dumbarton Arbroath Dumfries Elgin Oban`,
  WAL: `Cardiff Swansea Newport Wrexham Barry Bangor Aberystwyth Llanelli Neath Bridgend Merthyr Rhyl Colwyn Carmarthen`,
  NIR: `Belfast Derry Lisburn Newry Bangor Craigavon Ballymena Coleraine Newtownabbey Carrickfergus Omagh Larne Strabane`,
  IE: `Dublin Cork Limerick Galway Waterford Drogheda Dundalk Sligo Bray Navan Ennis Athlone Tralee`,
  ES: `Madrid Barcelona Valencia Sevilla Zaragoza Málaga Murcia Palma Las_Palmas Bilbao Alicante Córdoba Valladolid Vigo
    Gijón Granada Vitoria La_Coruña Elche Oviedo Cartagena Jerez Pamplona Almería San_Sebastián Burgos Santander
    Castellón Albacete Logroño Badajoz Salamanca Huelva Lleida Tarragona León Cádiz Jaén Ourense Reus Girona Lugo
    Cáceres Lorca Santiago Toledo Pontevedra Ceuta Melilla Ponferrada Algeciras Linares Mérida Zamora Huesca Soria
    Segovia Ávila Cuenca Teruel Palencia Guadalajara Alcoy Mataró Sabadell Terrassa Marbella Ronda`,
  IT: `Roma Milano Napoli Torino Palermo Genova Bologna Firenze Bari Catania Venezia Verona Messina Padova Trieste
    Brescia Parma Prato Modena Reggio_Emilia Perugia Livorno Ravenna Cagliari Foggia Rimini Salerno Ferrara Sassari
    Latina Monza Siracusa Pescara Bergamo Forlì Trento Vicenza Terni Bolzano Novara Piacenza Ancona Andria Arezzo Udine
    Cesena Lecce Pesaro La_Spezia Alessandria Pistoia Catanzaro Pisa Lucca Brindisi Treviso Como Varese Cremona Siena
    Cosenza Potenza Matera Benevento Avellino Mantova Lecco Pavia Trapani Rovigo Gorizia Aosta Viterbo Teramo`,
  DE: `Berlin Hamburg München Köln Frankfurt Stuttgart Düsseldorf Leipzig Dortmund Essen Bremen Dresden Hannover
    Nürnberg Duisburg Bochum Wuppertal Bielefeld Bonn Münster Mannheim Karlsruhe Augsburg Wiesbaden Mönchengladbach
    Gelsenkirchen Aachen Braunschweig Chemnitz Kiel Halle Magdeburg Freiburg Krefeld Mainz Lübeck Erfurt Oberhausen
    Rostock Kassel Hagen Potsdam Saarbrücken Oldenburg Osnabrück Heidelberg Darmstadt Regensburg Würzburg Ingolstadt
    Ulm Wolfsburg Göttingen Heilbronn Pforzheim Offenbach Bottrop Trier Jena Cottbus Siegen Zwickau Schwerin Koblenz
    Gera Fürth Kaiserslautern Bamberg Bayreuth Paderborn Aalen Landshut Passau`,
  FR: `Paris Marseille Lyon Toulouse Nice Nantes Montpellier Strasbourg Bordeaux Lille Rennes Reims Toulon Le_Havre
    Grenoble Dijon Angers Nîmes Villeurbanne Clermont Le_Mans Aix Brest Tours Amiens Limoges Annecy Perpignan Metz
    Besançon Orléans Rouen Mulhouse Caen Nancy Avignon Poitiers Dunkerque Pau Calais La_Rochelle Antibes Cannes Béziers
    Colmar Bourges Quimper Valence Troyes Lorient Niort Chambéry Saint-Brieuc Beauvais Cholet Vannes Laval Arras Albi
    Bayonne Angoulême Châteauroux Boulogne Sète Tarbes Auxerre Guingamp Ajaccio Bastia Blois Nevers Mâcon`,
  PT: `Lisboa Porto Braga Coimbra Setúbal Funchal Aveiro Faro Évora Viseu Leiria Guimarães Barcelos Famalicão Portimão
    Vila_Real Bragança Guarda Beja Santarém Covilhã Chaves Torres_Vedras Olhão Tavira Lagos Loulé Amadora Almada Oeiras
    Cascais Sintra Matosinhos Gondomar Maia Penafiel Felgueiras Espinho Ovar Figueira_da_Foz Peniche Caldas Tomar
    Abrantes Portalegre Elvas Castelo_Branco Viana Ponta_Delgada Angra Horta Mirandela Lamego Fafe Amarante`,
  NL: `Amsterdam Rotterdam Den_Haag Utrecht Eindhoven Groningen Tilburg Almere Breda Nijmegen Apeldoorn Haarlem Arnhem
    Enschede Amersfoort Den_Bosch Zwolle Zoetermeer Leiden Leeuwarden Maastricht Dordrecht Ede Alphen Emmen Delft
    Venlo Deventer Sittard Helmond Oss Heerlen Hilversum Purmerend Roosendaal Schiedam Spijkenisse Vlaardingen Gouda
    Hoorn Alkmaar Assen Veenendaal Bergen_op_Zoom Capelle Doetinchem Harderwijk Hoogeveen Middelburg Vlissingen Kampen
    Meppel Tiel Weert Waalwijk Katwijk Volendam Den_Helder Kerkrade`,
  BE: `Bruxelles Antwerpen Gent Charleroi Liège Brugge Namur Leuven Mons Mechelen Aalst Kortrijk Hasselt Oostende Tournai
    Genk Seraing Roeselare Verviers Lokeren Turnhout Eupen Ieper Dinant`,
  CH: `Zürich Genève Basel Lausanne Bern Winterthur Luzern St._Gallen Lugano Biel Thun Schaffhausen Fribourg Chur
    Neuchâtel Sion Aarau Wil Vaduz`,
  AT: `Wien Graz Linz Salzburg Innsbruck Klagenfurt Villach Wels St._Pölten Dornbirn Steyr Feldkirch Bregenz Leoben Krems
    Kapfenberg Lustenau Hartberg Ried Wolfsberg Amstetten`,
  DK: `København Aarhus Odense Aalborg Esbjerg Randers Kolding Horsens Vejle Roskilde Herning Silkeborg Næstved Viborg
    Køge Helsingør Svendborg Holstebro`,
  SE: `Stockholm Göteborg Malmö Uppsala Västerås Örebro Linköping Helsingborg Jönköping Norrköping Lund Umeå Gävle Borås
    Eskilstuna Södertälje Karlstad Växjö Halmstad Sundsvall Luleå Trollhättan Östersund Kalmar Falun Varberg Skövde`,
  NO: `Oslo Bergen Trondheim Stavanger Drammen Fredrikstad Kristiansand Sandnes Tromsø Sarpsborg Skien Ålesund Sandefjord
    Haugesund Tønsberg Moss Bodø Arendal Hamar Molde Lillehammer Kongsvinger Harstad`,
  FI: `Helsinki Espoo Tampere Vantaa Oulu Turku Jyväskylä Lahti Kuopio Pori Kouvola Joensuu Vaasa`,
  IS: `Reykjavík Kópavogur Hafnarfjörður Akureyri Garðabær Akranes Selfoss Keflavík Ísafjörður Vestmannaeyjar`,
  PL: `Warszawa Kraków Łódź Wrocław Poznań Gdańsk Szczecin Bydgoszcz Lublin Białystok Katowice Gdynia Częstochowa Radom
    Toruń Kielce Rzeszów Gliwice Zabrze Olsztyn Bielsko Bytom Rybnik Tychy Opole Elbląg Płock Wałbrzych Tarnów Chorzów
    Koszalin Kalisz Legnica Grudziądz Słupsk`,
  CZ: `Praha Brno Ostrava Plzeň Liberec Olomouc Budějovice Hradec Ústí Pardubice Zlín Kladno Most Karviná Opava Jihlava
    Teplice Karlovy_Vary Děčín Chomutov Prostějov Přerov Jablonec Boleslav Znojmo Příbram`,
  SK: `Bratislava Košice Prešov Žilina Nitra Bystrica Trnava Martin Trenčín Poprad Prievidza Zvolen Michalovce`,
  HU: `Budapest Debrecen Szeged Miskolc Pécs Győr Nyíregyháza Kecskemét Székesfehérvár Szombathely Szolnok Eger`,
  RS: `Beograd Novi_Sad Niš Kragujevac Subotica Zrenjanin Pančevo Čačak Kruševac Kraljevo Novi_Pazar Smederevo Leskovac
    Užice Vranje Valjevo Šabac Sombor Požarevac Pirot Zaječar Kikinda Sremska_Mitrovica Jagodina Vršac Bor Prokuplje
    Loznica Bečej Vrbas Ruma Bačka_Topola Inđija Aranđelovac`,
  HR: `Zagreb Split Rijeka Osijek Zadar Pula Slavonski_Brod Karlovac Varaždin Šibenik Sisak Dubrovnik Vinkovci Vukovar
    Koprivnica Bjelovar Požega Čakovec Đakovo`,
  BA: `Sarajevo Banja_Luka Tuzla Zenica Mostar Bijeljina Prijedor Trebinje Doboj Bihać Cazin Travnik Goražde`,
  ME: `Podgorica Nikšić Pljevlja Bijelo_Polje Cetinje Bar Herceg_Novi Berane Budva Kotor Ulcinj`,
  SI: `Ljubljana Maribor Celje Kranj Koper Velenje Novo_Mesto Ptuj Domžale Nova_Gorica Murska_Sobota`,
  MK: `Skoplje Bitolj Kumanovo Prilep Tetovo Ohrid Veles Štip Gostivar Strumica Kavadarci Kočani`,
  BG: `Sofija Plovdiv Varna Burgas Ruse Stara_Zagora Pleven Sliven Dobrič Šumen Pernik Haskovo Jambol Blagoevgrad Vraca`,
  RO: `București Cluj Timișoara Iași Constanța Craiova Brașov Galați Ploiești Oradea Brăila Arad Pitești Sibiu Bacău
    Târgu_Mureș Baia_Mare Buzău Botoșani Satu_Mare Râmnicu Suceava Drobeta Focșani Târgoviște Bistrița Reșița Slatina
    Hunedoara Giurgiu`,
  GR: `Athina Thessaloniki Pireas Patra Irakleio Larisa Volos Ioannina Trikala Chalkida Serres Alexandroupoli Xanthi
    Katerini Kalamata Kavala Chania Lamia Komotini Rodos Agrinio Drama Veria Kozani Rethymno Tripoli Korinthos`,
  CY: `Nicosia Limassol Larnaca Famagusta Paphos Kyrenia Paralimni Morphou`,
  AL: `Tirana Durrës Vlorë Shkodër Elbasan Fier Korçë Berat Lushnjë Kavajë`,
  EE: `Tallinn Tartu Narva Pärnu Viljandi Rakvere Maardu Kuressaare Võru Paide`,
  LV: `Riga Daugavpils Liepāja Jelgava Jūrmala Ventspils Rēzekne Valmiera Jēkabpils Ogre`,
  LT: `Vilnius Kaunas Klaipėda Šiauliai Panevėžys Alytus Marijampolė Mažeikiai Utena Kėdainiai`,
  LU: `Luxembourg Esch Differdange Dudelange Ettelbruck Diekirch Wiltz Echternach Rumelange Grevenmacher Remich Vianden`,
  MT: `Valletta Birkirkara Mosta Qormi Sliema Żabbar Rabat Paola Marsaskala Naxxar Victoria Mellieħa`,
  MD: `Chișinău Bălți Tiraspol Tighina Cahul Orhei Ungheni Soroca Comrat Hîncești`,
  IL: `Tel_Aviv Jerusalem Haifa Beer_Sheva Netanya Ashdod Petah_Tikva Holon Ramat_Gan Ashkelon Hadera Nazareth Eilat Acre Tiberias`,
  QA: `Doha Al_Wakrah Al_Khor Al_Rayyan Umm_Salal Lusail Mesaieed Dukhan Al_Shamal Zubarah`,
  AE: `Dubai Abu_Dhabi Sharjah Al_Ain Ajman Ras_al_Khaimah Fujairah Khor_Fakkan Dibba Umm_al_Quwain Kalba Liwa`,
  BH: `Manama Muharraq Riffa Isa_Town Sitra Hamad_Town Budaiya Hidd Jidhafs Zallaq`,
  KW: `Kuwait_City Hawalli Salmiya Jahra Farwaniya Fahaheel Ahmadi Sabahiya Kheitan Wafra`,
  LB: `Beirut Tripoli Sidon Tyre Zahle Jounieh Baalbek Byblos Nabatieh Batroun Aley`,
  SG: `Jurong Tampines Woodlands Bedok Hougang Yishun Changi Queenstown Sengkang Bishan`,
  HK: `Kowloon Sha_Tin Tuen_Mun Tsuen_Wan Yuen_Long Tai_Po Wan_Chai Sai_Kung Kwun_Tong Fanling`,
  TT: `Port_of_Spain San_Fernando Chaguanas Arima Point_Fortin Couva Tunapuna Scarborough Sangre_Grande Princes_Town`,
  TG: `Lomé Sokodé Kara Atakpamé Kpalimé Dapaong Tsévié Aného Bassar Mango`,
  CV: `Praia Mindelo Assomada Santa_Maria Espargos São_Filipe Tarrafal Porto_Novo Ribeira_Brava Pedra_Badejo`,
  FJ: `Suva Lautoka Nadi Labasa Ba Sigatoka Nausori Levuka Savusavu Rakiraki`,
  SB: `Honiara Gizo Auki Kirakira Buala Tulagi Noro Munda Lata Taro`,
  VU: `Port_Vila Luganville Isangel Lakatoro Saratamata Sola Lenakel Norsup Longana Lamap`,
  NC: `Nouméa Mont-Dore Dumbéa Païta Koné Bourail Poindimié Lifou Koumac Houaïlou`,
  PF: `Papeete Faaa Punaauia Pirae Mahina Moorea Bora_Bora Taravao Huahine Raiatea`,
};

export function citiesOf(code: string): readonly string[] | null {
  return (
    LISTS[code]
      ?.trim()
      .split(/\s+/)
      .map((name) => name.replaceAll('_', ' ')) ?? null
  );
}
