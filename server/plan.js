// Два кроки перед малюнком.
// 1) route: за самим текстом розмови вирішує, чого хочуть: відповіді, нового малюнка чи правки фото. Іде безкоштовним ключем, тож фото сюди не передаємо.
// 2) look: для правки платна модель роздивляється фото й перелічує речі, які мають лишитися, щоб вони не зникали з результату.
const ROUTE = `You route messages of a family home assistant chat (in Ukrainian or English). Decide what the LAST user message needs; earlier ones are only context. Pictures are not shown to you, they are marked as [photo] (from the user) or [picture] (drawn by the assistant).
mode:
- "talk": the user wants words: a question, advice, recipe, text, or asks ABOUT a photo ("що це?", "який колір штор пасує?", "як прибрати пляму?", "як намалювати кота олівцем?", "what would go with this sofa?"). When unsure, choose "talk".
- "edit": the user wants an existing picture changed, or wants to see how it would look changed ("зміни колір штор", "прибери стіл", "а тепер темніші", "а якщо диван синій?", "make the curtains darker").
- "new": the user wants a new picture ("намалюй…", "згенеруй…", "хочу побачити спальню з…", "draw a cat in space").
prompt (English; empty for "talk"): a self-contained instruction for an image model. For "edit" say exactly what to change and how, resolving words like "they" or "darker" from context. Never add anything that was not asked for.
photo: true if the existing picture is needed for the result (always for "edit"; for "new" only when the user refers to it, e.g. "намалюй цього кота в космосі").`;
export const json = (model, system_instruction, input, schema, thinking_level = 'minimal') => ({ model, store: false, system_instruction, input, generation_config: { thinking_level }, response_format: { type: 'text', mime_type: 'application/json', schema } });
const text = res => (res?.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).map(c => c.text || '').join('');
export const parse = res => { try { return JSON.parse(text(res)); } catch { return null; } };

export const routeRequest = (input, model) => json(model, ROUTE, input.map(s => ({ ...s, content: s.content.filter(c => c.type === 'text') })).filter(s => s.content.length),
  { type: 'object', properties: { mode: { type: 'string', enum: ['talk', 'new', 'edit'] }, prompt: { type: 'string' }, photo: { type: 'boolean' } }, required: ['mode', 'prompt', 'photo'] });
export function cleanPlan(p) {
  if (!['talk', 'new', 'edit'].includes(p?.mode)) return null;
  const prompt = typeof p.prompt === 'string' ? p.prompt.trim().slice(0, 3000) : '';
  return p.mode === 'talk' ? { mode: 'talk' } : { mode: p.mode, prompt, photo: p.mode === 'edit' || p.photo === true };
}
export const readRoute = res => cleanPlan(parse(res));

export const lookRequest = (pic, prompt, model) => json(model, 'You prepare a precise photo retouch. List EVERY visible object and where it is, except the thing being changed. Include bulky, messy or unattractive items, such as exercise machines, laundry, cables, boxes, toys, and above all objects standing in front of or next to the thing being changed. Short English phrases. If the change asks to remove or replace an object, leave that object out.',
  [{ type: 'text', text: 'Planned change: ' + prompt }, pic], { type: 'object', properties: { keep: { type: 'array', items: { type: 'string' } } }, required: ['keep'] });
export const readKeep = res => { const k = parse(res)?.keep; return (Array.isArray(k) ? k : []).filter(x => typeof x === 'string').slice(0, 60).map(x => x.slice(0, 160)); };

export const drawPrompt = (plan, words, keep = []) => plan.mode === 'edit'
  ? `Edit the attached photo. This is a precise retouch of a real place, not a redesign.
CHANGE ONLY THIS: ${plan.prompt || words}
Original request in the user's words: ${words}
Everything else must stay exactly as in the photo: same objects, same positions, sizes, colors, clutter, framing, camera angle and light. Do not remove, add, move, tidy up, replace or restyle anything else. Objects standing in front of the changed item stay in front of it and stay complete.${keep.length ? `\nThese must all remain visible and unchanged:\n- ${keep.join('\n- ')}` : ''}`
  : `Create one image. ${plan.prompt}\nOriginal request in the user's words: ${words}`;
