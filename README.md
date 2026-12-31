# SharpyBot

Play against the project's C++ engine in a browser. The web app uses the bundled NNUE model and ships its own chess rules and SVG pieces. Engine play and reviews require no API keys or npm install.

![SharpyBot game board](preview.png)

## Chess coaching

- **Coach** compares each of your moves to SharpyBot's top choice. Ask about the board for an optional Gemini explanation. Without a key you get a clearly labeled engine tip.
- **Review** shows the share of your moves within 10 centipawns of best, average loss, errors and suggested practice. This uses the original analyst's thresholds with a shallow search (up to depth 5 before and 4 after your move). Scores can vary. Mate is represented as 10,000 cp.
- **Profile** saves the last 50 finished bot games in this browser, including ratings, move lists and a training focus from the last five games. Clearing site data removes them. A practice rating starts at 1200 with K=32 and assumed opponents of 900/1200/1500. These are estimates. Local two-player games are unscored.

### Connect Gemini on Render

In the service's Environment settings add `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey). Keep the value in server secrets. For a public Git URL use **Manual Deploy → Deploy latest commit** on `web-play`. Check that `/coach-status` reports enabled and send a question in Coach. The status only confirms configuration.

Only submitting a question sends the position, legal moves, move list, latest engine comparison, player side and up to two recent exchanges to Google. Chat is kept in memory for the current game. The public service shares your API quota. Set provider limits before sharing. `COACH_DAILY_LIMIT` defaults to 20 attempts per UTC day per server process, resets on restart, and is not a billing cap. Set it to 0 to disable. `GEMINI_MODEL` defaults to `gemini-3.1-flash-lite`. No Gemini key is required at build time.

## Run with Docker

From the repository root with Docker running, use

```sh
docker build -t sharpybot .
docker run --rm -p 3000:3000 sharpybot
```

Open [localhost:3000](http://localhost:3000). The image build runs the engine integration tests. Use **New game** to play as Black, change difficulty or play a friend on the same device. The download icon saves a PGN. Reloading clears the current game.

## Deploy on Render

1. In the [Render dashboard](https://dashboard.render.com/), select **New → Web Service** and connect the SharpyBot GitHub repository.
2. Choose the branch containing this Dockerfile (`web-play` before merging, `main` after merging). Choose **Docker** as the language. Leave the root directory blank and use `./Dockerfile`.
3. Choose an instance with at least 512 MB of memory. Use `/` for the health check and click **Deploy Web Service**.
4. Open the service URL and play e4. Confirm a Black reply appears in Move history.

The Node service listens on the host's PORT. Both the page and /move use the same origin. Static hosting alone cannot run the native engine. This demo runs one search at a time to limit memory. Busy clients retry briefly. Add rate limiting and more capacity before sharing with a large audience.

## Run on Windows without Docker

With Node.js 22 or later and MSYS2 UCRT64 GCC installed, run these PowerShell commands from the repository root.

```powershell
$env:Path = "C:\msys64\ucrt64\bin;$env:Path"
g++ -std=c++17 -O2 -Iengine/src -Iengine/tests (Get-ChildItem engine/src/*.cpp).FullName engine/tests/perft.cpp -o engine/play.exe
$env:ENGINE_PATH = "$PWD\engine\play.exe"
node web/test.js
node web/server.js
```

## Architecture

- `web/app.js` controls the board, turn state, local two-player mode and PGN export. `web/chess.js` is the BSD-licensed copy already embedded in the original coach, with its license preserved.
- `web/server.js` validates the move list, passes a generated FEN to a fresh UCI process and checks the reply. Easy, Medium and Hard request depths 2, 5 and 10 with a 1.6-second search budget. These levels have no calibrated Elo. Threefold repetition is tracked by the web app. The engine sees only the current position.
- The original Python coaching interface and its database remain separate in `assistant/`. The web app implements its own /analyze and /chat endpoints in Node. It uses SharpyBot instead of the Windows Stockfish bridge and does not publish the original SQLite data.

## Original engine setup

The original scripts below target the upstream engine repository. Use the instructions above for the web app.

## Requirements

- [Git](https://git-scm.com/downloads)
- [CMake](https://cmake.org/download/) 3.10 or newer
- A C++17 compatible compiler:
  - **Linux/macOS**: GCC 8+ or Clang 7+ (usually pre-installed, or via `xcode-select --install` on macOS / your package manager on Linux)
  - **Windows**: [MSYS2/MinGW-w64](https://www.msys2.org/) or Visual Studio Build Tools with C++ support

## HOW TO USE

Run the script corresponding to your OS. It will automatically clone the repository, build the binary, and print the exact file path to the executable at the end.

### Linux / macOS

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/ad1tya121/sharpybot/main/run-sharpybot.sh)"
```

### Windows (PowerShell)

```powershell
irm https://raw.githubusercontent.com/ad1tya121/sharpybot/main/run-sharpybot.ps1 | iex
```
