import '@ui-sdk/web/button';

export function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

export const cutout = product => `assets/motion/${product.code}.webp`;

