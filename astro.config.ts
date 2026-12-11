import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { SITE_ORIGIN, todoList } from './src/config/site';

/** Prints every open TODO from src/config/site.ts in the build/dev log. */
const todoWarnings = () => ({
  name: 'pulli-todo-warnings',
  hooks: {
    'astro:config:done': ({ logger }: { logger: { warn: (m: string) => void } }) => {
      const todos = todoList();
      if (todos.length) {
        logger.warn(
          `${todos.length} open TODO value(s) in src/config/site.ts — the UI that needs them is hidden:\n  ` +
            todos.join('\n  '),
        );
      }
    },
  },
});

export default defineConfig({
  site: SITE_ORIGIN,
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
    }),
    todoWarnings(),
  ],
  image: { responsiveStyles: false },
  vite: { plugins: [tailwindcss()] },
});
