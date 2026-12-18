# RollWise: Plugin Guide

Status: draft. Names may change until plugin API version 1 is released.

## 1. Idea

A plugin is a folder with these parts:

```
plugins/dice/
  manifest.json   what it is and what it needs
  server.ts       rules and data
  ui.tsx          buttons and panels
  locales/en.json all texts, by key
  server.test.ts  tests (required)
```

A plugin receives plain data and returns plain data. It never gets the database, the network, other plugins or core objects. This keeps failures contained, and lets the same plugin run on an outside server later.

## 2. Manifest

```json
{
  "id": "dice",
  "name": "Dice",
  "version": "1.0.0",
  "apiVersion": 1,
  "permissions": ["random"],
  "actions": ["dice.roll"],
  "emits": ["dice.rolled"],
  "listens": [],
  "ui": ["sidebar"]
}
```

| Permission | Allows |
|---|---|
| random | Request secure random numbers |
| tokens:read | Read tokens on the active map |
| tokens:write | Request changes to tokens |
| map:read | Read map size and settings |
| visibility | Supply the revealed cells that the core enforces. Only one enabled plugin may hold this |

The DM sees a plugin's permissions before enabling it.

## 3. Server part

| Function | Purpose |
|---|---|
| `actions[name].input` | Zod schema for the payload. Invalid input never reaches the plugin |
| `actions[name].handle(input, ctx)` | Returns `{ state?, emit? }` |
| `on[event](event, ctx)` | Reacts to a declared event, with the same return value |
| `view(state, viewer)` | Returns what one viewer may see. **Without it, only the DM receives the state** |
| `migrate(data, fromVersion)` | Upgrades data saved by an older version |

`ctx` contains `actor` (`memberId`, `role`), a read-only copy of `state`, and `request(name, data)` for declared permissions.

### Example: dice

```ts
import { definePlugin, PluginError, z } from "@rollwise/plugin-api";

const MAX_DICE = 100;

export default definePlugin({
  actions: {
    "dice.roll": {
      input: z.object({
        count: z.number().int().min(1).max(MAX_DICE),
        sides: z.number().int().min(2).max(1000),
        bonus: z.number().int().min(-1000).max(1000),
        secret: z.boolean(),
      }),
      async handle(input, ctx) {
        if (input.secret && ctx.actor.role !== "dm") {
          throw new PluginError("not_allowed", "dice.error.secret_dm_only");
        }
        const rolls = await ctx.request("random.integers", {
          count: input.count,
          min: 1,
          max: input.sides,
        });
        const total = rolls.reduce((sum, n) => sum + n, input.bonus);
        return {
          emit: [{
            type: "dice.rolled",
            to: input.secret ? "dm" : "everyone",
            payload: { by: ctx.actor.memberId, rolls, bonus: input.bonus, total },
          }],
        };
      },
    },
  },
});
```

The example omits parsing text such as `2d6+3` and advantage, which the real plugin must include.

## 4. UI part

A UI component receives `view` (the data allowed for this viewer), `events` and `send(action, payload)`. It can appear in these places:

| Place | Example |
|---|---|
| sidebar | Dice panel, initiative list |
| token-badge | Initiative score, HP or health state |
| token-menu | Change HP |
| toolbar | Fog brush. The core supplies ready-made cell brush, rectangle and polygon tools |

All texts come from the plugin's `locales` files, with keys starting with the plugin's ID. The UI MUST NOT call the server directly or store data in the browser.

## 5. Rules the host enforces

- Every action, event and permission used must be declared in the manifest.
- Names start with the plugin's ID.
- Data attached to a token is removed for viewers who cannot see that token **before** `view` runs. Plugins such as HP and initiative therefore cannot leak hidden monsters by mistake.
- Saved data is limited to 256 KB per plugin per room.
- A handler that throws an unexpected error changes nothing. After 3 such errors within a minute, the plugin is disabled in that room and the DM is notified.
- A handler that repeatedly takes longer than 50 ms is also disabled. In V1, plugins share the server's process, so an endless loop cannot be interrupted cleanly: a watchdog restarts the service, and rooms are restored from saved data. Review MUST check for this.
- If a `visibility` plugin is disabled by a failure, its last revealed cells stay in force.
- Disabling a plugin keeps its data. Enabling it again restores it.

## 6. Review checklist for outside plugins

1. The manifest requests only the permissions it needs.
2. `view` hides everything players should not see, with a test proving it.
3. There is no network, file, environment, `eval` or dynamic import use.
4. Loops and input sizes are limited.
5. It adds no new dependency without a clear reason.
6. The shared plugin test suite passes.
