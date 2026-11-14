# Qwen 3.8 27B Chat Studio 🚀
A modern, production-grade conversational AI interface designed to rival ChatGPT and Google Gemini, engineered specifically for models running on **Kaggle Notebooks via Ngrok Tunnels** (e.g., Qwen 2.5 / 3.8 27B / 32B).

---

## ✨ Key Features

1. **Seamless Kaggle Ngrok Integration**
   - Built-in Next.js proxy route `/api/chat` automatically injects the required `ngrok-skip-browser-warning: "true"` headers to prevent ngrok interstitial block screens.
   - Live tunnel health check, latency monitor, and automatic model discovery from `/v1/models`.

2. **Resilient Context Preservation Across Model Restarts**
   - **Kaggle timeout or reset? No problem!** When your Kaggle notebook restarts and ngrok assigns a new URL, just open the **Settings Panel** and paste the new URL.
   - All your conversations, message threads, timestamps, and history are preserved locally.
   - When you send your next message, the system automatically packages previous messages from that conversation and feeds the entire context into the newly started model instance!

3. **Multi-Conversation Management**
   - Create unlimited conversations (`Ctrl+N`).
   - Auto-generated conversation titles based on initial prompts.
   - Categorized history grouping: **Today**, **Yesterday**, **Previous 7 Days**, **Older**.
   - Search across conversation titles and message contents in real time.
   - Pin / Unpin important chats to the top.
   - Inline conversation renaming and deletion.
   - One-click export to Markdown (`.md`) or full JSON backup (`.json`), with backup restore support.

4. **Gemini & ChatGPT-Level Modern UI**
   - Deep obsidian theme with subtle glowing gradients, glassmorphism, and responsive collapsible sidebar.
   - Live token-by-token streaming response with animated cursor.
   - Markdown rendering with GitHub Flavored Markdown (GFM), tables, lists, and quotes.
   - Code blocks with syntax highlighting (Highlight.js), language badge, and 1-click copy.
   - Action buttons on every response: Copy, Read Aloud (Text-to-Speech), Regenerate, and Edit prompt.
   - Floating prompt input box with auto-expanding textarea, voice dictation, and context token estimation.

---

## 🚀 Getting Started

### 1. Launch the Application

Navigate to the project directory and start the development server:

```powershell
cd c:\work\qwen-chat
pnpm run dev
# or: npm run dev
```

Open your browser at **[http://localhost:3000](http://localhost:3000)**.

---

## ⚙️ How to Connect Your Kaggle Notebook

1. In your Kaggle notebook, run your Qwen model with an OpenAI-compatible server (e.g. `vLLM` or `llama.cpp` or `ollama`) exposed through ngrok:
   ```bash
   # Example vLLM command on Kaggle GPU
   python -m vllm.entrypoints.openai.api_server \
       --model Qwen/Qwen2.5-32B-Instruct \
       --port 8000 \
       --trust-remote-code
   ```
   ```bash
   # Expose port 8000 via ngrok
   ngrok http 8000
   ```

2. Copy the resulting ngrok public URL (e.g., `https://d128-136-114-210-136.ngrok-free.app/v1`).

3. In the Chat Studio web interface, click the **Settings** icon (or press `Ctrl+,`).
4. Paste the URL into the **Ngrok Tunnel Base URL** field.
5. Click **Test Tunnel** to verify connectivity, measure latency, and auto-detect models!
6. Click **Save & Apply**.

---

## 🧠 Context Management Details

- **History Memory Slider**: In Settings > Generation Parameters, configure how many past messages are sent with each prompt (e.g., Last 10, 20, 50, or Full Unlimited History).
- **Custom System Prompt**: Customize Qwen's persona, depth, and tone.
- **Model Parameters**: Adjust Temperature (0.0 to 1.5) and Max Tokens (up to 8,192).

---

## 📁 Project Structure

```
c:\work\qwen-chat\
├── src\
│   ├── app\
│   │   ├── api\
│   │   │   ├── chat\route.ts     # OpenAI-compatible streaming proxy
│   │   │   ├── health\route.ts   # Tunnel connectivity & latency test
│   │   │   └── models\route.ts   # Model detection
│   │   ├── globals.css           # Tailwind & Highlight.js theme
│   │   ├── layout.tsx            # Root layout
│   │   └── page.tsx              # Main chat application interface
│   ├── components\
│   │   ├── ChatInput.tsx         # Floating prompt bar & dictation
│   │   ├── ChatMessage.tsx       # Message card & markdown renderer
│   │   ├── CodeBlock.tsx         # Syntax highlighted code snippets
│   │   ├── Navbar.tsx            # Header with status pills & actions
│   │   ├── SettingsModal.tsx     # Tunnel & model parameter controls
│   │   ├── Sidebar.tsx           # Multi-chat drawer with search & pin
│   │   └── WelcomeScreen.tsx     # Gemini-style hero greeting & prompt cards
│   ├── lib\
│   │   ├── constants.ts          # Default settings & quick prompts
│   │   ├── storage.ts            # LocalStorage & backup import/export
│   │   └── utils.ts              # Token estimator, context compiler, dates
│   └── types\
│       └── index.ts              # TypeScript interfaces
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

