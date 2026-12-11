/** Tipos mínimos de plotly.js-dist-min (el paquete no trae tipos). */
declare module "plotly.js-dist-min" {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Any = any;
  const Plotly: {
    react(el: HTMLElement, data: Any[], layout?: Any, config?: Any): Promise<unknown>;
    purge(el: HTMLElement): void;
    Plots: { resize(el: HTMLElement): void };
  };
  export default Plotly;
}
