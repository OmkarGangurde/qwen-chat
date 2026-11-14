# Qwen Chat Studio ⚡

A high-performance, production-grade conversational AI interface designed to rival ChatGPT and Google Gemini. Engineered specifically for running open-weight models (such as **Qwen 3.8 27B**, **Qwen 2.5 32B**, or **DeepSeek**) hosted remotely on **Kaggle GPU Notebooks** or local **Ollama / vLLM** instances via secure tunnels.

Designed following **Apple iOS / macOS Human Interface Guidelines (HIG)** with a minimalist OLED black aesthetic, persistent dual-layer storage, multi-user Google authentication, serverless PostgreSQL synchronization, real-time web grounding, and executive document export.

---

## 🌟 Key Features

### 1. 🍎 Apple HIG Minimalist Interface
- **Distraction-Free UX**: Deep OLED black interface (`#000000`), compact typography (12px–13.5px), and glassmorphic translucent navigation.
- **Unified Navigation**: Replaced cluttered menus with a single **Profile Avatar** that opens the centralized Settings & Account Center.
- **Live Markdown & Syntax Highlighting**: Word-by-word streaming with GFM tables, callout blocks, and syntax-highlighted code blocks with 1-click copy.
- **Thinking Indicators**: Provides active GPU prefill feedback (*"Thinking & evaluating context on Kaggle GPU..."*) rather than static loading states.

### 2. 👥 Multi-User Architecture & Centralized Account Management
- **Auth.js / NextAuth v5**: Built-in support for **Google OAuth 2.0** and one-click **Developer / Local Account Mode**.
- **Per-User Isolation**: Every user’s chats, custom system prompts, Ngrok tunnel URLs, and private search API keys are strictly separated.
- **Centralized Settings Center**: Manage Google login, database connection health, latency pings, tunnel endpoints, and search API quotas from a single modal.

### 3. ☁️ Dual-Layer Persistence (IndexedDB + Neon Serverless PostgreSQL)
- **Zero-Latency (0ms) First Render**: Conversations and settings load instantly from browser **IndexedDB**, eliminating network delay and providing offline resilience.
- **Cloud Synchronization**: In the background, messages and settings automatically reconcile with **Neon Serverless PostgreSQL** via `@neondatabase/serverless` HTTP driver.
- **Cross-Device Continuity**: Sign in on any device to access your conversation history seamlessly.

### 4. 🌐 Gemini-Style Real-Time Web Grounding
- **Smart Intent Detection**: Greetings (`hi`, `hello`, `how are you`) and generic coding questions skip search with **0ms delay**.
- **Multi-Tier Search Cascade**:
  - **Serper.dev**: Sub-300ms real Google search results for current events and fast facts.
  - **Tavily AI**: Deep technical scraping for fresh code documentation and complex implementation plans.
  - **DuckDuckGo**: 100% free, unlimited automatic failover.
- **Live Quota Monitor**: Verify API key health, latency, and remaining search credits directly within the settings panel.

### 5. 📄 Executive Word Document Export (`.docx`)
- **Full Conversation Export**: Converts entire dialogues into structured Microsoft Word (`.docx`) documents with an executive cover block, section numbers, callouts, and monospace code blocks.
- **Artifact Generation**: Automatically surfaces download cards when technical implementation plans or architectures are generated.

### 6. 🧠 Gemini-Style Smart Conversation Auto-Renaming
- Replaces raw text clipping with dynamic topic extraction.
- Conversations dynamically update to clean, 3-to-5 word titles (e.g., *"Next.js 15 Neon Deployment"* or *"TypeScript Debounce Function"*).

### 7. 🛡️ Resilient Context Preservation
- **Kaggle timeout or reset? No problem!** When your Kaggle notebook restarts with a new tunnel URL, paste the new URL into Settings. All previous messages, timestamps, and context are preserved and seamlessly forwarded to the new model instance.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Framework** | [Next.js 15](https://nextjs.org/) (App Router), [React 19](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/) |
| **Styling** | [Tailwind CSS 3](https://tailwindcss.com/), [clsx](https://github.com/lukeed/clsx), [tailwind-merge](https://github.com/dcastil/tailwind-merge) |
| **Authentication** | [NextAuth v5 / Auth.js](https://authjs.dev/) (Google OAuth 2.0 & Credentials) |
| **Database** | [Neon Serverless PostgreSQL](https://neon.tech/) (`@neondatabase/serverless`), Browser [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) |
| **Icons & Animation** | [Lucide React](https://lucide.dev/), [Framer Motion](https://www.framer.com/motion/) |
| **Markdown & Code** | [React-Markdown](https://github.com/remarkjs/react-markdown), [Remark GFM](https://github.com/remarkjs/remark-gfm), [Highlight.js](https://highlightjs.org/) |
| **Document Generation**| [docx](https://docx.js.org/) (Executive Microsoft Word export) |
| **Hosting Target** | [Vercel](https://vercel.com/) (Serverless Functions with edge streaming) |

---

## 📓 Running Qwen 3.8 27B on Kaggle (Free GPU)

To host the Qwen 3.8 27B model for free on a Kaggle notebook, use the following setup script:

```python
import subprocess
import time
import os

# 1. Install dependencies
!apt-get update -y -q > /dev/null
!apt-get install -y -q zstd > /dev/null
!curl -fsSL https://ollama.com/install.sh | sh
!pip install pyngrok -q

# 2. Configure Ollama for external tunneling
os.environ["OLLAMA_ORIGINS"] = "*"
os.environ["OLLAMA_HOST"] = "0.0.0.0:11434"

# 3. Start the Ollama server in background
process = subprocess.Popen(["ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(5)

# 4. Pull the Qwen 3.8 27B model
!ollama pull qwen3.8:27b

# 5. Connect Ngrok with host-header rewriting
from pyngrok import ngrok

# Insert your Ngrok authtoken here:
ngrok.set_auth_token("YOUR_NGROK_AUTHTOKEN")

tunnel = ngrok.connect(11434, host_header="rewrite")
public_url = tunnel.public_url

print("====================================================")
print("✅ MODEL IS ONLINE AND READY")
print(f"🔗 Qwen Chat Base URL: {public_url}/v1")
print("====================================================")

# Keep cell active
try:
    while True:
        time.sleep(60)
except KeyboardInterrupt:
    ngrok.kill()
    process.kill()
```

> **Tip**: Make sure your Kaggle notebook accelerator is set to **GPU T4 x2** or **GPU P100** under **Notebook Options** to ensure fast prompt prefilling and token generation.

---

## 🚀 Vercel Deployment Guide

### 1. Push to GitHub
```bash
git remote add origin https://github.com/OmkarGangurde/qwen-chat.git
git branch -M main
git push -u origin main
```

### 2. Import into Vercel
1. Go to [vercel.com/new](https://vercel.com/new).
2. Select the `qwen-chat` repository and click **Import**.
3. Under **Storage**, click **Connect Database ➔ Neon Postgres** (Vercel automatically provisions and injects `DATABASE_URL` and `POSTGRES_URL`).

### 3. Configure Environment Variables in Vercel
In Vercel **Project Settings ➔ Environment Variables**, configure:

| Variable | Required? | Description | Example / Notes |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | Neon Serverless PostgreSQL | Automatically injected by Vercel Neon integration |
| `AUTH_SECRET` | **Yes** | NextAuth 32-character secret | Generate with `openssl rand -base64 32` |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth 2.0 Client ID | For Google login button |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth 2.0 Secret | For Google login button |
| `NEXT_PUBLIC_DEFAULT_NGROK_URL` | Optional | Shared fallback Kaggle URL | Users can set their own in Settings |
| `NEXT_PUBLIC_DEFAULT_MODEL` | Optional | Default model tag | Default: `qwen3.8:27b` |

> **Note on Search Keys**: You do **not** need to add personal Serper or Tavily keys in Vercel. Users enter their own keys in the Settings modal (stored securely in Neon DB per user). If omitted, the app automatically defaults to DuckDuckGo for free web grounding.

---

## 💻 Local Development

### Prerequisites
- Node.js 18.18+ or 20+
- [pnpm](https://pnpm.io/) (recommended), npm, or yarn

### Installation
```bash
# Clone the repository
git clone https://github.com/OmkarGangurde/qwen-chat.git
cd qwen-chat

# Install dependencies
pnpm install

# Setup local environment
cp .env.example .env.local

# Run the development server
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔒 Security & Privacy
- **No Third-Party Telemetry**: Conversations are stored strictly in your browser (IndexedDB) and your private Neon database.
- **Isolated User Context**: Cross-user conversations cannot be read or queried due to row-level `user_id` foreign keys and indexed constraints.
- **Encrypted in Transit**: All connections to Neon PostgreSQL use SSL/TLS (`sslmode=require`).

---

## 📄 License
MIT License. Created by [Omkar Gangurde](https://github.com/OmkarGangurde).
