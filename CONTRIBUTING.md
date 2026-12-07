# Contributing

Issues and pull requests are welcome.

## Report a bug or ask for a feature

Open an [issue](https://github.com/jovanjenjic/react-lightweight-calendar/issues) with
what you did, what you expected and what happened. The props and a few items of `data`
that show the problem help the most.

## Change the code

1. Fork the repository and create a branch from `master`.
2. Set it up and open the examples:

   ```bash
   nvm use      # Node 24, see .nvmrc
   npm install
   npm start    # examples on http://localhost:3000
   ```

3. Keep the change focused and add a test for it. If users will notice it, update the
   README and add a line under "Unreleased" in [CHANGELOG.md](./CHANGELOG.md).
4. Before opening the pull request, run the checks:

   ```bash
   npm run lint
   npm run typecheck
   npm test     # unit tests (Vitest) and component tests (Cypress in Chrome)
   ```

The documentation site, [calendar-react.com](https://calendar-react.com), lives in
[react-lightweight-calendar-documentation](https://github.com/jovanjenjic/react-lightweight-calendar-documentation).

By contributing, you agree that your work is released under the [MIT License](./LICENSE)
and to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).
