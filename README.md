# Yash Gadbail

**Research engineer and tech educator from Pune, India.** I build automation and AI systems at Equations Work, mentor students at TinkerStream Innovations, and advise companies that build with AI.

[yashgb.com](https://yashgb.com) | [LinkedIn](https://www.linkedin.com/in/yashgb/) | [GitHub](https://github.com/yashgadbail) | [Email](mailto:yashgadbail9@gmail.com)

This repository is my portfolio: a bicycle ride through seven film worlds that runs in the browser. Open to research, collaborations and interesting problems.

## Products

- **[OpenWolfpack](https://studio.mywolf.ai)**: my biggest creation. AI agents that work together as a pack and do real work for a business.
- **[Cerebro](https://cerebro.intsen.ai)**: a second brain for an organisation. It gathers company knowledge and answers questions with cited evidence. In development.

## Projects

| Project | What it does | Built with |
| --- | --- | --- |
| [Gemini Smart OCR](https://github.com/yashgadbail/gemini-smart-ocr) | Turns PDFs into structured data, without templates | Python, Gemini |
| [Swarm-Ollama](https://github.com/yashgadbail/swarm-ollama) | Several AI agents working together, fully local | Python, Ollama |
| [Numerical Computing](https://github.com/yashgadbail/552-Numerical-Computing) | High-performance numerical methods from my M.Sc. | C++ |
| [Open Aadmi](https://github.com/yashgadbail/open-aadmi) | Open administration tools on the web | JavaScript |
| Object Tracking for the Visually Impaired | Tracks objects with a camera and describes the surroundings | Python, OpenCV |
| Agro 3D Farm Visualiser | Plan a farm in 3D before planting a seed | Three.js, WebGL |

## Experience

- **Equations Work**, Pune, since March 2023. Automation, Microsoft Azure, Azure OpenAI and software project management. I began as a trainee software engineer with vector databases, language models and retrieval pipelines.
- **TinkerStream Innovations**, remote, since August 2025. Internship support: more than 200 students guided in software engineering and AI.
- **Consulting** for companies that build with AI.

## Education and awards

- **M.Sc. Scientific Computing**, Savitribai Phule Pune University, 2024 to 2026
- **B.Sc. Computer Science**, Savitribai Phule Pune University, 2021 to 2024, CGPA 9.9
- **GATE 2024**, qualified in two subjects: Computer Science and IT, and Data Science and AI
- **Employee of the Year 2026**, Equations Work
- **Science exhibition prize 2023**, for four projects

## Skills

Python, C++, JavaScript, Microsoft Azure, Azure OpenAI, language models, AI agents, vector databases, computer vision, high-performance computing, Three.js, WebGL, GLSL, React, Next.js, Node.js, Blender, Figma

## Community

- **[Tap To Smile](https://www.taptosmile.org/)**, Pune Lead, since April 2022. Education is a fundamental right, and we help children get a fair shot at it.
- **Swag Of India**, volunteer for the environment, since August 2023

---

## The ride

A simulation runs on a star, and the star is burning out. You cycle through a sunflower valley, an ocean planet, Mars, a dinosaur jungle, a scrapyard of robots and a rainy city, and collect one relic in each. An open-air cinema at the end of the road decides how the story ends. My projects stand along the way.

- Real time in the browser with [Three.js](https://threejs.org), on computers and phones
- Free riding, small games, film scenes, a map, and a narrator in English and Hindi
- Music and sounds are made in the browser
- No account, and progress is saved on the device

### Run it

```bash
cd valley
npm install
npm run dev      # http://localhost:5190
npm run build    # writes valley/dist
```

### Where things are

| Path | What it holds |
| --- | --- |
| `valley/src/content.js` | Every fact, project, card and credit. Edit this to change the texts |
| `valley/src/tale.json` | The narrator's lines in English and Hindi |
| `valley/src/worlds/` | The worlds |
| `valley/src/stunts/` | The film scenes |
| `valley/blender/`, `valley/tools/` | Scripts that prepare models, pictures and the voice |
| `src/`, `index.html` | My earlier portfolio, an island to walk around |

### Visits

yashgb.com counts how many people ride and how far, as totals per day, without cookies or personal data. `valley/public/riders/totals.php` adds them up, [yashgb.com/riders](https://yashgb.com/riders/) shows them. Copies on other addresses do not count.

### Publishing

A push to `main` updates the [test page](https://yashgadbail.github.io/portfolio/). yashgb.com only changes when the Deploy workflow is started by hand with "live" ticked.

## Licence

My code is under the [MIT licence](LICENSE). Models, pictures, fonts and the voice belong to their authors and keep their own licences. They are all named under **Credits** on the site and in `valley/src/content.js`.
