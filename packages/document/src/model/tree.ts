/** Percurso da árvore de projeto ou biblioteca (19.6). */
import type { TreeFolder, TreePage } from './types.ts';

export function* walkPages(folder: TreeFolder): Generator<TreePage> {
  for (const item of folder.items) {
    if (item.kind === 'page') yield item;
    else yield* walkPages(item);
  }
}
