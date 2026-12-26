# Muftpedia

An encyclopedia of free resources ("muft" is Hindi for free). 141 topics in 17 subjects, each with a short introduction, first steps and hand-picked free links.

- **Search** forgives one typo and always returns something: matching topics, hand-picked links, then live results.
- **Topic pages** end in an endless feed from Wikipedia, Open Library, Wikiversity, Wikibooks, Stack Exchange and GitHub. No API keys. Live results are labelled as unreviewed, and health topics leave out forums and code.
- **Explore** is an endless shuffle of the catalogue. **Saved** holds links, started topics and a text backup, on the device only.
- Readers can add links for themselves, or suggest one through a GitHub issue.

## Add or change a topic
Edit `tools/content/*.txt`, then run `node apps/muftpedia/tools/build.mjs`.
```
# id | Name | category | search words, comma separated
i Introduction
1 A first step (repeat for more)
r Title | https://link | kind | flags | One-line note.
```
Kinds: `course video book guide tool practice community assets gov`. Flags: `mix` some parts paid, `hi` Hindi available, `acct` needs an account, `-` none.
Categories, the home-page sentence, live-search words and see-also groups are in `tools/guide.mjs`.

## Links
`node apps/muftpedia/tools/check-links.mjs` opens every link. CI runs it weekly and fails on dead ones (404, 410, unknown host). Sites that refuse automated visitors are listed as unsure; open those by hand. After a full review, update the date in `tools/checked.json`.

Font: Instrument Sans, SIL Open Font License (`fonts/OFL.txt`).
