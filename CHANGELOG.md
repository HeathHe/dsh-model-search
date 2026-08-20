# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2025-01-15

### Added

- Initial release.
- Search box at the top of the model switcher dropdown, filtering by model name / id / provider name.
- Space-separated multi-term matching, case-insensitive.
- Provider groups with no matching models are automatically hidden.
- Differentiated empty states: "no match" vs "no models available".
- Keyboard navigation: `↑`/`↓` jump to first/last filtered result; `Escape` clears the query.
- Auto-focus on the search input when the model panel opens.
- Chinese and English locale support (search.placeholder, search.empty).

[0.1.0]: https://github.com/HeathHe/dsh-model-search/releases/tag/v0.1.0