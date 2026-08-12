# Contributing

Bug reports and focused pull requests are welcome. For a larger change or a new tool, open an issue first so the interface can be agreed before either of us spends time implementing it.

## Development

The project requires Node.js 20 or newer.

```sh
npm ci
npm test
npm run check
npm run build
```

Tests should exercise the server through MCP and replace the scraper with a local adapter. Please do not make the test suite depend on live App Store responses; those responses vary by country and change over time.

Keep tool names and response shapes backward compatible. If a change needs to break either, call that out in the pull request and add it to `CHANGELOG.md`.

## Pull requests

- Keep the change small enough to review on its own.
- Add tests for observable behavior.
- Update the README when a tool's inputs or behavior change.
- Make sure `npm run check`, `npm test`, and `npm run build` pass.

By contributing, you agree that your work will be released under the MIT license.
