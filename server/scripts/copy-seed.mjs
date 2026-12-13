// tsc does not copy JSON that is read at run time; the built server needs the knowledge base next to seed.js.
import { cpSync, mkdirSync } from 'node:fs';

mkdirSync('dist/db/seed', { recursive: true });
cpSync('src/db/seed/knowledge_base.json', 'dist/db/seed/knowledge_base.json');
