import { app } from '@/app.js';
import { render, writeRendered } from '@/render.js';

const files = render(app);

await writeRendered(files, 'dist/app');

console.log(`Rendered ${files.size} sections into dist/app.`);
