// Node 24 test adapter for the project's bundler-style TypeScript imports.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL) {
      const file = new URL(specifier, context.parentURL);
      const source = new URL(file.href.replace(/(?:\.js)?$/, '.ts'));
      if (!existsSync(file) && existsSync(source)) return nextResolve(source.href, context);
      if (specifier.endsWith('.json')) {
        return { ...nextResolve(specifier, context), importAttributes: { type: 'json' } };
      }
    }
    return nextResolve(specifier, context);
  },
});
