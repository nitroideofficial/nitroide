<div align="center">

<img src="https://nitroide.com/logo/logo_black.png" width="180"/>

# ⚡ NitroIDE

### Code in your browser. No account needed.

<p>
  <a href="https://nitroide.com/">
    <img src="https://img.shields.io/badge/Live-Demo-00e5ff?style=for-the-badge&logo=vercel&logoColor=black"/>
  </a>
  <a href="https://nitroide.com/docs.html">
    <img src="https://img.shields.io/badge/Documentation-bb9af7?style=for-the-badge"/>
  </a>
  <a href="https://github.com/nitroideofficial/nitroide">
    <img src="https://img.shields.io/github/stars/nitroideofficial/nitroide?style=for-the-badge&logo=github"/>
  </a>
  <img src="https://img.shields.io/badge/Status-Active-success?style=for-the-badge"/>
  <img src="https://img.shields.io/badge/Made%20with-JavaScript-yellow?style=for-the-badge"/>
  <a href="https://nologin.tools/badge/nitroide-com" title="Verified by NoLoginTools.org">
    <img src="assets/badges/nologin-verified.svg" alt="NoLogin Verified"/>
  </a>
</p>

<img src="assets/demo.gif" width="960" alt="NitroIDE demo — type HTML, CSS and JS, watch the live preview update instantly. No signup."/>

</div>

---

## 🚀 What is NitroIDE?

NitroIDE is a **free, open-source browser IDE** for HTML, CSS and JavaScript with the Monaco editor, a live preview and a console. No account is needed, projects are stored in your browser, and it works offline after the first visit.

It does not run npm projects, TypeScript, back ends or other languages.

---

## ✨ Features

* 🔥 Live preview, run in a sandboxed frame in your browser
* 💻 Monaco Editor (VS Code engine)
* 📦 Playgrounds, and website projects with folders, pages, images and ES modules
* 🧠 Built-in CLI console
* 📱 Device preview (responsive testing)
* 🔒 Projects stored in your browser; code leaves only when you share, deploy or use AI
* 💾 Export as a website ZIP, a single HTML file or an editable backup
* 🤖 Built-in AI pair programmer — bring your own key (Groq, Gemini, OpenRouter, OpenAI, SambaNova); surgical find/replace edits with diff preview and one-click restore

---

## 🆕 What's New — v32.0 "The Foundation Update"

* **Website projects** — Folders, several linked pages, images, fonts and ES modules between your own files. ZIPs and folders are imported and exported with every path unchanged. npm packages are not installed.
* **Projects** — Kept in IndexedDB instead of localStorage, so there is far more room. Search, pin, rename, duplicate, a 30-day Trash, and switching without a page reload. Existing projects are carried over automatically.
* **Preview** — Appears before the editor has finished loading. Exact screen sizes, zoom, full screen, a side-by-side phone view, a Problems list, and links between pages.
* **NitroLens** — Click something in the preview to see its HTML line and the CSS rules behind it.
* **Loops that never end** in plain JavaScript (not JSX) are stopped after four seconds, with the line named, instead of freezing the tab.
* **localStorage works in the preview**, kept separately for each project. The Todo and Countdown templates can save again.
* **Share links** carry the project after a # sign, which is not sent to our web host. Old links and embeds still open.
* **AI chat** shows who receives which files before you send, removes text that looks like a secret key, and does not apply an answer to code that has changed since.
* **Paste HTML**, a start screen for new projects, file tabs with separate undo histories, Lightweight mode, and full code or full preview on phones with a symbol bar.
* **Homepage, “Code takes shape”** — A lightning bolt of crystal and polished metal, made of 29 plain HTML elements. Watch it being built from HTML, CSS and JavaScript, turn it, change its material, and open it with NitroLens to see the line behind each facet. Then take the same three files into the editor.
* **You are asked first** — Google Analytics, error reports and the ad script load only after you say yes. Error reports no longer contain the text of an error.

## 🆕 What's New — v31.2 "The Refinement Update" (December 2026)

* **Code font** — The editor now shows code in JetBrains Mono, where every character has the same width. A site-wide style had replaced it with the font used for normal text.
* **First line of code** — File names sit in their own strip above each editor. They used to cover the end of the first line.
* **Homepage cards** — Text no longer disappears when you point at a card. The example shows below it, and sections no longer wait for scrolling before they appear.
* **Preview background** — A page without its own background now previews on white, as it does after export. In dark theme it used to show black text on black.
* **One design** — The editor, website, articles, docs and dialogs now share the same colours, type, spacing and controls in light and dark themes. Cyan marks what is active or linked.
* **Calmer pages** — Glow, tilt, moving buttons and looping animations are gone.
* **AI chat** — A suggested edit has a dashed outline until you apply it. Click the model name to change your key or model.
* **Accessibility** — Better contrast in light theme, clearer keyboard focus, larger touch controls on phones, and wide code blocks can be scrolled with the keyboard.
* **Signal Motion** — A short signal now shows what just happened. In the editor, a line appears under the file that updated the preview. On the homepage, the code example runs through to its live preview.
* **Navigation bar** — The bar stays in place when you scroll. It used to shrink toward the left.
* **Steadier pages** — Text no longer jumps on phones while fonts and icons load, and a new release can no longer show new pages with old styles.
* **Quiet by default** — Every animation ends by itself, none runs over your code or preview, and all of them follow your reduced motion setting.

---

## v31.1 "The Accuracy Update" (December 2026)

* **Exports work offline** — The first time you open the editor, it now also stores the ZIP library. Before, ZIP export and backups failed without a connection unless you had used them once online.
* **Articles that promised too much** — Eleven older articles described features NitroIDE does not have, including Vim mode, live collaboration, encrypted storage, monorepo support and Redux DevTools. They have been rewritten, along with the React and Tailwind guides, and each one says what was wrong.
* **Examples that did not work in the preview** — The hardware and web worker guides now say which examples cannot run in the sandboxed preview, and one broken worker example is corrected.
* **Clearer limits** — Pages now state how storage, offline use, embeds, share links, AI keys, React and Tailwind really work. Embeds show the preview only, projects are stored unencrypted in your browser, and CSS and HTML edits have their own measured update times.
* **Blog feed** — An article from December 24 was hidden from the RSS feed. Every article now appears once.
* **Tutorial** — How to run HTML code generated by ChatGPT or Claude, with a tested example and the fix for the most common error.
* **Guides with real measurements** — OPFS vs IndexedDB now has benchmark results. The React and Tailwind guides have tested examples for React 18 and 19 and Tailwind 3 and 4.
* **Comparison pages** — Competitor details were rechecked and dated. The HTML editor page has a CSS example you can open in the editor.

---

## v31.0 "The Trust Update" (December 2026)

* **Share links are safer** — File names inside a shared project are now escaped everywhere they appear. A crafted name could previously run code in the editor page.
* **No more lost code** — Reloading with an added file open no longer overwrites it. Edits save with Auto-Run off and when you close the tab quickly. Tabs follow each other's changes, and if two tabs edit the same project both versions are kept. A full browser never deletes a project, and "Saved" appears only when the save worked.
* **Exports and deploys that run** — ZIP, single-file, GitHub Pages and Netlify builds now include your styles, scripts and libraries. React and Tailwind projects work outside NitroIDE, and importing an export gives back your files.
* **Project backups** — Back Up Project downloads every file separately and restores it exactly, as a new project. Back Up All does the same for all your projects. The website ZIP is still there for publishing.
* **Emmet works** — Type an abbreviation in the HTML or CSS pane and press Tab. Earlier versions said this worked when it did not. Thank you to the user who reported it.
* **Share and Export in the top bar** — Both are one click away. The Share dialog tells you when a project is too big for a link and offers a ZIP.
* **Offline after the first visit** — The editor is stored the first time you open it. It used to need a second visit.
* **AI assistant** — A clear start when no key is saved, model changes without pasting the key again, edits in files you added yourself, and Restore that always restores the right file. Files you exclude are really left out of the message.
* **Console** — Errors, Maps and Sets print properly, console.info and console.table are shown, errors name the file and line, and thousands of log lines no longer freeze the editor.
* **Import** — Asks before replacing files and saves a restore point first. If it cannot, it offers a backup and stops unless you continue. Gists bring in their CSS and JavaScript as well as HTML.
* **Straighter claims** — Invented counters and "zero latency" wording are gone from the main pages. Comparison pages now say when another tool is the better choice, and the privacy page covers the new usage events and what a share link sends to our host.

Full details: https://nitroide.com/changelog.html

---

## v30.5 "The Reach & Reliability Update" (October 2026)

* 📁 **Listed on 9 directories** — DevHunt, AlternativeTo, SaaSHub, SourceForge, directree, IndieTools, Fazier, NoLogin and TinyShelf, with a redesigned homepage badge row
* 📣 **Daily publishing** — new articles and updates every day across X, LinkedIn, Peerlist, Hashnode and Coder Legion, mirrored on the Ecosystem Pulse page; blog library now 42 articles
* ⭐ **Trust and support** — Trustpilot profile with public reviews, Ko-fi donations live, GitHub Sponsors approved
* 🌓 **Light-mode readability** — whole-site light values for brand and code colors, fixed contact inputs, palette, footer, modal and stop-button contrast, dark variants for all article accent colors
* 🧹 **Deep audit pass** — 68 files: sitemap trimmed to 91 URLs, RSS fixed, icon fonts 403KB → 19KB, service worker and forms hardened

Full details: https://nitroide.com/changelog.html

---

## 🆕 What's New — v30 "The AI Update" (October 2026)

* 🤖 **AI pair programmer, rebuilt** — conversational chat sidebar: smart file picker (CSS fixes go to CSS, structure to HTML, logic to JS), surgical find/replace edits with diff previews
* 🔑 **Bring your own key** — Groq, Gemini, OpenRouter, OpenAI with auto-detection; keys stay in your browser, never touch our servers. SambaNova works via a Cloudflare Worker proxy (SambaNova blocks browsers directly) — your key passes through the proxy but is never stored or logged
* 🔄 **Auto provider fallback** — rate-limited? The AI silently switches to your next saved key
* 🛡️ **Trust controls** — auto-apply off by default, checkpoint + one-click Restore before every apply, ambiguous edits refused instead of guessed
* 🧪 **Hardened engine** — 70+ adversarial tests: ambiguous matches blocked, malicious output validated, XSS escaped

Full details: https://nitroide.com/changelog.html

---

## 🖥️ Live Demo

👉 https://nitroide.com/

---

## 🧠 How It Works

NitroIDE uses:

* `iframe + srcdoc` for live execution
* Monaco for editing
* local browser memory instead of servers

Result:
👉 ⚡ no server round-trip to run your code
👉 🔒 projects stay in your browser until you share or deploy them

---

## 🛠️ CLI Commands

```bash id="cmds01"
> install tailwind
> install react
> export zip
> export html
> format
> clear
```

---

## 💻 Run Locally

```bash id="local01"
git clone https://github.com/nitroideofficial/nitroide.git
cd nitroide
```

```bash id="local02"
# Python
python -m http.server 8000

# Node
npx serve .
```

👉 Open: http://localhost:8000

---

## 🏗️ Tech Stack

* HTML5
* CSS3
* JavaScript (ES6+)
* Monaco Editor
* JSZip
* Phosphor Icons

---

## 🤝 Contributing

Want to improve NitroIDE?

* Fork the repo
* Make changes
* Open a PR

---

## 🌐 Connect

* 🌍 Website: https://nitroide.com/
* 🐦 X: https://x.com/trynitroide
* 📸 Instagram: https://instagram.com/nitroideofficial

---

## 📜 License

MIT License © 2026 NitroIDE

---

<div align="center">

⭐ If you like NitroIDE, give it a star

</div>
