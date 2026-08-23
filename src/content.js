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

/** Section copy */
export const sections = {
  about: { eyebrow: '01 — About', heading: 'A research guy who does coding' },
  thoughts: { eyebrow: '02 — Thoughts', heading: 'How I think' },
  achievements: { eyebrow: '03 — Achievements', heading: 'Milestones' },
  projects: { eyebrow: '04 — Work', heading: 'Selected projects' },
  skills: { eyebrow: '05 — Skills', heading: 'Skills & experience' },
  education: { eyebrow: '06 — Education', heading: 'Degrees & certifications' },
  notes: { eyebrow: '07 — Notes', heading: 'Community & small things' },
  contact: { eyebrow: '08 — Contact', heading: "Let's build something magical" },
};
