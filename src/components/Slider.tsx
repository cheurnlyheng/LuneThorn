import type { ComponentProps, CSSProperties } from "react";

type Props = Omit<ComponentProps<"input">, "type" | "min" | "max" | "value"> & {
  value: number;
  min?: number;
  max?: number;
};

export function Slider({ min = 0, max = 100, value, ...props }: Props) {
  const fill = ((value - min) * 100) / (max - min);
  return (
    <input
      {...props}
      type="range"
      min={min}
      max={max}
      value={value}
      style={{ "--fill": fill + "%" } as CSSProperties}
    />
  );
}
