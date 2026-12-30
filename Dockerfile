# syntax=docker/dockerfile:1
FROM rust:1-bookworm AS rust
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY crates crates
COPY api api

FROM rust AS bangun-api
RUN --mount=type=cache,target=/usr/local/cargo/registry --mount=type=cache,target=/src/target \
    cargo build --release --locked -p api && cp target/release/api /api

FROM debian:bookworm-slim AS api
RUN useradd -r -u 10002 api
COPY --from=bangun-api /api /usr/local/bin/api
USER api
EXPOSE 8080
CMD ["api"]

FROM rust AS bangun-wasm
ARG WASM_BINDGEN=0.2.131
RUN rustup target add wasm32-unknown-unknown \
 && arch=$(uname -m) && curl -fsSL "https://github.com/wasm-bindgen/wasm-bindgen/releases/download/${WASM_BINDGEN}/wasm-bindgen-${WASM_BINDGEN}-${arch}-unknown-linux-musl.tar.gz" \
  | tar xz --strip-components=1 -C /usr/local/bin --wildcards '*/wasm-bindgen'
RUN --mount=type=cache,target=/usr/local/cargo/registry --mount=type=cache,target=/src/target \
    cargo build --release --locked --target wasm32-unknown-unknown -p harga-wasm -p kain-sim \
 && wasm-bindgen --target web --no-typescript --out-dir /wasm target/wasm32-unknown-unknown/release/harga_wasm.wasm \
 && wasm-bindgen --target web --no-typescript --out-dir /wasm target/wasm32-unknown-unknown/release/kain_sim.wasm

FROM scratch AS wasm
COPY --from=bangun-wasm /wasm /

FROM node:24-bookworm-slim AS bangun-web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY web .
COPY --from=wasm / public/wasm/
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WHATSAPP
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_WHATSAPP=$NEXT_PUBLIC_WHATSAPP
RUN npm run build

FROM node:24-bookworm-slim AS web
WORKDIR /web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=bangun-web --chown=node:node /web/.next/standalone ./
COPY --from=bangun-web --chown=node:node /web/.next/static .next/static
COPY --from=bangun-web --chown=node:node /web/public public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
