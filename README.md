# RollWise

Shared, live battle maps for tabletop roleplaying.

## Set up (Ubuntu)

1. Docker in rootless mode, so that it runs without administrator rights. Install Docker Engine from Docker's own repository, which includes the rootless tools, then:
   ```sh
   sudo apt install uidmap slirp4netns
   sudo systemctl disable --now docker.service docker.socket
   dockerd-rootless-setuptool.sh install
   ```
   Do not add your user to the `docker` group. Then check that `docker info` shows `rootless`, `Cgroup Driver: systemd` and `Cgroup Version: 2`. With `Cgroup Driver: none`, memory limits are silently ignored.
2. Node.js and pnpm, in this folder:
   ```sh
   nvm install
   npm install -g pnpm@12.29.0
   pnpm install
   ```

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Development: databases in Docker, code reloads on every change. Open http://localhost:5173. Stop with Ctrl+C |
| `pnpm stack` | Everything in Docker, as in production. Open http://localhost:8080 |
| `pnpm stack logs game` | Any Docker Compose command, here the logs of one service |
| `pnpm stack down` | Stop everything. Data is kept |
| `pnpm check` | Types, lint, formatting, tests and build. Must pass before every commit |

Run `nvm use` first in a new terminal if `node -v` does not match `.nvmrc`.

The first start creates `deploy/.env` with random passwords. Keep that file: the databases only accept the passwords they were created with.

## Production server

Use the same setup and start with `pnpm stack`. Two extra steps: run `sudo loginctl enable-linger $USER`, because rootless Docker otherwise stops when you log out, and check the `docker info` lines above, because some systems have memory limits switched off.

## Adding texts and languages

Texts live in `packages/i18n/locales/en.json` and are used through `t("some.key")`. An unknown key or text written directly in a component fails `pnpm check`. To add a language, create `locales/<code>.json` and add one line to `packages/i18n/src/index.ts`.
