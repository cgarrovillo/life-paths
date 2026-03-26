Cursor Meetup Mar 25
# Life Paths — AI Scenario Branching Tool

An AI-powered scenario planning tool that lets you explore branching futures visually. Describe your current situation, and the app generates plausible future scenarios that branch into an explorable tree of possibilities.

## Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Configure your API key:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your Anthropic API key.

3. **Run the app:**
   ```bash
   npm run dev
   ```
   This starts both the Express backend (port 3001) and the Vite dev server (port 5173).

4. Open [http://localhost:5173](http://localhost:5173) in your browser.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, D3.js
- **Backend:** Node.js, Express, Anthropic Claude API
- **State:** Zustand
