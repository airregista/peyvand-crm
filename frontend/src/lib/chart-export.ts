/**
 * Utility for exporting SVG charts to SVG or PNG (2x retina) files.
 * Inlines Vazirmatn font styles and serializes cleanly without external libraries.
 */

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * Locates the actual chart SVG inside a ChartCard container,
 * strictly excluding small UI/Lucide icons.
 */
export function findChartSvg(container: HTMLElement | null): SVGSVGElement | null {
  if (!container) return null;
  return (
    container.querySelector<SVGSVGElement>("svg[data-chart-svg]") ??
    container.querySelector<SVGSVGElement>("svg.recharts-surface")
  );
}

const EXPORT_CSS_VARS = [
  "--background",
  "--foreground",
  "--card",
  "--muted",
  "--muted-foreground",
  "--primary",
  "--accent",
  "--info",
  "--success",
  "--warning",
  "--destructive",
  "--border",
] as const;

function buildThemeCssVarsBlock(): string {
  if (typeof window === "undefined" || typeof getComputedStyle !== "function") {
    return "";
  }
  const rootStyle = getComputedStyle(document.documentElement);
  const declarations = EXPORT_CSS_VARS.map((name) => {
    const val = rootStyle.getPropertyValue(name).trim();
    return val ? `${name}: ${val};` : "";
  }).filter(Boolean);
  return declarations.length > 0 ? `:root { ${declarations.join(" ")} }` : "";
}

/**
 * Prepares an SVG element for export by embedding fonts, theme CSS vars, and ensuring xmlns.
 */
function prepareSvgString(svgElement: SVGSVGElement): { svgString: string; width: number; height: number } {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.classList.remove("sr-only", "hidden");
  clone.removeAttribute("aria-hidden");

  const rect = svgElement.getBoundingClientRect();
  const attrWidth = parseFloat(svgElement.getAttribute("width") || "0");
  const attrHeight = parseFloat(svgElement.getAttribute("height") || "0");
  const width = rect.width > 10 ? rect.width : attrWidth || 640;
  const height = rect.height > 10 ? rect.height : attrHeight || 400;

  clone.setAttribute("version", "1.1");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.setAttribute("width", `${width}`);
  clone.setAttribute("height", `${height}`);

  // Inline Vazirmatn font and resolved CSS variables so the downloaded SVG renders accurately anywhere
  const styleEl = document.createElement("style");
  styleEl.textContent = `
    ${buildThemeCssVarsBlock()}
    text {
      font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif;
      direction: rtl;
    }
  `;
  clone.insertBefore(styleEl, clone.firstChild);

  const serializer = new XMLSerializer();
  let svgString = serializer.serializeToString(clone);

  // Fix namespace if missing
  if (!svgString.match(/^<svg[^>]+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)) {
    svgString = svgString.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return { svgString, width, height };
}

/**
 * Exports an SVG element directly as an SVG file.
 */
export function exportSvg(svgElement: SVGSVGElement, filename = "chart.svg"): void {
  if (typeof window === "undefined" || !svgElement) return;

  const { svgString } = prepareSvgString(svgElement);
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  triggerDownload(url, filename.endsWith(".svg") ? filename : `${filename}.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Rasterizes an SVG element to a PNG image at 2x pixel ratio for crisp display.
 */
export async function exportPng(
  svgElement: SVGSVGElement,
  filename = "chart.png",
  scale = 2
): Promise<void> {
  if (typeof window === "undefined" || !svgElement) return;

  const { svgString, width, height } = prepareSvgString(svgElement);
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = width * scale;
        canvas.height = height * scale;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error("Unable to obtain canvas 2D context"));
          return;
        }

        // Fill background white so dark themes / transparent charts look crisp when exported
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw image scaled
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, width, height);

        URL.revokeObjectURL(url);

        canvas.toBlob(
          (pngBlob) => {
            if (!pngBlob) {
              reject(new Error("Canvas toBlob failed"));
              return;
            }
            const pngUrl = URL.createObjectURL(pngBlob);
            triggerDownload(pngUrl, filename.endsWith(".png") ? filename : `${filename}.png`);
            setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
            resolve();
          },
          "image/png"
        );
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to load SVG for PNG rasterization: ${err}`));
    };

    img.src = url;
  });
}
