export interface ChartSeriesConfig {
  key: string;
  label: string;
  color: string;
  type?: "line" | "area" | "bar";
}

export interface ChartExportOptions {
  fileName?: string;
  format: "png" | "svg";
  title?: string;
}
