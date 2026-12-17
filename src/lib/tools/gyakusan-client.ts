import { readSharedParams } from './shared-url';
import { shareUrl } from './share';
import {
  parseReverse,
  renderReverse,
  reverseDefaults,
  serializeReverse,
  type ReverseState,
} from './gyakusan';
const form = document.querySelector<HTMLFormElement>('#reverse-form');
if (form) {
  const output = document.querySelector<HTMLElement>('#reverse-result')!,
    error = form.querySelector<HTMLElement>('#reverse-error')!,
    status = document.querySelector<HTMLElement>('#reverse-status')!;
  const control = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
  const sync = (s: ReverseState) => {
    for (const key of ['take', 'rate', 'blue', 'tax'] as const)
      control(key).value = String(s[key]);
    for (const key of ['age40', 'jigyo'] as const)
      (control(key) as HTMLInputElement).checked = s[key];
  };
  const read = () =>
    new URLSearchParams({
      ...Object.fromEntries(
        ['take', 'rate', 'blue', 'tax'].map((k) => [k, control(k).value]),
      ),
      ...Object.fromEntries(
        ['age40', 'jigyo'].map((k) => [
          k,
          (control(k) as HTMLInputElement).checked ? '1' : '0',
        ]),
      ),
    });
  const show = (errors: string[], state: ReverseState) => {
    error.hidden = errors.length === 0;
    error.textContent = errors.length
      ? errors.join(' ') + ' 結果は直前の条件のままです。'
      : '';
    output.classList.toggle('result-stale', errors.length > 0);
    control('take').setAttribute(
      'aria-invalid',
      String(errors.some((e) => e.startsWith('手取り'))),
    );
    control('rate').setAttribute(
      'aria-invalid',
      String(errors.some((e) => e.startsWith('経費率'))),
    );
    if (errors.length) return false;
    output.innerHTML = renderReverse(state);
    return true;
  };
  const update = () => {
    const { state, errors } = parseReverse(read());
    if (!show(errors, state)) return;
    status.textContent = '必要な売上を更新しました。';
    history.replaceState(
      null,
      '',
      shareUrl(location.href, serializeReverse(state)),
    );
  };
  const restore = () => {
    const { state, errors } = parseReverse(readSharedParams(location));
    sync(errors.length ? reverseDefaults : state);
    show(errors, state);
  };
  restore();
  let timer: ReturnType<typeof setTimeout>;
  form.addEventListener('input', (e) => {
    if ((e as InputEvent).isComposing) return;
    clearTimeout(timer);
    timer = setTimeout(update, 150);
  });
  form.addEventListener('compositionend', update);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    update();
  });
  window.addEventListener('popstate', restore);
}
