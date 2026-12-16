# Windows script regression

This suite uses installed Windows fonts and .NET Framework. It generates public synthetic PNG files and runs the current Windows engine. The text never enters the recognition API. It requires Microsoft JhengHei, MS Gothic, Malgun Gothic and Consolas.

Use a disposable directory on D: or E:. First generate the ordinary regression images and negative fixtures.

```sh
bash tests/run.sh D:/CodexTemp/MosaicReader/native/regression all
```

From the repository root in Git Bash, compile NativeScripts.cs using the same C# compiler as tests/run.sh. Pass the current engine DLL or an extracted application EXE. Keep freetype.dll beside the tested assembly. Run the ordinary fixtures first, then use their sibling directories for the other suites.

```sh
out=D:/CodexTemp/MosaicReader/native
csc=/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe
assembly="$out/regression/engine-under-test.dll"
"$csc" -nologo -platform:x64 -optimize+ -codepage:65001 "-out:$(cygpath -w "$out/NativeScripts.exe")" "$(cygpath -w "$PWD/tests/NativeScripts.cs")"
"$out/NativeScripts.exe" "$assembly" "$out" > "$out/basic.tsv"
for suite in holdout spaced spaced-holdout spaced-extra; do
  "$out/NativeScripts.exe" "$assembly" "$out/$suite" "$suite" > "$out/$suite.tsv" || exit 1
done
node tests/native-browser.cjs http://127.0.0.1:8000/ "$out" "$out/basic.tsv" "$out/holdout" "$out/holdout.tsv" > "$out/browser.tsv"
```

The last command requires the [browser test setup](README.md). It reads the two sets of PNGs through the browser's file input and reports exact, wrong and rejected counts by mode. It compares returned text with the reference from the native runner, independently of what Windows recognized. Skip this command for Windows-only testing.

The ordinary and holdout modes each have four sentences per script. They require exact outputs and reject any wrong text. The spaced modes exercise experimental Korean word gaps. All eight original spaced cases must remain exact matches. The spaced-extra mode contains eight further sentences fixed before the single-word change was evaluated. Its five first-run successes must remain exact matches. The other three can produce empty results. Every spaced case fails on nonempty wrong text. Every mode tests the four ordinary negative fixtures under all four added scripts. Missing negative fixtures fail rather than silently skipping checks.

Output records include script, reference text, initial output, Engine.Run elapsed milliseconds, and exact-match status. Blank positive results remain failures in the ordinary suite and must remain in the character-error calculation. The spaced suite must report rejections separately. Generation, file saving, engine construction and UI work are excluded from these elapsed times.

The initial sixteen sentences were used in development. A further sixteen sentences were generated during implementation and inspected while validating the geometric changes. The command named holdout retains those additional examples as regression material. Neither collection is an untouched final holdout. All examples use Windows TextRenderer and the named installed fonts. They do not establish recognition accuracy for other rasterizers, machines, unknown fonts, or real screenshots.

The Korean gap fallback is only attempted after the regular line matcher rejects a line. Each word must independently pass a stricter pixel threshold. The joined text is rendered again with TextRenderer and must fit the observed full line. When blank blocks split a word internally or leave a single-character segment, the second path uses an accepted multi-character segment to estimate font, advance and baseline. It decodes the smaller segments at that geometry, distinguishes adjacent characters from word spaces by their positions, and rerenders the full proposed line. A final character must occupy a visible part of its segment. Some single-character words, coarse blocks and unrecognized gaps are still rejected. Latin proportional fonts and CJK mixtures with half-width digits or Latin letters remain outside the Windows matcher.

The runner verifies the font family's English name (language ID 1033) before rendering, so a missing Windows font cannot silently substitute another family. Localized family names are accepted through their English identity. It also checks candidate counts, text/raw lengths, strictly increasing optional offsets, Chinese round trips through Korean and Latin modes against a new engine, and exclusion of the unassigned U+0378 glyph in both FreeType and GDI. The runtime's GDI constructor must reject a nonexistent requested family.

Traditional Chinese uses Microsoft JhengHei. mingliub.ttc is excluded because its first face is an Extension B family rather than the intended ordinary MingLiU family. Missing all supported target families raises a specific error that the Windows UI translates into all five interface languages. The Windows selector is independent of interface language.

## Single-word improvement evaluation

The original eight spaced Korean examples improved from four exact outputs and four rejections to eight exact outputs, with no wrong nonempty output. Their full-line verification threshold stays at 2 RMS, individual segments still require less than 2 RMS, and the ordinary matcher retains its previous threshold.

Eight additional sentences were fixed before this change was evaluated, including single-syllable words and full-width punctuation. The first evaluation was 5/8 exact, three rejected, and zero wrong nonempty outputs. These results were recorded once without tuning the algorithm to the additional set. The command now retains those examples as regression cases, including explicit expectations for the five successes. The frozen UTF-8 specification SHA256 was 882d365d8537c6c485e773b6dcdb97b26447de1dc735a876eb9de6176dbfcb04.

These are small Windows TextRenderer synthetic sets. The new path is a fallback after an ordinary rejection, and can take several seconds on a line. The measurements establish no general accuracy or performance guarantee.
