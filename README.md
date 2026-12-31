# SharpyBot

Play against the project's C++ engine in a browser. The web app uses the bundled NNUE model and ships its own chess rules and SVG pieces. No API keys or npm install are needed.

![SharpyBot game board](preview.png)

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
- The original Python coaching interface and its database remain separate in `assistant/`. The Docker app does not expose those files, coaching chat or player profiles.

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
