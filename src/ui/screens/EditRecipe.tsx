import { useMemo, useState } from 'react';
import { extractJson } from '../../core/parse';
import { validateRecipe } from '../../core/validate';
import { findRecipe, saveRecipe, useAppState } from '../../state/store';
import { Icon } from '../components/Icon';
import { confirmDialog, showToast } from '../components/overlays';
import { TopBar } from '../components/TopBar';
import { navigate } from '../router';

type Check =
  | { ok: true; raw: unknown; warnings: string[] }
  | { ok: false; errors: string[] };

/** Reads the edited text: strict JSON first, then the forgiving reader (the iPad keyboard can curl quotes). */
function check(text: string): Check {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const extracted = extractJson(text);
    if (!extracted.ok || extracted.values.length !== 1) {
      const position = /position (\d+)/.exec((error as Error).message)?.[1];
      const line = position ? text.slice(0, Number(position)).split('\n').length : undefined;
      return {
        ok: false,
        errors: [
          `The JSON has a typo${line ? ` near line ${line}` : ''}, such as a missing comma, quote or bracket.`,
        ],
      };
    }
    value = extracted.values[0];
  }
  const result = validateRecipe(value);
  return result.ok ? { ok: true, raw: value, warnings: result.warnings } : { ok: false, errors: result.errors };
}

/** Shows a saved recipe's JSON so it can be fixed or tweaked by hand. */
export function EditRecipeScreen({ id }: { id: string }) {
  const { loaded } = useAppState();
  const entry = findRecipe(id);
  const original = useMemo(() => (entry ? JSON.stringify(entry.record.raw, null, 2) : ''), [entry?.record.raw]);
  const [text, setText] = useState<string | null>(null);
  const current = text ?? original;
  const changed = text !== null && text !== original;
  const result = useMemo(() => check(current), [current]);

  if (!loaded) return <div className="screen" />;
  if (!entry) {
    return (
      <div className="screen">
        <TopBar title="Recipe not found" />
        <main className="content">
          <p>This recipe isn’t saved on this device any more.</p>
        </main>
      </div>
    );
  }

  const back = async () => {
    if (changed) {
      const ok = await confirmDialog({
        title: 'Discard your changes?',
        body: <p>Your edits to this recipe haven’t been saved.</p>,
        confirm: 'Discard',
        cancel: 'Keep editing',
        danger: true,
      });
      if (!ok) return;
    }
    navigate({ name: 'recipe', id });
  };

  const save = async () => {
    if (!result.ok) return;
    const validated = validateRecipe(result.raw);
    if (!validated.ok) return;
    await saveRecipe(result.raw, validated.recipe, id, true);
    showToast('Recipe saved');
    navigate({ name: 'recipe', id }, { replace: true });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current);
      showToast('JSON copied');
    } catch {
      showToast('Couldn’t copy on this device. Select the text and copy it instead.');
    }
  };

  return (
    <div className="screen edit">
      <TopBar title={`Edit: ${entry.recipe?.title ?? 'recipe'}`} onBack={back} backLabel="Back to the recipe" />
      <main className="content edit-content">
        <p className="muted small">
          Change anything in the recipe’s JSON: wording, amounts, timers, steps. It’s checked as you type. To have Claude do the changes instead,
          tap Copy JSON, paste it to the recipe-cards agent with what you want changed, then import its reply and choose Replace.
        </p>
        <textarea
          className="input json-editor"
          value={current}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          aria-label="Recipe JSON"
        />
        {result.ok ? (
          result.warnings.length ? (
            <div className="warnings">
              <p className="warnings-title">Can be saved, with {result.warnings.length === 1 ? 'a warning' : `${result.warnings.length} warnings`}:</p>
              <ul className="problem-list">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="status-line">
              <Icon name="check" size={20} /> {changed ? 'Looks good. Ready to save.' : 'No changes yet.'}
            </p>
          )
        ) : (
          <div className="banner banner-error">
            <ul className="problem-list">
              {result.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}
      </main>
      <footer className="action-bar">
        <button className="btn btn-plain btn-big" onClick={copy}>
          <Icon name="copy" />
          Copy JSON
        </button>
        {changed && (
          <button className="btn btn-plain btn-big" onClick={() => setText(null)}>
            Revert
          </button>
        )}
        <button className="btn btn-primary btn-big" onClick={save} disabled={!changed || !result.ok}>
          Save
        </button>
      </footer>
    </div>
  );
}
