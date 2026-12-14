export const CONTRAST_MINIMUM = {
  primaryText: 7,
  informationalText: 4.5,
  control: 3,
  focus: 3,
} as const;

type RGBA = [number, number, number, number];
type ContrastSample = {
  role: string;
  kind: keyof typeof CONTRAST_MINIMUM;
  foreground: string;
  backgrounds: string[][];
};

export function parseRgb(color: string): RGBA {
  if (!/^rgba?\(/.test(color)) throw new Error(`Expected a computed RGB color, received ${color}`);
  const channels = color.match(/[\d.]+/g)!.map(Number);
  return [channels[0], channels[1], channels[2], channels[3] ?? 1];
}

/** Source-over compositing against an opaque background. */
export function composite(foreground: RGBA, background: RGBA): RGBA {
  const channel = (i: number) => foreground[i] * foreground[3] + background[i] * (1 - foreground[3]);
  return [channel(0), channel(1), channel(2), 1];
}

function luminance(color: RGBA): number {
  return color.slice(0, 3).map(channel => {
    const value = channel / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  }).reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
}

export function contrastRatio(a: RGBA, b: RGBA): number {
  return (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
}

/** Serializable browser callback: collect paint inputs; keep WCAG arithmetic outside the page. */
export function readContrastSamples(elements: Element[]): ContrastSample[] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Contrast measurements require a canvas color converter');
  const converted = new Map<string, string>();
  const describe = (element: Element) => {
    const role = element.getAttribute('data-contrast') ?? element.getAttribute('data-control') ?? element.id;
    return `<${element.localName}>${role ? ` (${role})` : ''}`;
  };
  const rgb = (element: Element, property: 'color' | 'backgroundColor' | 'borderTopColor' | 'outlineColor'): string => {
    if (!element.isConnected) throw new Error(`Cannot read ${property} on detached ${describe(element)}`);
    const color = getComputedStyle(element)[property].trim();
    if (!color) throw new Error(`Empty computed ${property} on ${describe(element)}`);
    if (/^rgba?\(/.test(color)) return color;
    const cached = converted.get(color);
    if (cached) return cached;
    // Let the browser convert computed Lab/color-mix output into the canvas's sRGB space.
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    const value = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
    converted.set(color, value);
    return value;
  };
  const backgrounds = (element: Element | null): string[] => {
    const colors: string[] = [];
    for (let current = element; current; current = current.parentElement) {
      colors.push(rgb(current, 'backgroundColor'));
    }
    return colors;
  };
  return elements.flatMap((element): ContrastSample[] => {
    const inside = backgrounds(element);
    if (element.hasAttribute('data-control')) {
      const outside = backgrounds(element.parentElement);
      const border = rgb(element, 'borderTopColor');
      (element as HTMLElement).focus();
      return [
        { role: `control/${element.getAttribute('data-control')}`, kind: 'control', foreground: border, backgrounds: [inside, outside] },
        { role: `focus/${element.getAttribute('data-control')}`, kind: 'focus', foreground: rgb(element, 'outlineColor'), backgrounds: [outside] },
      ];
    }
    const role = element.getAttribute('data-contrast')!;
    return [{ role, kind: role.split('/').at(-1) === 'text' ? 'primaryText' : 'informationalText', foreground: rgb(element, 'color'), backgrounds: [inside] }];
  });
}

export function evaluateContrast(sample: ContrastSample) {
  const ratios = sample.backgrounds.map(stack => {
    const background = stack.reduceRight<RGBA>((paint, color) => composite(parseRgb(color), paint), [255, 255, 255, 1]);
    return contrastRatio(composite(parseRgb(sample.foreground), background), background);
  });
  return { role: sample.role, ratio: Math.min(...ratios), minimum: CONTRAST_MINIMUM[sample.kind] };
}
