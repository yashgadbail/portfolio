/**
 * ─────────────────────────────────────────────────────────────
 *  CONTENT — edit THIS file to make the site yours.
 *  Everything the page shows (name, thoughts, achievements,
 *  projects, links) is pulled from here.
 *  Built from your LinkedIn / GitHub / yashgb.com — tweak freely.
 * ─────────────────────────────────────────────────────────────
 */

export const profile = {
  name: 'Yash Gadbail',
  firstName: 'Yash',
  pronouns: 'He/Him',
  tagline: 'I do computer magic with AI.',
  intro:
    'Research engineer and tech educator from Pune, India. I build automation and AI systems at ' +
    'Equations Work, mentor the next generation of engineers at TinkerStream Innovations, and spend ' +
    'my spare cycles on AR/VR, WebGL and whatever rabbit hole research pulls me into.',
  location: 'Pune, Maharashtra, India',
  email: 'yashgadbail9@gmail.com',
  availability: 'Open to research, collaborations & interesting problems',
  roles: [
    'Automation Engineer',
    'AI Enthusiast',
    'AR / VR Explorer',
    'Researcher',
    'Tech Educator',
    'Creative Developer',
  ],
  socials: [
    { label: 'GitHub', url: 'https://github.com/yashgadbail' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/yashgb/' },
    { label: 'yashgb.com', url: 'https://yashgb.com' },
    { label: 'Email', url: 'mailto:yashgadbail9@gmail.com' },
  ],
  resumeUrl: '', // e.g. '/resume.pdf' (drop the file in /public)
};

/** "Thoughts" — your philosophy, the way you think. */
export const thoughts = [
  {
    title: 'Research is a verb',
    body:
      '"A research guy who does coding." Curiosity is only useful when it turns into an experiment. ' +
      'I read, I prototype, I measure — then I decide what I believe.',
  },
  {
    title: 'AI should feel like magic, work like engineering',
    body:
      'The wow moment matters, but behind it should be clean pipelines, evaluations and guardrails. ' +
      'Magic that breaks in production is just a demo.',
  },
  {
    title: 'Teach what you learn',
    body:
      'Guiding 200+ students taught me more than any course. Explaining a thing is the fastest way ' +
      'to find out whether you actually understand it.',
  },
  {
    title: 'Automate the boring, design the rest',
    body:
      'If a task repeats, it deserves a script. The time you win back belongs to the problems that ' +
      'need taste, judgement and a human in the loop.',
  },
  {
    title: 'Give back',
    body:
      'Education is a fundamental right. Leading Tap To Smile and volunteering with Swag Of India ' +
      'keeps the work grounded in people, not just pixels.',
  },
];

/** Achievements — milestones, awards, numbers you are proud of. */
export const achievements = [
  {
    year: '2026',
    title: 'Employee of the Year — Equations Work',
    detail: 'Recognised for impact across automation, Azure OpenAI and project delivery.',
    stat: '🏆',
  },
  {
    year: '2024',
    title: 'GATE Qualified — CS & IT and AI & DS',
    detail: 'Cleared the national Graduate Aptitude Test in two disciplines in the same year.',
    stat: '2×',
  },
  {
    year: '2024',
    title: 'B.Sc. Computer Science — 9.9 CGPA',
    detail: 'Savitribai Phule Pune University. Head of Graphic Design at the Science Association.',
    stat: '9.9',
  },
  {
    year: '2025',
    title: 'Guided 200+ students',
    detail: 'Mentoring in software engineering & AI at TinkerStream Innovations.',
    stat: '200+',
  },
  {
    year: '2023',
    title: 'Science Exhibition Prize',
    detail:
      'Four projects: a virtual switch for electronics, object tracking for the visually impaired, ' +
      'a GPT book recommender and a 3D farm-visualisation app.',
    stat: '4',
  },
  {
    year: '2022',
    title: 'Certified — ISRO Bhuvan & AI For All',
    detail: 'National Remote Sensing Centre (ISRO) and CBSE × Intel AI appreciation badge.',
    stat: '2',
  },
];

/** Experience timeline */
export const experience = [
  {
    period: 'Jul 2024 — Present',
    role: 'Ingenium Discens Eximius',
    company: 'Equations Work',
    where: 'Pune · Part-time',
    detail: 'Software project management, Microsoft Azure, Azure OpenAI and automation.',
  },
  {
    period: 'Aug 2025 — Present',
    role: 'Internship Support',
    company: 'TinkerStream Innovations',
    where: 'Nagpur · Remote',
    detail: 'Guided 200+ students in software engineering and AI.',
  },
  {
    period: 'Mar 2023 — Jul 2024',
    role: 'Trainee Software Engineer',
    company: 'Equations Work',
    where: 'Pune · On-site',
    detail: 'Vector databases, large language models, retrieval pipelines.',
  },
  {
    period: '2024 — 2026',
    role: 'M.Sc. Scientific Computing',
    company: 'Savitribai Phule Pune University',
    where: 'Pune',
    detail: 'Research, generative AI, high-performance computing.',
  },
];

/** Education & certifications */
export const education = [
  { period: '2024 — 2026', title: 'M.Sc. Scientific Computing', where: 'Savitribai Phule Pune University', detail: 'Research, generative AI, high-performance computing.' },
  { period: '2021 — 2024', title: 'B.Sc. Computer Science — 9.9 CGPA', where: 'Savitribai Phule Pune University', detail: 'Head of Graphic Design at the Science Association; designed its official logo. Prize-winning science exhibition (4 projects).' },
];
export const certifications = [
  { year: '2022', title: 'Bhuvan Overview', by: 'National Remote Sensing Centre, ISRO' },
  { year: '2022', title: 'AI Appreciate Badge — AI For All', by: 'CBSE × Intel' },
  { year: '2024', title: 'GATE Qualified — CS & IT and AI & DS', by: 'IIT / GATE' },
];

/** Fridge notes — community, volunteering, little human things */
export const notes = [
  { title: 'Tap To Smile — Lead', body: 'Since Apr 2022. Education is a fundamental right; we help kids get a fair shot at it (Pune Leads).' },
  { title: 'Swag Of India — Volunteer', body: 'Since Aug 2023. Environment work, from launch events to school drives (Podar International School).' },
  { title: 'Science Association', body: 'Head of Graphic Design during B.Sc. — made the official logo and a lot of posters.' },
  { title: 'Fuel', body: 'Chai. Lots of chai. And whatever rabbit hole research pulls me into at 2 am.' },
];

/** Projects — your best work. */
export const projects = [
  {
    name: 'Gemini Smart OCR',
    description:
      'Extract structured data from PDFs straight into JSON using Google Gemini — no templates, no regex hell.',
    tech: ['Python', 'Gemini', 'LLM'],
    url: 'https://github.com/yashgadbail/gemini-smart-ocr',
    repo: 'https://github.com/yashgadbail/gemini-smart-ocr',
    accent: '#7c5cff',
  },
  {
    name: 'Swarm-Ollama',
    description:
      'OpenAI Swarm-style multi-agent orchestration running fully local on Ollama. Lightweight, ergonomic, educational.',
    tech: ['Python', 'Agents', 'Ollama'],
    url: 'https://github.com/yashgadbail/swarm-ollama',
    repo: 'https://github.com/yashgadbail/swarm-ollama',
    accent: '#00e5ff',
  },
  {
    name: 'Object Tracking for the Visually Impaired',
    description:
      'Computer-vision assistant that tracks objects and narrates surroundings — a prize-winning exhibition build.',
    tech: ['Python', 'OpenCV', 'CV'],
    url: '',
    repo: 'https://github.com/yashgadbail',
    accent: '#ff5c8a',
  },
  {
    name: 'Numerical Computing',
    description:
      'High-performance numerical methods in C++ — part of the M.Sc. Scientific Computing track.',
    tech: ['C++', 'HPC', 'Numerics'],
    url: 'https://github.com/yashgadbail/552-Numerical-Computing',
    repo: 'https://github.com/yashgadbail/552-Numerical-Computing',
    accent: '#ffb84d',
  },
  {
    name: 'Open Aadmi',
    description: 'Open administration tooling on the web — transparency as a default.',
    tech: ['JavaScript', 'Web'],
    url: 'https://github.com/yashgadbail/open-aadmi',
    repo: 'https://github.com/yashgadbail/open-aadmi',
    accent: '#4dff9d',
  },
  {
    name: 'Agro 3D Farm Visualiser',
    description: 'Plan a farm in 3D before planting a seed — WebGL meets agriculture.',
    tech: ['Three.js', 'WebGL', '3D'],
    url: '',
    repo: 'https://github.com/yashgadbail',
    accent: '#a78bfa',
  },
];

/** Skills — shown as a marquee strip. */
export const skills = [
  'Python', 'Microsoft Azure', 'Azure OpenAI', 'LLMs', 'Vector Databases', 'Agentic AI',
  'Automation', 'AR / VR', 'Three.js', 'WebGL', 'GLSL', 'React', 'Next.js', 'Node.js',
  'C++', 'HPC', 'Networking', 'Computer Vision', 'Figma', 'Blender', 'GSAP',
];

/**
 * ── Memories — small first-person notes woven into the world.
 *    They appear as handwritten notes when you touch the golden sparks.
 *    TODO: drafted from what is publicly known — rewrite in your own words.
 */
export const memories = [
  {
    key: 'firstMachine', place: 'at the front door',
    text: 'I still remember the first time a computer did what I told it to. Not what I hoped — what I SAID. It felt like a conversation starting. I never let it end.', // TODO
  },
  {
    key: 'grind', place: 'by the bed',
    text: 'Chai at 2 am. Formulas on the mirror. Everyone said pick one — CS or AI. I picked both, because curiosity does not queue politely.', // TODO
  },
  {
    key: 'trophy', place: 'at the trophy stump',
    text: 'When they called my name I looked around for another Yash. A trophy is the visible tip of a thousand invisible evenings. I keep it outside to remember the evenings, not the metal.', // TODO
  },
  {
    key: 'teaching', place: 'by the picnic table',
    text: 'A student’s pipeline finally worked today. The look on her face was better than any demo I ever shipped. Teaching is just debugging hope.', // TODO
  },
  {
    key: 'whysci', place: 'at the cinema',
    text: 'People ask why I rewatch the same films. Because Interstellar is love with equations in it. Because a little robot chose to care. Sci-fi is not my escape — it is my job description.', // TODO
  },
  {
    key: 'island', place: 'at the rocket pad',
    text: 'I built this island the way I think: a warm little world with rockets in the garden. If you found this note, you are the curious kind. Stay that way. Say hi before you go.', // TODO
  },
];

/**
 * ── Wish list — kept at the wishing well.
 *    done: what life already gave me · someday: what I am still wishing for.
 *    TODO: make these truly yours.
 */
export const wishes = {
  done: [
    { text: 'Qualify GATE — twice, in the same year', year: '2024' },
    { text: 'Graduate with a 9.9 CGPA', year: '2024' },
    { text: 'Guide 200+ students into tech', year: '2025' },
    { text: 'Become Employee of the Year', year: '2026' },
    { text: 'Build a robot buddy (hello, BUD-E)', year: '2026' },
    { text: 'Win a science exhibition with four projects at once', year: '2023' },
  ],
  someday: [
    'Publish a research paper someone cites at 2 am',            // TODO
    'Build something a million people quietly rely on',          // TODO
    'Watch a rocket launch with my own eyes',                    // TODO
    'Make a short film — sci-fi, obviously',                     // TODO
    'See the aurora, and think of wormholes',                    // TODO
    'Teach in 10 cities. Then 10 countries.',                    // TODO
    'Build an AI lab of my own — with a chai machine',           // TODO
    'Thank everyone properly. This list is a start.',            // TODO
  ],
};

/**
 * ── Favourite films — shown at the open-air cinema.
 *    TODO: reorder / replace with your true list; the line is why it matters to YOU.
 */
export const films = [
  { title: 'Interstellar', year: 2014, line: 'Love, gravity and a robot with a humour setting. The reason half my code has TARS in the comments.' },
  { title: 'Back to the Future', year: 1985, line: 'The hover car in my garden runs on this film. 88 mph is a lifestyle.' },
  { title: 'The Martian', year: 2015, line: 'The most honest engineering movie ever made: try, fail, document, try again.' },
  { title: '2001: A Space Odyssey', year: 1968, line: 'The monolith outside is my reminder that good design needs no manual.' },
  { title: 'WALL·E', year: 2008, line: 'A robot that chose to care. BUD-E’s entire personality brief.' },
  { title: 'Inception', year: 2010, line: 'The top on my picnic table has not fallen yet. I check every morning.' },
  { title: 'Her', year: 2013, line: 'The gentlest warning about the things I build. I think about it a lot.' },
  { title: 'Jurassic Park', year: 1993, line: '“Could vs should” — the whole ethics course in one T-rex.' },
];

/** Section copy */
export const sections = {
  about: { eyebrow: 'SCENE 01 · ABOUT', slug: 'INT. YASH’S HOUSE — GOLDEN HOUR', heading: 'A research guy who does coding' },
  thoughts: { eyebrow: 'SCENE 02 · VOICE-OVER', slug: 'EXT. CAMPFIRE — NIGHT', heading: 'How I think' },
  achievements: { eyebrow: 'SCENE 03 · TROPHIES', slug: 'EXT. TROPHY STUMP — DAY', heading: 'Milestones' },
  projects: { eyebrow: 'SCENE 04 · THE WORK', slug: 'INT. HOME OFFICE — MONITOR GLOW', heading: 'Selected projects' },
  skills: { eyebrow: 'SCENE 05 · TRAINING MONTAGE', slug: 'INT. WHITEBOARD — CONTINUOUS', heading: 'Skills & experience' },
  education: { eyebrow: 'SCENE 06 · ORIGIN STORY', slug: 'INT. BOOKSHELF — FLASHBACK', heading: 'Degrees & certifications' },
  notes: { eyebrow: 'SCENE 07 · POST-CREDITS', slug: 'INT. FRIDGE DOOR — WARM LIGHT', heading: 'Community & small things' },
  contact: { eyebrow: 'FINAL SCENE · CONTACT', slug: 'EXT. MAILBOX — SUNSET', heading: 'Let’s build something magical' },
  wishes: { eyebrow: 'WISH LIST', slug: 'EXT. WISHING WELL — STARLIGHT', heading: 'Done & someday' },
  films: { eyebrow: 'NOW SHOWING', slug: 'EXT. OPEN-AIR CINEMA — DUSK', heading: 'Films that built me' },
};
