FROM gcc:14-bookworm AS compiler
WORKDIR /src
COPY engine/src src
COPY engine/tests tests
RUN g++ -O3 -DNDEBUG -std=c++17 -Isrc -Itests -include cstdio -include algorithm -include limits -include cstdint -include cstdlib src/*.cpp tests/perft.cpp -o /src/engine -static-libstdc++ -static-libgcc

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=compiler /src/engine ./engine/engine
COPY engine/model.bin ./engine/model.bin
COPY web/ ./web/
USER node
ENV PORT=3000
EXPOSE 3000
RUN node web/test.js
CMD ["node","web/server.js"]
