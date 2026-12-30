// Everything the ride says. Facts come from the current site's src/content.js and from Yash; the ride's own lines are drafts to rewrite in your words.
const HUB = 'https://github.com/yashgadbail', IN = 'https://www.linkedin.com/in/yashgb/', MAIL = 'mailto:yashgadbail9@gmail.com';
export const me = {
  name: 'Yash Gadbail', line: 'I do computer magic with AI.', ride: 'A bicycle ride through the films I love and the things I build.',
  about: 'Research engineer and tech educator from Pune, India. I build automation and AI systems at Equations Work and mentor at TinkerStream Innovations.',
  links: [['GitHub', HUB], ['LinkedIn', IN], ['Email', MAIL]],
};
/** the cinema shows these too. link: [words, address]; projects without a page of their own lead to the profile and say so */
export const projects = [
  { name: 'Agro 3D Farm Visualiser', text: 'Plan a farm in 3D before planting a seed.', tech: 'Three.js, WebGL', link: ['My GitHub profile', HUB] },
  { name: 'Numerical Computing', text: 'High-performance numerical methods in C++, from my M.Sc. in Scientific Computing.', tech: 'C++, high-performance computing', link: ['Open on GitHub', HUB + '/552-Numerical-Computing'] },
  { name: 'Gemini Smart OCR', text: 'Turns PDFs into structured data with Google Gemini, without templates.', tech: 'Python, Gemini', link: ['Open on GitHub', HUB + '/gemini-smart-ocr'] },
  { name: 'Object Tracking for the Visually Impaired', text: 'Tracks objects with a camera and describes the surroundings. Won a science exhibition prize in 2023.', tech: 'Python, OpenCV', link: ['My GitHub profile', HUB] },
  { name: 'Swarm-Ollama', text: 'Several AI agents working together, fully local on Ollama.', tech: 'Python, Ollama', link: ['Open on GitHub', HUB + '/swarm-ollama'] },
  { name: 'Open Aadmi', text: 'Open administration tools on the web, transparent by default.', tech: 'JavaScript', link: ['Open on GitHub', HUB + '/open-aadmi'] },
];
/** what the two home pages say about themselves, December 2026 */
export const products = [
  { name: 'OpenWolfpack', text: 'My biggest creation. AI agents that work together as a pack and do real work for a business.', link: ['studio.mywolf.ai', 'https://studio.mywolf.ai'] },
  { name: 'Cerebro', text: 'A second brain for an organisation. It gathers company knowledge and answers questions with cited evidence. In development.', link: ['cerebro.intsen.ai', 'https://cerebro.intsen.ai'] },
];
/** the NGO: he is its lead for Pune (told by Yash, 30 December 2026) */
export const ngo = { name: 'Tap To Smile', when: 'Since April 2022', text: 'I am the Pune Lead of this NGO. Education is a fundamental right, and we help children get a fair shot at it.', link: ['taptosmile.org', 'https://www.taptosmile.org/'], also: ['Instagram', 'https://www.instagram.com/tap2smile'] };
/** this one is also shown on the screen of the stage */
export const award = { name: 'Employee of the Year', when: '2026', at: 'Equations Work', text: 'At Equations Work, for my work in automation, Azure OpenAI and project delivery.' };
/** My work, in groups: [heading, entries] */
export const work = [
  ['Products I built', products],
  ['Projects', projects],
  ['Experience', [
    { name: 'Equations Work', when: 'Since March 2023', text: 'Automation, Microsoft Azure, Azure OpenAI and software project management. Began as a trainee software engineer with vector databases, language models and retrieval pipelines.' },
    { name: award.name, when: award.when, text: award.text },
    { name: 'Consulting for AI companies', text: 'I advise companies that build with AI.', link: ['Write to me', MAIL] },
  ]],
  ['Education', [
    { name: 'M.Sc. Scientific Computing', when: '2024 to 2026', text: 'Savitribai Phule Pune University. Research, generative AI and high-performance computing.' },
    { name: 'GATE, qualified in two subjects', when: '2024', text: 'Computer Science and Information Technology, and Data Science and Artificial Intelligence.' },
    { name: 'B.Sc. Computer Science', when: '2021 to 2024', text: 'Savitribai Phule Pune University, CGPA 9.9.' },
  ]],
  ['Community', [
    { name: 'Career guidance for students', when: 'Since August 2025', text: 'Internship support at TinkerStream Innovations. More than 200 students guided in software engineering and AI.' },
    ngo,
    { name: 'Swag Of India', when: 'Since August 2023', text: 'Volunteer for the environment, from launch events to school drives.' },
  ]],
];
const card = (e, look, at, more) => ({ ...e, look, at, ...more });
/** the cards by the road: look is one of the eight in cards.css, at is [world, from metre, to metre] */
export const cards = [
  card(projects[0], 'seed', ['valley', 95, 215], { kind: 'Project' }),
  card(projects[1], 'gauge', ['ocean', 440, 560], { kind: 'M.Sc. work, 2024 to 2026' }),
  { name: 'Career guidance', kind: 'For students', text: 'More than 200 students guided in software engineering and AI.', link: ['More on LinkedIn', IN], look: 'seed', at: ['valley', 965, 1085] },
  { name: ngo.name, kind: 'NGO, Pune Lead', text: 'Education is a fundamental right. We help children get a fair shot at it.', link: ngo.link, look: 'seed', art: 'kite', at: ['valley', 1118, 1232] },   // a kite flies here
  card(projects[2], 'page', ['desert', 1452, 1566], { kind: 'Project' }),
  card(projects[3], 'tag', ['jungle', 1890, 2005], { kind: 'For the visually impaired', name: 'Object Tracking', text: 'A camera tracks objects and describes the surroundings.' }),
  card(projects[4], 'plate', ['scrap', 2390, 2500], { kind: 'Project' }),
  card(products[1], 'plate', ['scrap', 2522, 2640], { kind: 'Product', text: 'A second brain for an organisation. Its answers cite the evidence.' }),
  card(projects[5], 'neon', ['city', 2850, 2965], { kind: 'Project' }),
  { name: 'Consulting', kind: 'For AI companies', text: 'I advise companies that build with AI.', link: ['Write to me', MAIL], look: 'neon', at: ['city', 3030, 3140] },
  card(products[0], 'night', ['cinema', 3355, 3399], { kind: 'My biggest creation', text: 'AI agents that work as a pack and do real work for a business.', link: ['Open the studio', 'https://studio.mywolf.ai'] }),   // the pack has just answered
  { name: 'Get in touch', kind: 'Admit one', text: 'Open to research, collaborations and interesting problems.', link: ['Write to me', MAIL], look: 'ticket', at: ['cinema', 3404, 3458] },
  { name: award.name, kind: 'Award, 2026', text: award.text, link: ['More on LinkedIn', IN], look: 'seed', art: 'rosette', at: ['valley', 3546, 3617] },   // beside the stage
  { name: 'GATE 2024', kind: 'Qualified twice', text: 'Computer Science and IT, and Data Science and AI.', link: ['More on LinkedIn', IN], look: 'seed', at: ['valley', 3622, 3745] },
];
/** [world, from metre, to metre, words] */
export const lines = [
  ['valley', 24, 98, 'Every good story starts somewhere ordinary.'], ['valley', 268, 334, 'Keep pedalling. The road is about to change.'],
  ['ocean', 352, 400, 'An ocean planet, one hand deep.'], ['ocean', 590, 660, 'That is not a mountain range.'], ['ocean', 700, 780, 'Faster.'],
  ['valley', 836, 890, 'And back home, in blossom.'], ['valley', 1190, 1240, 'Somebody wants to race.'], ['valley', 1252, 1289, 'The road is changing again.'],
  ['desert', 1306, 1360, 'Somewhere red, far from the sun.'], ['desert', 1468, 1520, 'Noon. The ship leaves without you.'], ['desert', 1716, 1766, 'Hold on to the wheel.'],
  ['jungle', 1786, 1840, 'Warm rain. Something large is breathing.'], ['jungle', 2200, 2254, 'Drive. Do not look back.'],
  ['scrap', 2276, 2325, 'A yard full of machines nobody switched off.'], ['scrap', 2668, 2714, 'They remember you now.'],
  ['city', 2736, 2790, 'Rain on every window. The street starts to bend.'], ['city', 3140, 3194, 'Straight up. Keep driving.'],
  ['cinema', 3250, 3284, 'Some nights you hear them before you see them.'], ['cinema', 3331, 3348, 'One calls. The whole pack answers.'],
  ['valley', 3560, 3610, 'Home. The sunflowers are still here.'],
];
/** how to ride: [what, keyboard, touch]; an empty string leaves the line out for that kind of input */
export const controls = [
  ['Steer', 'Left and right, or A and D', 'Drag sideways anywhere on the picture'],
  ['Pedal', 'Up, or W', 'Touch the picture'],
  ['Sprint', 'Shift', 'Hold Sprint, or put a second finger down'],
  ['Brake', 'Down, or S. He waits until you pedal again', 'Hold Brake, or drag down. He waits until you touch the picture'],
  ['Turn round', 'R, or keep braking for a moment after he stands', 'Keep braking for a moment after he stands'],
  ['Do what the button says', 'Space', 'Tap the white button'],
  ['Ring the bell', 'Space, when there is nothing else to do', ''],
  ['Call the dragon', 'E, in the valley', 'Tap Call the dragon, in the valley'],
  ['Go to a place again', 'Open the map and choose it', 'Open the map and choose it'],
  ['Sound on or off', 'M', 'Tap Mute'],
];
/** Everyone whose work is in here: [work, author, address, licence]. CC BY models must stay named. */
export const credits = [
  ['Butron castle', '333DDD', 'https://sketchfab.com/3d-models/butron-castle-1ec4dc9a903c4bfeba9e1abcdbac2ae6', 'CC BY 4.0'],
  ['Chesterton Windmill, Warwickshire, UK', 'nneilsutherland', 'https://sketchfab.com/3d-models/chesterton-windmill-warwickshire-uk-bf7d3fc1d07c438a8f46dcccb7a791ea', 'CC BY 4.0'],
  ['Bicycle', 'EmberAssets', 'https://sketchfab.com/3d-models/bicycle-3abcbbf4466246c2895895a1f40f011b', 'CC BY 4.0'],
  ['Animated Astronaut Character in Space Suit Loop', 'LasquetiSpice', 'https://sketchfab.com/3d-models/animated-astronaut-character-in-space-suit-loop-8fe5c8d3365e4d87bb7bc253d53a64e1', 'CC BY 4.0'],
  ['Sci-fi Hover Bike 04', 'taktelon', 'https://sketchfab.com/3d-models/sci-fi-hover-bike-04-a326ca10a01b4cb29a357eb23e5f6e01', 'CC BY 4.0'],
  ['Dune Buggy', 'yellingorange', 'https://sketchfab.com/3d-models/dune-buggy-0c914465dcfa455b8cff170c6ed75d47', 'CC BY 4.0'],
  ['Military Off-Road Jeep 3D Mode', 'RapidAssets', 'https://sketchfab.com/3d-models/military-off-road-jeep-3d-mode-9b6f1b13f4ab4249aefebd2309195ea7', 'CC BY 4.0'],
  ['Male Pteranodon - Natural Locomotion Rig', 'Animal Animator', 'https://sketchfab.com/3d-models/male-pteranodon-natural-locomotion-rig-cfc9ae11a807447dbcaece3753ded59f', 'CC BY 4.0'],
  ['Gray Wolf (Northwestern Wolf) Rigged, Animated', 'Animal Animator', 'https://sketchfab.com/3d-models/gray-wolf-northwestern-wolf-rigged-animated-747ff8f2e4ca4a4c8df2ae315db97c7b', 'CC BY 4.0'],
  ['Cafe Racer', 'Milin Andrei', 'https://sketchfab.com/3d-models/cafe-racer-c02dec85ac0541b8ab6dd56098706b50', 'CC BY 4.0'],
  ['Humanoid robot AI realistic', '3dUVpro', 'https://sketchfab.com/3d-models/humanoid-robot-ai-realistic-5d51b69cab084de0baae67ba366ce03d', 'CC BY 4.0'],
  ['Scrapyard II.', '\u041e\u0440\u0440\u043d\u0434\u043f \u042f\u0422G (orphanrtg)', 'https://sketchfab.com/3d-models/scrapyard-ii-62a2fe42b6a748e38966c9169a1aefd3', 'CC BY 4.0'],
  ['Future Car', '3DHaupt', 'https://sketchfab.com/3d-models/future-car-hliAt7xc6YU2XjXh5G4lzmQwFmR', 'CC BY 4.0'],
  ['Old Arcade Cabinets', 'Hrvoje Wächter', 'https://sketchfab.com/3d-models/old-arcade-cabinets-fc863ca4e3f94b4c8729f091e36238cf', 'CC BY 4.0'],
  ['Eumig Film Projector, and the film reels made from it', 'AleixoAlonso', 'https://sketchfab.com/3d-models/eumig-film-projector-151d8ee40b244a9b9666822ddeb08557', 'CC BY 4.0'],
  ['The Milky Way panorama', 'ESO/S. Brunier', 'https://www.eso.org/public/images/eso0932a/', 'CC BY 4.0'],
  ['Moon', 'NASA\'s Scientific Visualization Studio', 'https://svs.gsfc.nasa.gov/4720', 'public domain'],
  ['Satellite pictures: Sentinel-2 cloudless', 'EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017)', 'https://cloudless.eox.at', 'CC BY 4.0'],
  ['Mountain heights: Mapzen terrain tiles', 'produced using Copernicus data funded by the European Union (EU-DEM), offene Daten Österreichs, SRTM and GMTED2010 courtesy of the U.S. Geological Survey, ETOPO1 NOAA', 'https://registry.opendata.aws/terrain-tiles/', 'open data'],
  ['Hiker, wyvern, horse, stag, swan and dinosaurs', 'Grab3D', 'https://grab3d.com/', 'CC0'], ['Spacecraft, manta ray, wrecks, robots, city, jungle plants, camp and stage', 'Tevy', 'https://tevy.dev/models', 'CC0'],
  ['Rocks, plants, ground, stone, wood, leaf and skies', 'Poly Haven', 'https://polyhaven.com/', 'CC0'], ['Archivo typeface', 'The Archivo Project Authors, Omnibus-Type', 'https://fonts.google.com/specimen/Archivo', 'OFL 1.1'], ['three.js', 'the three.js authors', 'https://threejs.org/', 'MIT'],
  ['meshoptimizer', 'Arseny Kapoulkine', 'https://github.com/zeux/meshoptimizer', 'MIT'], ['Draco', 'Google', 'https://github.com/google/draco', 'Apache 2.0'], ['Basis Universal', 'Binomial LLC', 'https://github.com/BinomialLLC/basis_universal', 'Apache 2.0'],
];
