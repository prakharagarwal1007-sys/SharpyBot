# SharpyBot · Web Play

[**Play SharpyBot ↗**](https://sharpybot.onrender.com/) · [Run locally](#run-locally) · [Deploy on Render](#deploy-on-render) · [Enable Gemini](#enable-gemini)

Play a game against a C++ chess engine, compare your moves with its choices, and find one thing to practise next. SharpyBot runs in a desktop or mobile browser. Engine analysis works without an API key.

[![SharpyBot chessboard with the Coach, Moves and Review tabs](preview.png)](https://sharpybot.onrender.com/)

## Your first game

1. **Play.** Move a piece by dragging it or tapping its starting and ending squares. Open **New game** to choose a colour, change difficulty or play a friend on the same device.
2. **Ask the coach.** After your move, compare it with the engine’s suggestion. With Gemini enabled, try asking *“What threat did I miss, and how would the suggested move help?”*
3. **Review.** Check your accuracy, average centipawn loss and biggest mistakes. Open **Moves** to download the game as a PGN before reloading.
4. **Practise.** Open **Profile** to revisit completed bot games, follow your practice rating and see which mistakes recur across your last five games.

The browser keeps up to 50 finished bot games on this device. Reloading clears the active game, and clearing site data removes the profile. Local two-player games are unscored.

## How SharpyBot evaluates a move

The browser sends the move list to the Node.js server. The server replays it to verify that each move is legal, then sends positions to the C++ engine over the Universal Chess Interface (UCI). The engine uses iterative deepening, alpha-beta search, quiescence search and a bundled NNUE evaluation model.

For a move review, the server compares the position before and after your move from your side of the board. A **centipawn (cp)** is one hundredth of a pawn. If the evaluation drops from +0.80 to +0.25, the loss is 55 cp and the move is marked as an inaccuracy.

| Move quality | Loss |
| --- | ---: |
| Best | 0–10 cp |
| Good | 11–30 cp |
| Inaccuracy | 31–90 cp |
| Mistake | 91–200 cp |
| Blunder | Over 200 cp |

**Accuracy** is the percentage of scored moves in the Best band. **Average centipawn loss** is the mean loss across your scored moves. The engine uses a short search for feedback, so deeper analysis can disagree. A forced mate counts as 10,000 cp and can strongly affect the average.

Easy, Medium and Hard target search depths of 2, 5 and 10 with a 1.6-second budget per search. The local practice rating starts at 1200 and uses assumed opponent ratings of 900, 1200 and 1500 respectively. These ratings are uncalibrated.

## Run locally

Clone the branch containing the web app.

```sh
git clone --branch web-play https://github.com/prakharagarwal1007-sys/SharpyBot.git
cd SharpyBot
```

With Docker running, build and start the service.

```sh
docker build -t sharpybot .
docker run --rm -p 3000:3000 sharpybot
```

Open [localhost:3000](http://localhost:3000) and play **e4**. A bot reply should appear under **Moves**, with feedback under **Coach**. The Docker build compiles the engine and runs the [integration tests](web/test.js).

<details>
<summary>Windows setup without Docker</summary>

With Node.js 22 or later and MSYS2 UCRT64 GCC installed, run these PowerShell commands from the repository root.

```powershell
$env:Path = "C:\msys64\ucrt64\bin;$env:Path"
g++ -std=c++17 -O2 -Iengine/src -Iengine/tests (Get-ChildItem engine/src/*.cpp).FullName engine/tests/perft.cpp -o engine/play.exe
$env:ENGINE_PATH = "$PWD\engine\play.exe"
node web/test.js
node web/server.js
```

Keep the terminal open and visit [localhost:3000](http://localhost:3000).

</details>

## Deploy on Render

1. In the [Render dashboard](https://dashboard.render.com/), create a **Web Service** using this repository.
2. Select `web-play` and **Docker**. Leave the root directory blank and use [`./Dockerfile`](Dockerfile).
3. Choose at least 512 MB of memory, set the health check path to `/` and deploy.
4. Open the service URL and play a move to verify that the native engine replies.

For an existing service connected through a public Git URL, choose **Manual Deploy → Deploy latest commit** to pick up changes.

The server listens on `PORT` (default `3000`) and handles one engine request at a time to limit memory use. Static hosting alone cannot run the native engine.

## Enable Gemini

Gemini adds conversational explanations. SharpyBot handles move selection, scoring and practice tips independently.

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Add `GEMINI_API_KEY` to the Render service’s **Environment** settings and save the change. Keep the key out of browser code and Git.
3. After deployment, check [coach status](https://sharpybot.onrender.com/coach-status) on the hosted demo or open `/coach-status` on your own service. An enabled status confirms configuration. Ask a question in **Coach** to verify a real response.

For local Docker use, set the key in your shell environment and run `docker run --rm -p 3000:3000 -e GEMINI_API_KEY sharpybot`.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Unset | Enables Gemini chat when supplied |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Selects the Gemini model |
| `COACH_DAILY_LIMIT` | `20` | Limits attempts per server process per UTC day. Set to `0` to disable chat |

**Privacy and quota.** Submitting a question sends Google the question, position, legal moves, game moves, player side, latest engine comparison and up to two recent exchanges. Visitors share the server’s quota. Restarting the process resets its counter, so configure provider-side limits separately.

## Project guide

| Source | Responsibility |
| --- | --- |
| [Engine](engine/src) | C++17 search, position evaluation and UCI commands |
| [Board](web/app.js) | Game controls, review, local profiles and PGN export |
| [Server](web/server.js) | Move validation, engine execution and HTTP routes |
| [Coach](web/coach.js) | Move grading, Gemini requests and quota handling |
| [Original assistant](assistant) | Separate Python coaching app and SQLite storage |

## Credits and license

Based on [ad1tya121/sharpybot](https://github.com/ad1tya121/sharpybot). See the [MIT license](LICENSE). The bundled [chess.js](web/chess.js) includes its BSD license.
