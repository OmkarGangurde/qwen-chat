# 🚀 Qwen Chat Studio — Vercel & Neon Deployment Guide

## Architecture Overview
- **Frontend**: Next.js 15 (App Router, React 19, Tailwind CSS) styled with Apple iOS/macOS HIG.
- **Client Storage**: Persistent IndexedDB (0ms latency local cache).
- **Cloud Database**: Neon Serverless PostgreSQL (`@neondatabase/serverless`) for multi-user sync.
- **Authentication**: Auth.js / NextAuth v5 with Google OAuth + Developer local workspace mode.
- **Model Backend**: Kaggle Notebook running `qwen3.8:27b` via Ollama + Ngrok tunnel.
- **Live Web Grounding**: Multi-tier smart search router with Serper.dev (2,500 real Google searches) + Tavily AI (deep technical documentation) + DuckDuckGo fallback.
- **Document Engine**: Executive `.docx` Word & `.md` Markdown artifact generation.

---

## 1. Deploying to Vercel (1-Click)

1. Push this repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit of Qwen Chat Studio"
   git remote add origin https://github.com/YOUR_USERNAME/qwen-chat.git
   git push -u origin main
   ```
2. Import the repository in [Vercel](https://vercel.com/new).
3. Under **Integrations / Storage**, click **Connect Neon Postgres** (Vercel automatically sets `DATABASE_URL` and `POSTGRES_URL`).

---

## 2. Environment Variables Configuration

In Vercel **Project Settings ➔ Environment Variables**, set the following:

| Variable | Description | Default / Example |
|---|---|---|
| `NEXT_PUBLIC_DEFAULT_NGROK_URL` | Your Kaggle Ngrok Tunnel URL | `https://35f3-35-196-224-142.ngrok-free.app/v1` |
| `NEXT_PUBLIC_DEFAULT_MODEL` | Default model identifier | `qwen3.8:27b` |
| `SERPER_API_KEY` | Google Search JSON API Key | `9b6023bb19215a2ec36a7311535fce972db4fbf0` |
| `TAVILY_API_KEY` | Tavily AI Web Scraper Key | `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` |
| `DATABASE_URL` | Neon Postgres Connection String | Injected by Vercel Neon Integration |
| `AUTH_SECRET` | NextAuth 32-character secret | Generate with `openssl rand -base64 32` |
| `GOOGLE_CLIENT_ID` | *(Optional)* Google OAuth Client ID | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | *(Optional)* Google OAuth Secret | From Google Cloud Console |

---

## 3. Google OAuth Setup (Optional)
If you wish to allow users to sign in with their Google accounts:
1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Set **Authorized JavaScript origins**:
   - `http://localhost:3000` (for local dev)
   - `https://your-project.vercel.app` (for production)
4. Set **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-project.vercel.app/api/auth/callback/google`
5. Copy the Client ID & Secret to your Vercel Environment Variables.

*Note: If Google credentials are not set, the app seamlessly provides the one-click Developer / Local workspace account mode without error.*

---

## 4. Kaggle Script for Ollama + Ngrok
In your Kaggle notebook, ensure Ollama allows external connections and ngrok rewrites headers:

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

# 3. Start Ollama server
process = subprocess.Popen(["ollama", "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(5)

# 4. Pull Qwen 3.8 27B
!ollama pull qwen3.8:27b

# 5. Connect Ngrok with host header rewriting
from pyngrok import ngrok
ngrok.set_auth_token("YOUR_NGROK_TOKEN")
tunnel = ngrok.connect(11434, host_header="rewrite")
print(f"🔗 Base URL: {tunnel.public_url}/v1")
```

